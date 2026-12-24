import { BulletList, Stack, Text, useTranslation } from "@canop/ui";
import { useAuthPortal } from "../config/AuthPortalContext";

const CONSEQUENCES = ["account", "access", "services", "backups"] as const;

export function AccountDeletionConsequences() {
  const { t } = useTranslation();
  const { appName } = useAuthPortal().config;

  return (
    <Stack gap="sm">
      <Text>{t("auth.account.deletion.intro")}</Text>
      <BulletList
        items={CONSEQUENCES.map((consequence) => ({
          key: consequence,
          content: t(`auth.account.deletion.consequence.${consequence}`, { appName }),
        }))}
      />
      <Text>{t("auth.account.deletion.exportFirst")}</Text>
    </Stack>
  );
}
