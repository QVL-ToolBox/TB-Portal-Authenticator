import { useTranslation } from "@canop/ui";
import { useRef, useState } from "react";
import { useAuthPortal } from "../config/AuthPortalContext";
import { emailVerificationFailure } from "./emailVerificationFailure";

export function useResendVerification(initialEmail = "") {
  const { t } = useTranslation();
  const { api } = useAuthPortal();
  const inFlight = useRef(false);
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function changeEmail(value: string) {
    setEmail(value);
    setSent(false);
    setError(null);
  }

  async function resend() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSent(false);
    setError(null);
    setLoading(true);
    try {
      await api.resendVerificationEmail(email);
      setSent(true);
    } catch (err) {
      const { messageKey, vars } = emailVerificationFailure(err, "auth.verify.resend.error");
      setError(t(messageKey, vars));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return { email, changeEmail, sent, error, loading, resend };
}
