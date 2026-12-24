import { invalidAuthPortalConfig } from "./AuthPortalConfigError";
import { assertCguSections } from "./assertCguSections";
import { assertIsoDate, assertOptionalObject, displayValue } from "./configAssertions";
import { isRecord } from "./configGuards";
import type { AuthPortalLegal } from "./legalConfig";

const COOKIE_PREFIX_PATTERN = /^[a-z0-9]+$/;

type LeafType = "string" | "number";

const LEAF_DESCRIPTION: Record<LeafType, string> = {
  string: "une chaine",
  number: "un nombre",
};

function assertLeaf(value: unknown, key: string, type: LeafType): void {
  if (value !== undefined && typeof value !== type) {
    invalidAuthPortalConfig(`${key} doit etre ${LEAF_DESCRIPTION[type]}`);
  }
}

function assertGroup(group: unknown, key: string, type: LeafType): void {
  if (!isRecord(group)) {
    invalidAuthPortalConfig(`${key} est requis et doit etre un objet`);
  }
  Object.entries(group).forEach(([field, value]) => assertLeaf(value, `${key}.${field}`, type));
}

function assertIdentity(identity: unknown): void {
  if (!isRecord(identity)) {
    invalidAuthPortalConfig("legal.identity est requis et doit etre un objet");
  }
  assertGroup(identity.editor, "legal.identity.editor", "string");
  assertGroup(identity.contact, "legal.identity.contact", "string");
  assertGroup(identity.host, "legal.identity.host", "string");
  assertGroup(identity.retention, "legal.identity.retention", "number");
  assertLeaf(identity.publicationDirector, "legal.identity.publicationDirector", "string");
}

function assertCookiePrefix(prefix: unknown): void {
  if (typeof prefix !== "string" || !COOKIE_PREFIX_PATTERN.test(prefix)) {
    invalidAuthPortalConfig(
      `legal.cookiePrefix doit contenir seulement des minuscules et des chiffres : "${displayValue(prefix)}"`,
    );
  }
}

export function assertLegal(legal: AuthPortalLegal | undefined): void {
  assertOptionalObject(legal, "legal");
  if (legal === undefined) return;
  assertIdentity(legal.identity);
  assertCookiePrefix(legal.cookiePrefix);
  assertIsoDate(legal.effectiveDate, "legal.effectiveDate");
  assertCguSections(legal.privacySections, "legal.privacySections");
  assertCguSections(legal.cookiesSections, "legal.cookiesSections");
}
