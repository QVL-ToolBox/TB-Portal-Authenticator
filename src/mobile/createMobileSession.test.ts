import { describe, expect, it, vi } from "vitest";
import { createMobileSession } from "./createMobileSession";
import { MobileAuthError } from "./MobileAuthError";
import type { BrowserLauncher, MobileSession, SecureStore } from "./mobileTypes";
import { s256Challenge, webCryptoPkce } from "./pkce";

const API_ROOT = "https://api.example.com";
const TOKEN_URL = `${API_ROOT}/auth/v1/oauth/token`;
const REVOKE_URL = `${API_ROOT}/auth/v1/oauth/revoke`;
const CLIENT_ID = "example-android";
const REDIRECT_URI = "com.example.app:/oauth/callback";
const CODE = "c0de".repeat(16);

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  credentials: RequestCredentials | undefined;
  redirect: RequestRedirect | undefined;
  body: string | undefined;
}

type Handler = (call: RecordedCall) => Response | undefined | Promise<Response | undefined>;

type StoreOperation = "get" | "set" | "remove";

type StoreInterceptor = (operation: StoreOperation, value: string | undefined) => unknown;

interface MemoryStore extends SecureStore {
  entries: Map<string, string>;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function tokenBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    access_token: "access-1",
    token_type: "Bearer",
    expires_in: 900,
    refresh_token: "refresh-1",
    device_id: "device-1",
    device_secret: "secret-1",
    ...overrides,
  };
}

function memoryStore(events: string[], intercept: StoreInterceptor = () => undefined): MemoryStore {
  const entries = new Map<string, string>();
  return {
    entries,
    get: async (key) => {
      await intercept("get", entries.get(key));
      return entries.get(key) ?? null;
    },
    set: async (key, value) => {
      await intercept("set", value);
      events.push(`store:set ${value}`);
      entries.set(key, value);
    },
    remove: async (key) => {
      await intercept("remove", entries.get(key));
      events.push(`store:remove ${entries.get(key) ?? ""}`);
      entries.delete(key);
    },
  };
}

function gate() {
  let open!: () => void;
  let markReached!: () => void;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  const reached = new Promise<void>((resolve) => {
    markReached = resolve;
  });
  return {
    open,
    reached,
    pass: async () => {
      markReached();
      await opened;
    },
  };
}

function bodyOf(call: RecordedCall): Record<string, unknown> {
  return JSON.parse(call.body ?? "null") as Record<string, unknown>;
}

function stateOf(url: string): string {
  return new URL(url).searchParams.get("state") ?? "";
}

function recordCall(input: RequestInfo | URL, init: RequestInit | undefined): RecordedCall {
  const request = input instanceof Request ? input : undefined;
  return {
    url: request ? request.url : String(input),
    method: (init?.method ?? request?.method ?? "GET").toUpperCase(),
    headers: new Headers(init?.headers ?? request?.headers),
    credentials: init?.credentials ?? request?.credentials,
    redirect: init?.redirect ?? request?.redirect,
    body: typeof init?.body === "string" ? init.body : undefined,
  };
}

function createHarness(
  options: {
    handler?: Handler;
    store?: MemoryStore;
    events?: string[];
    browser?: BrowserLauncher;
    storeInterceptor?: StoreInterceptor;
  } = {},
) {
  const events = options.events ?? [];
  const store = options.store ?? memoryStore(events, options.storeInterceptor);
  const calls: RecordedCall[] = [];
  const openedUrls: string[] = [];
  let validAccessToken: string | undefined;
  let refreshCount = 0;

  const defaultHandler = (call: RecordedCall): Response => {
    if (call.url === TOKEN_URL && bodyOf(call).grant_type === "authorization_code") {
      validAccessToken = "access-1";
      return json(200, tokenBody());
    }
    if (call.url === TOKEN_URL && bodyOf(call).grant_type === "refresh_token") {
      refreshCount += 1;
      validAccessToken = `access-${refreshCount + 1}`;
      return json(
        200,
        tokenBody({
          access_token: validAccessToken,
          refresh_token: `refresh-${refreshCount + 1}`,
          device_secret: undefined,
        }),
      );
    }
    if (call.url === REVOKE_URL) return json(200, { message: "Déconnecté." });
    if (call.method === "DELETE") return json(200, { devices: [] });
    if (validAccessToken && call.headers.get("Authorization") === `Bearer ${validAccessToken}`) {
      return json(200, { path: new URL(call.url).pathname });
    }
    return json(401, { error: "unauthorized", message: "Non authentifié." });
  };

  const fakeFetch: typeof fetch = async (input, init) => {
    const call = recordCall(input, init);
    calls.push(call);
    events.push(`fetch:${call.method} ${call.url} ${call.headers.get("Authorization") ?? ""}`);
    return (await options.handler?.(call)) ?? defaultHandler(call);
  };

  const browser: BrowserLauncher =
    options.browser ??
    (async (url, redirectUri) => `${redirectUri}?code=${CODE}&state=${stateOf(url)}`);

  const openSession = (): MobileSession =>
    createMobileSession({
      apiRoot: API_ROOT,
      clientId: CLIENT_ID,
      redirectUri: REDIRECT_URI,
      store,
      fetch: fakeFetch,
      openBrowser: async (url, redirectUri) => {
        openedUrls.push(url);
        return browser(url, redirectUri);
      },
    });

  return {
    session: openSession(),
    openSession,
    store,
    events,
    calls,
    openedUrls,
    expireAccessToken: () => {
      validAccessToken = undefined;
    },
    tokenCalls: () => calls.filter((call) => call.url === TOKEN_URL),
    callsTo: (url: string) => calls.filter((call) => call.url === url),
    storedValues: () => [...store.entries.values()],
  };
}

async function loggedInHarness(options: Parameters<typeof createHarness>[0] = {}) {
  const harness = createHarness(options);
  await harness.session.login();
  return harness;
}

async function rejectionOf(action: Promise<unknown>): Promise<MobileAuthError> {
  const error = await action.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(MobileAuthError);
  return error as MobileAuthError;
}

function expectNoAmbientCredentials(call: RecordedCall): void {
  expect(call.credentials).toBe("omit");
  expect(call.headers.has("Cookie")).toBe(false);
}

describe("connexion : échange du code", () => {
  it("poste le corps exact de l'échange vers /auth/v1/oauth/token, sans device_secret au premier login", async () => {
    const harness = await loggedInHarness();

    const [exchange] = harness.tokenCalls();
    expect(harness.tokenCalls()).toHaveLength(1);
    expect(exchange.method).toBe("POST");
    expect(exchange.headers.get("Content-Type")).toContain("application/json");
    const body = bodyOf(exchange);
    expect(body).toEqual({
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code: CODE,
      code_verifier: body.code_verifier,
    });
    const challenge = new URL(harness.openedUrls[0]).searchParams.get("code_challenge");
    await expect(s256Challenge(String(body.code_verifier), webCryptoPkce())).resolves.toBe(
      challenge,
    );
  });

  it("n'envoie ni client_secret, ni null, ni Authorization, ni cookie sur /oauth/token", async () => {
    const harness = await loggedInHarness();
    harness.expireAccessToken();
    await harness.session.request("/items");

    for (const call of harness.tokenCalls()) {
      expect(call.body).not.toContain("client_secret");
      expect(call.body).not.toContain("null");
      expect(call.headers.has("Authorization")).toBe(false);
      expectNoAmbientCredentials(call);
    }
    expect(harness.tokenCalls()).toHaveLength(2);
  });

  it("renvoie le secret d'appareil détenu lors d'une connexion suivante", async () => {
    const harness = await loggedInHarness();
    await harness.session.logout();

    await harness.session.login();

    const secondExchange = bodyOf(harness.tokenCalls()[1]);
    expect(secondExchange).toEqual({
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code: CODE,
      code_verifier: secondExchange.code_verifier,
      device_secret: "secret-1",
    });
  });

  it("enregistre le refresh token et le secret d'appareil rendus, jamais l'access token", async () => {
    const harness = await loggedInHarness();

    expect(harness.storedValues()).toEqual(expect.arrayContaining(["refresh-1", "secret-1"]));
    expect(harness.storedValues()).not.toContain("access-1");
  });

  it("n'enregistre aucun secret d'appareil quand la réponse n'en rend pas", async () => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.url === TOKEN_URL ? json(200, tokenBody({ device_secret: undefined })) : undefined,
    });

    expect(harness.storedValues()).toContain("refresh-1");
    expect(harness.storedValues()).not.toContain("secret-1");
    expect(harness.events.filter((event) => event.startsWith("store:set"))).not.toContain(
      "store:set undefined",
    );
  });

  it("ne rouvre qu'un navigateur pour deux login() simultanés", async () => {
    let releaseBrowser!: () => void;
    const browserReleased = new Promise<void>((resolve) => {
      releaseBrowser = resolve;
    });
    const harness = createHarness({
      browser: async (url, redirectUri) => {
        await browserReleased;
        return `${redirectUri}?code=${CODE}&state=${stateOf(url)}`;
      },
    });

    const logins = Promise.all([harness.session.login(), harness.session.login()]);
    releaseBrowser();
    await logins;

    expect(harness.openedUrls).toHaveLength(1);
    expect(harness.tokenCalls()).toHaveLength(1);
  });

  it("lève browser_cancelled sans échange quand openBrowser est rejeté", async () => {
    const harness = createHarness({
      browser: async () => {
        throw new Error("fermé par l'utilisateur");
      },
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("browser_cancelled");
    expect(harness.calls).toHaveLength(0);
  });

  it("lève une MobileAuthError sans échange quand le state du retour diffère", async () => {
    const harness = createHarness({
      browser: async (_url, redirectUri) => `${redirectUri}?code=${CODE}&state=autre`,
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("state_mismatch");
    expect(harness.calls).toHaveLength(0);
  });

  it("termine le flux sans échange sur un retour error=access_denied", async () => {
    const harness = createHarness({
      browser: async (url, redirectUri) =>
        `${redirectUri}?error=access_denied&state=${stateOf(url)}`,
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("access_denied");
    expect(harness.calls).toHaveLength(0);
  });

  it("remonte device_not_allowed en 403 sans rien enregistrer", async () => {
    const harness = createHarness({
      handler: (call) =>
        call.url === TOKEN_URL
          ? json(403, { error: "device_not_allowed", message: "Appareil non autorisé." })
          : undefined,
    });

    const error = await rejectionOf(harness.session.login());

    expect(error.status).toBe(403);
    expect(error.code).toBe("device_not_allowed");
    expect(harness.storedValues()).toEqual([]);
  });

  it.each([
    ["access_token manquant", { access_token: undefined }],
    ["refresh_token manquant", { refresh_token: undefined }],
    ["device_id manquant", { device_id: undefined }],
    ["token_type autre que Bearer", { token_type: "MAC" }],
    ["token_type en minuscules", { token_type: "bearer" }],
    ["expires_in en chaîne", { expires_in: "900" }],
    ["expires_in absent", { expires_in: undefined }],
    ["access_token non chaîne", { access_token: 42 }],
  ])("lève invalid_response pour une réponse de jetons avec %s", async (_label, overrides) => {
    const harness = createHarness({
      handler: (call) => (call.url === TOKEN_URL ? json(200, tokenBody(overrides)) : undefined),
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("invalid_response");
  });

  it("lève invalid_response pour une réponse de jetons qui n'est pas un objet JSON", async () => {
    const harness = createHarness({
      handler: (call) => (call.url === TOKEN_URL ? new Response("pas du json") : undefined),
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("invalid_response");
  });
});

describe("requêtes authentifiées", () => {
  it("appelle apiRoot + chemin avec le Bearer, sans cookie, et rend le JSON", async () => {
    const harness = await loggedInHarness();

    const result = await harness.session.request<{ path: string }>("/portal/items");

    const call = harness.calls.at(-1)!;
    expect(call.url).toBe(`${API_ROOT}/portal/items`);
    expect(call.headers.get("Authorization")).toBe("Bearer access-1");
    expectNoAmbientCredentials(call);
    expect(result).toEqual({ path: "/portal/items" });
  });

  it("force credentials omit et retire le Cookie fourni par l'appelant", async () => {
    const harness = await loggedInHarness();

    await harness.session.request("/items", {
      credentials: "include",
      headers: { Cookie: "app_token=volé" },
    });

    expectNoAmbientCredentials(harness.calls.at(-1)!);
  });

  it("rafraîchit une fois sur 401 avec le corps exact puis rejoue avec le nouveau jeton", async () => {
    const harness = await loggedInHarness();
    harness.expireAccessToken();

    await expect(harness.session.request("/items")).resolves.toEqual({ path: "/items" });

    const refresh = harness.tokenCalls()[1];
    expect(bodyOf(refresh)).toEqual({
      grant_type: "refresh_token",
      client_id: CLIENT_ID,
      refresh_token: "refresh-1",
      device_secret: "secret-1",
    });
    expectNoAmbientCredentials(refresh);
    const apiCalls = harness.callsTo(`${API_ROOT}/items`);
    expect(apiCalls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer access-1",
      "Bearer access-2",
    ]);
  });

  it("persiste le nouveau refresh token avant de rejouer la requête", async () => {
    const harness = await loggedInHarness();
    harness.expireAccessToken();

    await harness.session.request("/items");

    const persisted = harness.events.indexOf("store:set refresh-2");
    const replayed = harness.events.indexOf(`fetch:GET ${API_ROOT}/items Bearer access-2`);
    expect(persisted).toBeGreaterThan(-1);
    expect(replayed).toBeGreaterThan(persisted);
    expect(harness.storedValues()).not.toContain("access-2");
    expect(harness.storedValues()).not.toContain("refresh-1");
  });

  it("ne rejoue qu'une fois et remonte le 401 qui suit le rejeu", async () => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.url === `${API_ROOT}/items`
          ? json(401, { error: "unauthorized", message: "Non." })
          : undefined,
    });

    const error = await rejectionOf(harness.session.request("/items"));

    expect(error.status).toBe(401);
    expect(harness.callsTo(`${API_ROOT}/items`)).toHaveLength(2);
    expect(harness.tokenCalls()).toHaveLength(2);
  });

  it("ne lance qu'un rafraîchissement pour 5 requêtes concurrentes en 401", async () => {
    const harness = await loggedInHarness();
    harness.expireAccessToken();

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, index) => harness.session.request(`/items/${index}`)),
    );

    expect(
      harness.tokenCalls().filter((call) => bodyOf(call).grant_type === "refresh_token"),
    ).toHaveLength(1);
    expect(results).toEqual(Array.from({ length: 5 }, (_, index) => ({ path: `/items/${index}` })));
  });

  it("rafraîchit d'abord quand aucun access token n'est en mémoire après un redémarrage", async () => {
    const harness = await loggedInHarness();
    const restarted = harness.openSession();
    const callsBefore = harness.calls.length;

    await expect(restarted.isLoggedIn()).resolves.toBe(true);
    await expect(restarted.request("/items")).resolves.toEqual({ path: "/items" });

    const afterRestart = harness.calls.slice(callsBefore);
    expect(afterRestart.map((call) => call.url)).toEqual([TOKEN_URL, `${API_ROOT}/items`]);
    expect(afterRestart[1].headers.get("Authorization")).toBe("Bearer access-2");
  });

  it("efface le refresh token, garde le secret d'appareil et remonte invalid_grant", async () => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.url === TOKEN_URL && bodyOf(call).grant_type === "refresh_token"
          ? json(400, { error: "invalid_grant", message: "Autorisation refusée." })
          : undefined,
    });
    harness.expireAccessToken();

    const error = await rejectionOf(harness.session.request("/items"));

    expect(error.code).toBe("invalid_grant");
    expect(harness.storedValues()).not.toContain("refresh-1");
    expect(harness.storedValues()).toContain("secret-1");
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("lève not_logged_in sans appel réseau quand aucun refresh token n'est stocké", async () => {
    const harness = createHarness();

    expect((await rejectionOf(harness.session.request("/items"))).code).toBe("not_logged_in");
    expect(harness.calls).toHaveLength(0);
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("lève not_logged_in sans appel à /oauth/token quand le secret d'appareil manque", async () => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.url === TOKEN_URL ? json(200, tokenBody({ device_secret: undefined })) : undefined,
    });
    const restarted = harness.openSession();
    const tokenCallsBefore = harness.tokenCalls().length;

    expect((await rejectionOf(restarted.request("/items"))).code).toBe("not_logged_in");
    expect(harness.tokenCalls()).toHaveLength(tokenCallsBefore);
  });

  it.each([
    ["sans / initial", "items"],
    ["vers un autre hôte en //", "//evil.example/items"],
    ["avec barre oblique inverse", "/\\evil.example/items"],
    ["en barre oblique inverse initiale", "\\\\evil.example/items"],
    ["vers un autre hôte en @", "@evil.example/items"],
    ["URL absolue", "https://evil.example/items"],
    ["chaîne vide", ""],
  ])("refuse un chemin %s sans envoyer le Bearer ailleurs", async (_label, path) => {
    const harness = await loggedInHarness();
    const callsBefore = harness.calls.length;

    expect((await rejectionOf(harness.session.request(path))).code).toBe("invalid_path");
    expect(harness.calls).toHaveLength(callsBefore);
  });

  it("n'envoie jamais le Bearer vers un autre hôte qu'apiRoot", async () => {
    const harness = await loggedInHarness();

    await Promise.allSettled(
      [
        "/items",
        "//evil.example/x",
        "/\\evil.example/x",
        "@evil.example",
        "/%2F%2Fevil.example",
      ].map((path) => harness.session.request(path)),
    );

    const withBearer = harness.calls.filter((recorded) => recorded.headers.has("Authorization"));
    expect(withBearer.length).toBeGreaterThan(0);
    for (const call of withBearer) {
      expect(new URL(call.url).origin).toBe(API_ROOT);
    }
  });
});

describe("erreurs de transport", () => {
  it("rend une MobileAuthError au code indéfini pour un corps d'erreur illisible", async () => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.url === `${API_ROOT}/items`
          ? new Response("<html>panne</html>", { status: 500 })
          : undefined,
    });

    const error = await rejectionOf(harness.session.request("/items"));

    expect(error.status).toBe(500);
    expect(error.code).toBeUndefined();
  });

  it("rend network_error quand fetch échoue", async () => {
    const harness = await loggedInHarness({
      handler: (call) => {
        if (call.url === `${API_ROOT}/items`) throw new TypeError("fetch failed");
        return undefined;
      },
    });

    expect((await rejectionOf(harness.session.request("/items"))).code).toBe("network_error");
  });

  it("relance telle quelle une AbortError", async () => {
    const abort = new DOMException("Interrompu", "AbortError");
    const harness = await loggedInHarness({
      handler: (call) => {
        if (call.url === `${API_ROOT}/items`) throw abort;
        return undefined;
      },
    });

    await expect(harness.session.request("/items")).rejects.toBe(abort);
  });
});

describe("déconnexion", () => {
  it("révoque avec le corps exact puis oublie le refresh token en gardant le secret d'appareil", async () => {
    const harness = await loggedInHarness();

    await harness.session.logout();

    const [revoke] = harness.callsTo(REVOKE_URL);
    expect(revoke.method).toBe("POST");
    expect(bodyOf(revoke)).toEqual({ client_id: CLIENT_ID, refresh_token: "refresh-1" });
    expect(revoke.headers.has("Authorization")).toBe(false);
    expectNoAmbientCredentials(revoke);
    expect(harness.storedValues()).not.toContain("refresh-1");
    expect(harness.storedValues()).toContain("secret-1");
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("n'utilise plus l'access token après la déconnexion", async () => {
    const harness = await loggedInHarness();
    await harness.session.logout();
    const callsBefore = harness.calls.length;

    expect((await rejectionOf(harness.session.request("/items"))).code).toBe("not_logged_in");
    expect(harness.calls).toHaveLength(callsBefore);
  });

  it.each([
    ["réseau", () => Promise.reject(new TypeError("fetch failed"))],
    ["500", () => Promise.resolve(json(500, { error: "internal", message: "Panne." }))],
  ])("efface localement et rejette quand la révocation échoue (%s)", async (_label, failure) => {
    const harness = await loggedInHarness({
      handler: (call) => (call.url === REVOKE_URL ? failure() : undefined),
    });

    await expect(harness.session.logout()).rejects.toBeInstanceOf(MobileAuthError);

    expect(harness.storedValues()).not.toContain("refresh-1");
    expect(harness.storedValues()).toContain("secret-1");
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });
});

describe("révocation d'appareil", () => {
  it("supprime l'appareil courant par DELETE avec Bearer et efface ses clés", async () => {
    const harness = await loggedInHarness();

    await harness.session.revokeDevice("device-1");

    const [deletion] = harness.callsTo(`${API_ROOT}/auth/v1/me/devices/device-1`);
    expect(deletion.method).toBe("DELETE");
    expect(deletion.headers.get("Authorization")).toBe("Bearer access-1");
    expect(deletion.body).toBeUndefined();
    expectNoAmbientCredentials(deletion);
    expect(harness.storedValues()).not.toContain("secret-1");
  });

  it("garde le stockage intact pour un autre appareil", async () => {
    const harness = await loggedInHarness();
    const before = new Map(harness.store.entries);

    await harness.session.revokeDevice("device-2");

    expect(harness.callsTo(`${API_ROOT}/auth/v1/me/devices/device-2`)).toHaveLength(1);
    expect(harness.store.entries).toEqual(before);
  });

  it.each([
    [404, "not_found"],
    [400, "invalid_request"],
  ])("rend une MobileAuthError %i sans toucher au stockage", async (status, code) => {
    const harness = await loggedInHarness({
      handler: (call) =>
        call.method === "DELETE" ? json(status, { error: code, message: "Refusé." }) : undefined,
    });
    const before = new Map(harness.store.entries);

    const error = await rejectionOf(harness.session.revokeDevice("device-1"));

    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(harness.store.entries).toEqual(before);
  });
});

function gatedBrowser(immediateOpenings: number) {
  let openings = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const browser: BrowserLauncher = async (url, redirectUri) => {
    openings += 1;
    if (openings > immediateOpenings) await gate;
    return `${redirectUri}?code=${CODE}&state=${stateOf(url)}`;
  };
  return { browser, release };
}

async function settlesWithin<T>(action: Promise<T>, milliseconds: number): Promise<T> {
  return Promise.race([
    action,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("action toujours en attente")), milliseconds),
    ),
  ]);
}

function observed<T>(action: Promise<T>): Promise<T> {
  action.catch(() => undefined);
  return action;
}

const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("contenu du SecureStore", () => {
  it("ne contient jamais que le refresh token et le secret d'appareil, quel que soit le parcours", async () => {
    const harness = await loggedInHarness();
    harness.expireAccessToken();
    await harness.session.request("/items");
    await harness.session.revokeDevice("device-2");
    await harness.openSession().request("/items");
    await harness.session.logout();
    await harness.session.login();
    await harness.session.revokeDevice("device-1");

    const written = harness.events
      .filter((event) => event.startsWith("store:set "))
      .map((event) => event.slice("store:set ".length));
    expect(written.length).toBeGreaterThan(0);
    for (const value of written) {
      expect(value).toMatch(/^(refresh-\d+|secret-1)$/);
    }
  });
});

describe("révocation d'appareil après redémarrage", () => {
  it("rafraîchit, supprime l'appareil courant puis efface les deux clés", async () => {
    const harness = await loggedInHarness();
    const restarted = harness.openSession();
    const callsBefore = harness.calls.length;

    await restarted.revokeDevice("device-1");

    const afterRestart = harness.calls.slice(callsBefore);
    expect(afterRestart.map((call) => `${call.method} ${call.url}`)).toEqual([
      `POST ${TOKEN_URL}`,
      `DELETE ${API_ROOT}/auth/v1/me/devices/device-1`,
    ]);
    expect(bodyOf(afterRestart[0]).grant_type).toBe("refresh_token");
    expect(harness.storedValues()).toEqual([]);
  });

  it("garde le refresh token et le secret pour un autre appareil", async () => {
    const harness = await loggedInHarness();
    const restarted = harness.openSession();

    await restarted.revokeDevice("device-2");

    expect(harness.callsTo(`${API_ROOT}/auth/v1/me/devices/device-2`)).toHaveLength(1);
    expect(harness.storedValues().sort()).toEqual(["refresh-2", "secret-1"]);
  });
});

describe("connexion supplantée", () => {
  it("rejette login_superseded sans échange quand logout survient navigateur ouvert, puis un nouveau login aboutit", async () => {
    const { browser, release } = gatedBrowser(0);
    const harness = createHarness({ browser });

    const login = observed(harness.session.login());
    await nextTurn();
    await settlesWithin(harness.session.logout(), 1000);
    release();

    expect((await rejectionOf(login)).code).toBe("login_superseded");
    expect(harness.tokenCalls()).toHaveLength(0);
    expect(harness.storedValues()).toEqual([]);
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);

    await harness.session.login();

    expect(harness.openedUrls).toHaveLength(2);
    expect(harness.tokenCalls()).toHaveLength(1);
    await expect(harness.session.isLoggedIn()).resolves.toBe(true);
  });

  it("rejette login_superseded et ne garde rien quand l'appareil courant est révoqué navigateur ouvert", async () => {
    const { browser, release } = gatedBrowser(1);
    const harness = await loggedInHarness({ browser });
    const tokenCallsBefore = harness.tokenCalls().length;

    const login = observed(harness.session.login());
    await nextTurn();
    await settlesWithin(harness.session.revokeDevice("device-1"), 1000);
    release();

    expect((await rejectionOf(login)).code).toBe("login_superseded");
    const exchangesAfter = harness.tokenCalls().length - tokenCallsBefore;
    expect(harness.callsTo(REVOKE_URL)).toHaveLength(exchangesAfter);
    expect(harness.storedValues()).toEqual([]);
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("rejette login_superseded, révoque le jeton reçu et ne garde que le secret d'appareil quand logout survient pendant l'écriture des jetons", async () => {
    const write = gate();
    let firstSet = true;
    const harness = createHarness({
      storeInterceptor: async (operation) => {
        if (operation !== "set" || !firstSet) return;
        firstSet = false;
        await write.pass();
      },
    });

    const login = observed(harness.session.login());
    await write.reached;
    const logout = observed(harness.session.logout());
    await nextTurn();
    write.open();
    await Promise.allSettled([logout]);

    expect((await rejectionOf(login)).code).toBe("login_superseded");
    expect(harness.callsTo(REVOKE_URL).map(bodyOf)).toContainEqual({
      client_id: CLIENT_ID,
      refresh_token: "refresh-1",
    });
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
    const callsBefore = harness.calls.length;
    expect((await rejectionOf(harness.session.request("/items"))).code).toBe("not_logged_in");
    expect(harness.calls).toHaveLength(callsBefore);
    expect(harness.storedValues().filter((value) => value !== "secret-1")).toEqual([]);
  });

  it("n'annule pas un login en cours sur un invalid_grant au rafraîchissement", async () => {
    const { browser, release } = gatedBrowser(1);
    let exchanges = 0;
    const harness = await loggedInHarness({
      browser,
      handler: (call) => {
        if (call.url !== TOKEN_URL) return undefined;
        if (bodyOf(call).grant_type === "refresh_token") {
          return json(400, { error: "invalid_grant", message: "Autorisation refusée." });
        }
        exchanges += 1;
        return json(200, tokenBody({ refresh_token: `refresh-login-${exchanges}` }));
      },
    });
    harness.expireAccessToken();

    const login = observed(harness.session.login());
    await nextTurn();
    expect((await rejectionOf(harness.session.request("/items"))).code).toBe("invalid_grant");
    release();

    await expect(login).resolves.toBeUndefined();
    expect(harness.callsTo(REVOKE_URL)).toHaveLength(0);
    expect(harness.storedValues()).toContain("refresh-login-2");
    await expect(harness.session.isLoggedIn()).resolves.toBe(true);
  });
});

function gatedRefresh() {
  const refresh = gate();
  let held = false;
  const handler: Handler = async (call) => {
    if (call.url !== TOKEN_URL || bodyOf(call).grant_type !== "refresh_token" || held) {
      return undefined;
    }
    held = true;
    await refresh.pass();
    return undefined;
  };
  return { refresh, handler };
}

describe("déconnexion pendant un rafraîchissement ou une révocation", () => {
  it("rejette not_logged_in sans rafraîchir une requête en 401 pendant la révocation du logout", async () => {
    const revocation = gate();
    const harness = await loggedInHarness({
      handler: async (call) => {
        if (call.url === REVOKE_URL) await revocation.pass();
        return undefined;
      },
    });
    harness.expireAccessToken();
    const tokenCallsBefore = harness.tokenCalls().length;

    const logout = observed(harness.session.logout());
    await revocation.reached;
    const request = observed(harness.session.request("/items"));
    await nextTurn();
    revocation.open();
    await logout;

    expect((await rejectionOf(request)).code).toBe("not_logged_in");
    expect(harness.tokenCalls()).toHaveLength(tokenCallsBefore);
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("révoque le jeton reçu d'un rafraîchissement déjà en vol au logout et ne garde rien", async () => {
    const { refresh, handler } = gatedRefresh();
    const harness = await loggedInHarness({ handler });
    harness.expireAccessToken();

    const request = observed(harness.session.request("/items"));
    await refresh.reached;
    await settlesWithin(harness.session.logout(), 1000);
    refresh.open();

    await rejectionOf(request);
    expect(harness.storedValues().filter((value) => value.startsWith("refresh-"))).toEqual([]);
    expect(harness.callsTo(REVOKE_URL).map((call) => bodyOf(call).refresh_token)).toContain(
      "refresh-2",
    );
    await expect(harness.session.isLoggedIn()).resolves.toBe(false);
  });

  it("vide le store quand l'appareil courant est révoqué pendant un rafraîchissement en vol", async () => {
    const { refresh, handler } = gatedRefresh();
    const harness = await loggedInHarness({ handler });
    harness.expireAccessToken();

    const request = observed(harness.session.request("/items"));
    await refresh.reached;
    const revocation = observed(harness.session.revokeDevice("device-1"));
    await nextTurn();
    refresh.open();
    await Promise.allSettled([request, revocation]);

    expect(harness.storedValues()).toEqual([]);
  });

  it("n'écrase pas la session d'un nouveau login par un rafraîchissement ancien", async () => {
    const { refresh, handler: refreshHandler } = gatedRefresh();
    let exchanges = 0;
    const harness = await loggedInHarness({
      handler: (call) => {
        if (call.url === TOKEN_URL && bodyOf(call).grant_type === "authorization_code") {
          exchanges += 1;
          return json(200, tokenBody({ refresh_token: `refresh-login-${exchanges}` }));
        }
        return refreshHandler(call);
      },
    });
    harness.expireAccessToken();

    const staleRequest = observed(harness.session.request("/items"));
    await refresh.reached;
    await settlesWithin(harness.session.logout(), 1000);
    await harness.session.login();
    refresh.open();

    expect((await rejectionOf(staleRequest)).code).toBe("not_logged_in");
    expect(harness.storedValues()).toContain("refresh-login-2");
    expect(harness.storedValues()).not.toContain("refresh-2");
    await expect(harness.session.isLoggedIn()).resolves.toBe(true);
  });
});

const TOKEN_VALUE = /(access|refresh|secret)-[\w-]+/;

function failingOn(operation: StoreOperation): StoreInterceptor {
  return (attempted) => {
    if (attempted === operation) throw new Error("trousseau indisponible");
  };
}

describe("erreurs du SecureStore", () => {
  it("rejette storage_error et révoque le jeton reçu quand l'écriture échoue au login", async () => {
    const harness = createHarness({ storeInterceptor: failingOn("set") });

    const error = await rejectionOf(harness.session.login());

    expect(error.code).toBe("storage_error");
    expect(error.message).not.toMatch(TOKEN_VALUE);
    expect(harness.storedValues().filter((value) => value.startsWith("refresh-"))).toEqual([]);
    expect(harness.callsTo(REVOKE_URL).map(bodyOf)).toContainEqual({
      client_id: CLIENT_ID,
      refresh_token: "refresh-1",
    });
  });

  it("rejette storage_error, efface le refresh token stocké et révoque le jeton reçu quand l'écriture échoue au rafraîchissement", async () => {
    let failSets = false;
    const harness = await loggedInHarness({
      storeInterceptor: (operation) => {
        if (failSets && operation === "set") throw new Error("trousseau indisponible");
      },
    });
    failSets = true;
    harness.expireAccessToken();

    const error = await rejectionOf(harness.session.request("/items"));

    expect(error.code).toBe("storage_error");
    expect(error.message).not.toMatch(TOKEN_VALUE);
    expect(harness.storedValues()).not.toContain("refresh-1");
    expect(harness.callsTo(REVOKE_URL).map((call) => bodyOf(call).refresh_token)).toContain(
      "refresh-2",
    );
  });

  it("rejette storage_error quand la lecture échoue", async () => {
    let failGets = false;
    const harness = await loggedInHarness({
      storeInterceptor: (operation) => {
        if (failGets && operation === "get") throw new Error("trousseau indisponible");
      },
    });
    failGets = true;
    const restarted = harness.openSession();

    const requestError = await rejectionOf(restarted.request("/items"));
    const isLoggedInError = await rejectionOf(restarted.isLoggedIn());

    expect(requestError.code).toBe("storage_error");
    expect(isLoggedInError.code).toBe("storage_error");
    expect(requestError.message).not.toMatch(TOKEN_VALUE);
  });

  it.each([
    ["aucun échec", false, false],
    ["effacement seul en échec", true, false],
    ["révocation seule en échec", false, true],
    ["effacement et révocation en échec", true, true],
  ])("logout : %s", async (_label, removeFails, revokeFails) => {
    let armed = false;
    const harness = await loggedInHarness({
      storeInterceptor: (operation) => {
        if (armed && removeFails && operation === "remove") {
          throw new Error("trousseau indisponible");
        }
      },
      handler: (call) => {
        if (armed && revokeFails && call.url === REVOKE_URL) throw new TypeError("fetch failed");
        return undefined;
      },
    });
    armed = true;

    const outcome = await harness.session.logout().then(
      () => undefined,
      (reason: unknown) => reason,
    );

    expect(harness.callsTo(REVOKE_URL)).toHaveLength(1);
    if (!removeFails) await expect(harness.session.isLoggedIn()).resolves.toBe(false);
    if (!removeFails && !revokeFails) {
      expect(outcome).toBeUndefined();
      return;
    }
    expect(outcome).toBeInstanceOf(MobileAuthError);
    const error = outcome as MobileAuthError;
    expect(error.message).not.toMatch(TOKEN_VALUE);
    const codes = [error.code, (error.cause as MobileAuthError | undefined)?.code];
    if (removeFails) expect(codes).toContain("storage_error");
    if (revokeFails) expect(codes).toContain("network_error");
    if (removeFails && revokeFails) expect(error.cause).toBeInstanceOf(MobileAuthError);
  });
});

describe("redirections et réseau", () => {
  it("pose redirect: error sur toutes les requêtes", async () => {
    const harness = await loggedInHarness();
    await harness.session.request("/items");
    harness.expireAccessToken();
    await harness.session.request("/items");
    await harness.session.revokeDevice("device-2");
    await harness.session.logout();

    expect(harness.calls.length).toBeGreaterThanOrEqual(6);
    for (const call of harness.calls) {
      expect(call.redirect, `${call.method} ${call.url}`).toBe("error");
    }
  });

  it("rend network_error quand fetch rejette à l'échange du code", async () => {
    const harness = createHarness({
      handler: (call) => {
        if (call.url === TOKEN_URL) throw new TypeError("fetch failed");
        return undefined;
      },
    });

    expect((await rejectionOf(harness.session.login())).code).toBe("network_error");
    expect(harness.storedValues()).toEqual([]);
  });
});

function exchangeCounting(fallback: Handler = () => undefined): Handler {
  let exchanges = 0;
  return (call) => {
    if (call.url === TOKEN_URL && bodyOf(call).grant_type === "authorization_code") {
      exchanges += 1;
      return json(200, tokenBody({ refresh_token: `refresh-login-${exchanges}` }));
    }
    return fallback(call);
  };
}

function storedRefreshTokens(harness: ReturnType<typeof createHarness>): string[] {
  return harness.storedValues().filter((value) => value.startsWith("refresh-"));
}

function revokedTokens(harness: ReturnType<typeof createHarness>): unknown[] {
  return harness.callsTo(REVOKE_URL).map((call) => bodyOf(call).refresh_token);
}

describe("login sur une session existante", () => {
  it("remplace le refresh token et révoque l'ancien sans logout", async () => {
    const harness = await loggedInHarness({ handler: exchangeCounting() });

    await harness.session.login();

    expect(storedRefreshTokens(harness)).toEqual(["refresh-login-2"]);
    await vi.waitFor(() => expect(revokedTokens(harness)).toEqual(["refresh-login-1"]));
    expect(bodyOf(harness.callsTo(REVOKE_URL)[0])).toEqual({
      client_id: CLIENT_ID,
      refresh_token: "refresh-login-1",
    });
  });

  it("résout même si la révocation de l'ancien jeton échoue", async () => {
    const harness = await loggedInHarness({
      handler: exchangeCounting((call) => {
        if (call.url === REVOKE_URL) throw new TypeError("fetch failed");
        return undefined;
      }),
    });

    await expect(harness.session.login()).resolves.toBeUndefined();

    expect(storedRefreshTokens(harness)).toEqual(["refresh-login-2"]);
    await expect(harness.session.isLoggedIn()).resolves.toBe(true);
  });

  it("résout sans attendre une révocation de l'ancien jeton retenue", async () => {
    const revocation = gate();
    const harness = await loggedInHarness({
      handler: exchangeCounting(async (call) => {
        if (call.url === REVOKE_URL) await revocation.pass();
        return undefined;
      }),
    });

    await settlesWithin(harness.session.login(), 1000);

    expect(storedRefreshTokens(harness)).toEqual(["refresh-login-2"]);
    revocation.open();
  });

  it("ne révoque rien quand aucune session n'existait", async () => {
    const harness = await loggedInHarness();
    await nextTurn();

    expect(harness.callsTo(REVOKE_URL)).toHaveLength(0);
  });

  it("rejette not_logged_in un rafraîchissement ancien qui répond après le login, révoque son jeton et garde celui du login", async () => {
    const { refresh, handler } = gatedRefresh();
    const harness = await loggedInHarness({ handler: exchangeCounting(handler) });
    harness.expireAccessToken();

    const staleRequest = observed(harness.session.request("/items"));
    await refresh.reached;
    await harness.session.login();
    refresh.open();

    expect((await rejectionOf(staleRequest)).code).toBe("not_logged_in");
    expect(storedRefreshTokens(harness)).toEqual(["refresh-login-2"]);
    await vi.waitFor(() => expect(revokedTokens(harness)).toContain("refresh-2"));
  });

  it("démarre un rafraîchissement neuf avec le jeton du login pour une requête qui suit", async () => {
    const { refresh, handler } = gatedRefresh();
    const harness = await loggedInHarness({ handler: exchangeCounting(handler) });
    harness.expireAccessToken();
    const staleRequest = observed(harness.session.request("/items"));
    await refresh.reached;
    await harness.session.login();
    refresh.open();
    await Promise.allSettled([staleRequest]);
    harness.expireAccessToken();

    await expect(harness.session.request("/items")).resolves.toEqual({ path: "/items" });

    const refreshes = harness
      .tokenCalls()
      .filter((call) => bodyOf(call).grant_type === "refresh_token");
    expect(bodyOf(refreshes.at(-1)!).refresh_token).toBe("refresh-login-2");
  });

  it("écrase puis révoque le jeton d'un rafraîchissement écrit avant celui du login", async () => {
    const { browser, release } = gatedBrowser(1);
    const harness = await loggedInHarness({ browser, handler: exchangeCounting() });
    harness.expireAccessToken();

    const login = observed(harness.session.login());
    await nextTurn();
    await Promise.allSettled([harness.session.request("/items")]);
    expect(harness.storedValues()).toContain("refresh-2");
    release();
    await login;

    expect(storedRefreshTokens(harness)).toEqual(["refresh-login-2"]);
    await vi.waitFor(() => expect(revokedTokens(harness)).toContain("refresh-2"));
  });
});

describe("oubli de l'appareil courant", () => {
  it.each([
    ["le premier", 1],
    ["le second", 2],
  ])(
    "tente les deux effacements quand %s rejette, puis rejette storage_error",
    async (_label, failingAttempt) => {
      let armed = false;
      let attempts = 0;
      const harness = await loggedInHarness({
        storeInterceptor: (operation) => {
          if (!armed || operation !== "remove") return;
          attempts += 1;
          if (attempts === failingAttempt) throw new Error("trousseau indisponible");
        },
      });
      armed = true;

      const error = await rejectionOf(harness.session.revokeDevice("device-1"));

      expect(error.code).toBe("storage_error");
      expect(attempts).toBe(2);
      expect(harness.storedValues()).toHaveLength(1);
    },
  );
});
