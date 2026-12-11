import type { UseRouteGuardParams } from "@canop/ui";
import type { Me } from "../api/authApi";
import { isSessionLostError } from "../session/isSessionLostError";
import type { PortalSession } from "../session/portalSessionTypes";

export function usePortalSessionGuard(
  session: PortalSession,
  hasAccess: (user: Me) => boolean,
): UseRouteGuardParams<Me> {
  return {
    fetchUser: session.me,
    hasAccess,
    isUnauthorizedError: isSessionLostError,
    onUnauthorized: session.redirectToLogin,
  };
}
