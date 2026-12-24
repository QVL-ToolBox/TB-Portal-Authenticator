import { Feedback, Stack, useTranslation } from "@canop/ui";
import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { ServiceList } from "./ServiceList";

export interface AccountExportResultProps {
  otherServices: readonly string[];
}

export function AccountExportResult({ otherServices }: AccountExportResultProps) {
  const { t } = useTranslation();
  const ref = useFocusOnMount<HTMLDivElement>(true);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("auth.account.export.title")}
      tabIndex={-1}
      style={{ outline: "none" }}
    >
      <Stack gap="md">
        <Feedback severity="success">{t("auth.account.export.done")}</Feedback>
        <ServiceList intro={t("auth.account.export.otherServices")} services={otherServices} />
      </Stack>
    </div>
  );
}
