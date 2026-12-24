import { Stack } from "@canop/ui";
import type { ReactNode } from "react";
import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { AuthPageContent } from "./AuthPageContent";

export interface AuthScreenProps {
  title: string;
  footer?: ReactNode;
  focusOnMount: boolean;
  children: ReactNode;
}

export function AuthScreen({ title, footer, focusOnMount, children }: AuthScreenProps) {
  const ref = useFocusOnMount<HTMLDivElement>(focusOnMount);

  return (
    <AuthPageContent title={title} footer={footer}>
      <div ref={ref} role="group" aria-label={title} tabIndex={-1} style={{ outline: "none" }}>
        <Stack gap="md">{children}</Stack>
      </div>
    </AuthPageContent>
  );
}
