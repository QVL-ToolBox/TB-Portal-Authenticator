import { LEGAL_PATHS, useTranslation, type CanopLegalLink } from "@canop/ui";
import { useLocation } from "react-router-dom";
import { useAuthPortal } from "../config/AuthPortalContext";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";

const LEGAL_PAGE_PATHS: readonly string[] = [
  ...Object.values(LEGAL_PATHS),
  AUTH_PORTAL_PATHS.legalInfo,
];

export function useAuthLegalLinks() {
  const { t } = useTranslation();
  const { legal } = useAuthPortal().config;
  const { pathname } = useLocation();

  const configuredLinks: readonly CanopLegalLink[] = legal
    ? [
        { href: AUTH_PORTAL_PATHS.privacy, label: t("canop.legal.privacy") },
        { href: AUTH_PORTAL_PATHS.cookies, label: t("canop.legal.cookies") },
      ]
    : [];
  const links: readonly CanopLegalLink[] = [
    { href: AUTH_PORTAL_PATHS.cgu, label: t("canop.legal.cgu") },
    { href: AUTH_PORTAL_PATHS.legalNotice, label: t("canop.legal.notice") },
    ...configuredLinks,
  ];

  return {
    links,
    onLegalInfoPage: pathname === AUTH_PORTAL_PATHS.legalInfo,
    keepCurrentPageOpen: !LEGAL_PAGE_PATHS.includes(pathname),
  };
}
