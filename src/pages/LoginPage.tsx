import { LoginScreen } from "../components/LoginScreen";
import { TermsUpdateScreen } from "../components/TermsUpdateScreen";
import { useLogin } from "../hooks/useLogin";

export function LoginPage() {
  const login = useLogin();

  return login.termsUpdateRequired ? (
    <TermsUpdateScreen login={login} />
  ) : (
    <LoginScreen login={login} />
  );
}
