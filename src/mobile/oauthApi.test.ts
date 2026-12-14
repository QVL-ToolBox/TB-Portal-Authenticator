import { describe, expect, it } from "vitest";
import { authorizeInBrowser } from "./authorizeInBrowser";
import { MobileAuthError } from "./MobileAuthError";
import type { MobileSessionConfig } from "./mobileTypes";
import { authorizeUrl } from "./oauthApi";
import { s256Challenge, webCryptoPkce } from "./pkce";
import { resolveMobileSessionConfig } from "./resolveMobileSessionConfig";

const AUTHORIZE_PARAMS = [
  "client_id",
  "redirect_uri",
  "response_type",
  "code_challenge",
  "code_challenge_method",
  "state",
];
const CODE = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

function mobileConfig(openBrowser: MobileSessionConfig["openBrowser"]): MobileSessionConfig {
  return {
    apiRoot: "https://api.example.com",
    clientId: "example-android",
    redirectUri: "com.example.app:/oauth/callback",
    store: {
      get: async () => null,
      set: async () => undefined,
      remove: async () => undefined,
    },
    openBrowser,
  };
}

function authRootOf(apiRoot: string): string {
  return resolveMobileSessionConfig({ ...mobileConfig(async () => ""), apiRoot }).authRoot;
}

function parsedAuthorizeUrl(state = "Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ01"): URL {
  return new URL(
    authorizeUrl(authRootOf("https://api.example.com"), {
      clientId: "example-android",
      redirectUri: "com.example.app:/oauth/callback",
      codeChallenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
      state,
    }),
  );
}

describe("URL d'autorisation", () => {
  it("vise ${apiRoot}/auth/v1/oauth/authorize en https, sans identifiants ni fragment", () => {
    const url = parsedAuthorizeUrl();

    expect(url.origin).toBe("https://api.example.com");
    expect(url.pathname).toBe("/auth/v1/oauth/authorize");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
    expect(url.hash).toBe("");
  });

  it("porte exactement les six paramètres, chacun une seule fois", () => {
    const params = parsedAuthorizeUrl().searchParams;

    expect([...new Set(params.keys())].sort()).toEqual([...AUTHORIZE_PARAMS].sort());
    for (const name of AUTHORIZE_PARAMS) {
      expect(params.getAll(name)).toHaveLength(1);
    }
  });

  it("porte les valeurs attendues, avec response_type=code et code_challenge_method=S256", () => {
    const params = parsedAuthorizeUrl().searchParams;

    expect(params.get("client_id")).toBe("example-android");
    expect(params.get("redirect_uri")).toBe("com.example.app:/oauth/callback");
    expect(params.get("response_type")).toBe("code");
    expect(params.get("code_challenge")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("state")).toBe("Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ0Qk3x9_-aZ01");
  });

  it("encode la redirectUri dans la requête", () => {
    expect(parsedAuthorizeUrl().search).toContain(
      "redirect_uri=com.example.app%3A%2Foauth%2Fcallback",
    );
  });

  it("encode les caractères réservés sans injecter de paramètre", () => {
    const url = parsedAuthorizeUrl("a+b&c=d#e f");

    expect(url.searchParams.get("state")).toBe("a+b&c=d#e f");
    expect(url.searchParams.getAll("c")).toEqual([]);
    expect(url.hash).toBe("");
  });

  it("vise le loopback toléré tel quel", () => {
    const url = new URL(
      authorizeUrl(authRootOf("http://127.0.0.1:8080"), {
        clientId: "example-android",
        redirectUri: "com.example.app:/oauth/callback",
        codeChallenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
        state: "s",
      }),
    );

    expect(`${url.origin}${url.pathname}`).toBe("http://127.0.0.1:8080/auth/v1/oauth/authorize");
  });
});

describe("autorisation dans le navigateur", () => {
  it("ouvre l'URL d'autorisation avec redirectUri et rend le code et le vérificateur du défi", async () => {
    const opened: { url: string; redirectUri: string }[] = [];
    const config = resolveMobileSessionConfig(
      mobileConfig(async (url, redirectUri) => {
        opened.push({ url, redirectUri });
        const state = new URL(url).searchParams.get("state");
        return `${redirectUri}?code=${CODE}&state=${state}`;
      }),
    );

    const grant = await authorizeInBrowser(config);

    expect(opened).toHaveLength(1);
    expect(opened[0].redirectUri).toBe("com.example.app:/oauth/callback");
    const challenge = new URL(opened[0].url).searchParams.get("code_challenge");
    expect(grant.code).toBe(CODE);
    expect(grant.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    await expect(s256Challenge(grant.codeVerifier, webCryptoPkce())).resolves.toBe(challenge);
  });

  it("tire un nouveau vérificateur et un nouveau state à chaque connexion", async () => {
    const urls: URL[] = [];
    const config = resolveMobileSessionConfig(
      mobileConfig(async (url, redirectUri) => {
        urls.push(new URL(url));
        return `${redirectUri}?code=${CODE}&state=${new URL(url).searchParams.get("state")}`;
      }),
    );

    const first = await authorizeInBrowser(config);
    const second = await authorizeInBrowser(config);

    expect(first.codeVerifier).not.toBe(second.codeVerifier);
    expect(urls[0].searchParams.get("state")).not.toBe(urls[1].searchParams.get("state"));
  });

  it.each([
    ["un state différent", (redirectUri: string) => `${redirectUri}?code=${CODE}&state=autre`],
    ["une autre URI", () => `com.evil.app:/oauth/callback?code=${CODE}&state=x`],
    [
      "un refus",
      (redirectUri: string, state: string) => `${redirectUri}?error=access_denied&state=${state}`,
    ],
  ])("rejette par MobileAuthError un retour avec %s", async (_label, buildCallback) => {
    const config = resolveMobileSessionConfig(
      mobileConfig(async (url, redirectUri) =>
        buildCallback(redirectUri, new URL(url).searchParams.get("state") ?? ""),
      ),
    );

    await expect(authorizeInBrowser(config)).rejects.toBeInstanceOf(MobileAuthError);
  });
});
