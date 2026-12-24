import { CanopApiError, type CanopTranslateVars } from "@canop/ui";
import { loginRedirectPath } from "../redirect/loginRedirectPath";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

const UNAUTHORIZED_STATUS = 401;
const NOT_FOUND_STATUS = 404;
const TOO_MANY_REQUESTS_STATUS = 429;
const FIRST_SERVER_ERROR_STATUS = 500;
const SECONDS_PER_MINUTE = 60;

export interface AccountFailure {
  messageKey: string;
  vars?: CanopTranslateVars;
  link?: { to: string; labelKey: string };
}

export interface AccountFallbackKeys {
  refused: string;
  unanswered: string;
}

const FAILURES_BY_CODE: ReadonlyMap<string, AccountFailure> = new Map<string, AccountFailure>([
  [
    "invalid_password",
    {
      messageKey: "auth.account.error.invalidPassword",
      link: { to: AUTH_PORTAL_PATHS.forgotPassword, labelKey: "auth.link.forgot" },
    },
  ],
  ["account_pending", { messageKey: "auth.account.error.pending" }],
  ["account_disabled", { messageKey: "auth.login.accountDisabled" }],
  ["last_admin", { messageKey: "auth.account.error.lastAdmin" }],
  ["erasure_incomplete", { messageKey: "auth.account.error.erasureIncomplete" }],
]);

function tooManyAttempts(retryAfterSeconds: number | undefined): AccountFailure {
  if (retryAfterSeconds === undefined) return { messageKey: "auth.account.error.tooManyAttempts" };
  return {
    messageKey: "auth.account.error.tooManyAttemptsFor",
    vars: { minutes: Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE)) },
  };
}

export function accountFailure(err: unknown, fallbackKeys: AccountFallbackKeys): AccountFailure {
  if (!(err instanceof CanopApiError)) return { messageKey: fallbackKeys.unanswered };
  const known = err.code ? FAILURES_BY_CODE.get(err.code) : undefined;
  if (known) return known;
  switch (err.status) {
    case UNAUTHORIZED_STATUS:
      return {
        messageKey: "auth.account.error.sessionLost",
        link: { to: loginRedirectPath(), labelKey: "auth.account.error.signInAgain" },
      };
    case NOT_FOUND_STATUS:
      return { messageKey: "auth.account.error.unavailable" };
    case TOO_MANY_REQUESTS_STATUS:
      return tooManyAttempts(err.retryAfterSeconds);
    default:
      return {
        messageKey:
          err.status >= FIRST_SERVER_ERROR_STATUS ? fallbackKeys.unanswered : fallbackKeys.refused,
      };
  }
}
