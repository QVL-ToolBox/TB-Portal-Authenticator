import { Button, Feedback, Text, useTranslation } from "@canop/ui";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { AuthNav } from "./AuthNav";
import { AuthScreen } from "./AuthScreen";

export interface VerifyEmailConfirmScreenProps {
  error: string | null;
  loading: boolean;
  onVerify: () => void;
}

export function VerifyEmailConfirmScreen({
  error,
  loading,
  onVerify,
}: VerifyEmailConfirmScreenProps) {
  const { t } = useTranslation();

  return (
    <AuthScreen
      title={t("auth.verify.title")}
      focusOnMount={false}
      footer={<AuthNav links={[{ to: AUTH_PORTAL_PATHS.login, label: t("auth.link.login") }]} />}
    >
      <Text>{t("auth.verify.message")}</Text>
      <Text variant="body-sm" tone="muted">
        {t("auth.verify.notYourAccount")}
      </Text>
      {error && <Feedback severity="error">{error}</Feedback>}
      <Button fullWidth loading={loading} onClick={onVerify}>
        {t("auth.verify.submit")}
      </Button>
    </AuthScreen>
  );
}
