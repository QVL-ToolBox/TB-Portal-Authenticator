const REQUIRED_TEXTS: readonly string[] = [
  "editor.name",
  "editor.address",
  "contact.email",
  "publicationDirector",
  "host.name",
  "host.address",
  "host.contact",
];

const OPTIONAL_TEXTS: readonly string[] = [
  "editor.legalForm",
  "editor.shareCapital",
  "editor.registration",
  "editor.vat",
  "contact.phone",
];

const REQUIRED_DURATIONS: readonly string[] = ["retention.backupDays"];

const OPTIONAL_DURATIONS: readonly string[] = ["retention.loginHistoryMonths"];

const PLACEHOLDER_PATTERN = /[àa]\s+compl[ée]ter|to\s+be\s+completed/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function valueAt(source: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), source);
}

function isUnfinishedText(value: unknown): boolean {
  return typeof value !== "string" || PLACEHOLDER_PATTERN.test(value.normalize("NFC"));
}

function isMissingText(value: unknown): boolean {
  return isUnfinishedText(value) || String(value).trim() === "";
}

function isInvalidDuration(value: unknown): boolean {
  return typeof value !== "number" || !Number.isInteger(value) || value <= 0;
}

export function incompleteLegalFields(identity: unknown): string[] {
  const failing = (paths: readonly string[], fails: (value: unknown) => boolean) =>
    paths.filter((path) => fails(valueAt(identity, path)));
  const whenPresent = (fails: (value: unknown) => boolean) => (value: unknown) =>
    value !== undefined && fails(value);

  return [
    ...failing(REQUIRED_TEXTS, isMissingText),
    ...failing(OPTIONAL_TEXTS, whenPresent(isUnfinishedText)),
    ...failing(REQUIRED_DURATIONS, isInvalidDuration),
    ...failing(OPTIONAL_DURATIONS, whenPresent(isInvalidDuration)),
  ];
}
