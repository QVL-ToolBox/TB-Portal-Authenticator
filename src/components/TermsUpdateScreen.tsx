import { Button, Feedback, Form, useTranslation } from "@canop/ui";
import type { LoginState } from "../hooks/useLogin";
import { AuthScreen } from "./AuthScreen";
import { TermsCheckbox } from "./TermsCheckbox";

export interface TermsUpdateScreenProps {
  login: LoginState;
}

export function TermsUpdateScreen({ login }: TermsUpdateScreenProps) {
  const { t } = useTranslation();
  const { error, loading, termsAccepted, setTermsAccepted, submitTerms, refuseTerms } = login;

  return (
    <AuthScreen title={t("auth.login.terms.title")} focusOnMount>
      <Feedback severity="info">{t("auth.login.terms.message")}</Feedback>
      <Form
        onSubmit={submitTerms}
        submitLabel={t("auth.login.terms.submit")}
        submitVariant="accent"
        loading={loading}
        submitDisabled={!termsAccepted}
        error={error}
      >
        <TermsCheckbox checked={termsAccepted} onChange={setTermsAccepted} />
      </Form>
      <Button variant="text" fullWidth disabled={loading} onClick={refuseTerms}>
        {t("auth.login.terms.refuse")}
      </Button>
    </AuthScreen>
  );
}
