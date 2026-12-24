import { LegalLinks, Stack } from "@canop/ui";
import { useAuthLegalLinks } from "../hooks/useAuthLegalLinks";
import { AppLink } from "./AppLink";

export function AuthLegalLinks() {
  const { links, keepCurrentPageOpen } = useAuthLegalLinks();

  return (
    <Stack padding="md">
      <LegalLinks
        links={links}
        renderLink={(href, label) => (
          <AppLink to={href} newTab={keepCurrentPageOpen} color="secondary">
            {label}
          </AppLink>
        )}
      />
    </Stack>
  );
}
