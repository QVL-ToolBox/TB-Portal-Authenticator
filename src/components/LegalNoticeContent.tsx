import {
  DescriptionList,
  LegalDocument,
  Stack,
  Text,
  type CanopLegalDocumentProps,
} from "@canop/ui";
import type { LegalNoticeSection } from "../hooks/useLegalNotice";

export interface LegalNoticeContentProps {
  intro: string;
  sections: readonly LegalNoticeSection[];
  headingLevel?: CanopLegalDocumentProps["headingLevel"];
}

export function LegalNoticeContent({ intro, sections, headingLevel }: LegalNoticeContentProps) {
  return (
    <Stack gap="lg">
      <Text>{intro}</Text>
      <LegalDocument
        headingLevel={headingLevel}
        sections={sections.map(({ key, title, items }) => ({
          key,
          title,
          content: <DescriptionList items={items} />,
        }))}
      />
    </Stack>
  );
}
