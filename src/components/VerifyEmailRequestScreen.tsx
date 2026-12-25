import { Feedback, Form, InputEmail, Text, useTranslation } from "@canop/ui";
import { useResendVerification } from "../hooks/useResendVerification";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { AuthNav } from "./AuthNav";
import { AuthScreen } from "./AuthScreen";
import { ResendVerificationStatus } from "./ResendVerificationStatus";

export interface VerifyEmailRequestScreenProps {
  linkRejected: boolean;
}

export function VerifyEmailRequestScreen({ linkRejected }: VerifyEmailRequestScreenProps) {
  const { t } = useTranslation();
  const { email, changeEmail, sent, error, loading, resend } = useResendVerification();

  return (
    <AuthScreen
      title={t("auth.verify.request.title")}
      focusOnMount={linkRejected}
      footer={<AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.link.login") }]} />}
    >
      {linkRejected && <Feedback severity="error">{t("auth.verify.linkRejected")}</Feedback>}
      <Text>{t("auth.verify.request.message")}</Text>
      <Form onSubmit={resend} submitLabel={t("auth.verify.request.submit")} loading={loading}>
        <InputEmail label={t("auth.field.email")} value={email} onChange={changeEmail} required />
        <ResendVerificationStatus sent={sent} error={error} />
      </Form>
    </AuthScreen>
  );
}
