import { LEGAL_NOTICE_ANCHOR, useTranslation } from "@canop/ui";
import { Navigate, useLocation } from "react-router-dom";
import { CguTerms } from "../components/CguTerms";
import { LegalPage } from "../components/LegalPage";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

export function CguPage() {
  const { t } = useTranslation();
  const { hash } = useLocation();

  if (hash === `#${LEGAL_NOTICE_ANCHOR}`) {
    return <Navigate to={AUTH_PORTAL_PATHS.legalNotice} replace />;
  }

  return (
    <LegalPage title={t("auth.cgu.title")}>
      <CguTerms />
    </LegalPage>
  );
}
