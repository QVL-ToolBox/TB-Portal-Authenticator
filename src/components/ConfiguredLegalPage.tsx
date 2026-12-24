import type { ResolvedAuthPortalLegal } from "../config/legalConfig";
import {
  useConfiguredLegalPage,
  type ConfiguredLegalPageName,
} from "../hooks/useConfiguredLegalPage";
import { ConfiguredLegalDocument } from "./ConfiguredLegalDocument";
import { LegalPage } from "./LegalPage";

export interface ConfiguredLegalPageProps {
  page: ConfiguredLegalPageName;
  legal: ResolvedAuthPortalLegal;
}

export function ConfiguredLegalPage({ page, legal }: ConfiguredLegalPageProps) {
  const { title, notice, sections, translateSection } = useConfiguredLegalPage(page, legal);

  return (
    <LegalPage title={title}>
      <ConfiguredLegalDocument
        notice={notice}
        sections={sections}
        translateSection={translateSection}
      />
    </LegalPage>
  );
}
