import type { CguSection } from "./cguSections";
import { DEFAULT_COOKIES_SECTIONS, defaultPrivacySections } from "./legalSections";

export interface LegalIdentity {
  editor: {
    name: string;
    address: string;
    legalForm?: string;
    shareCapital?: string;
    registration?: string;
    vat?: string;
  };
  contact: { email: string; phone?: string };
  publicationDirector: string;
  host: { name: string; address: string; contact: string };
  retention: { backupDays: number; loginHistoryMonths?: number };
}

export interface AuthPortalLegal {
  identity: LegalIdentity;
  cookiePrefix: string;
  effectiveDate: string;
  privacySections?: readonly CguSection[];
  cookiesSections?: readonly CguSection[];
}

export type ResolvedAuthPortalLegal = Required<AuthPortalLegal>;

export function resolveLegal(
  legal: AuthPortalLegal | undefined,
): ResolvedAuthPortalLegal | undefined {
  if (!legal) return undefined;
  const { identity, cookiePrefix, effectiveDate, privacySections, cookiesSections } = legal;
  return {
    identity,
    cookiePrefix,
    effectiveDate,
    privacySections: privacySections ?? defaultPrivacySections(identity.retention),
    cookiesSections: cookiesSections ?? DEFAULT_COOKIES_SECTIONS,
  };
}
