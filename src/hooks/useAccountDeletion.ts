import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AccountErasure } from "../api/authApi";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import type { AccountFallbackKeys } from "./accountFailure";
import { accountDeletedState } from "./accountDeletedState";
import { usePasswordConfirmedAction } from "./usePasswordConfirmedAction";

const FALLBACK_KEYS: AccountFallbackKeys = {
  refused: "auth.account.deletion.error",
  unanswered: "auth.account.deletion.unconfirmed",
};

export function useAccountDeletion() {
  const { api } = useAuthPortal();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function finish(erasure: AccountErasure | undefined) {
    navigate(AUTH_PORTAL_PATHS.accountDeleted, {
      replace: true,
      state: accountDeletedState(erasure?.uncovered_services),
    });
  }

  const { reset, run, ...action } = usePasswordConfirmedAction({
    send: api.deleteAccount,
    onSuccess: finish,
    fallbackKeys: FALLBACK_KEYS,
  });

  function start() {
    reset();
    setOpen(true);
  }

  function cancel() {
    if (action.busy) return;
    reset();
    setConfirming(false);
    setCancelled(true);
    setOpen(false);
  }

  function submit() {
    if (action.password !== "") setConfirming(true);
  }

  async function confirm() {
    await run();
    setConfirming(false);
  }

  return { open, cancelled, confirming, action, start, cancel, submit, confirm };
}
