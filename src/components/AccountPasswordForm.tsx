import type { MouseEvent } from "react";
import {
  Button,
  Form,
  InputPassword,
  Stack,
  useTranslation,
  type CanopButtonVariant,
} from "@canop/ui";
import type { PasswordConfirmedAction } from "../hooks/usePasswordConfirmedAction";
import { AccountActionError } from "./AccountActionError";

export interface AccountPasswordFormProps {
  email: string;
  action: PasswordConfirmedAction;
  submitLabel: string;
  submitVariant: CanopButtonVariant;
  onSubmit: () => void | Promise<void>;
  onCancel: () => void;
}

function keepFieldFocused(event: MouseEvent) {
  event.preventDefault();
}

export function AccountPasswordForm({
  email,
  action,
  submitLabel,
  submitVariant,
  onSubmit,
  onCancel,
}: AccountPasswordFormProps) {
  const { t } = useTranslation();
  const { password, setPassword, passwordRef, focusPassword, failure, busy } = action;

  return (
    <Stack gap="md">
      <Form
        onSubmit={onSubmit}
        submitLabel={submitLabel}
        submitVariant={submitVariant}
        loading={busy}
      >
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <InputPassword
          label={t("auth.account.currentPassword")}
          name="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          inputRef={passwordRef}
          autoFocus
          required
        />
        {failure && <AccountActionError failure={failure} onExposed={focusPassword} />}
      </Form>
      <div onMouseDown={keepFieldFocused}>
        <Button variant="text" fullWidth disabled={busy} onClick={onCancel}>
          {t("auth.account.cancel")}
        </Button>
      </div>
    </Stack>
  );
}
