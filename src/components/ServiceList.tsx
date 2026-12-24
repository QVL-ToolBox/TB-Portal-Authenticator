import { BulletList, Stack, Text } from "@canop/ui";
import { usePortalLabel } from "../hooks/usePortalLabel";

export interface ServiceListProps {
  intro: string;
  services: readonly string[];
}

export function ServiceList({ intro, services }: ServiceListProps) {
  const labelOf = usePortalLabel();

  if (services.length === 0) return null;

  return (
    <Stack gap="sm">
      <Text>{intro}</Text>
      <BulletList items={services.map((name) => ({ key: name, content: labelOf(name) }))} />
    </Stack>
  );
}
