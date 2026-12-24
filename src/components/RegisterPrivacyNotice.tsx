import { Text, useTranslation } from "@canop/ui";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { AppLink } from "./AppLink";

export function RegisterPrivacyNotice() {
  const { t } = useTranslation();
  const { legal } = useAuthPortal().config;
  if (!legal) return null;

  return (
    <Text variant="body-sm">
      {t("auth.register.privacy.intro")}{" "}
      <AppLink to={AUTH_PORTAL_PATHS.privacy} newTab>
        {t("auth.register.privacy.linkText")}
      </AppLink>
      .
    </Text>
  );
}
