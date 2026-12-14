import { describe, expect, it } from "vitest";
import { MobileAuthError } from "./MobileAuthError";
import type { MobileSessionConfig } from "./mobileTypes";
import { resolveMobileSessionConfig } from "./resolveMobileSessionConfig";

function validConfig(overrides: Partial<MobileSessionConfig> = {}): MobileSessionConfig {
  return {
    apiRoot: "https://api.example.com",
    clientId: "example-android",
    redirectUri: "com.example.app:/oauth/callback",
    store: {
      get: async () => null,
      set: async () => undefined,
      remove: async () => undefined,
    },
    openBrowser: async () => "",
    ...overrides,
  };
}

function expectInvalid(overrides: Partial<MobileSessionConfig>): void {
  expect(() => resolveMobileSessionConfig(validConfig(overrides))).toThrow(MobileAuthError);
}

describe("configuration valide", () => {
  it("place l'authentification sous ${apiRoot}/auth/v1", () => {
    expect(resolveMobileSessionConfig(validConfig()).authRoot).toBe(
      "https://api.example.com/auth/v1",
    );
  });

  it("garde clientId et redirectUri tels quels", () => {
    const resolved = resolveMobileSessionConfig(validConfig());

    expect(resolved.clientId).toBe("example-android");
    expect(resolved.redirectUri).toBe("com.example.app:/oauth/callback");
  });

  it("prend globalThis.fetch et une crypto par défaut", () => {
    const resolved = resolveMobileSessionConfig(validConfig());

    expect(typeof resolved.fetch).toBe("function");
    expect(typeof resolved.crypto.randomBytes).toBe("function");
    expect(typeof resolved.crypto.sha256).toBe("function");
  });

  it("garde le fetch et la crypto injectés", () => {
    const fetchStub: typeof fetch = async () => new Response(null);
    const crypto = {
      randomBytes: (length: number) => new Uint8Array(length),
      sha256: async () => new Uint8Array(32),
    };

    const resolved = resolveMobileSessionConfig(validConfig({ fetch: fetchStub, crypto }));

    expect(resolved.crypto).toBe(crypto);
    expect(resolved.fetch).toBe(fetchStub);
  });
});

describe("apiRoot", () => {
  it.each([
    "https://api.example.com",
    "https://api.example.com/api",
    "https://api.example.com:8443",
    "http://127.0.0.1",
    "http://127.0.0.1:8080",
    "http://127.0.0.1:8080/api",
    "http://[::1]",
    "http://[::1]:3000",
  ])("accepte %s", (apiRoot) => {
    expect(() => resolveMobileSessionConfig(validConfig({ apiRoot }))).not.toThrow();
  });

  it.each([
    ["http hors loopback", "http://api.example.com"],
    ["http localhost", "http://localhost:8080"],
    ["http 127.0.0.2", "http://127.0.0.2"],
    ["http 127.0.0.1 suffixé", "http://127.0.0.1.evil.example"],
    ["http 127.0.0.1 comme identifiant", "http://127.0.0.1@evil.example"],
    ["http [::2]", "http://[::2]"],
    ["identifiant", "https://user@api.example.com"],
    ["identifiant et mot de passe", "https://user:secret@api.example.com"],
    ["requête", "https://api.example.com?x=1"],
    ["requête vide", "https://api.example.com/?"],
    ["fragment", "https://api.example.com#x"],
    ["fragment vide", "https://api.example.com/#"],
    ["schéma ftp", "ftp://api.example.com"],
    ["schéma javascript", "javascript:alert(1)"],
    ["chemin relatif", "/api"],
    ["chaîne vide", ""],
    ["https sans hôte", "https://"],
  ])("refuse %s", (_label, apiRoot) => {
    expectInvalid({ apiRoot });
  });
});

describe("redirectUri", () => {
  it.each([
    "com.example.app:/oauth/callback",
    "fr.qvl.custhome:/cb",
    "https://app.example.com/oauth/callback",
    "https://app.example.com/cb",
    "https://app.example.com:8443/oauth/callback",
  ])("accepte %s", (redirectUri) => {
    expect(() => resolveMobileSessionConfig(validConfig({ redirectUri }))).not.toThrow();
  });

  it.each([
    ["http", "http://app.example.com/cb"],
    ["http loopback", "http://127.0.0.1:8080/cb"],
    ["HTTP en majuscules", "HTTP://app.example.com/cb"],
    ["javascript", "javascript:alert(1)"],
    ["JavaScript en casse mixte", "JavaScript:alert(1)"],
    ["data", "data:text/html,x"],
    ["point d'interrogation", "com.example.app:/oauth/callback?x=1"],
    ["dièse", "com.example.app:/oauth/callback#x"],
    ["pourcent", "com.example.app:/oauth/call%62ack"],
    ["espace", "com.example.app:/oauth/call back"],
    ["tabulation", "com.example.app:/oauth/call\tback"],
    ["saut de ligne", "com.example.app:/oauth/callback\n"],
    ["caractère nul", "com.example.app:/oauth/\u0000callback"],
    ["DEL", "com.example.app:/oauth/\u007fcallback"],
    ["contrôle C1", "com.example.app:/oauth/\u0085callback"],
    ["chaîne vide", ""],
    ["sans schéma", "/oauth/callback"],
    ["étoile", "com.example.app:/oauth/*"],
    ["arobase dans un schéma privé", "com.example.app:/oauth@callback"],
    ["identifiants https", "https://user@app.example.com/cb"],
    ["identifiants et mot de passe https", "https://user:secret@app.example.com/cb"],
    ["point-virgule", "com.example.app:/oauth;callback"],
    ["virgule", "com.example.app:/oauth,callback"],
    ["apostrophe", "com.example.app:/oauth'callback"],
    ["guillemet", 'com.example.app:/oauth"callback'],
    ["barre oblique inverse", "com.example.app:/oauth\\callback"],
    ["file", "file:///etc/passwd"],
    ["about", "about:blank"],
    ["blob", "blob:https://app.example.com/uuid"],
    ["intent", "intent://cb#Intent;scheme=x;end"],
    ["vbscript", "vbscript:msgbox(1)"],
    ["schéma sans point", "myapp:/cb"],
    ["HTTPS en majuscules", "HTTPS://app.example.com/cb"],
    ["https sans hôte", "https:///cb"],
    ["https sans barres", "https:app.example.com/cb"],
    ["https sans chemin", "https://app.example.com"],
    ["https au chemin réduit à /", "https://app.example.com/"],
    ["https hôte en majuscules", "https://APP.example.com/cb"],
    ["https port 443 explicite", "https://app.example.com:443/cb"],
    ["https port 0443 explicite", "https://app.example.com:0443/cb"],
  ])("refuse %s", (_label, redirectUri) => {
    expectInvalid({ redirectUri });
  });
});

describe("clientId", () => {
  it.each(["abc", "example-android", "com.example_app.v2", "a".repeat(64), "0.9"])(
    "accepte %s",
    (clientId) => {
      expect(() => resolveMobileSessionConfig(validConfig({ clientId }))).not.toThrow();
    },
  );

  it.each([
    ["trop court", "ab"],
    ["trop long", "a".repeat(65)],
    ["majuscule", "Example-android"],
    ["espace", "example android"],
    ["barre oblique", "example/android"],
    ["accent", "exemplé"],
    ["deux-points", "example:android"],
    ["saut de ligne final", "example-android\n"],
    ["chaîne vide", ""],
  ])("refuse %s", (_label, clientId) => {
    expectInvalid({ clientId });
  });
});
