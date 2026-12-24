import { LegalDocument } from "@canop/ui";
import type { CguSection } from "../config/cguSections";
import { ConfiguredSectionContent } from "./ConfiguredSectionContent";

export interface ConfiguredLegalDocumentProps {
  notice: string;
  sections: readonly CguSection[];
  translateSection: (key: string) => string;
}

export function ConfiguredLegalDocument({
  notice,
  sections,
  translateSection,
}: ConfiguredLegalDocumentProps) {
  return (
    <LegalDocument
      notice={notice}
      sections={sections.map((section) => ({
        key: section.key,
        title: translateSection(`${section.key}.title`),
        content: <ConfiguredSectionContent section={section} translateSection={translateSection} />,
      }))}
    />
  );
}
