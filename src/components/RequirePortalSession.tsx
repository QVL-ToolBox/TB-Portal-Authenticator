import { RouteGuard } from "@canop/ui";
import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import type { Me } from "../api/authApi";
import { usePortalSessionGuard } from "../hooks/usePortalSessionGuard";
import type { PortalSession } from "../session/portalSessionTypes";

export interface RequirePortalSessionProps {
  session: PortalSession;
  hasAccess: (user: Me) => boolean;
  loadingLabel: string;
  errorLabel: string;
  renderForbidden: () => ReactNode;
  children?: ReactNode;
}

export function RequirePortalSession({
  session,
  hasAccess,
  loadingLabel,
  errorLabel,
  renderForbidden,
  children,
}: RequirePortalSessionProps) {
  const guard = usePortalSessionGuard(session, hasAccess);

  return (
    <RouteGuard<Me>
      {...guard}
      loadingLabel={loadingLabel}
      errorLabel={errorLabel}
      renderForbidden={renderForbidden}
      renderAuthorized={() => children ?? <Outlet />}
    />
  );
}
