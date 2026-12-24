import { useState } from "react";
import type { AccountExport } from "../api/authApi";
import { useAuthPortal } from "../config/AuthPortalContext";
import type { AccountFallbackKeys } from "./accountFailure";
import { downloadJsonFile } from "./downloadJsonFile";
import { serviceNames } from "./serviceNames";
import { useIsMounted } from "./useIsMounted";
import { usePasswordConfirmedAction } from "./usePasswordConfirmedAction";

const EXPORT_FILE_NAME = "account-export.json";

const FALLBACK_KEYS: AccountFallbackKeys = {
  refused: "auth.account.export.error",
  unanswered: "auth.account.export.error",
};

export function useAccountExport() {
  const { api } = useAuthPortal();
  const isMounted = useIsMounted();
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [otherServices, setOtherServices] = useState<readonly string[] | null>(null);

  function finish(accountExport: AccountExport) {
    if (!isMounted()) return;
    const services = serviceNames(accountExport.other_services);
    downloadJsonFile(EXPORT_FILE_NAME, accountExport);
    setOtherServices(services);
    setCancelled(false);
    setOpen(false);
  }

  const { reset, run, ...action } = usePasswordConfirmedAction({
    send: api.exportAccount,
    onSuccess: finish,
    fallbackKeys: FALLBACK_KEYS,
  });

  function start() {
    reset();
    setOtherServices(null);
    setOpen(true);
  }

  function cancel() {
    if (action.busy) return;
    reset();
    setCancelled(true);
    setOpen(false);
  }

  return { open, cancelled, otherServices, action, start, cancel, submit: run };
}
