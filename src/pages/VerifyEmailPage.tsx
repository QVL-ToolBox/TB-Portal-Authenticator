import { VerifyEmailConfirmScreen } from "../components/VerifyEmailConfirmScreen";
import { VerifyEmailRequestScreen } from "../components/VerifyEmailRequestScreen";
import { VerifyEmailSuccessScreen } from "../components/VerifyEmailSuccessScreen";
import { useVerifyEmail } from "../hooks/useVerifyEmail";

export function VerifyEmailPage() {
  const { step, error, loading, verify } = useVerifyEmail();

  switch (step) {
    case "confirm":
      return <VerifyEmailConfirmScreen error={error} loading={loading} onVerify={verify} />;
    case "verified":
      return <VerifyEmailSuccessScreen />;
    case "linkRejected":
      return <VerifyEmailRequestScreen linkRejected />;
    case "linkMissing":
      return <VerifyEmailRequestScreen linkRejected={false} />;
  }
}
