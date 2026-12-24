import { useCallback, useRef, useState } from "react";
import { accountFailure, type AccountFailure, type AccountFallbackKeys } from "./accountFailure";

export interface PasswordConfirmedActionParams<T> {
  send: (password: string) => Promise<T>;
  onSuccess: (result: T) => void;
  fallbackKeys: AccountFallbackKeys;
}

export function usePasswordConfirmedAction<T>({
  send,
  onSuccess,
  fallbackKeys,
}: PasswordConfirmedActionParams<T>) {
  const passwordRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<AccountFailure | null>(null);
  const [busy, setBusy] = useState(false);

  const focusPassword = useCallback(() => passwordRef.current?.focus(), []);

  function reset() {
    setPassword("");
    setFailure(null);
  }

  async function run() {
    if (inFlight.current || password === "") return;
    inFlight.current = true;
    setFailure(null);
    setBusy(true);
    try {
      onSuccess(await send(password));
    } catch (err) {
      setFailure(accountFailure(err, fallbackKeys));
    } finally {
      inFlight.current = false;
      setPassword("");
      setBusy(false);
    }
  }

  return { password, setPassword, passwordRef, focusPassword, failure, busy, reset, run };
}

export type PasswordConfirmedAction = Omit<
  ReturnType<typeof usePasswordConfirmedAction>,
  "reset" | "run"
>;
