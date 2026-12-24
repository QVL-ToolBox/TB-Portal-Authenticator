import { Feedback, Stack, useTranslation } from "@canop/ui";
import { useEffect } from "react";
import type { AccountFailure } from "../hooks/accountFailure";
import { useExposedAnnouncement } from "../hooks/useExposedAnnouncement";
import { AppLink } from "./AppLink";

export interface AccountActionErrorProps {
  failure: AccountFailure;
  onExposed: () => void;
}

export function AccountActionError({ failure, onExposed }: AccountActionErrorProps) {
  const { t } = useTranslation();
  const { messageKey, vars, link } = failure;
  const { ref, message } = useExposedAnnouncement(t(messageKey, vars));
  const exposed = message !== "";

  useEffect(() => {
    if (exposed) onExposed();
  }, [exposed, onExposed]);

  return (
    <Stack ref={ref} gap="xs">
      {exposed && <Feedback severity="error">{message}</Feedback>}
      {exposed && link && <AppLink to={link.to}>{t(link.labelKey)}</AppLink>}
    </Stack>
  );
}
