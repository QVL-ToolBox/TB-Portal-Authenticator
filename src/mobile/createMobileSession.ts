import { authorizeInBrowser } from "./authorizeInBrowser";
import { clientError, MobileAuthError, type MobileApiErrorCode } from "./MobileAuthError";
import { readResponse, send } from "./mobileHttp";
import { createMobileSessionStore } from "./mobileSessionStore";
import type { MobileSession, MobileSessionConfig, OAuthTokenResponse } from "./mobileTypes";
import { createMutationQueue } from "./mutationQueue";
import { deleteMyDevice, exchangeCode, refreshTokens, revoke } from "./oauthApi";
import { resolveMobileSessionConfig } from "./resolveMobileSessionConfig";
import { singleFlight } from "./singleFlight";

const UNAUTHORIZED_STATUS = 401;
const INVALID_GRANT: MobileApiErrorCode = "invalid_grant";

type Outcome = { failed: false } | { failed: true; error: unknown };

interface RefreshCredentials {
  refreshToken: string;
  deviceSecret: string;
}

function isInvalidGrant(error: unknown): boolean {
  return error instanceof MobileAuthError && error.code === INVALID_GRANT;
}

function notLoggedIn(): MobileAuthError {
  return clientError("not_logged_in", "Aucune session mobile : appeler login()");
}

function loginSuperseded(): MobileAuthError {
  return clientError("login_superseded", "Connexion abandonnée : déconnexion entre-temps");
}

interface WrittenTokens {
  generation: number;
  replacedRefreshToken: string | null;
}

interface KeepMode {
  replacesSession: boolean;
  superseded: () => MobileAuthError;
}

const LOGIN_MODE: KeepMode = { replacesSession: true, superseded: loginSuperseded };
const REFRESH_MODE: KeepMode = { replacesSession: false, superseded: notLoggedIn };

function withBearer(init: RequestInit, accessToken: string): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  return { ...init, headers };
}

function assertRelativePath(path: string): void {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\")
  ) {
    throw clientError("invalid_path", "Le chemin de request() doit commencer par un seul /");
  }
}

async function outcomeOf(operation: Promise<unknown>): Promise<Outcome> {
  try {
    await operation;
    return { failed: false };
  } catch (error) {
    return { failed: true, error };
  }
}

async function ignoreFailure(operation: Promise<unknown>): Promise<void> {
  await operation.catch(() => undefined);
}

function logoutFailure(revoking: Outcome, clearing: Outcome): unknown {
  if (clearing.failed && revoking.failed) {
    return clientError("storage_error", "Effacement local et révocation en échec", {
      cause: revoking.error,
    });
  }
  if (clearing.failed) return clearing.error;
  return revoking.failed ? revoking.error : undefined;
}

export function createMobileSession(config: MobileSessionConfig): MobileSession {
  const resolved = resolveMobileSessionConfig(config);
  const storage = createMobileSessionStore(resolved.store, resolved.clientId);
  const enqueue = createMutationQueue();
  let accessToken: string | undefined;
  let currentDeviceId: string | undefined;
  let sessionGeneration = 0;

  function revokeQuietly(refreshToken: string): Promise<void> {
    return ignoreFailure(revoke(resolved, refreshToken));
  }

  async function storeTokens(
    tokens: OAuthTokenResponse,
    replacesSession: boolean,
  ): Promise<string | null> {
    try {
      const replacedRefreshToken = replacesSession ? await storage.readRefreshToken() : null;
      if (tokens.device_secret !== undefined) await storage.saveDeviceSecret(tokens.device_secret);
      await storage.saveRefreshToken(tokens.refresh_token);
      return replacedRefreshToken;
    } catch (error) {
      accessToken = undefined;
      await ignoreFailure(storage.forgetRefreshToken());
      throw error;
    }
  }

  async function writeTokens(
    tokens: OAuthTokenResponse,
    generation: number,
    replacesSession: boolean,
  ): Promise<WrittenTokens | undefined> {
    if (sessionGeneration !== generation) return undefined;
    const replacedRefreshToken = await storeTokens(tokens, replacesSession);
    if (!replacesSession || sessionGeneration !== generation) {
      return { generation, replacedRefreshToken };
    }
    sessionGeneration += 1;
    refresh.forget();
    return { generation: sessionGeneration, replacedRefreshToken };
  }

  function revokeReplaced(written: WrittenTokens, tokens: OAuthTokenResponse): void {
    const replaced = written.replacedRefreshToken;
    if (replaced !== null && replaced !== tokens.refresh_token) void revokeQuietly(replaced);
  }

  async function keepTokens(
    tokens: OAuthTokenResponse,
    generation: number,
    mode: KeepMode,
  ): Promise<string> {
    let written: WrittenTokens | undefined;
    try {
      written = await enqueue(() => writeTokens(tokens, generation, mode.replacesSession));
    } catch (error) {
      await revokeQuietly(tokens.refresh_token);
      throw error;
    }
    if (written === undefined) {
      await revokeQuietly(tokens.refresh_token);
      throw mode.superseded();
    }
    revokeReplaced(written, tokens);
    if (sessionGeneration !== written.generation) throw mode.superseded();
    currentDeviceId = tokens.device_id;
    accessToken = tokens.access_token;
    return tokens.access_token;
  }

  async function readCredentials(): Promise<RefreshCredentials | undefined> {
    const refreshToken = await storage.readRefreshToken();
    const deviceSecret = await storage.readDeviceSecret();
    if (refreshToken === null) return undefined;
    if (deviceSecret !== null) return { refreshToken, deviceSecret };
    await storage.forgetRefreshToken();
    return undefined;
  }

  async function forgetRefreshTokenOf(generation: number): Promise<void> {
    if (sessionGeneration !== generation) return;
    accessToken = undefined;
    await storage.forgetRefreshToken();
  }

  async function refreshNow(): Promise<string> {
    const generation = sessionGeneration;
    const credentials = await enqueue(readCredentials);
    if (credentials === undefined || sessionGeneration !== generation) throw notLoggedIn();
    let tokens: OAuthTokenResponse;
    try {
      tokens = await refreshTokens(resolved, credentials.refreshToken, credentials.deviceSecret);
    } catch (error) {
      if (isInvalidGrant(error)) {
        await ignoreFailure(enqueue(() => forgetRefreshTokenOf(generation)));
      }
      throw error;
    }
    return keepTokens(tokens, generation, REFRESH_MODE);
  }

  async function loginNow(): Promise<void> {
    const generation = sessionGeneration;
    const grant = await authorizeInBrowser(resolved);
    if (sessionGeneration !== generation) throw loginSuperseded();
    const deviceSecret = await enqueue(() => storage.readDeviceSecret());
    if (sessionGeneration !== generation) throw loginSuperseded();
    const tokens = await exchangeCode(resolved, grant, deviceSecret);
    await keepTokens(tokens, generation, LOGIN_MODE);
  }

  const refresh = singleFlight(refreshNow);
  const login = singleFlight(loginNow);

  function supersedeSession(): void {
    sessionGeneration += 1;
    accessToken = undefined;
    refresh.forget();
    login.forget();
  }

  function renewedAfter(rejectedToken: string): Promise<string> {
    return accessToken !== undefined && accessToken !== rejectedToken
      ? Promise.resolve(accessToken)
      : refresh();
  }

  async function authorizedSend(url: string, init: RequestInit): Promise<Response> {
    const token = accessToken ?? (await refresh());
    const response = await send(resolved.fetch, url, withBearer(init, token));
    if (response.status !== UNAUTHORIZED_STATUS) return response;
    return send(resolved.fetch, url, withBearer(init, await renewedAfter(token)));
  }

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    assertRelativePath(path);
    const response = await authorizedSend(`${resolved.apiRoot}${path}`, init ?? {});
    return (await readResponse(response)) as T;
  }

  async function logout(): Promise<void> {
    supersedeSession();
    const reading = enqueue(() => storage.readRefreshToken());
    const clearing = outcomeOf(enqueue(() => storage.forgetRefreshToken()));
    const revoking = outcomeOf(
      reading.then((refreshToken) =>
        refreshToken === null ? undefined : revoke(resolved, refreshToken),
      ),
    );
    const failure = logoutFailure(await revoking, await clearing);
    if (failure !== undefined) throw failure;
  }

  function isLoggedIn(): Promise<boolean> {
    return enqueue(async () => (await storage.readRefreshToken()) !== null);
  }

  async function revokeDevice(deviceId: string): Promise<void> {
    await deleteMyDevice(authorizedSend, resolved.authRoot, deviceId);
    if (deviceId !== currentDeviceId) return;
    supersedeSession();
    currentDeviceId = undefined;
    await enqueue(() => storage.forgetDevice());
  }

  return { login: () => login(), request, logout, isLoggedIn, revokeDevice };
}
