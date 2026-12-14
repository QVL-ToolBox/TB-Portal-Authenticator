import { clientError } from "./MobileAuthError";
import { isApiRoot, isClientId, isRedirectUri, withoutTrailingSlashes } from "./mobileConfigRules";
import type { BrowserLauncher, MobileSessionConfig, PkceCrypto, SecureStore } from "./mobileTypes";
import { webCryptoPkce } from "./pkce";

const AUTH_API_PATH = "/auth/v1";

export interface ResolvedMobileSessionConfig {
  apiRoot: string;
  authRoot: string;
  clientId: string;
  redirectUri: string;
  store: SecureStore;
  openBrowser: BrowserLauncher;
  fetch: typeof fetch;
  crypto: PkceCrypto;
}

function invalidConfig(reason: string): never {
  throw clientError("invalid_config", `Config du client mobile invalide : ${reason}`);
}

function hasMethods(value: unknown, names: readonly string[]): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    names.every((name) => typeof Reflect.get(value, name) === "function")
  );
}

function isOptionalFunction(value: unknown): boolean {
  return value === undefined || typeof value === "function";
}

function assertMobileSessionConfig(
  config: MobileSessionConfig | null | undefined,
): asserts config is MobileSessionConfig {
  if (config === null || typeof config !== "object") invalidConfig("la config est requise");
  if (typeof config.apiRoot !== "string" || !isApiRoot(withoutTrailingSlashes(config.apiRoot))) {
    invalidConfig(
      "apiRoot doit être une URL https sans identifiants, requête ni fragment (http admis seulement en boucle locale 127.0.0.1 ou [::1])",
    );
  }
  if (typeof config.clientId !== "string" || !isClientId(config.clientId)) {
    invalidConfig("clientId doit faire 3 à 64 caractères parmi minuscules, chiffres, ., _ et -");
  }
  if (typeof config.redirectUri !== "string" || !isRedirectUri(config.redirectUri)) {
    invalidConfig(
      "redirectUri doit être une URL https avec hôte en minuscules, sans port 443 explicite et avec un chemin non vide, ou un schéma privé contenant un point, sans *, ?, #, %, \\, @, ;, virgule, apostrophe, guillemet, espace ni caractère de contrôle",
    );
  }
  if (!hasMethods(config.store, ["get", "set", "remove"])) {
    invalidConfig("store doit fournir get, set et remove");
  }
  if (typeof config.openBrowser !== "function") invalidConfig("openBrowser est requis");
  if (!isOptionalFunction(config.fetch)) invalidConfig("fetch doit être une fonction");
  if (config.crypto !== undefined && !hasMethods(config.crypto, ["randomBytes", "sha256"])) {
    invalidConfig("crypto doit fournir randomBytes et sha256");
  }
}

function globalFetch(): typeof fetch {
  if (typeof globalThis.fetch !== "function") {
    invalidConfig("aucun fetch global : fournir fetch");
  }
  return globalThis.fetch.bind(globalThis);
}

export function resolveMobileSessionConfig(
  config: MobileSessionConfig,
): ResolvedMobileSessionConfig {
  assertMobileSessionConfig(config);
  const apiRoot = withoutTrailingSlashes(config.apiRoot);
  return {
    apiRoot,
    authRoot: `${apiRoot}${AUTH_API_PATH}`,
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    store: config.store,
    openBrowser: config.openBrowser,
    fetch: config.fetch ?? globalFetch(),
    crypto: config.crypto ?? webCryptoPkce(),
  };
}
