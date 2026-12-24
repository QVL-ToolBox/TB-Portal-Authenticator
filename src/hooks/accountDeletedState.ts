import { serviceNames } from "./serviceNames";

export interface AccountDeletedState {
  uncoveredServices: string[];
}

export function accountDeletedState(uncoveredServices: unknown): AccountDeletedState {
  return { uncoveredServices: serviceNames(uncoveredServices) };
}

export function readAccountDeletedState(state: unknown): AccountDeletedState | null {
  if (typeof state !== "object" || state === null || !("uncoveredServices" in state)) return null;
  return accountDeletedState(state.uncoveredServices);
}
