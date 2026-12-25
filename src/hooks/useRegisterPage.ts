import { useState } from "react";
import { useRegistrationEnabled } from "./useRegistrationEnabled";

export function useRegisterPage() {
  const registrationEnabled = useRegistrationEnabled();
  const [emailToVerify, setEmailToVerify] = useState<string | null>(null);

  return { registrationEnabled, emailToVerify, showEmailVerification: setEmailToVerify };
}
