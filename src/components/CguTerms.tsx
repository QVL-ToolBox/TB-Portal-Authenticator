import { useCguTerms } from "../hooks/useCguTerms";
import { ConfiguredLegalDocument } from "./ConfiguredLegalDocument";

export function CguTerms() {
  const { versionLabel, sections, translateSection } = useCguTerms();

  return (
    <ConfiguredLegalDocument
      notice={versionLabel}
      sections={sections}
      translateSection={translateSection}
    />
  );
}
