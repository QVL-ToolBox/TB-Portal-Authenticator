import type { ReactNode } from "react";
import { useScrollToTopOnNavigation } from "../hooks/useScrollToTopOnNavigation";
import { AuthPageContent } from "./AuthPageContent";

export interface LegalPageProps {
  title: string;
  children: ReactNode;
}

export function LegalPage({ title, children }: LegalPageProps) {
  useScrollToTopOnNavigation();
  return <AuthPageContent title={title}>{children}</AuthPageContent>;
}
