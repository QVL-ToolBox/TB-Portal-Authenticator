import { ConfirmDialog, useTranslation } from "@canop/ui";
import { useAccountDeletion } from "../hooks/useAccountDeletion";
import { AccountActionTrigger } from "./AccountActionTrigger";
import { AccountDeletionConsequences } from "./AccountDeletionConsequences";
import { AccountPasswordForm } from "./AccountPasswordForm";
import { AccountSection } from "./AccountSection";

export interface AccountDeletionSectionProps {
  email: string;
}

export function AccountDeletionSection({ email }: AccountDeletionSectionProps) {
  const { t } = useTranslation();
  const { open, cancelled, confirming, action, start, cancel, submit, confirm } =
    useAccountDeletion();

  return (
    <AccountSection title={t("auth.account.deletion.title")}>
      <AccountDeletionConsequences />
      {open ? (
        <AccountPasswordForm
          email={email}
          action={action}
          submitLabel={t("auth.account.deletion.continue")}
          submitVariant="danger"
          onSubmit={submit}
          onCancel={cancel}
        />
      ) : (
        <AccountActionTrigger
          label={t("auth.account.deletion.start")}
          variant="danger"
          focusOnMount={cancelled}
          onClick={start}
        />
      )}
      <ConfirmDialog
        open={confirming}
        title={t("auth.account.deletion.confirmTitle")}
        message={t("auth.account.deletion.confirmMessage")}
        confirmLabel={t("auth.account.deletion.confirm")}
        cancelLabel={t("auth.account.cancel")}
        destructive
        holdToConfirm
        loading={action.busy}
        onConfirm={() => void confirm()}
        onCancel={cancel}
      />
    </AccountSection>
  );
}
