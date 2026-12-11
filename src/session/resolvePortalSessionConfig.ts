import { invalidAuthPortalConfig } from "../config/AuthPortalConfigError";
import {
  assertOptionalApiBasePath,
  assertOptionalFunction,
  assertOptionalObject,
  assertRequiredName,
} from "../config/configAssertions";
import {
  resolveRedirectCookie,
  type ResolvedRedirectCookie,
} from "../config/resolveAuthPortalRedirect";
import { resolveAuthPortalUrl } from "../config/resolveAuthPortalUrl";
import { cookieIdentityCarrier } from "./cookieIdentityCarrier";
import { cookieLoginLauncher } from "./cookieLoginLauncher";
import {
  DEFAULT_PORTAL_API_ROOT,
  type PortalIdentityCarrier,
  type PortalLoginLauncher,
  type PortalLoginOptions,
  type PortalSessionConfig,
  type PortalSessionRedirectConfig,
} from "./portalSessionTypes";

export interface ResolvedPortalSessionConfig {
  login: PortalLoginOptions;
  apiRoot: string;
  launchLogin: PortalLoginLauncher;
  identityCarrier: PortalIdentityCarrier;
}

function assertPortalSessionConfig(
  config: PortalSessionConfig | null | undefined,
): asserts config is PortalSessionConfig {
  if (config === null || typeof config !== "object") {
    invalidAuthPortalConfig("la config est requise");
  }
  assertRequiredName(config.authPortalUrl, "authPortalUrl");
  assertOptionalApiBasePath(config.apiRoot, "apiRoot");
  assertOptionalObject(config.redirect, "redirect");
  assertOptionalFunction(config.launchLogin, "launchLogin");
  assertOptionalFunction(config.identityCarrier, "identityCarrier");
}

function withoutBlankDomain(cookieDomain: string | undefined): string | undefined {
  return typeof cookieDomain === "string" && cookieDomain.trim() === "" ? undefined : cookieDomain;
}

function resolveSessionRedirectCookie(
  redirect: PortalSessionRedirectConfig = {},
): ResolvedRedirectCookie {
  return resolveRedirectCookie({
    cookieName: redirect.cookieName,
    cookieDomain: withoutBlankDomain(redirect.cookieDomain),
  });
}

function resolveApiRoot(apiRoot: string): string {
  return apiRoot.replace(/\/+$/, "");
}

export function resolvePortalSessionConfig(
  config: PortalSessionConfig,
): ResolvedPortalSessionConfig {
  assertPortalSessionConfig(config);
  return {
    login: {
      authPortalUrl: resolveAuthPortalUrl(config.authPortalUrl),
      ...resolveSessionRedirectCookie(config.redirect),
    },
    apiRoot: resolveApiRoot(config.apiRoot ?? DEFAULT_PORTAL_API_ROOT),
    launchLogin: config.launchLogin ?? cookieLoginLauncher,
    identityCarrier: config.identityCarrier ?? cookieIdentityCarrier,
  };
}
