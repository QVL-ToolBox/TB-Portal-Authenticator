import { Feedback, useTranslation } from "@canop/ui";
import { Navigate, useLocation } from "react-router-dom";
import { AuthNav } from "../components/AuthNav";
import { AuthScreen } from "../components/AuthScreen";
import { ServiceList } from "../components/ServiceList";
import { readAccountDeletedState } from "../hooks/accountDeletedState";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

export function AccountDeletedPage() {
  const { t } = useTranslation();
  const deletion = readAccountDeletedState(useLocation().state);

  if (!deletion) return <Navigate to={AUTH_PORTAL_PATHS.login} replace />;

  return (
    <AuthScreen
      title={t("auth.account.deleted.title")}
      focusOnMount
      footer={<AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.link.login") }]} />}
    >
      <Feedback severity="success">{t("auth.account.deleted.message")}</Feedback>
      <ServiceList
        intro={t("auth.account.deleted.uncoveredServices")}
        services={deletion.uncoveredServices}
      />
    </AuthScreen>
  );
}
