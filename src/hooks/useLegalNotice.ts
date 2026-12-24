import { useTranslation, type CanopDescriptionItem } from "@canop/ui";
import { useAuthPortal } from "../config/AuthPortalContext";
import { legalNoticeBlocks, UNCONFIGURED_LEGAL_NOTICE_BLOCKS } from "../config/legalNoticeBlocks";
import { legalValueOr } from "../config/legalValueOr";

export interface LegalNoticeSection {
  key: string;
  title: string;
  items: CanopDescriptionItem[];
}

export function useLegalNotice() {
  const { t } = useTranslation();
  const { legal } = useAuthPortal().config;

  const itemOf = (block: string, field: string, value: string): CanopDescriptionItem => ({
    label: t(`auth.legal.${block}.${field}.label`),
    value,
  });

  const configuredSections = (): LegalNoticeSection[] | undefined =>
    legal &&
    legalNoticeBlocks(legal.identity).map(({ key, fields }) => ({
      key,
      title: t(`auth.legal.${key}.title`),
      items: fields.map((field) =>
        itemOf(key, field.key, legalValueOr(field.value, t("auth.legal.missingValue"))),
      ),
    }));

  const unconfiguredSections = (): LegalNoticeSection[] =>
    UNCONFIGURED_LEGAL_NOTICE_BLOCKS.map(({ key, fields }) => ({
      key,
      title: t(`auth.legal.${key}.title`),
      items: fields.map((field) => itemOf(key, field, t(`auth.legal.${key}.${field}.value`))),
    }));

  return {
    title: t("auth.legal.title"),
    intro: t("auth.legal.intro"),
    sections: configuredSections() ?? unconfiguredSections(),
  };
}
