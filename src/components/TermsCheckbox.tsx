import { Checkbox, useTranslation } from "@canop/ui";
import { AUTH_PORTAL_PATHS } from "../routes/authPortalPaths";
import { AppLink } from "./AppLink";

export interface TermsCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
}

export function TermsCheckbox({ checked, onChange, error = null }: TermsCheckboxProps) {
  const { t } = useTranslation();

  return (
    <Checkbox
      checked={checked}
      onChange={onChange}
      required
      error={error}
      label={t("auth.register.terms.intro")}
      sublabel={
        <AppLink to={AUTH_PORTAL_PATHS.cgu} newTab subtitle>
          {t("auth.register.terms.linkText")}
        </AppLink>
      }
    />
  );
}
