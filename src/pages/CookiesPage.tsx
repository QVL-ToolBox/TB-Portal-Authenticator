import { Navigate } from "react-router-dom";
import { ConfiguredLegalPage } from "../components/ConfiguredLegalPage";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

export function CookiesPage() {
  const { legal } = useAuthPortal().config;
  if (!legal) return <Navigate to={AUTH_PORTAL_PATHS.login} replace />;
  return <ConfiguredLegalPage page="cookies" legal={legal} />;
}
