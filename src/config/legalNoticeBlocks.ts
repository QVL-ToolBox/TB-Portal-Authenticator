import type { LegalIdentity } from "./legalConfig";

export interface LegalNoticeField {
  key: string;
  value: string;
}

export interface LegalNoticeBlock {
  key: string;
  fields: readonly LegalNoticeField[];
}

export interface UnconfiguredLegalNoticeBlock {
  key: string;
  fields: readonly string[];
}

export const UNCONFIGURED_LEGAL_NOTICE_BLOCKS: readonly UnconfiguredLegalNoticeBlock[] = [
  {
    key: "editor",
    fields: ["companyName", "legalForm", "shareCapital", "headOffice", "rcs", "vat"],
  },
  { key: "contact", fields: ["email", "phone"] },
  { key: "publicationDirector", fields: ["name"] },
  { key: "host", fields: ["name", "address", "contact"] },
];

function optionalField(key: string, value: string | undefined): readonly LegalNoticeField[] {
  return value?.trim() ? [{ key, value }] : [];
}

export function legalNoticeBlocks({
  editor,
  contact,
  publicationDirector,
  host,
}: LegalIdentity): readonly LegalNoticeBlock[] {
  return [
    {
      key: "editor",
      fields: [
        { key: "name", value: editor.name },
        ...optionalField("legalForm", editor.legalForm),
        ...optionalField("shareCapital", editor.shareCapital),
        { key: "address", value: editor.address },
        ...optionalField("rcs", editor.registration),
        ...optionalField("vat", editor.vat),
      ],
    },
    {
      key: "contact",
      fields: [{ key: "email", value: contact.email }, ...optionalField("phone", contact.phone)],
    },
    { key: "publicationDirector", fields: [{ key: "name", value: publicationDirector }] },
    {
      key: "host",
      fields: [
        { key: "name", value: host.name },
        { key: "address", value: host.address },
        { key: "contact", value: host.contact },
      ],
    },
  ];
}
