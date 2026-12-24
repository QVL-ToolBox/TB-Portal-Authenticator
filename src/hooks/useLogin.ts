import { navigateTo, useTranslation } from "@canop/ui";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { loginFailure, type LoginFailure } from "./loginFailure";
import { usePostLoginTarget } from "./usePostLoginTarget";

export function useLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { api, config } = useAuthPortal();
  const postLoginTarget = usePostLoginTarget();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [termsUpdateRequired, setTermsUpdateRequired] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [screenChanged, setScreenChanged] = useState(false);

  function showTermsUpdate() {
    setTermsAccepted(false);
    setTermsUpdateRequired(true);
    setScreenChanged(true);
  }

  function showFailure(failure: LoginFailure) {
    switch (failure.kind) {
      case "accountPending":
        navigate(AUTH_PORTAL_PATHS.pending);
        return;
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
    screenChanged,
  };
}

export type LoginState = ReturnType<typeof useLogin>;
