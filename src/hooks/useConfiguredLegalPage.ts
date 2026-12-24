import { useTranslation } from "@canop/ui";
import { useAuthPortal } from "../config/AuthPortalContext";
import type { ResolvedAuthPortalLegal } from "../config/legalConfig";
import { legalValueOr } from "../config/legalValueOr";
import { useFormattedDate } from "./useFormattedDate";

export type ConfiguredLegalPageName = "privacy" | "cookies";

export function useConfiguredLegalPage(
  page: ConfiguredLegalPageName,
  legal: ResolvedAuthPortalLegal,
) {
  const { t } = useTranslation();
  const { identity, cookiePrefix, effectiveDate, privacySections, cookiesSections } = legal;
  const { appName, redirect } = useAuthPortal().config;
  const date = useFormattedDate(effectiveDate);
  const { editor, contact, retention } = identity;
  const valueOf = (value: string | number | undefined) =>
    legalValueOr(value, t("auth.legal.missingValue"));

  const textParams = {
    appName,
    cookiePrefix,
    redirectCookieName: redirect.cookieName,
    editorName: valueOf(editor.name),
    editorAddress: valueOf(editor.address),
    contactEmail: valueOf(contact.email),
    loginHistoryMonths: valueOf(retention.loginHistoryMonths),
    backupDays: valueOf(retention.backupDays),
  };

  return {
    title: t(`auth.${page}.title`),
    notice: t("auth.legal.effectiveDate", { date }),
    sections: page === "privacy" ? privacySections : cookiesSections,
    translateSection: (key: string) => t(`auth.${page}.${key}`, textParams),
  };
}
