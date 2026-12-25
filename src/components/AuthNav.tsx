import { Stack, useTranslation } from "@canop/ui";
import { useCarryRedirectIntent } from "../hooks/useCarryRedirectIntent";
import { AppLink } from "./AppLink";

export interface AuthNavItem {
  to: string;
  label: string;
}

export interface AuthNavProps {
  links: readonly AuthNavItem[];
}

export function AuthNav({ links }: AuthNavProps) {
  const { t } = useTranslation();
  const carryRedirectIntent = useCarryRedirectIntent();

  return (
    <Stack as="nav" gap="xs" ariaLabel={t("auth.nav.label")}>
      {links.map((link) => (
        <AppLink key={link.to} to={carryRedirectIntent(link.to)}>
          {link.label}
        </AppLink>
      ))}
    </Stack>
  );
}
