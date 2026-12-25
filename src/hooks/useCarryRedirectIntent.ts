import { useCallback } from "react";
import { useLocation } from "react-router-dom";
import { carryRedirectIntent } from "../redirect/carryRedirectIntent";

export function useCarryRedirectIntent(): (path: string) => string {
  const { pathname, search } = useLocation();
  return useCallback((path) => carryRedirectIntent(path, { pathname, search }), [pathname, search]);
}
