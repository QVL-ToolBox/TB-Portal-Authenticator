export type JsonObject = { [key: string]: unknown };

export interface TokenResponse {
  access_token: string;
  token_type: string;
  refresh_token: string;
  device_id: string;
  device_secret?: string;
}

export interface TokenRequest {
  grant_type?: string;
  code?: string;
  code_verifier?: string;
  refresh_token?: string;
  device_secret?: string;
}

export interface MeResponse {
  email: string;
  devices: { id: string }[];
}

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: JsonObject, key: string): string | undefined {
  const field = value[key];
  return typeof field === "string" ? field : undefined;
}

export function readTokenResponse(value: unknown): TokenResponse | undefined {
  if (!isJsonObject(value)) return undefined;
  const accessToken = text(value, "access_token");
  const tokenType = text(value, "token_type");
  const refreshToken = text(value, "refresh_token");
  const deviceId = text(value, "device_id");
  if (!accessToken || !tokenType || !refreshToken || !deviceId) return undefined;
  return {
    access_token: accessToken,
    token_type: tokenType,
    refresh_token: refreshToken,
    device_id: deviceId,
    device_secret: text(value, "device_secret"),
  };
}

export function readTokenRequest(value: unknown): TokenRequest {
  if (!isJsonObject(value)) return {};
  return {
    grant_type: text(value, "grant_type"),
    code: text(value, "code"),
    code_verifier: text(value, "code_verifier"),
    refresh_token: text(value, "refresh_token"),
    device_secret: text(value, "device_secret"),
  };
}

export function readMe(value: unknown): MeResponse | undefined {
  if (!isJsonObject(value)) return undefined;
  const email = text(value, "email");
  const devices = value.devices;
  if (email === undefined || !Array.isArray(devices)) return undefined;
  const ids = devices.map((device: unknown) =>
    isJsonObject(device) ? text(device, "id") : undefined,
  );
  if (ids.some((id) => id === undefined)) return undefined;
  return { email, devices: ids.map((id) => ({ id: id ?? "" })) };
}
