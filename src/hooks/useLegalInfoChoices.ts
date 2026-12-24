import { useTranslation } from "@canop/ui";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { useAuthLegalLinks } from "./useAuthLegalLinks";

const DESCRIPTION_KEYS: Record<string, string> = {
  [AUTH_PORTAL_PATHS.cgu]: "auth.legalInfo.cgu",
  [AUTH_PORTAL_PATHS.legalNotice]: "auth.legalInfo.notice",
  [AUTH_PORTAL_PATHS.privacy]: "auth.legalInfo.privacy",
  [AUTH_PORTAL_PATHS.cookies]: "auth.legalInfo.cookies",
};

export function useLegalInfoChoices() {
  const { t } = useTranslation();
  const { links } = useAuthLegalLinks();
  return {
    title: t("auth.legalInfo.title"),
    choices: links.map(({ href, label }) => ({
      href,
      label,
      description: t(DESCRIPTION_KEYS[href] ?? ""),
    })),
  };
}
