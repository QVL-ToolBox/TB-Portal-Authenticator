import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export function useScrollToTopOnNavigation() {
  const { key } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [key, navigationType]);
}
