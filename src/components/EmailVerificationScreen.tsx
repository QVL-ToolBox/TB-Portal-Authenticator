import { Button, Feedback, Text, useTranslation } from "@canop/ui";
import type { ReactNode } from "react";
import { useResendVerification } from "../hooks/useResendVerification";
import { AuthScreen } from "./AuthScreen";
import { ResendVerificationStatus } from "./ResendVerificationStatus";

export interface EmailVerificationScreenProps {
  title: string;
  message: string;
  email: string;
  footer: ReactNode;
}

export function EmailVerificationScreen({
  title,
  message,
  email,
  footer,
}: EmailVerificationScreenProps) {
  const { t } = useTranslation();
  const { sent, error, loading, resend } = useResendVerification(email);

  return (
    <AuthScreen title={title} footer={footer} focusOnMount>
      <Feedback severity="info">{message}</Feedback>
      <Text weight="semibold">{email}</Text>
      <Text variant="body-sm">{t("auth.verify.spamHint")}</Text>
      <ResendVerificationStatus sent={sent} error={error} />
      <Button fullWidth loading={loading} onClick={resend}>
        {t("auth.verify.resend.submit")}
      </Button>
    </AuthScreen>
  );
}
