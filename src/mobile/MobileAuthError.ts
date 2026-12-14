export const AUTHORIZATION_ERROR_CODES = [
  "access_denied",
  "invalid_request",
  "unsupported_response_type",
] as const;

export type AuthorizationErrorCode = (typeof AUTHORIZATION_ERROR_CODES)[number];

export type MobileClientErrorCode =
  | "invalid_config"
  | "crypto_unavailable"
  | "invalid_crypto_output"
  | "redirect_mismatch"
  | "state_mismatch"
  | "invalid_callback"
  | "browser_cancelled"
  | "login_superseded"
  | "storage_error"
  | "network_error"
  | "invalid_response"
  | "not_logged_in"
  | "invalid_path"
  | AuthorizationErrorCode;

export type MobileApiErrorCode =
  | "invalid_request"
  | "invalid_client"
  | "invalid_grant"
  | "unsupported_grant_type"
  | "device_not_allowed"
  | "too_many_requests"
  | "unauthorized"
  | "not_found";

const CLIENT_SIDE_STATUS = 0;

export class MobileAuthError extends Error {
  override name = "MobileAuthError";
  readonly status: number;
  readonly code: string | undefined;

  constructor(
    status: number,
    code: string | undefined,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.status = status;
    this.code = code;
  }
}

export function clientError(
  code: MobileClientErrorCode,
  message: string,
  options?: { cause?: unknown },
): MobileAuthError {
  return new MobileAuthError(CLIENT_SIDE_STATUS, code, message, options);
}

function stringField(body: unknown, field: string): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const value: unknown = Reflect.get(body, field);
  return typeof value === "string" ? value : undefined;
}

export function apiError(status: number, body: unknown): MobileAuthError {
  return new MobileAuthError(
    status,
    stringField(body, "error"),
    stringField(body, "message") ?? `Réponse HTTP ${status} de l'API d'authentification`,
  );
}
