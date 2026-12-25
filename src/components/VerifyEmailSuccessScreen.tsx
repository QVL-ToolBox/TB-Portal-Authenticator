import { Feedback, useTranslation } from "@canop/ui";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { AuthNav } from "./AuthNav";
import { AuthScreen } from "./AuthScreen";

export function VerifyEmailSuccessScreen() {
  const { t } = useTranslation();

  return (
    <AuthScreen
      title={t("auth.verify.success.title")}
      focusOnMount
      footer={<AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.login.submit") }]} />}
    >
      <Feedback severity="success">{t("auth.verify.success.message")}</Feedback>
    </AuthScreen>
  );
}
