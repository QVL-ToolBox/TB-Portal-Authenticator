import { navigateTo, useTranslation } from "@canop/ui";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { loginFailure, type LoginFailure } from "./loginFailure";
import { useCarryRedirectIntent } from "./useCarryRedirectIntent";
import { usePostLoginTarget } from "./usePostLoginTarget";

export function useLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const carryRedirectIntent = useCarryRedirectIntent();
  const { api, config } = useAuthPortal();
  const postLoginTarget = usePostLoginTarget();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [termsUpdateRequired, setTermsUpdateRequired] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(false);
  const [screenChanged, setScreenChanged] = useState(false);

  function showEmailVerification() {
    setTermsUpdateRequired(false);
    setError(t("auth.login.emailNotVerified.message"));
    setEmailVerificationRequired(true);
    setScreenChanged(true);
  }

  function leaveEmailVerification() {
    setError(null);
    setEmailVerificationRequired(false);
  }

  function showTermsUpdate() {
    setTermsAccepted(false);
    setTermsUpdateRequired(true);
    setScreenChanged(true);
  }

  function showFailure(failure: LoginFailure) {
    switch (failure.kind) {
      case "accountPending":
        navigate(carryRedirectIntent(AUTH_PORTAL_PATHS.pending));
        return;
      case "emailNotVerified":
        showEmailVerification();
        break;
      case "termsUpdateRequired":
        showTermsUpdate();
        break;
      case "termsNotSaved":
        setError(t(failure.errorKey));
        break;
      case "loginRejected":
        setTermsUpdateRequired(false);
        setError(t(failure.errorKey));
        break;
    }
    setLoading(false);
  }

  async function authenticate(acceptedTermsVersion?: string) {
    setError(null);
    setLoading(true);
    try {
      await api.login(email, password, acceptedTermsVersion);
      navigateTo(postLoginTarget());
    } catch (err) {
      showFailure(loginFailure(err, acceptedTermsVersion !== undefined));
    }
  }

  async function submit() {
    await authenticate();
  }

  async function submitTerms() {
    if (!termsAccepted) return;
    await authenticate(config.terms.version);
  }

  function refuseTerms() {
    setError(null);
    setTermsUpdateRequired(false);
  }

  return {
    email,
    setEmail,
    password,
    setPassword,
    error,
    loading,
    submit,
    termsUpdateRequired,
    termsAccepted,
    setTermsAccepted,
    submitTerms,
    refuseTerms,
    emailVerificationRequired,
    leaveEmailVerification,
    screenChanged,
  };
}

export type LoginState = ReturnType<typeof useLogin>;
