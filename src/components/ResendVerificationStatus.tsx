import { Feedback, useTranslation } from "@canop/ui";

export interface ResendVerificationStatusProps {
  sent: boolean;
  error: string | null;
}

export function ResendVerificationStatus({ sent, error }: ResendVerificationStatusProps) {
  const { t } = useTranslation();

  if (error) return <Feedback severity="error">{error}</Feedback>;
  return sent ? <Feedback severity="info">{t("auth.verify.resend.sent")}</Feedback> : null;
}
