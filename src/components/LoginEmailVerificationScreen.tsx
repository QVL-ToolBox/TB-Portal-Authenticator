import { Button, useTranslation } from "@canop/ui";
import type { LoginState } from "../hooks/useLogin";
import { EmailVerificationScreen } from "./EmailVerificationScreen";

export interface LoginEmailVerificationScreenProps {
  login: LoginState;
}

export function LoginEmailVerificationScreen({ login }: LoginEmailVerificationScreenProps) {
  const { t } = useTranslation();

  return (
    <EmailVerificationScreen
      title={t("auth.login.emailNotVerified.title")}
      message={t("auth.login.emailNotVerified.message")}
      email={login.email}
      footer={
        <Button variant="text" fullWidth onClick={login.leaveEmailVerification}>
          {t("auth.link.login")}
        </Button>
      }
    />
  );
}
