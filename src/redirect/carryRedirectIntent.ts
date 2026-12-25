import { REDIRECT_INTENT_PARAM } from "@canop/ui";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { COOKIE_REDIRECT_INTENT } from "./resolvePostLoginTarget";

const PATHS_OPENED_FROM_EMAIL: readonly string[] = [
  AUTH_PORTAL_PATHS.resetPassword,
  AUTH_PORTAL_PATHS.verifyEmail,
];

const PATHS_LEADING_TO_LOGIN: readonly string[] = [
  AUTH_PORTAL_PATHS.login,
  AUTH_PORTAL_PATHS.register,
  AUTH_PORTAL_PATHS.forgotPassword,
  AUTH_PORTAL_PATHS.pending,
];

export interface CurrentLocation {
  pathname: string;
  search: string;
}

function currentIntent({ pathname, search }: CurrentLocation): string | null {
  const intent = new URLSearchParams(search).get(REDIRECT_INTENT_PARAM);
  if (intent) return intent;
  return PATHS_OPENED_FROM_EMAIL.includes(pathname) ? COOKIE_REDIRECT_INTENT : null;
}

export function carryRedirectIntent(path: string, location: CurrentLocation): string {
  if (!PATHS_LEADING_TO_LOGIN.includes(path)) return path;
  const intent = currentIntent(location);
  if (intent === null) return path;
  return `${path}?${new URLSearchParams({ [REDIRECT_INTENT_PARAM]: intent }).toString()}`;
}
