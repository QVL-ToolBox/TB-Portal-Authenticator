import { useTranslation } from "@canop/ui";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuthPortal } from "../config/AuthPortalContext";
import { emailVerificationFailure, isLinkRejected } from "./emailVerificationFailure";

const TOKEN_PARAM = "token";

export type VerifyEmailStep = "confirm" | "verified" | "linkRejected" | "linkMissing";

export function useVerifyEmail() {
  const { t } = useTranslation();
  const { api } = useAuthPortal();
  const [searchParams, setSearchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get(TOKEN_PARAM) ?? "");
  const tokenInUrl = searchParams.has(TOKEN_PARAM);
  const inFlight = useRef(false);
  const [step, setStep] = useState<VerifyEmailStep>(token ? "confirm" : "linkMissing");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tokenInUrl) setSearchParams({}, { replace: true });
  }, [tokenInUrl, setSearchParams]);

  function showFailure(err: unknown) {
    if (isLinkRejected(err)) {
      setStep("linkRejected");
      return;
    }
    const { messageKey, vars } = emailVerificationFailure(err, "auth.verify.error");
    setError(t(messageKey, vars));
  }

  async function verify() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setLoading(true);
    try {
      await api.verifyEmail(token);
      setStep("verified");
    } catch (err) {
      showFailure(err);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return { step, error, loading, verify };
}
