import { Divider, Heading, Stack } from "@canop/ui";
import type { ReactNode } from "react";

export interface AccountSectionProps {
  title: string;
  children: ReactNode;
}

export function AccountSection({ title, children }: AccountSectionProps) {
  return (
    <Stack as="section" gap="md">
      <Divider spacing="none" />
      <Heading level={3} size={5}>
        {title}
      </Heading>
      {children}
    </Stack>
  );
}
