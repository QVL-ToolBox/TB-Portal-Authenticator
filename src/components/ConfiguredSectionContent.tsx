import { BulletList } from "@canop/ui";
import type { CguSection } from "../config/cguSections";

export interface ConfiguredSectionContentProps {
  section: CguSection;
  translateSection: (key: string) => string;
}

export function ConfiguredSectionContent({
  section,
  translateSection,
}: ConfiguredSectionContentProps) {
  if (section.kind === "text") return translateSection(`${section.key}.body`);

  return (
    <>
      {translateSection(`${section.key}.intro`)}
      <BulletList
        items={section.items.map((item) => ({
          key: item,
          content: translateSection(`${section.key}.${item}`),
        }))}
      />
    </>
  );
}
