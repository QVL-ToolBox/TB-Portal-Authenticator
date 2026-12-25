import { CanopApiError } from "@canop/ui";

const UNAUTHORIZED_STATUS = 401;
const TOO_MANY_REQUESTS_STATUS = 429;

const ACCOUNT_PENDING_CODE = "account_pending";
const EMAIL_NOT_VERIFIED_CODE = "email_not_verified";
const TERMS_UPDATE_REQUIRED_CODE = "terms_update_required";
const TERMS_VERSION_MISMATCH_CODE = "terms_version_mismatch";

const LOGIN_ERROR_KEYS: Readonly<Record<string, string>> = {
  account_disabled: "auth.login.accountDisabled",
  device_not_allowed: "auth.login.deviceNotAllowed",
};

const DEFAULT_LOGIN_ERROR_KEY = "auth.login.error";

export type LoginFailure =
  | { kind: "accountPending" }
  | { kind: "emailNotVerified" }
  | { kind: "termsUpdateRequired" }
  | { kind: "termsNotSaved"; errorKey: string }
  | { kind: "loginRejected"; errorKey: string };

function loginErrorKey(code: string | undefined): string {
  return (code && LOGIN_ERROR_KEYS[code]) || DEFAULT_LOGIN_ERROR_KEY;
}

function termsErrorKey(status: number | undefined, code: string | undefined): string {
  if (code === TERMS_VERSION_MISMATCH_CODE || code === TERMS_UPDATE_REQUIRED_CODE) {
    return "auth.login.terms.versionMismatch";
  }
  return status === TOO_MANY_REQUESTS_STATUS
    ? "auth.login.terms.tooManyAttempts"
    : "auth.login.terms.error";
}

function isAccessRefused(status: number | undefined, code: string | undefined): boolean {
  return status === UNAUTHORIZED_STATUS || (code !== undefined && code in LOGIN_ERROR_KEYS);
}

export function loginFailure(err: unknown, acceptingTerms: boolean): LoginFailure {
  const apiError = err instanceof CanopApiError ? err : undefined;
  const status = apiError?.status;
  const code = apiError?.code;
  if (code === ACCOUNT_PENDING_CODE) return { kind: "accountPending" };
  if (code === EMAIL_NOT_VERIFIED_CODE) return { kind: "emailNotVerified" };
  if (acceptingTerms && !isAccessRefused(status, code)) {
    return { kind: "termsNotSaved", errorKey: termsErrorKey(status, code) };
  }
  if (code === TERMS_UPDATE_REQUIRED_CODE) return { kind: "termsUpdateRequired" };
  return { kind: "loginRejected", errorKey: loginErrorKey(code) };
}
