import { Feedback, Spinner, useTranslation } from "@canop/ui";
import { AuthNav } from "../components/AuthNav";
import { AuthPageContent } from "../components/AuthPageContent";
import { EmailVerificationScreen } from "../components/EmailVerificationScreen";
import { RegisterForm } from "../components/RegisterForm";
import { useRegisterPage } from "../hooks/useRegisterPage";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

const REGISTER_FORM_MIN_HEIGHT = "38rem";

export function RegisterPage() {
  const { t } = useTranslation();
  const { registrationEnabled, emailToVerify, showEmailVerification } = useRegisterPage();

  if (emailToVerify !== null) {
    return (
      <EmailVerificationScreen
        title={t("auth.register.verifyEmail.title")}
        message={t("auth.register.verifyEmail.message")}
        email={emailToVerify}
        footer={<AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.link.login") }]} />}
      />
    );
  }

  return (
    <AuthPageContent
      title={t("auth.register.title")}
      footer={
        <AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.link.haveAccount") }]} />
      }
    >
      {registrationEnabled === null ? (
        <div style={{ width: "100%", minHeight: REGISTER_FORM_MIN_HEIGHT }}>
          <Spinner ariaLabel={t("auth.loading")} />
        </div>
      ) : registrationEnabled ? (
        <RegisterForm onEmailVerificationRequired={showEmailVerification} />
      ) : (
        <Feedback severity="info">{t("auth.register.disabled")}</Feedback>
      )}
    </AuthPageContent>
  );
}
