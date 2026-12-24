import { Text, useTranslation } from "@canop/ui";
import { useAccountExport } from "../hooks/useAccountExport";
import { AccountActionTrigger } from "./AccountActionTrigger";
import { AccountExportResult } from "./AccountExportResult";
import { AccountPasswordForm } from "./AccountPasswordForm";
import { AccountSection } from "./AccountSection";

export interface AccountExportSectionProps {
  email: string;
}

export function AccountExportSection({ email }: AccountExportSectionProps) {
  const { t } = useTranslation();
  const { open, cancelled, otherServices, action, start, cancel, submit } = useAccountExport();

  return (
    <AccountSection title={t("auth.account.export.title")}>
      <Text>{t("auth.account.export.description")}</Text>
      {otherServices && <AccountExportResult otherServices={otherServices} />}
      {open ? (
        <AccountPasswordForm
          email={email}
          action={action}
          submitLabel={t("auth.account.export.submit")}
          submitVariant="primary"
          onSubmit={submit}
          onCancel={cancel}
        />
      ) : (
        <AccountActionTrigger
          label={t("auth.account.export.start")}
          variant="secondary"
          focusOnMount={cancelled}
          onClick={start}
        />
      )}
    </AccountSection>
  );
}
