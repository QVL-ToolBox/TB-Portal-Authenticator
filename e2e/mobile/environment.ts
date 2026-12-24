import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { closeSync, existsSync, openSync, readFileSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import http from "node:http";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { DemoUser } from "./phoneBrowser.ts";

export const CLIENT_ID = "example-android";
export const CLIENT_NAME = "Example pour Android";
export const REDIRECT_URI = "com.example.app:/oauth/callback";
export const COOKIE_PREFIX = "demo";
const AUTH_PREFIX = "/api/auth";

export interface RelayExchange {
  method: string;
  path: string;
  sentCookie: boolean;
  status: number;
  setCookies: number;
}

export interface DemoEnvironment {
  apiRoot: string;
  authBase: string;
  portalOrigin: string;
  loginUrl: string;
  user: DemoUser;
  jwtSecret: string;
  database: string;
  workDir: string;
  relayLog: RelayExchange[];
  stop(): Promise<void>;
}

export interface EnvironmentOptions {
  apiDir: string;
  mongoUri: string;
}

function boundPort(server: Server | http.Server): number {
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("port d'écoute inconnu");
  return address.port;
}

function isRunning(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = boundPort(server);
      server.close(() => resolve(port));
    });
  });
}

function configToml(apiPort: number, loginUrl: string): string {
  return `environment = "dev"

[project]
name = "mobile-e2e"
env_prefix = "MOBILEE2E"

[server]
host = "127.0.0.1"
port = ${apiPort}
log_level = "WARN"

[token]
ttl_minutes = 15
cookie_prefix = "${COOKIE_PREFIX}"
cookie_secure = false
refresh_ttl_days = 7
issuer = "demo-auth"
audience = "demo-auth"

[[portals]]
name = "admin"
audience = "demo-portal-admin"

[[portals]]
name = "home"
audience = "demo-portal-home"
open = true

[registration]
default_roles = []

[oauth]
login_url = "${loginUrl}"
authorize_path = "${AUTH_PREFIX}/v1/oauth/authorize"

[[oauth.clients]]
client_id = "${CLIENT_ID}"
name = "${CLIENT_NAME}"
redirect_uris = ["${REDIRECT_URI}"]
`;
}

export function buildApi(apiDir: string): string {
  const result = spawnSync("cargo", ["build", "--locked", "--example", "minimal"], {
    cwd: apiDir,
    stdio: "inherit",
    env: { ...process.env, AWS_LC_SYS_PREBUILT_NASM: "1" },
  });
  if (result.status !== 0) throw new Error("compilation de l'exemple minimal de l'API en échec");
  const binary = path.join(
    apiDir,
    "target",
    "debug",
    "examples",
    process.platform === "win32" ? "minimal.exe" : "minimal",
  );
  if (!existsSync(binary)) throw new Error(`binaire introuvable : ${binary}`);
  return binary;
}

function startRelay(log: RelayExchange[], apiPort: () => number): Promise<http.Server> {
  const relay = http.createServer((request, response) => {
    const url = request.url ?? "/";
    if (url === "/login" || url.startsWith("/login?")) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><title>Portail de connexion de démonstration</title>");
      return;
    }
    if (!url.startsWith(`${AUTH_PREFIX}/`)) {
      response.writeHead(404);
      response.end();
      return;
    }
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: apiPort(),
        method: request.method,
        path: url.slice(AUTH_PREFIX.length),
        headers: request.headers,
      },
      (answer) => {
        const setCookie = answer.headers["set-cookie"];
        log.push({
          method: request.method ?? "GET",
          path: url.split("?")[0],
          sentCookie: request.headers.cookie !== undefined,
          status: answer.statusCode ?? 0,
          setCookies: setCookie?.length ?? 0,
        });
        response.writeHead(answer.statusCode ?? 502, answer.rawHeaders);
        answer.pipe(response);
      },
    );
    upstream.on("error", () => {
      response.writeHead(502);
      response.end();
    });
    request.pipe(upstream);
  });
  return new Promise((resolve) => relay.listen(0, "127.0.0.1", () => resolve(relay)));
}

async function waitForApi(api: ChildProcess, port: number, logFile: string): Promise<void> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (!isRunning(api)) {
      throw new Error(`l'API s'est arrêtée au démarrage :\n${readFileSync(logFile, "utf8")}`);
    }
    const ready = await fetch(`http://127.0.0.1:${port}/ping`).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await delay(250);
  }
  throw new Error("l'API ne répond pas sur /ping");
}

export async function startEnvironment(
  binary: string,
  options: EnvironmentOptions,
): Promise<DemoEnvironment> {
  const relayLog: RelayExchange[] = [];
  let apiPort = 0;
  const relay = await startRelay(relayLog, () => apiPort);
  let api: ChildProcess | undefined;
  let logFd: number | undefined;

  const stop = async () => {
    const child = api;
    if (child !== undefined && isRunning(child)) {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      child.kill();
      await exited;
    }
    if (logFd !== undefined) {
      closeSync(logFd);
      logFd = undefined;
    }
    await new Promise((resolve) => relay.close(resolve));
  };

  try {
    const portalOrigin = `http://127.0.0.1:${boundPort(relay)}`;
    const loginUrl = `${portalOrigin}/login`;
    apiPort = await freePort();
    const workDir = await mkdtemp(path.join(tmpdir(), "canop-mobile-e2e-"));
    await writeFile(path.join(workDir, "config.toml"), configToml(apiPort, loginUrl));

    const user: DemoUser = {
      email: "demo.user@example.com",
      password: `Demo-${randomBytes(9).toString("base64url")}-9a`,
    };
    const jwtSecret = randomBytes(48).toString("hex");
    const database = `canop_mobile_e2e_${Date.now()}`;
    const logFile = path.join(workDir, "api.log");
    logFd = openSync(logFile, "a");

    const child = spawn(binary, [], {
      cwd: workDir,
      stdio: ["ignore", logFd, logFd],
      env: {
        ...process.env,
        JWT_SECRET: jwtSecret,
        MONGO_URI: `${options.mongoUri.replace(/\/+$/, "")}/${database}`,
        ADMIN_EMAIL: user.email,
        ADMIN_PASSWORD: user.password,
      },
    });
    api = child;
    await waitForApi(child, apiPort, logFile);

    return {
      apiRoot: `${portalOrigin}/api`,
      authBase: `${portalOrigin}${AUTH_PREFIX}`,
      portalOrigin,
      loginUrl,
      user,
      jwtSecret,
      database,
      workDir,
      relayLog,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
