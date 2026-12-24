import { incompleteLegalFields } from "./incompleteLegalFields.js";
import type { PortalLegalOptions } from "./portalServerOptions.js";

export function checkLegalIdentity(service: string, legal: PortalLegalOptions | undefined): void {
  if (!legal) return;
  const fields = incompleteLegalFields(legal.identity);
  if (fields.length === 0) return;

  const logLine = (level: "ERROR" | "WARN") =>
    JSON.stringify({ level, msg: "informations legales incompletes", service, fields });

  if (!legal.enforce) {
    console.warn(logLine("WARN"));
    return;
  }
  console.error(logLine("ERROR"));
  throw new Error(`Informations legales incompletes : ${fields.join(", ")}`);
}
