import { buildCguUrl } from "@canop/ui";
import { refreshPathOf, withBasePath, withErrorHook } from "../api/apiRequest";
import { authApiFrom, type AuthApi } from "../api/authApi";
import { isSessionLostError } from "./isSessionLostError";
import { onceUntilBackNavigation } from "./onceUntilBackNavigation";
import type { PortalSession, PortalSessionConfig } from "./portalSessionTypes";
import { resolvePortalSessionConfig } from "./resolvePortalSessionConfig";

const AUTH_API_SEGMENT = "/auth";

async function logoutThenLogin(authApi: AuthApi, redirectToLogin: () => void): Promise<void> {
  try {
    await authApi.logout();
  } finally {
    redirectToLogin();
  }
}

export function createPortalSession(config: PortalSessionConfig): PortalSession {
  const { login, apiRoot, launchLogin, identityCarrier } = resolvePortalSessionConfig(config);
  const redirectToLogin = onceUntilBackNavigation(() => launchLogin(login));

  const carriedRequest = identityCarrier({
    basePath: apiRoot,
    refreshPath: refreshPathOf(`${apiRoot}${AUTH_API_SEGMENT}`),
  });
  const request = withErrorHook(carriedRequest, (error) => {
    if (isSessionLostError(error)) redirectToLogin();
  });
  const authApi = authApiFrom(withBasePath(request, AUTH_API_SEGMENT));

  return {
    request,
    me: authApi.getMe,
    logout: () => logoutThenLogin(authApi, redirectToLogin),
    redirectToLogin,
    cguUrl: (legalNoticeAnchor) =>
      buildCguUrl({ authPortalUrl: login.authPortalUrl, legalNoticeAnchor }),
  };
}
