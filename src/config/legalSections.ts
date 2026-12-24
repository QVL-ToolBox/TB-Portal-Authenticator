import type { CguSection } from "./cguSections";
import type { LegalIdentity } from "./legalConfig";

export function defaultPrivacySections({
  loginHistoryMonths,
}: Partial<LegalIdentity["retention"]> = {}): readonly CguSection[] {
  const loginHistoryItem = loginHistoryMonths === undefined ? "logins" : "loginsLimited";
  return [
    { key: "controller", kind: "text" },
    {
      key: "data",
      kind: "list",
      items: ["identity", "password", "account", "terms", "devices", "logins", "sessions", "logs"],
    },
    {
      key: "purposes",
      kind: "list",
      items: ["account", "passwordReset", "security", "termsProof", "usage"],
    },
    {
      key: "recipients",
      kind: "list",
      items: ["administrators", "host", "cloudflare", "brevo"],
    },
    {
      key: "retention",
      kind: "list",
      items: ["account", "devices", loginHistoryItem, "sessions", "logs", "backups"],
    },
    {
      key: "rights",
      kind: "list",
      items: [
        "access",
        "rectification",
        "erasure",
        "restriction",
        "objection",
        "portability",
        "afterDeath",
      ],
    },
    { key: "security", kind: "text" },
    { key: "complaint", kind: "text" },
  ];
}

export const DEFAULT_COOKIES_SECTIONS: readonly CguSection[] = [
  { key: "intro", kind: "text" },
  { key: "session", kind: "list", items: ["token", "refresh"] },
  { key: "device", kind: "text" },
  { key: "redirect", kind: "text" },
  { key: "preferences", kind: "list", items: ["theme", "language"] },
  { key: "noConsent", kind: "text" },
];
