import { LoginEmailVerificationScreen } from "../components/LoginEmailVerificationScreen";
import { LoginScreen } from "../components/LoginScreen";
import { TermsUpdateScreen } from "../components/TermsUpdateScreen";
import { useLogin } from "../hooks/useLogin";

export function LoginPage() {
  const login = useLogin();

  if (login.emailVerificationRequired) return <LoginEmailVerificationScreen login={login} />;

  return login.termsUpdateRequired ? (
    <TermsUpdateScreen login={login} />
  ) : (
    <LoginScreen login={login} />
  );
}
