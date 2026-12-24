import { Heading, LEGAL_NOTICE_ANCHOR, Stack } from "@canop/ui";
import { useLegalNotice } from "../hooks/useLegalNotice";
import { LegalNoticeContent } from "./LegalNoticeContent";

export function LegalNotice() {
  const { title, intro, sections } = useLegalNotice();

  return (
    <section id={LEGAL_NOTICE_ANCHOR}>
      <Stack gap="lg">
        <Heading level={3} size={5}>
          {title}
        </Heading>
        <LegalNoticeContent intro={intro} sections={sections} headingLevel={4} />
      </Stack>
    </section>
  );
}
