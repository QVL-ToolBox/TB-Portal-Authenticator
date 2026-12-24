import { createCookieJar } from "./cookieJar.ts";
import { COOKIE_PREFIX, type DemoEnvironment } from "./environment.ts";
import { readMe } from "./guards.ts";
import { parseJson, probe, type ProbeResponse } from "./httpProbe.ts";
import type { Report } from "./report.ts";

const WEB_STEP = "Non-régression web - login, refresh, logout par cookies";

export const WEB_STEPS: readonly string[] = [WEB_STEP];

export async function runWebScenario(env: DemoEnvironment, report: Report): Promise<void> {
  await report.step(WEB_STEP, async () => {
    const jar = createCookieJar();
    const refreshCookie = `${COOKIE_PREFIX}_refresh`;
    const send = async (path: string, init: RequestInit = {}): Promise<ProbeResponse> => {
      const url = `${env.authBase}${path}`;
      const headers = new Headers(init.headers);
      headers.set("origin", env.portalOrigin);
      const cookie = jar.header(url);
      if (cookie !== undefined) headers.set("cookie", cookie);
      const response = await fetch(url, { ...init, headers, redirect: "manual" });
      jar.store(response);
      return { status: response.status, headers: response.headers, body: await response.text() };
    };

    const login = await send("/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(env.user),
    });
    report.check(
      "POST /login : 200 et cookies token, refresh, device posés",
      login.status === 200 &&
        ["token", "refresh", "device"].every((name) =>
          jar.names().includes(`${COOKIE_PREFIX}_${name}`),
        ),
      `${login.status} ${jar.names().join(", ")}`,
    );
    const me = await send("/v1/me");
    report.check(
      "GET /v1/me par cookie : 200",
      me.status === 200 && readMe(parseJson(me.body))?.email === env.user.email,
      String(me.status),
    );
    const before = jar.value(refreshCookie) ?? "";
    const refresh = await send("/refresh", { method: "POST" });
    const after = jar.value(refreshCookie) ?? "";
    report.check(
      "POST /refresh par cookie : 200 et cookie de refresh renouvelé",
      refresh.status === 200 && after !== "" && after !== before,
      String(refresh.status),
    );
    const logout = await send("/logout", { method: "POST" });
    report.check(
      "POST /logout : 200 et cookies de session effacés",
      logout.status === 200 && jar.value(refreshCookie) === undefined,
      `${logout.status} ${jar.names().join(", ")}`,
    );
    const replay = await probe(`${env.authBase}/refresh`, {
      method: "POST",
      headers: { cookie: `${refreshCookie}=${after}`, origin: env.portalOrigin },
    });
    report.check("refresh après logout : 401", replay.status === 401, String(replay.status));
  });
}
