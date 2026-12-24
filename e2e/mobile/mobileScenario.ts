import {
  createMobileSession,
  MobileAuthError,
  type MobileSession,
} from "../../dist/mobile/index.js";
import { base64UrlSha256, createMemorySecureStore, nodePkceCrypto } from "./adapters.ts";
import { CLIENT_ID, CLIENT_NAME, REDIRECT_URI, type DemoEnvironment } from "./environment.ts";
import { expiredCopyOf } from "./expiredAccessToken.ts";
import {
  isJsonObject,
  readMe,
  readTokenRequest,
  readTokenResponse,
  type MeResponse,
  type TokenRequest,
  type TokenResponse,
} from "./guards.ts";
import { parseJson, postJson, probe } from "./httpProbe.ts";
import { createPhoneBrowser } from "./phoneBrowser.ts";
import type { Report } from "./report.ts";
import { createWireRecorder, type WireExchange } from "./wireRecorder.ts";

const STEP = {
  login: "AC1 - Connexion PKCE par le navigateur du téléphone",
  bearer: "AC2 - Appel de /me en Authorization: Bearer",
  stolenCode: "AC1 (erreur) - Code intercepté sans le bon vérificateur PKCE",
  refresh: "AC3 - Rafraîchissement forcé (access token expiré) avec rotation",
  restart: "Redémarrage simulé de l'application (même SecureStore)",
  logout: "AC4 - Déconnexion puis refus du rafraîchissement",
  relogin: "Reconnexion sur le même appareil",
  reuse: "AC3 - Réutilisation de l'ancien refresh token refusée",
  cookiesRefused: "AC5 - Jetons natifs jamais acceptés par cookie",
  revokeDevice: "AC4 - Révocation de l'appareil courant",
  headers: "C-a3 (partie locale) - En-têtes de la page de confirmation",
  noCookie: "AC5 - Aucun cookie envoyé par le client, aucun cookie posé par token/revoke",
} as const;

export const MOBILE_STEPS: readonly string[] = Object.values(STEP);

const INVALID_GRANT = '{"error":"invalid_grant","message":"Autorisation refusée."}';
const ME_PATH = "/auth/v1/me";
const TOKEN_PATH = "/api/auth/v1/oauth/token";
const REVOKE_PATH = "/api/auth/v1/oauth/revoke";
const BASE64URL_43 = /^[A-Za-z0-9_-]{43}$/;
const EXPECTED_CSP = `default-src 'none'; form-action 'self' com.example.app:; frame-ancestors 'none'; base-uri 'none'`;

async function rejectionOf(promise: Promise<unknown>): Promise<Error | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

function describe(error: Error | undefined): string {
  if (error === undefined) return "aucune erreur";
  if (error instanceof MobileAuthError) return `MobileAuthError ${error.status} ${error.code}`;
  return `${error.name} ${error.message}`;
}

function isTokenCall(exchange: WireExchange): boolean {
  return exchange.path === TOKEN_PATH;
}

function tokenRequest(exchange: WireExchange): TokenRequest {
  return readTokenRequest(parseJson(exchange.requestBody));
}

export async function runMobileScenario(env: DemoEnvironment, report: Report): Promise<void> {
  const wire = createWireRecorder(globalThis.fetch);
  const store = createMemorySecureStore();
  const browser = createPhoneBrowser({
    portalOrigin: env.portalOrigin,
    loginUrl: env.loginUrl,
    authBase: env.authBase,
    user: env.user,
  });
  const refreshKey = `canop.auth.${CLIENT_ID}.refreshToken`;
  const deviceKey = `canop.auth.${CLIENT_ID}.deviceSecret`;
  const openSession = (): MobileSession =>
    createMobileSession({
      apiRoot: env.apiRoot,
      clientId: CLIENT_ID,
      redirectUri: REDIRECT_URI,
      store,
      openBrowser: browser.launch,
      fetch: wire.fetch,
      crypto: nodePkceCrypto,
    });

  const lastTokenResponse = (): TokenResponse => {
    const exchange = wire.exchanges
      .filter((item) => isTokenCall(item) && item.status === 200)
      .at(-1);
    const parsed = exchange ? readTokenResponse(parseJson(exchange.responseBody)) : undefined;
    if (parsed === undefined) throw new Error("aucune réponse de jetons reçue par le client");
    return parsed;
  };
  const forceExpiredAccessToken = () => {
    wire.replaceNextBearer(expiredCopyOf(lastTokenResponse().access_token, env.jwtSecret));
  };
  const tokenUrl = `${env.authBase}/v1/oauth/token`;
  const rawRefresh = (
    refreshToken: string,
    deviceSecret: string,
    headers: Record<string, string> = {},
  ) =>
    postJson(
      tokenUrl,
      {
        grant_type: "refresh_token",
        client_id: CLIENT_ID,
        refresh_token: refreshToken,
        device_secret: deviceSecret,
      },
      headers,
    );
  const randomVerifier = () => Buffer.from(nodePkceCrypto.randomBytes(32)).toString("base64url");
  const authorizeByHand = async (verifier: string): Promise<string> => {
    const authorize = new URL(`${env.authBase}/v1/oauth/authorize`);
    authorize.search = new URLSearchParams({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code_challenge: base64UrlSha256(verifier),
      code_challenge_method: "S256",
      state: randomVerifier(),
    }).toString();
    const deepLink = await browser.launch(authorize.href, REDIRECT_URI);
    return new URL(deepLink).searchParams.get("code") ?? "";
  };
  const exchangeCode = (code: string, codeVerifier: string) =>
    postJson(tokenUrl, {
      grant_type: "authorization_code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code,
      code_verifier: codeVerifier,
    });
  const readMeFrom = async (mobile: MobileSession): Promise<MeResponse> => {
    const me = readMe(await mobile.request<unknown>(ME_PATH));
    if (me === undefined) throw new Error("profil /me illisible");
    return me;
  };
  const rawMe = async (accessToken: string) => {
    const response = await probe(`${env.authBase}/v1/me`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    return { status: response.status, me: readMe(parseJson(response.body)) };
  };
  const requireStored = (key: string): string => {
    const value = store.read(key);
    if (value === undefined) throw new Error(`${key} absent du SecureStore`);
    return value;
  };

  let session = openSession();
  let firstDeviceId = "";
  let devicesAfterFirstLogin = 0;

  await report.step(STEP.login, async () => {
    const mark = wire.mark();
    await session.login();
    const authorizeUrl = new URL(browser.authorizeUrls[0]);
    const params = authorizeUrl.searchParams;
    report.check(
      "l'URL ouverte dans le navigateur est l'authorize de l'API",
      authorizeUrl.href.startsWith(`${env.apiRoot}/auth/v1/oauth/authorize?`),
      authorizeUrl.origin + authorizeUrl.pathname,
    );
    report.check("response_type=code", params.get("response_type") === "code");
    report.check("client_id du client de démonstration", params.get("client_id") === CLIENT_ID);
    report.check(
      "redirect_uri = lien profond déclaré",
      params.get("redirect_uri") === REDIRECT_URI,
    );
    report.check("code_challenge_method=S256", params.get("code_challenge_method") === "S256");
    report.check(
      "code_challenge de 43 caractères base64url",
      BASE64URL_43.test(params.get("code_challenge") ?? ""),
    );
    report.check("state de 43 caractères base64url", BASE64URL_43.test(params.get("state") ?? ""));
    report.check(
      "sans session web, l'authorize renvoie vers la page de connexion du portail",
      browser.loginRedirects.length === 1 &&
        browser.loginRedirects[0].startsWith(`${env.loginUrl}?redirect=`),
      browser.loginRedirects[0],
    );
    const deepLink = browser.confirmations[0]?.headers.get("location") ?? "";
    const returned = new URL(deepLink);
    report.check(
      "la confirmation redirige vers le lien profond avec code et state",
      deepLink.startsWith(`${REDIRECT_URI}?code=`) &&
        returned.searchParams.get("state") === params.get("state"),
      deepLink.replace(/code=[^&]+/, "code=<masqué>").replace(/state=[^&]+/, "state=<masqué>"),
    );
    const exchanges = wire.since(mark);
    const exchange = exchanges.find(isTokenCall);
    const body = exchange ? tokenRequest(exchange) : {};
    report.check(
      "un seul échange du code sur /oauth/token",
      exchanges.filter(isTokenCall).length === 1 && body.grant_type === "authorization_code",
    );
    report.check(
      "le code échangé est celui du lien profond",
      body.code === returned.searchParams.get("code"),
    );
    report.check(
      "PKCE S256 de bout en bout : base64url(SHA-256(code_verifier)) = code_challenge",
      body.code_verifier !== undefined &&
        base64UrlSha256(body.code_verifier) === params.get("code_challenge"),
    );
    report.check("échange accepté (200)", exchange?.status === 200, String(exchange?.status));
    const tokens = lastTokenResponse();
    firstDeviceId = tokens.device_id;
    report.check("token_type Bearer", tokens.token_type === "Bearer", tokens.token_type);
    report.check("nouvel appareil : device_secret rendu", typeof tokens.device_secret === "string");
    report.check(
      "refresh token et secret d'appareil dans le SecureStore",
      store.keys().length === 2,
    );
    report.check(
      "l'access token n'est pas persisté",
      !store.keys().some((key) => store.read(key) === tokens.access_token),
    );
    report.check("isLoggedIn() = true", await session.isLoggedIn());
  });

  await report.step(STEP.bearer, async () => {
    const mark = wire.mark();
    const me = await readMeFrom(session);
    const [call] = wire.since(mark);
    report.check(
      "une seule requête, GET /me",
      wire.since(mark).length === 1 && call.method === "GET",
    );
    report.check(
      "en-tête Authorization: Bearer <access token>",
      call.authorization === `Bearer ${lastTokenResponse().access_token}`,
    );
    report.check("réponse 200", call.status === 200, String(call.status));
    report.check("profil de l'utilisateur de test", me.email === env.user.email, me.email);
    report.check(
      "l'appareil de l'application figure dans les appareils du compte",
      me.devices.some((device) => device.id === firstDeviceId),
    );
    devicesAfterFirstLogin = me.devices.length;
    const anonymous = await probe(`${env.authBase}/v1/me`);
    report.check("sans Bearer, /me répond 401", anonymous.status === 401, String(anonymous.status));
  });

  await report.step(STEP.stolenCode, async () => {
    const verifier = randomVerifier();
    const code = await authorizeByHand(verifier);
    const exchange = (codeVerifier: string) => exchangeCode(code, codeVerifier);
    const stolen = await exchange(randomVerifier());
    report.check(
      "échange avec un autre vérificateur : 400 invalid_grant",
      stolen.status === 400 && stolen.body === INVALID_GRANT,
      `${stolen.status} ${stolen.body}`,
    );
    const late = await exchange(verifier);
    report.check(
      "le code est consommé par l'échec : le bon vérificateur est ensuite refusé aussi",
      late.status === 400 && late.body === INVALID_GRANT,
      `${late.status} ${late.body}`,
    );
  });

  let rotatedOnce = "";
  await report.step(STEP.refresh, async () => {
    const before = requireStored(refreshKey);
    const deviceSecret = requireStored(deviceKey);
    const expired = expiredCopyOf(lastTokenResponse().access_token, env.jwtSecret);
    const rejected = await rawMe(expired);
    report.check(
      "l'API refuse l'access token expiré (401)",
      rejected.status === 401,
      String(rejected.status),
    );
    forceExpiredAccessToken();
    const mark = wire.mark();
    const me = await readMeFrom(session);
    const calls = wire.since(mark);
    report.check(
      "séquence : /me 401, un seul /oauth/token, /me rejoué 200",
      calls.length === 3 &&
        calls[0].status === 401 &&
        isTokenCall(calls[1]) &&
        calls[1].status === 200 &&
        calls[2].status === 200,
      calls.map((call) => `${call.method} ${call.path} ${call.status}`).join(", "),
    );
    const body = tokenRequest(calls[1]);
    report.check(
      "rafraîchissement par refresh_token + device_secret stockés",
      body.grant_type === "refresh_token" &&
        body.refresh_token === before &&
        body.device_secret === deviceSecret,
    );
    report.check(
      "la réponse de rafraîchissement ne rend pas de nouveau secret d'appareil",
      lastTokenResponse().device_secret === undefined,
    );
    rotatedOnce = requireStored(refreshKey);
    report.check("rotation : nouveau refresh token persisté", rotatedOnce !== before);
    report.check("profil relu après le rafraîchissement", me.email === env.user.email);
  });

  await report.step(STEP.restart, async () => {
    const authorizeCount = browser.authorizeUrls.length;
    session = openSession();
    report.check("isLoggedIn() = true au redémarrage", await session.isLoggedIn());
    const mark = wire.mark();
    const me = await readMeFrom(session);
    const calls = wire.since(mark);
    report.check(
      "sans access token en mémoire : un rafraîchissement puis /me 200",
      calls.filter(isTokenCall).length === 1 &&
        calls.filter(isTokenCall)[0].status === 200 &&
        calls.at(-1)?.status === 200,
      calls.map((call) => `${call.method} ${call.path} ${call.status}`).join(", "),
    );
    report.check(
      "aucun nouveau passage par le navigateur",
      browser.authorizeUrls.length === authorizeCount,
    );
    report.check("nouvelle rotation du refresh token", requireStored(refreshKey) !== rotatedOnce);
    report.check("même utilisateur", me.email === env.user.email);
  });

  await report.step(STEP.logout, async () => {
    const revokedToken = requireStored(refreshKey);
    const deviceSecret = requireStored(deviceKey);
    const mark = wire.mark();
    await session.logout();
    const calls = wire.since(mark);
    const revoke = calls.find((call) => call.path === REVOKE_PATH);
    report.check(
      'POST /oauth/revoke 200 {"message":"Déconnecté."}',
      revoke?.status === 200 && revoke.responseBody === '{"message":"Déconnecté."}',
      `${revoke?.status} ${revoke?.responseBody}`,
    );
    report.check("refresh token effacé du SecureStore", store.read(refreshKey) === undefined);
    report.check("secret d'appareil conservé", store.read(deviceKey) === deviceSecret);
    report.check("isLoggedIn() = false", !(await session.isLoggedIn()));
    const replay = await rawRefresh(revokedToken, deviceSecret);
    report.check(
      "le refresh token révoqué est refusé : 400 invalid_grant",
      replay.status === 400 && replay.body === INVALID_GRANT,
      `${replay.status} ${replay.body}`,
    );
    const afterLogout = wire.mark();
    const error = await rejectionOf(session.request(ME_PATH));
    report.check(
      "le client déconnecté ne rouvre pas de session (MobileAuthError)",
      error instanceof MobileAuthError &&
        !wire.since(afterLogout).some((call) => isTokenCall(call) && call.status === 200),
      describe(error),
    );
  });

  await report.step(STEP.relogin, async () => {
    const deviceSecret = requireStored(deviceKey);
    const webLogins = browser.webLogins;
    const mark = wire.mark();
    await session.login();
    const exchange = wire.since(mark).find(isTokenCall);
    const body = exchange ? tokenRequest(exchange) : {};
    report.check(
      "l'échange du code présente le secret d'appareil détenu",
      body.grant_type === "authorization_code" && body.device_secret === deviceSecret,
    );
    const tokens = lastTokenResponse();
    report.check("aucun nouveau secret d'appareil rendu", tokens.device_secret === undefined);
    report.check("même device_id qu'à la première connexion", tokens.device_id === firstDeviceId);
    report.check(
      "session web du navigateur réutilisée (pas de nouvelle saisie)",
      browser.webLogins === webLogins,
    );
    const me = await readMeFrom(session);
    report.check(
      "aucun appareil créé : même nombre d'appareils sur le compte",
      me.devices.length === devicesAfterFirstLogin,
      `${me.devices.length} au lieu de ${devicesAfterFirstLogin}`,
    );
  });

  await report.step(STEP.reuse, async () => {
    const deviceSecret = requireStored(deviceKey);
    const old = requireStored(refreshKey);
    forceExpiredAccessToken();
    await readMeFrom(session);
    const current = requireStored(refreshKey);
    report.check("rotation effectuée par le client", current !== old);
    const reuse = await rawRefresh(old, deviceSecret);
    report.check(
      "ancien refresh token présenté à nouveau : 400 invalid_grant",
      reuse.status === 400 && reuse.body === INVALID_GRANT,
      `${reuse.status} ${reuse.body}`,
    );
    const familyCheck = await rawRefresh(current, deviceSecret);
    report.check(
      "la réutilisation révoque la famille : le jeton courant est refusé aussi",
      familyCheck.status === 400 && familyCheck.body === INVALID_GRANT,
      `${familyCheck.status} ${familyCheck.body}`,
    );
    forceExpiredAccessToken();
    const error = await rejectionOf(session.request(ME_PATH));
    report.check(
      "le client reçoit invalid_grant au rafraîchissement suivant",
      error instanceof MobileAuthError && error.code === "invalid_grant",
      describe(error),
    );
    report.check(
      "refresh token effacé, secret d'appareil gardé",
      store.read(refreshKey) === undefined && store.read(deviceKey) === deviceSecret,
    );
  });

  await report.step(STEP.cookiesRefused, async () => {
    await session.login();
    const nativeRefresh = requireStored(refreshKey);
    const cookieRefresh = await probe(`${env.authBase}/refresh`, {
      method: "POST",
      headers: { cookie: `demo_refresh=${nativeRefresh}`, origin: env.portalOrigin },
    });
    report.check(
      "refresh token natif présenté en cookie à POST /refresh : 401",
      cookieRefresh.status === 401 && cookieRefresh.headers.getSetCookie().length === 0,
      `${cookieRefresh.status}, Set-Cookie x${cookieRefresh.headers.getSetCookie().length}`,
    );
    forceExpiredAccessToken();
    const after = await rejectionOf(session.request(ME_PATH));
    report.check(
      "le jeton natif n'a pas été consommé par cette tentative",
      after === undefined,
      describe(after),
    );
    const webCookies = browser.jar.header(tokenUrl) ?? "";
    report.check(
      "le faux navigateur détient une session web (cookies demo_token et demo_refresh)",
      webCookies.includes("demo_token=") && webCookies.includes("demo_refresh="),
    );
    const handVerifier = randomVerifier();
    const handLogin = await exchangeCode(await authorizeByHand(handVerifier), handVerifier);
    const handTokens = readTokenResponse(parseJson(handLogin.body));
    const handSecret = handTokens?.device_secret;
    if (handTokens === undefined || handSecret === undefined) {
      throw new Error(`connexion native de contrôle impossible : ${handLogin.status}`);
    }
    const shape = (body: string) => {
      const parsed = parseJson(body);
      return isJsonObject(parsed) ? Object.keys(parsed).sort().join(",") : "";
    };
    const withCookies = await rawRefresh(handTokens.refresh_token, handSecret, {
      cookie: webCookies,
    });
    const rotated = readTokenResponse(parseJson(withCookies.body));
    const withoutCookies = rotated
      ? await rawRefresh(rotated.refresh_token, handSecret)
      : undefined;
    const final = withoutCookies ? readTokenResponse(parseJson(withoutCookies.body)) : undefined;
    report.check(
      "même corps de rafraîchissement valide, avec puis sans cookies web : 200 tous deux, mêmes champs",
      withCookies.status === 200 &&
        withoutCookies?.status === 200 &&
        shape(withCookies.body) === shape(withoutCookies.body),
      `${withCookies.status} [${shape(withCookies.body)}] / ${withoutCookies?.status} [${shape(withoutCookies?.body ?? "")}]`,
    );
    report.check(
      "avec cookies web, la réponse reste celle du jeton du corps (même appareil natif, rotation)",
      rotated?.device_id === handTokens.device_id &&
        final?.device_id === handTokens.device_id &&
        rotated.refresh_token !== handTokens.refresh_token,
    );
    report.check(
      "aucun Set-Cookie, avec ou sans cookies web",
      withCookies.headers.getSetCookie().length === 0 &&
        withoutCookies?.headers.getSetCookie().length === 0,
    );
    const incomplete = { grant_type: "refresh_token", client_id: CLIENT_ID };
    const incompleteWithCookies = await postJson(tokenUrl, incomplete, { cookie: webCookies });
    const incompleteWithout = await postJson(tokenUrl, incomplete);
    report.check(
      "corps sans refresh_token, avec puis sans cookies web : même 400, même corps, sans Set-Cookie",
      incompleteWithCookies.status === 400 &&
        incompleteWithCookies.status === incompleteWithout.status &&
        incompleteWithCookies.body === incompleteWithout.body &&
        incompleteWithCookies.headers.getSetCookie().length === 0,
      `${incompleteWithCookies.status} ${incompleteWithCookies.body} / ${incompleteWithout.status} ${incompleteWithout.body}`,
    );
    if (final !== undefined) {
      await postJson(`${env.authBase}/v1/oauth/revoke`, {
        client_id: CLIENT_ID,
        refresh_token: final.refresh_token,
      });
    }
  });

  await report.step(STEP.revokeDevice, async () => {
    const tokens = lastTokenResponse();
    const refreshToken = requireStored(refreshKey);
    const deviceSecret = requireStored(deviceKey);
    const unknown = await rejectionOf(session.revokeDevice("0000000000000000"));
    report.check(
      "appareil inconnu : MobileAuthError 404 not_found",
      unknown instanceof MobileAuthError && unknown.status === 404 && unknown.code === "not_found",
      describe(unknown),
    );
    const mark = wire.mark();
    await session.revokeDevice(tokens.device_id);
    const deletion = wire
      .since(mark)
      .find(
        (call) => call.method === "DELETE" && call.path.endsWith(`/me/devices/${tokens.device_id}`),
      );
    report.check(
      "DELETE /v1/me/devices/{id} en Bearer : 200",
      deletion?.status === 200 && (deletion.authorization ?? "").startsWith("Bearer "),
      `${deletion?.status}`,
    );
    report.check(
      "refresh token et secret d'appareil effacés du SecureStore",
      store.keys().length === 0,
      store.keys().join(", "),
    );
    report.check("isLoggedIn() = false", !(await session.isLoggedIn()));
    const replay = await rawRefresh(refreshToken, deviceSecret);
    report.check(
      "la session native de l'appareil est révoquée : 400 invalid_grant",
      replay.status === 400 && replay.body === INVALID_GRANT,
      `${replay.status} ${replay.body}`,
    );
    const { status, me } = await rawMe(tokens.access_token);
    report.check(
      "l'appareil ne figure plus sur le compte",
      status === 200 &&
        me !== undefined &&
        !me.devices.some((device) => device.id === tokens.device_id),
      `${status}`,
    );
    await session.login();
    const fresh = lastTokenResponse();
    report.check(
      "une nouvelle connexion crée un nouvel appareil",
      typeof fresh.device_secret === "string" && fresh.device_id !== tokens.device_id,
    );
    await session.logout();
  });

  await report.step(STEP.headers, async () => {
    const page = browser.confirmationPages[0];
    const headers = page.headers;
    report.check(
      "200 text/html; charset=utf-8",
      page.status === 200 && headers.get("content-type") === "text/html; charset=utf-8",
      headers.get("content-type") ?? "",
    );
    report.check(
      "Referrer-Policy: no-referrer",
      headers.get("referrer-policy") === "no-referrer",
      headers.get("referrer-policy") ?? "absent",
    );
    report.check(
      "Content-Security-Policy attendue",
      headers.get("content-security-policy") === EXPECTED_CSP,
      headers.get("content-security-policy") ?? "absent",
    );
    report.check(
      "X-Frame-Options: DENY",
      headers.get("x-frame-options") === "DENY",
      headers.get("x-frame-options") ?? "absent",
    );
    report.check(
      "Cache-Control: no-store",
      (headers.get("cache-control") ?? "").includes("no-store"),
      headers.get("cache-control") ?? "absent",
    );
    report.check(
      "X-Content-Type-Options: nosniff",
      headers.get("x-content-type-options") === "nosniff",
      headers.get("x-content-type-options") ?? "absent",
    );
    report.check("aucun Set-Cookie", headers.getSetCookie().length === 0);
    report.check("aucun script dans la page", !/<script/i.test(page.body));
    report.check(
      "affiche le nom du client et l'e-mail du compte",
      page.body.includes(CLIENT_NAME) && page.body.includes(env.user.email),
    );
    const confirmation = browser.confirmations[0].headers;
    report.check(
      "redirection de confirmation : no-store, no-referrer, sans Set-Cookie",
      (confirmation.get("cache-control") ?? "").includes("no-store") &&
        confirmation.get("referrer-policy") === "no-referrer" &&
        confirmation.getSetCookie().length === 0,
    );
  });

  await report.step(STEP.noCookie, async () => {
    const all = wire.exchanges;
    const oauth = all.filter((call) => call.path === TOKEN_PATH || call.path === REVOKE_PATH);
    report.note(
      `${all.length} requêtes du client mobile instrumentées, dont ${oauth.length} sur /oauth/token et /oauth/revoke`,
    );
    report.check(
      "aucune requête du client ne porte d'en-tête Cookie",
      all.length > 0 && all.every((call) => !call.sentCookie),
      String(all.filter((call) => call.sentCookie).length),
    );
    report.check(
      'toutes les requêtes du client en credentials: "omit"',
      all.length > 0 && all.every((call) => call.credentials === "omit"),
      [...new Set(all.map((call) => call.credentials))].join(", "),
    );
    report.check(
      "aucune réponse de /oauth/token ni /oauth/revoke ne pose de Set-Cookie",
      oauth.length > 0 && oauth.every((call) => call.setCookies.length === 0),
    );
    report.check(
      "aucune réponse reçue par le client ne pose de Set-Cookie",
      all.length > 0 && all.every((call) => call.setCookies.length === 0),
    );
    report.check(
      "/oauth/token et /oauth/revoke : Cache-Control no-store et Pragma no-cache",
      oauth.length > 0 &&
        oauth.every(
          (call) =>
            (call.responseHeaders.get("cache-control") ?? "").includes("no-store") &&
            call.responseHeaders.get("pragma") === "no-cache",
        ),
    );
    const relayed = env.relayLog.filter(
      (entry) =>
        entry.path === "/api/auth/v1/oauth/token" || entry.path === "/api/auth/v1/oauth/revoke",
    );
    report.check(
      "sur le fil (relais local) : aucun Set-Cookie sur token/revoke",
      relayed.length > 0 && relayed.every((entry) => entry.setCookies === 0),
      `${relayed.length} échanges relayés`,
    );
  });
}
