import { useEffect, useRef } from "react";

export function useFocusOnMount<T extends HTMLElement>(enabled: boolean, selector?: string) {
  const ref = useRef<T>(null);
  const enabledOnMount = useRef(enabled);

  useEffect(() => {
    if (!enabledOnMount.current) return;
    const target = selector ? ref.current?.querySelector<HTMLElement>(selector) : ref.current;
    target?.focus();
  }, [selector]);

  return ref;
}
