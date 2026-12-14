import { clientError } from "./MobileAuthError";
import { JSON_HEADERS, readResponse, send } from "./mobileHttp";
import type { AuthorizationGrant, OAuthTokenResponse } from "./mobileTypes";
import { PKCE_CHALLENGE_METHOD } from "./pkce";
import { encodeQuery } from "./queryString";
import type { ResolvedMobileSessionConfig } from "./resolveMobileSessionConfig";

interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
}

type OAuthApiConfig = Pick<
  ResolvedMobileSessionConfig,
  "authRoot" | "clientId" | "redirectUri" | "fetch"
>;

type AuthorizedSend = (url: string, init: RequestInit) => Promise<Response>;

type JsonPayload = Readonly<Record<string, string>>;

export function authorizeUrl(authRoot: string, request: AuthorizeRequest): string {
  const query = encodeQuery({
    client_id: request.clientId,
    redirect_uri: request.redirectUri,
    response_type: "code",
    code_challenge: request.codeChallenge,
    code_challenge_method: PKCE_CHALLENGE_METHOD,
    state: request.state,
  });
  return `${authRoot}/oauth/authorize?${query}`;
}

function isFilledString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function isTokenResponse(body: unknown): body is OAuthTokenResponse {
  if (typeof body !== "object" || body === null) return false;
  const deviceSecret: unknown = Reflect.get(body, "device_secret");
  const expiresIn: unknown = Reflect.get(body, "expires_in");
  return (
    isFilledString(Reflect.get(body, "access_token")) &&
    Reflect.get(body, "token_type") === "Bearer" &&
    typeof expiresIn === "number" &&
    isFilledString(Reflect.get(body, "refresh_token")) &&
    isFilledString(Reflect.get(body, "device_id")) &&
    (deviceSecret === undefined || isFilledString(deviceSecret))
  );
}

async function postToAuth(
  config: OAuthApiConfig,
  path: string,
  payload: JsonPayload,
): Promise<unknown> {
  const response = await send(config.fetch, `${config.authRoot}${path}`, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(payload),
  });
  return readResponse(response);
}

async function requestTokens(
  config: OAuthApiConfig,
  payload: JsonPayload,
): Promise<OAuthTokenResponse> {
  const body = await postToAuth(config, "/oauth/token", payload);
  if (!isTokenResponse(body)) {
    throw clientError("invalid_response", "Réponse de jetons incomplète");
  }
  return body;
}

function withDeviceSecret(payload: JsonPayload, deviceSecret: string | null): JsonPayload {
  return deviceSecret === null ? payload : { ...payload, device_secret: deviceSecret };
}

export function exchangeCode(
  config: OAuthApiConfig,
  grant: AuthorizationGrant,
  deviceSecret: string | null,
): Promise<OAuthTokenResponse> {
  const payload = {
    grant_type: "authorization_code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    code: grant.code,
    code_verifier: grant.codeVerifier,
  };
  return requestTokens(config, withDeviceSecret(payload, deviceSecret));
}

export function refreshTokens(
  config: OAuthApiConfig,
  refreshToken: string,
  deviceSecret: string,
): Promise<OAuthTokenResponse> {
  return requestTokens(config, {
    grant_type: "refresh_token",
    client_id: config.clientId,
    refresh_token: refreshToken,
    device_secret: deviceSecret,
  });
}

export async function revoke(config: OAuthApiConfig, refreshToken: string): Promise<void> {
  await postToAuth(config, "/oauth/revoke", {
    client_id: config.clientId,
    refresh_token: refreshToken,
  });
}

export async function deleteMyDevice(
  authorizedSend: AuthorizedSend,
  authRoot: string,
  deviceId: string,
): Promise<void> {
  const url = `${authRoot}/me/devices/${encodeURIComponent(deviceId)}`;
  await readResponse(await authorizedSend(url, { method: "DELETE" }));
}
