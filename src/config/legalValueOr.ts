export function legalValueOr(value: string | number | undefined, fallback: string): string {
  return String(value ?? "").trim() || fallback;
}
