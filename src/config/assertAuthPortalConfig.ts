import { invalidAuthPortalConfig } from "./AuthPortalConfigError";
import { assertCguSections } from "./assertCguSections";
import { assertLegal } from "./assertLegal";
import {
  assertIsoDate,
  assertOptionalApiBasePath,
  assertOptionalBoolean,
  assertOptionalComponent,
  assertOptionalLocale,
  assertOptionalObject,
  assertRequiredName,
  displayValue,
  isNonBlankString,
} from "./configAssertions";
import type { AuthPortalBranding, AuthPortalConfig, AuthPortalTerms } from "./authPortalConfig";

function isStringList(value: unknown): boolean {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function assertBranding(branding: AuthPortalBranding | undefined): void {
  assertOptionalObject(branding, "branding");
  assertOptionalObject(branding?.theme, "branding.theme");
  assertOptionalBoolean(branding?.animatedShapes, "branding.animatedShapes");
  assertOptionalComponent(branding?.layout, "branding.layout");
}

function assertTerms(terms: AuthPortalTerms | null | undefined): void {
  if (terms === null || typeof terms !== "object") {
    invalidAuthPortalConfig("terms est requis");
  }
  if (terms.services !== undefined && !isStringList(terms.services)) {
    invalidAuthPortalConfig("terms.services doit etre une liste de chaines");
  }
  assertCguSections(terms.sections, "terms.sections");
  if (!isNonBlankString(terms.version)) {
    invalidAuthPortalConfig("terms.version est requis");
  }
  if (terms.version !== terms.version.trim()) {
    invalidAuthPortalConfig(
      `terms.version ne doit pas etre entouree d'espaces : "${displayValue(terms.version)}"`,
    );
  }
  assertIsoDate(terms.effectiveDate, "terms.effectiveDate");
}

export function assertAuthPortalConfig(
  config: AuthPortalConfig | null | undefined,
): asserts config is AuthPortalConfig {
  if (config === null || typeof config !== "object") {
    invalidAuthPortalConfig("la config est requise");
  }
  assertRequiredName(config.appName, "appName");
  assertTerms(config.terms);
  assertLegal(config.legal);
  assertBranding(config.branding);
  assertOptionalObject(config.messages, "messages");
  assertOptionalObject(config.redirect, "redirect");
  assertOptionalApiBasePath(config.apiBasePath, "apiBasePath");
  assertOptionalApiBasePath(config.adminApiBasePath, "adminApiBasePath");
  assertOptionalBoolean(config.admin, "admin");
  assertOptionalLocale(config.defaultLocale);
}
