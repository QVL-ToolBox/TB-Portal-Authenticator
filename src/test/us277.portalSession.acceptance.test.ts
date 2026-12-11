import { CanopApiError } from "@canop/ui";
import { describe, expect, it, vi } from "vitest";
import {
  AuthPortalConfigError,
  cookieIdentityCarrier,
  cookieLoginLauncher,
  createPortalSession,
  type PortalIdentityCarrier,
  type PortalLoginLauncher,
  type PortalRequest,
  type PortalSessionConfig,
} from "../index";
import { captureCookieWrites, captureDocumentNavigation } from "./authPortalTestKit";
import {
  apiError,
  AUTH_PORTAL_URL,
  backForwardRestore,
  failureOf,
  LOGIN_TARGET,
  PORTAL_USER,
  SESSION_EXPIRED,
  settle,
  SIGNED_IN,
  stubBackend,
  type Reply,
  type Routes,
} from "./portalSessionKit";

function openSession(routes: Routes = SIGNED_IN, config: Partial<PortalSessionConfig> = {}) {
  const backend = stubBackend(routes);
  const navigations = captureDocumentNavigation();
  const cookies = captureCookieWrites();
  const session = createPortalSession({ authPortalUrl: AUTH_PORTAL_URL, ...config });
  return { backend, navigations, cookies, session };
}

function startupErrorOf(config: unknown): unknown {
  try {
    createPortalSession(config as PortalSessionConfig);
  } catch (error) {
    return error;
  }
  return null;
}

const redirectCookiesIn = (cookies: string[], name: string) =>
  cookies.filter((cookie) => cookie.startsWith(`${name}=`));

const SESSION_LOST: Routes = {
  ...SESSION_EXPIRED,
  "GET /api/drive/files": apiError(401, "unauthorized"),
};

describe("US 277 - AC1 : fabrique configuree par l'URL d'auth, le cookie de retour et la racine d'API", () => {
  it("Given seule l'URL du portail d'auth, When me est appele, Then l'API d'auth est visee sous /api/auth", async () => {
    const { backend, session } = openSession();

    await expect(session.me()).resolves.toEqual(PORTAL_USER);

    expect(backend.requests).toEqual(["GET /api/auth/me"]);
  });

  it("Given seule l'URL du portail d'auth, When une requete metier part, Then elle vise la racine /api", async () => {
    const { backend, session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/files": { status: 200, body: [] },
    });

    await expect(session.request("/drive/files")).resolves.toEqual([]);

    expect(backend.requests).toEqual(["GET /api/drive/files"]);
  });

  it("Given une racine d'API personnalisee, When me et une requete metier partent, Then elles visent cette racine", async () => {
    const { backend, session } = openSession(
      {
        "GET /gateway/auth/me": { status: 200, body: PORTAL_USER },
        "GET /gateway/drive/files": { status: 200, body: [] },
      },
      { apiRoot: "/gateway" },
    );

    await session.me();
    await session.request("/drive/files");

    expect(backend.requests).toEqual(["GET /gateway/auth/me", "GET /gateway/drive/files"]);
  });

  it("Given une racine d'API terminee par une barre oblique, When me est appele, Then l'API d'auth est visee sans double barre", async () => {
    const { backend, session } = openSession(
      { "GET /gateway/auth/me": { status: 200, body: PORTAL_USER } },
      { apiRoot: "/gateway/" },
    );

    await expect(session.me()).resolves.toEqual(PORTAL_USER);

    expect(backend.requests).toEqual(["GET /gateway/auth/me"]);
  });

  it("Given aucun cookie configure, When la connexion est lancee, Then le cookie de retour par defaut auth_redirect est pose sans domaine", () => {
    const { cookies, session } = openSession();

    session.redirectToLogin();

    const written = redirectCookiesIn(cookies, "auth_redirect");
    expect(written).toHaveLength(1);
    expect(written[0]).not.toMatch(/domain=/i);
  });

  it("Given un nom et un domaine de cookie, When la connexion est lancee, Then le cookie de retour porte ce nom et ce domaine", () => {
    const { cookies, session } = openSession(SIGNED_IN, {
      redirect: { cookieName: "drive_redirect", cookieDomain: "example.test" },
    });

    session.redirectToLogin();

    const written = redirectCookiesIn(cookies, "drive_redirect");
    expect(written).toHaveLength(1);
    expect(written[0]).toMatch(/domain=example\.test/i);
    expect(redirectCookiesIn(cookies, "auth_redirect")).toEqual([]);
  });

  it("Given un domaine de cookie vide, When la connexion est lancee, Then le cookie de retour est pose sans domaine", () => {
    const { cookies, session } = openSession(SIGNED_IN, {
      redirect: { cookieName: "drive_redirect", cookieDomain: "" },
    });

    session.redirectToLogin();

    const written = redirectCookiesIn(cookies, "drive_redirect");
    expect(written).toHaveLength(1);
    expect(written[0]).not.toMatch(/domain=/i);
  });

  it("Given l'URL du portail d'auth, When on demande les CGU, Then l'URL pointe sur le portail d'auth", () => {
    const { session } = openSession();

    expect(session.cguUrl()).toBe(`${AUTH_PORTAL_URL}/cgu`);
    expect(session.cguUrl("#mentions")).toBe(`${AUTH_PORTAL_URL}/cgu#mentions`);
  });

  it.each([
    ["sans URL de portail d'auth", {}],
    ["avec une URL vide", { authPortalUrl: "" }],
    ["avec une URL invalide", { authPortalUrl: "pas une url" }],
    ["avec une URL ftp", { authPortalUrl: "ftp://auth.example.test" }],
    ["avec une URL javascript", { authPortalUrl: "javascript:alert(1)" }],
    ["avec une URL non textuelle", { authPortalUrl: 42 }],
    ["avec un chemin", { authPortalUrl: "https://auth.example.test/login" }],
    ["avec une racine d'API vide", { authPortalUrl: AUTH_PORTAL_URL, apiRoot: "" }],
    [
      "avec une racine d'API absolue",
      { authPortalUrl: AUTH_PORTAL_URL, apiRoot: "https://evil.test/api" },
    ],
    [
      "avec un nom de cookie vide",
      { authPortalUrl: AUTH_PORTAL_URL, redirect: { cookieName: "" } },
    ],
  ])(
    "Given une config %s, When la fabrique est appelee, Then elle refuse avec AuthPortalConfigError sans naviguer",
    (_label, config) => {
      stubBackend(SIGNED_IN);
      const navigations = captureDocumentNavigation();

      expect(startupErrorOf(config)).toBeInstanceOf(AuthPortalConfigError);
      expect(navigations).toEqual([]);
    },
  );

  it.each([
    ["undefined", undefined],
    ["null", null],
  ])(
    "Given une config %s, When la fabrique est appelee, Then elle refuse avec AuthPortalConfigError",
    (_label, config) => {
      expect(startupErrorOf(config)).toBeInstanceOf(AuthPortalConfigError);
    },
  );

  it("Given une config invalide, When la fabrique est appelee, Then aucun appel reseau n'est fait", () => {
    const backend = stubBackend(SIGNED_IN);

    startupErrorOf({ authPortalUrl: "" });

    expect(backend.requests).toEqual([]);
  });
});

describe("US 277 - AC2 : redirection vers la connexion unique, rearmee au retour arriere", () => {
  it("Given une session, When la connexion est lancee, Then le navigateur part vers l'URL de buildLoginUrl", () => {
    const { navigations, session } = openSession();

    session.redirectToLogin();

    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given une session, When la connexion est lancee, Then le cookie de retour contient la page courante", () => {
    window.history.replaceState({}, "", "/dossiers/42?vue=liste");
    const { cookies, session } = openSession();

    session.redirectToLogin();

    const [written] = redirectCookiesIn(cookies, "auth_redirect");
    expect(decodeURIComponent(written.split(";")[0].split("=")[1])).toBe(
      `${window.location.origin}/dossiers/42?vue=liste`,
    );
  });

  it("Given une session perdue deja redirigee, When d'autres appels la detectent encore, Then le navigateur ne part qu'une fois", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await failureOf(session.request("/drive/files"));
    await failureOf(session.request("/drive/files"));
    await failureOf(session.me());

    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given une redirection automatique puis un retour arriere restaure du cache, When la session est encore perdue, Then le navigateur repart", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await failureOf(session.request("/drive/files"));
    backForwardRestore(true);
    await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given un retour arriere rearme, When la session perdue est detectee deux fois, Then le navigateur ne repart qu'une fois de plus", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await failureOf(session.request("/drive/files"));
    backForwardRestore(true);
    await failureOf(session.request("/drive/files"));
    await failureOf(session.me());

    expect(navigations).toHaveLength(2);
  });

  it("Given une redirection automatique, When un pageshow non restaure du cache survient puis la session est encore perdue, Then la garde n'est pas rearmee", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await failureOf(session.request("/drive/files"));
    backForwardRestore(false);
    await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given me et des requetes en 401 simultanes, When ils echouent, Then une seule redirection a lieu", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await Promise.allSettled([
      session.me(),
      session.request("/drive/files"),
      session.request("/drive/files"),
    ]);
    await settle();

    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given plusieurs requetes en 401 simultanees, When elles echouent, Then une seule redirection a lieu", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/a": apiError(401, "unauthorized"),
      "GET /api/drive/b": apiError(401, "unauthorized"),
      "GET /api/drive/c": apiError(401, "unauthorized"),
    });

    await Promise.allSettled([
      session.request("/drive/a"),
      session.request("/drive/b"),
      session.request("/drive/c"),
    ]);

    expect(navigations).toEqual([LOGIN_TARGET]);
  });
});

describe("US 277 - AC3 : detection de session perdue", () => {
  it("Given /me en 401 et un refresh refuse, When me est appele, Then la connexion est lancee", async () => {
    const { backend, navigations, session } = openSession(SESSION_EXPIRED);

    await failureOf(session.me());

    expect(backend.requests).toContain("POST /api/auth/refresh");
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given une requete en 401 et un refresh refuse, When la requete est faite, Then la connexion est lancee", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/files": apiError(401, "unauthorized"),
    });

    await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it.each(["account_disabled", "account_pending"])(
    "Given une requete en 403 %s, When la requete est faite, Then la connexion est lancee",
    async (code) => {
      const { navigations, session } = openSession({
        ...SIGNED_IN,
        "GET /api/drive/files": apiError(403, code),
      });

      await failureOf(session.request("/drive/files"));

      expect(navigations).toEqual([LOGIN_TARGET]);
    },
  );

  it.each(["account_disabled", "account_pending"])(
    "Given /me en 401 puis un refresh en 403 %s, When me est appele, Then la connexion est lancee",
    async (code) => {
      const { navigations, session } = openSession({
        ...SESSION_EXPIRED,
        "POST /api/auth/refresh": apiError(403, code),
      });

      await failureOf(session.me());

      expect(navigations).toEqual([LOGIN_TARGET]);
    },
  );

  it.each(["missing_role", "forbidden", "csrf_failed"])(
    "Given une requete en 403 %s, When la requete est faite, Then la connexion n'est pas lancee",
    async (code) => {
      const { navigations, session } = openSession({
        ...SIGNED_IN,
        "GET /api/drive/files": apiError(403, code),
      });

      await failureOf(session.request("/drive/files"));
      await settle();

      expect(navigations).toEqual([]);
    },
  );

  it.each([
    ["400", apiError(400, "bad_request")],
    ["404", apiError(404, "not_found")],
    ["409", apiError(409, "conflict")],
    ["500", apiError(500, "internal")],
    ["503", apiError(503, "unavailable")],
  ])(
    "Given une requete en %s, When la requete est faite, Then la connexion n'est pas lancee",
    async (_status, reply) => {
      const { navigations, session } = openSession({
        ...SIGNED_IN,
        "GET /api/drive/files": reply,
      });

      await failureOf(session.request("/drive/files"));
      await settle();

      expect(navigations).toEqual([]);
    },
  );

  it("Given une panne reseau, When la requete est faite, Then la connexion n'est pas lancee", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/files": "network-error",
    });

    await failureOf(session.request("/drive/files"));
    await settle();

    expect(navigations).toEqual([]);
  });

  it("Given /me en 401 et un refresh accepte, When me est appele, Then l'utilisateur est rendu sans redirection", async () => {
    const { backend, navigations, session } = openSession({
      ...SIGNED_IN,
      "GET /api/auth/me": [apiError(401, "unauthorized"), { status: 200, body: PORTAL_USER }],
      "POST /api/auth/refresh": { status: 204 },
    });

    await expect(session.me()).resolves.toEqual(PORTAL_USER);

    expect(backend.requests).toEqual([
      "GET /api/auth/me",
      "POST /api/auth/refresh",
      "GET /api/auth/me",
    ]);
    expect(navigations).toEqual([]);
  });
});

describe("US 277 - AC4 : client API, me et logout", () => {
  it("Given une requete metier reussie, When elle est faite, Then sa reponse est rendue et le cookie de session est envoye", async () => {
    const { backend, session } = openSession({
      ...SIGNED_IN,
      "POST /api/drive/files": { status: 201, body: { id: "f-1" } },
    });

    await expect(
      session.request("/drive/files", { method: "POST", body: JSON.stringify({ name: "a" }) }),
    ).resolves.toEqual({ id: "f-1" });

    expect(backend.requests).toEqual(["POST /api/drive/files"]);
    expect(backend.inits[0].credentials).not.toBe("omit");
  });

  it("Given une session perdue, When la requete echoue, Then l'erreur est relancee apres la redirection", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/files": apiError(403, "account_disabled"),
    });

    const error = await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET]);
    expect(error).toBeInstanceOf(CanopApiError);
    expect(error).toMatchObject({ status: 403, code: "account_disabled" });
  });

  it("Given une erreur metier, When la requete echoue, Then l'erreur est propagee a l'appelant", async () => {
    const { session } = openSession({
      ...SIGNED_IN,
      "GET /api/drive/files": apiError(500, "internal"),
    });

    const error = await failureOf(session.request("/drive/files"));

    expect(error).toBeInstanceOf(CanopApiError);
    expect(error).toMatchObject({ status: 500, code: "internal" });
  });

  it("Given une panne reseau, When la requete echoue, Then l'erreur est propagee a l'appelant", async () => {
    const { session } = openSession({ ...SIGNED_IN, "GET /api/drive/files": "network-error" });

    await expect(session.request("/drive/files")).rejects.toBeInstanceOf(Error);
  });

  it("Given un utilisateur connecte, When me est appele, Then il rend l'utilisateur courant", async () => {
    const { navigations, session } = openSession();

    await expect(session.me()).resolves.toEqual(PORTAL_USER);
    expect(navigations).toEqual([]);
  });

  it("Given un signal d'annulation, When me est appele, Then le signal est transmis a la requete", async () => {
    const { backend, session } = openSession();
    const controller = new AbortController();

    await session.me(controller.signal);

    expect(backend.inits[0].signal).toBe(controller.signal);
  });

  it("Given une session perdue, When me est appele, Then il echoue et lance la connexion", async () => {
    const { navigations, session } = openSession(SESSION_EXPIRED);

    const error = await failureOf(session.me());

    expect(error).toMatchObject({ status: 401 });
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given un utilisateur connecte, When logout est appele, Then l'API de deconnexion est appelee puis la connexion est lancee", async () => {
    const { backend, navigations, session } = openSession();

    await session.logout();

    expect(backend.requests).toEqual(["POST /api/auth/logout"]);
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it.each<[string, Reply]>([
    ["en 500", apiError(500, "internal")],
    ["en 401", apiError(401, "unauthorized")],
    ["en panne reseau", "network-error"],
  ])(
    "Given une deconnexion qui echoue %s, When logout est appele, Then la connexion est quand meme lancee une seule fois",
    async (_label, reply) => {
      const { navigations, session } = openSession({
        ...SIGNED_IN,
        "POST /api/auth/logout": reply,
      });

      await failureOf(session.logout());
      await settle();

      expect(navigations).toEqual([LOGIN_TARGET]);
    },
  );

  it("Given une racine d'API personnalisee, When logout est appele, Then la deconnexion vise cette racine", async () => {
    const { backend, session } = openSession(
      { "POST /gateway/auth/logout": { status: 204 } },
      { apiRoot: "/gateway" },
    );

    await session.logout();

    expect(backend.requests).toEqual(["POST /gateway/auth/logout"]);
  });
});

describe("US 277 - AC8 : lanceur de connexion et porteur d'identite remplacables", () => {
  function recordingCarrier(reply: (path: string) => Promise<unknown>) {
    const paths: string[] = [];
    const options: Parameters<PortalIdentityCarrier>[0][] = [];
    const carrier: PortalIdentityCarrier = (received) => {
      options.push(received);
      const request: PortalRequest = <T>(path: string) => {
        paths.push(path);
        return reply(path) as Promise<T>;
      };
      return request;
    };
    return { carrier, paths, options };
  }

  it("Given un lanceur fourni, When la connexion est lancee, Then il est appele avec l'URL d'auth et le cookie de retour a la place du defaut", () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { cookies, navigations, session } = openSession(SIGNED_IN, {
      launchLogin,
      redirect: { cookieName: "drive_redirect", cookieDomain: "example.test" },
    });

    session.redirectToLogin();

    expect(launchLogin).toHaveBeenCalledTimes(1);
    expect(launchLogin).toHaveBeenCalledWith({
      authPortalUrl: AUTH_PORTAL_URL,
      cookieName: "drive_redirect",
      cookieDomain: "example.test",
    });
    expect(navigations).toEqual([]);
    expect(redirectCookiesIn(cookies, "drive_redirect")).toEqual([]);
  });

  it("Given un lanceur fourni sans cookie configure, When la connexion est lancee, Then il recoit le nom de cookie par defaut", () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { session } = openSession(SIGNED_IN, { launchLogin });

    session.redirectToLogin();

    expect(launchLogin.mock.calls[0][0]).toMatchObject({
      authPortalUrl: AUTH_PORTAL_URL,
      cookieName: "auth_redirect",
    });
  });

  it("Given un lanceur fourni, When la session perdue est detectee plusieurs fois, Then la garde une seule fois s'applique et se rearme au retour arriere", async () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { session } = openSession(SESSION_LOST, { launchLogin });

    await failureOf(session.request("/drive/files"));
    await failureOf(session.me());
    backForwardRestore(false);
    await failureOf(session.request("/drive/files"));
    expect(launchLogin).toHaveBeenCalledTimes(1);

    backForwardRestore(true);
    await failureOf(session.request("/drive/files"));
    await failureOf(session.request("/drive/files"));
    expect(launchLogin).toHaveBeenCalledTimes(2);
  });

  it("Given un lanceur fourni, When redirectToLogin puis logout sont appeles deux fois chacun, Then il est appele a chaque fois", async () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { navigations, session } = openSession(SIGNED_IN, { launchLogin });

    session.redirectToLogin();
    session.redirectToLogin();
    await session.logout();
    await session.logout();

    expect(launchLogin).toHaveBeenCalledTimes(4);
    expect(navigations).toEqual([]);
  });

  it("Given un lanceur fourni et une redirection automatique deja faite, When une action explicite suit puis la session est encore perdue, Then seule l'action explicite relance la connexion", async () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { session } = openSession(SESSION_LOST, { launchLogin });

    await failureOf(session.request("/drive/files"));
    session.redirectToLogin();
    await failureOf(session.request("/drive/files"));

    expect(launchLogin).toHaveBeenCalledTimes(2);
  });

  it("Given un lanceur fourni et une action explicite deja faite, When la session est perdue ensuite, Then la redirection automatique a encore lieu", async () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { session } = openSession(SESSION_LOST, { launchLogin });

    session.redirectToLogin();
    await failureOf(session.request("/drive/files"));

    expect(launchLogin).toHaveBeenCalledTimes(2);
  });

  it("Given un lanceur fourni, When une session perdue est detectee ou que logout est appele, Then c'est lui qui lance la connexion", async () => {
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { navigations, session } = openSession(SESSION_EXPIRED, { launchLogin });

    await failureOf(session.me());
    backForwardRestore(true);
    await session.logout();

    expect(launchLogin).toHaveBeenCalledTimes(2);
    expect(navigations).toEqual([]);
  });

  it("Given un porteur d'identite fourni, When me et une requete metier partent, Then elles passent par lui et non par fetch", async () => {
    const { carrier, paths } = recordingCarrier(async (path) =>
      path.endsWith("/auth/me") ? PORTAL_USER : ["file"],
    );
    const { backend, session } = openSession(SIGNED_IN, { identityCarrier: carrier });

    await expect(session.me()).resolves.toEqual(PORTAL_USER);
    await expect(session.request("/drive/files")).resolves.toEqual(["file"]);

    expect(paths).toHaveLength(2);
    expect(paths[0]).toMatch(/\/auth\/me$/);
    expect(paths[1]).toMatch(/\/drive\/files$/);
    expect(backend.requests).toEqual([]);
  });

  it("Given un porteur d'identite fourni, When la session est creee, Then il recoit le chemin de refresh sous la racine d'API", () => {
    const { carrier, options } = recordingCarrier(async () => null);

    openSession(SIGNED_IN, { identityCarrier: carrier, apiRoot: "/gateway" });

    expect(options.length).toBeGreaterThanOrEqual(1);
    for (const received of options) {
      expect(received).toStrictEqual({
        basePath: "/gateway",
        refreshPath: "/gateway/auth/refresh",
      });
    }
  });

  it.each([
    ["401", new CanopApiError(401, "unauthorized", "unauthorized")],
    ["403 account_disabled", new CanopApiError(403, "disabled", "account_disabled")],
    ["403 account_pending", new CanopApiError(403, "pending", "account_pending")],
  ])(
    "Given un porteur d'identite qui echoue en %s, When une requete part, Then la detection de session perdue s'applique par-dessus",
    async (_label, failure) => {
      const { carrier } = recordingCarrier(() => Promise.reject(failure));
      const launchLogin = vi.fn<PortalLoginLauncher>();
      const { session } = openSession(SIGNED_IN, { identityCarrier: carrier, launchLogin });

      await expect(session.request("/drive/files")).rejects.toBe(failure);

      expect(launchLogin).toHaveBeenCalledTimes(1);
    },
  );

  it("Given un porteur d'identite qui echoue en 403 missing_role, When une requete part, Then la connexion n'est pas lancee", async () => {
    const failure = new CanopApiError(403, "role", "missing_role");
    const { carrier } = recordingCarrier(() => Promise.reject(failure));
    const launchLogin = vi.fn<PortalLoginLauncher>();
    const { session } = openSession(SIGNED_IN, { identityCarrier: carrier, launchLogin });

    await expect(session.request("/drive/files")).rejects.toBe(failure);

    expect(launchLogin).not.toHaveBeenCalled();
  });

  it("Given le lanceur par defaut appele directement, When il est utilise, Then il pose le cookie de retour et part vers la connexion", () => {
    const navigations = captureDocumentNavigation();
    const cookies = captureCookieWrites();

    cookieLoginLauncher({
      authPortalUrl: AUTH_PORTAL_URL,
      cookieName: "drive_redirect",
      cookieDomain: "example.test",
    });

    expect(redirectCookiesIn(cookies, "drive_redirect")).toHaveLength(1);
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given le porteur par defaut appele directement, When une requete part, Then elle vise la racine donnee avec le cookie de session", async () => {
    const backend = stubBackend({ "GET /api/drive/files": { status: 200, body: [] } });
    const request = cookieIdentityCarrier({
      basePath: "/api",
      refreshPath: "/api/auth/refresh",
    });

    await expect(request("/drive/files")).resolves.toEqual([]);

    expect(backend.requests).toEqual(["GET /api/drive/files"]);
    expect(backend.inits[0].credentials).not.toBe("omit");
  });

  it("Given le porteur par defaut, When une requete est en 401, Then il tente le refresh sur le chemin donne", async () => {
    const backend = stubBackend({
      "GET /api/drive/files": apiError(401, "unauthorized"),
      "POST /custom/refresh": apiError(401, "unauthorized"),
    });
    const request = cookieIdentityCarrier({ basePath: "/api", refreshPath: "/custom/refresh" });

    await failureOf(request("/drive/files"));

    expect(backend.requests).toContain("POST /custom/refresh");
  });
});

describe("US 277 - correctif 0.6.1 : actions explicites hors garde une seule fois", () => {
  it("Given une session, When redirectToLogin est appele deux fois, Then le navigateur part deux fois", () => {
    const { navigations, session } = openSession();

    session.redirectToLogin();
    session.redirectToLogin();

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given une session, When redirectToLogin est appele trois fois, Then le cookie de retour est pose a chaque fois", () => {
    const { cookies, navigations, session } = openSession();

    session.redirectToLogin();
    session.redirectToLogin();
    session.redirectToLogin();

    expect(navigations).toHaveLength(3);
    expect(redirectCookiesIn(cookies, "auth_redirect")).toHaveLength(3);
  });

  it("Given un utilisateur connecte, When logout est appele deux fois, Then l'API est appelee et le navigateur part a chaque fois", async () => {
    const { backend, navigations, session } = openSession();

    await session.logout();
    await session.logout();

    expect(backend.requests).toEqual(["POST /api/auth/logout", "POST /api/auth/logout"]);
    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given une redirection automatique deja faite, When redirectToLogin puis logout sont appeles, Then chacun relance la connexion", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await failureOf(session.request("/drive/files"));
    session.redirectToLogin();
    await session.logout();

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given un redirectToLogin deja fait, When la session est perdue ensuite, Then la redirection automatique a lieu une fois", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    session.redirectToLogin();
    await failureOf(session.request("/drive/files"));
    await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given un logout reussi deja fait, When la session est perdue ensuite, Then la redirection automatique a lieu", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    await session.logout();
    await failureOf(session.me());

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given une deconnexion en 401, When logout est appele, Then le navigateur part une seule fois et la promesse est rejetee avec l'erreur", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "POST /api/auth/logout": apiError(401, "unauthorized"),
    });

    const error = await failureOf(session.logout());
    await settle();

    expect(error).toBeInstanceOf(CanopApiError);
    expect(error).toMatchObject({ status: 401 });
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it("Given une deconnexion en 401, When une requete en 401 suit, Then la garde n'a pas ete armee et la redirection automatique a lieu", async () => {
    const { navigations, session } = openSession({
      ...SESSION_LOST,
      "POST /api/auth/logout": apiError(401, "unauthorized"),
    });

    await failureOf(session.logout());
    await settle();
    await failureOf(session.request("/drive/files"));

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given une deconnexion en 401 appelee deux fois, When logout echoue, Then le navigateur part deux fois", async () => {
    const { navigations, session } = openSession({
      ...SIGNED_IN,
      "POST /api/auth/logout": apiError(401, "unauthorized"),
    });

    await failureOf(session.logout());
    await failureOf(session.logout());
    await settle();

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);
  });

  it.each<[string, Reply, (error: unknown) => void]>([
    [
      "en 500",
      apiError(500, "internal"),
      (error) => expect(error).toMatchObject({ status: 500, code: "internal" }),
    ],
    ["en panne reseau", "network-error", (error) => expect(error).toBeInstanceOf(Error)],
  ])(
    "Given une deconnexion %s, When logout est appele, Then le navigateur part et la promesse est rejetee",
    async (_label, reply, assertError) => {
      const { navigations, session } = openSession({
        ...SIGNED_IN,
        "POST /api/auth/logout": reply,
      });

      assertError(await failureOf(session.logout()));
      expect(navigations).toEqual([LOGIN_TARGET]);
    },
  );

  it("Given un envoi encore en attente, When l'utilisateur se deconnecte deux fois puis perd sa session, Then chaque etape renvoie vers la connexion", async () => {
    const { navigations, session } = openSession({
      ...SESSION_LOST,
      "GET /api/auth/me": { status: 200, body: PORTAL_USER },
      "PUT /api/drive/upload": "pending",
    });

    void session.request("/drive/upload", { method: "PUT", body: "contenu" });
    await session.logout();
    expect(navigations).toEqual([LOGIN_TARGET]);

    await session.logout();
    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET]);

    await failureOf(session.request("/drive/files"));
    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET, LOGIN_TARGET]);
  });

  it("Given une navigation de changement de compte qui n'aboutit pas, When l'utilisateur reclique puis perd sa session, Then chaque etape renvoie vers la connexion", async () => {
    const { navigations, session } = openSession(SESSION_LOST);

    session.redirectToLogin();
    session.redirectToLogin();
    await failureOf(session.me());

    expect(navigations).toEqual([LOGIN_TARGET, LOGIN_TARGET, LOGIN_TARGET]);
  });
});
