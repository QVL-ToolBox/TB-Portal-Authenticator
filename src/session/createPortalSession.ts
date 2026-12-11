import { buildCguUrl } from "@canop/ui";
import { refreshPathOf, withBasePath, withErrorHook, type ApiRequest } from "../api/apiRequest";
import { authApiFrom, type AuthApi } from "../api/authApi";
import { registerAutomaticLoginRedirect } from "./automaticLoginRedirect";
import { isSessionLostError } from "./isSessionLostError";
import { onceUntilBackNavigation } from "./onceUntilBackNavigation";
import type { PortalSession, PortalSessionConfig } from "./portalSessionTypes";
import { resolvePortalSessionConfig } from "./resolvePortalSessionConfig";

const AUTH_API_SEGMENT = "/auth";

function authApiUnder(request: ApiRequest): AuthApi {
  return authApiFrom(withBasePath(request, AUTH_API_SEGMENT));
}

async function logoutThenLogin(
  callLogout: () => Promise<unknown>,
  redirectToLogin: () => void,
): Promise<void> {
  try {
    await callLogout();
  } finally {
    redirectToLogin();
  }
}

export function createPortalSession(config: PortalSessionConfig): PortalSession {
  const { login, apiRoot, launchLogin, identityCarrier } = resolvePortalSessionConfig(config);
  const redirectToLogin = () => launchLogin(login);
  const redirectOnSessionLost = onceUntilBackNavigation(redirectToLogin);

  const carriedRequest = identityCarrier({
    basePath: apiRoot,
    refreshPath: refreshPathOf(`${apiRoot}${AUTH_API_SEGMENT}`),
  });
  const request = withErrorHook(carriedRequest, (error) => {
    if (isSessionLostError(error)) redirectOnSessionLost();
  });
  const { getMe } = authApiUnder(request);
  const { logout } = authApiUnder(carriedRequest);

  const session: PortalSession = {
    request,
    me: getMe,
    logout: () => logoutThenLogin(logout, redirectToLogin),
    redirectToLogin,
    cguUrl: (legalNoticeAnchor) =>
      buildCguUrl({ authPortalUrl: login.authPortalUrl, legalNoticeAnchor }),
  };
  registerAutomaticLoginRedirect(session, redirectOnSessionLost);
  return session;
}
