import { Card, Stack, Text } from "@canop/ui";
import { LegalPage } from "../components/LegalPage";
import { useLegalInfoChoices } from "../hooks/useLegalInfoChoices";

export function LegalInfoPage() {
  const { title, choices } = useLegalInfoChoices();

  return (
    <LegalPage title={title}>
      <Stack gap="sm">
        {choices.map(({ href, label, description }) => (
          <Card
            key={href}
            variant="interactive"
            href={href}

            density="dense"
            arrow
          >
            <Text weight="bold">{label}</Text>
            <Text variant="caption" as="p">
              {description}
            </Text>
          </Card>
        ))}
      </Stack>
    </LegalPage>
  );
}
