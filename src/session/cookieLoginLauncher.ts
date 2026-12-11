import { buildLoginUrl, navigateTo } from "@canop/ui";
import type { PortalLoginOptions } from "./portalSessionTypes";

export function cookieLoginLauncher({
  authPortalUrl,
  cookieName,
  cookieDomain,
}: PortalLoginOptions): void {
  const loginUrl = buildLoginUrl({
    authPortalUrl,
    redirectCookieName: cookieName,
    redirectCookieDomain: cookieDomain,
  });
  navigateTo(loginUrl);
}
