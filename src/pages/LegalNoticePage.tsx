import { LegalNoticeContent } from "../components/LegalNoticeContent";
import { LegalPage } from "../components/LegalPage";
import { useLegalNotice } from "../hooks/useLegalNotice";

export function LegalNoticePage() {
  const { title, intro, sections } = useLegalNotice();

  return (
    <LegalPage title={title}>
      <LegalNoticeContent intro={intro} sections={sections} />
    </LegalPage>
  );
}
