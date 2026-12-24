import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { incompleteLegalFields, startPortalServer } from "./index.js";

const REQUIRED_PATHS = [
  "contact.email",
  "editor.address",
  "editor.name",
  "host.address",
  "host.contact",
  "host.name",
  "publicationDirector",
  "retention.backupDays",
];

const validIdentity = () => ({
  editor: { name: "SENTINEL-editor", address: "SENTINEL-address" },
  contact: { email: "SENTINEL-mail@example.test" },
  publicationDirector: "SENTINEL-director",
  host: { name: "SENTINEL-host", address: "SENTINEL-hostaddress", contact: "SENTINEL-contact" },
  retention: { backupDays: 14 } as Record<string, unknown>,
});

type Identity = Record<string, unknown>;

function withValue(path: string, value: unknown): Identity {
  const identity = validIdentity() as unknown as Identity;
  const keys = path.split(".");
  const last = keys.pop() as string;
  const parent = keys.reduce((node, key) => node[key] as Identity, identity);
  if (value === undefined) delete parent[last];
  else parent[last] = value;
  return identity;
}

const TEXT_PATHS = REQUIRED_PATHS.filter((path) => path !== "retention.backupDays");

const BAD_TEXTS: Array<[string, unknown]> = [
  ["absent", undefined],
  ["vide", ""],
  ["fait d'espaces", "   "],
  ["À COMPLÉTER", "SENTINEL [À COMPLÉTER] SENTINEL"],
  ["À COMPLÉTER avec une espace insécable", "SENTINEL [À\u00a0COMPLÉTER] SENTINEL"],
  ["TO BE  COMPLETED avec deux espaces", "SENTINEL [TO BE  COMPLETED] SENTINEL"],
  ["TO BE COMPLETED", "SENTINEL [TO BE COMPLETED BY LEGAL] SENTINEL"],
];

const BAD_DURATIONS: Array<[string, unknown]> = [
  ["nulle", 0],
  ["négative", -987654],
  ["décimale", 3.14159],
  ["en texte", "SENTINEL-14"],
  ["en texte numérique", "271828"],
  ["null", null],
];

describe("incompleteLegalFields", () => {
  it("ne signale rien pour une identité complète", () => {
    expect(incompleteLegalFields(validIdentity())).toEqual([]);
  });

  it("accepte les champs facultatifs absents ou remplis", () => {
    const identity = validIdentity() as unknown as Record<string, Identity>;
    Object.assign(identity.editor, { legalForm: "f", shareCapital: "c", vat: "v" });
    Object.assign(identity.contact, { phone: "p" });
    Object.assign(identity.retention, { loginHistoryMonths: 12 });
    expect(incompleteLegalFields(identity)).toEqual([]);
  });

  it.each(TEXT_PATHS.flatMap((path) => BAD_TEXTS.map(([label, value]) => [path, label, value])))(
    "signale %s %s",
    (path, _label, value) => {
      expect(incompleteLegalFields(withValue(path as string, value))).toEqual([path]);
    },
  );

  it.each([["absente", undefined] as [string, unknown], ...BAD_DURATIONS])(
    "signale une durée de sauvegarde %s",
    (_, value) => {
      expect(incompleteLegalFields(withValue("retention.backupDays", value))).toEqual([
        "retention.backupDays",
      ]);
    },
  );

  it.each(BAD_DURATIONS)("signale un loginHistoryMonths %s", (_, value) => {
    expect(incompleteLegalFields(withValue("retention.loginHistoryMonths", value))).toEqual([
      "retention.loginHistoryMonths",
    ]);
  });

  it.each([
    "editor.legalForm",
    "editor.shareCapital",
    "editor.registration",
    "editor.vat",
    "contact.phone",
  ])("signale le champ facultatif %s resté à compléter", (path) => {
    expect(incompleteLegalFields(withValue(path, "[À COMPLÉTER]"))).toEqual([path]);
  });

  it.each([
    ["absente", undefined],
    ["null", null],
    ["en texte", "SENTINEL"],
    ["objet vide", {}],
    ["liste", []],
  ])("liste tous les chemins obligatoires d'une identité %s", (_, identity) => {
    expect([...incompleteLegalFields(identity)].sort()).toEqual(
      expect.arrayContaining(REQUIRED_PATHS),
    );
  });
});

const INCOMPLETE = () => ({
  editor: { name: "SENTINEL [À COMPLÉTER]", address: "SENTINEL-address" },
  contact: { email: "" },
  publicationDirector: "SENTINEL-director",
  host: { name: "SENTINEL-host", address: "SENTINEL-hostaddress", contact: "SENTINEL-contact" },
  retention: { backupDays: -987654, loginHistoryMonths: "SENTINEL-months" },
});

const INCOMPLETE_PATHS = [
  "editor.name",
  "contact.email",
  "retention.backupDays",
  "retention.loginHistoryMonths",
];

let distDir: string;

beforeAll(() => {
  distDir = mkdtempSync(join(tmpdir(), "us437-"));
  writeFileSync(join(distDir, "index.html"), "<!doctype html><title>x</title>");
});

afterAll(() => rmSync(distDir, { recursive: true, force: true }));

const freePort = async (): Promise<number> => {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
};

const options = (port: number) => ({
  service: "portail-test",
  port,
  gatewayUrl: "http://127.0.0.1:1",
  distDir,
});

describe("startPortalServer - contrôle des informations légales", () => {
  let output: string[];
  let servers: Server[];

  beforeEach(() => {
    output = [];
    servers = [];
    const record = (...args: unknown[]) => {
      output.push(args.map(String).join(" "));
    };
    for (const method of ["log", "info", "warn", "error", "debug"] as const)
      vi.spyOn(console, method).mockImplementation(record);
    for (const stream of [process.stdout, process.stderr])
      vi.spyOn(stream, "write").mockImplementation(((chunk: unknown) => {
        record(chunk);
        return true;
      }) as never);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const server of servers) await new Promise((resolve) => server.close(resolve));
  });

  const start = async (legal?: { identity: unknown; enforce: boolean }) => {
    const port = await freePort();
    const server = startPortalServer({ ...options(port), ...(legal ? { legal } : {}) });
    servers.push(server);
    if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
    await new Promise((resolve) => setImmediate(resolve));
    return `http://127.0.0.1:${port}`;
  };

  const jsonLines = () =>
    output
      .flatMap((entry) => entry.split("\n"))
      .filter((line) => line.trim().startsWith("{"))
      .map((line) => JSON.parse(line) as Record<string, unknown>);

  const levelled = (level: RegExp) =>
    jsonLines().filter((line) => level.test(String(line.level ?? line.severity)));

  it("enforce vrai : exception, journal ERROR des chemins, rien n'écoute", async () => {
    const port = await freePort();
    let failure: Error | undefined;
    try {
      servers.push(
        startPortalServer({
          ...options(port),
          legal: { identity: INCOMPLETE(), enforce: true },
        }),
      );
    } catch (error) {
      failure = error as Error;
    }
    expect(failure).toBeInstanceOf(Error);
    await expect(fetch(`http://127.0.0.1:${port}/health`)).rejects.toThrow();
    const [line] = levelled(/^error$/i);
    for (const path of INCOMPLETE_PATHS) {
      expect(JSON.stringify(line)).toContain(path);
      expect(String(failure)).toContain(path);
    }
    const everything = `${output.join("\n")}\n${failure?.message}\n${failure?.stack}\n${JSON.stringify(failure)}`;
    expect(everything).not.toMatch(/SENTINEL|987654/);
  });

  it("enforce faux : avertissement des chemins sans valeurs, serveur démarré", async () => {
    const url = await start({ identity: INCOMPLETE(), enforce: false });
    expect((await fetch(`${url}/health`)).status).toBe(200);
    const [line] = levelled(/^warn(ing)?$/i);
    for (const path of INCOMPLETE_PATHS) expect(JSON.stringify(line)).toContain(path);
    expect(levelled(/^error$/i)).toHaveLength(0);
    expect(output.join("\n")).not.toMatch(/SENTINEL|987654/);
  });

  it.each([true, false])(
    "identité complète, enforce %s : démarrage sans alerte",
    async (enforce) => {
      const url = await start({ identity: validIdentity(), enforce });
      expect((await fetch(`${url}/health`)).status).toBe(200);
      expect(levelled(/^(warn|warning|error)$/i)).toHaveLength(0);
      expect(output.join("\n")).not.toMatch(/SENTINEL/);
    },
  );

  it("identity undefined avec enforce vrai refuse de démarrer", async () => {
    const port = await freePort();
    expect(() =>
      servers.push(
        startPortalServer({ ...options(port), legal: { identity: undefined, enforce: true } }),
      ),
    ).toThrow();
  });

  it("option legal absente : démarrage sans contrôle ni alerte", async () => {
    const url = await start();
    expect((await fetch(`${url}/health`)).status).toBe(200);
    expect(jsonLines()).toHaveLength(1);
    expect(levelled(/^(warn|warning|error)$/i)).toHaveLength(0);
    expect(output.join("\n")).not.toMatch(/legal|retention/i);
  });
});

describe("processus du portail construit", () => {
  it("sort en code 1 sans afficher de valeur quand un champ reste à compléter", async () => {
    const entry = pathToFileURL(join(process.cwd(), "dist", "server", "index.js")).href;
    const script = join(distDir, "server.mjs");
    writeFileSync(
      script,
      `import { startPortalServer } from ${JSON.stringify(entry)};
startPortalServer(${JSON.stringify({
        ...options(await freePort()),
        legal: { identity: INCOMPLETE(), enforce: true },
      })});
`,
    );
    const run = spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 15_000 });
    const output = `${run.stdout}${run.stderr}`;
    expect(run.status).toBe(1);
    for (const path of INCOMPLETE_PATHS) expect(output).toContain(path);
    expect(output).not.toMatch(/SENTINEL|987654/);
  });
});
