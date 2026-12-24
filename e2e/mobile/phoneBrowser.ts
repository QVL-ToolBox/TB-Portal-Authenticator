import type { BrowserLauncher } from "../../dist/mobile/index.js";
import { createCookieJar, type CookieJar } from "./cookieJar.ts";

export interface DemoUser {
  email: string;
  password: string;
}

export interface RecordedPage {
  url: string;
  status: number;
  headers: Headers;
  body: string;
}

export interface PhoneBrowser {
  launch: BrowserLauncher;
  jar: CookieJar;
  authorizeUrls: string[];
  loginRedirects: string[];
  confirmationPages: RecordedPage[];
  confirmations: RecordedPage[];
  webLogins: number;
  lastFailure: string | undefined;
}

export interface PhoneBrowserOptions {
  portalOrigin: string;
  loginUrl: string;
  authBase: string;
  user: DemoUser;
}

function hiddenField(html: string, name: string): string {
  const input = new RegExp(`<input[^>]*name="${name}"[^>]*>`).exec(html);
  const value = input ? /value="([^"]*)"/.exec(input[0]) : null;
  if (!value) throw new Error(`champ ${name} absent de la page de confirmation`);
  return value[1];
}

function formAction(html: string): string {
  const match = /<form[^>]*action="([^"]*)"/.exec(html);
  if (!match) throw new Error("formulaire absent de la page de confirmation");
  return match[1].replaceAll("&amp;", "&");
}

async function record(url: string, response: Response): Promise<RecordedPage> {
  return { url, status: response.status, headers: response.headers, body: await response.text() };
}

export function createPhoneBrowser(options: PhoneBrowserOptions): PhoneBrowser {
  const jar = createCookieJar();

  const visit = async (url: string, init: RequestInit = {}): Promise<RecordedPage> => {
    const headers = new Headers(init.headers);
    const cookie = jar.header(url);
    if (cookie !== undefined) headers.set("cookie", cookie);
    const response = await fetch(url, { ...init, headers, redirect: "manual" });
    jar.store(response);
    return record(url, response);
  };

  const signInOnPortal = async () => {
    const page = await visit(`${options.authBase}/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: options.portalOrigin },
      body: JSON.stringify(options.user),
    });
    if (page.status !== 200) throw new Error(`connexion web refusée : ${page.status}`);
    browser.webLogins += 1;
  };

  const confirm = async (page: RecordedPage, redirectUri: string): Promise<string> => {
    const action = new URL(formAction(page.body), options.portalOrigin).href;
    const response = await visit(action, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: options.portalOrigin,
      },
      body: new URLSearchParams({
        request_id: hiddenField(page.body, "request_id"),
        decision: "allow",
      }).toString(),
    });
    browser.confirmations.push(response);
    const location = response.headers.get("location");
    if (response.status !== 302 || location === null || !location.startsWith(redirectUri)) {
      throw new Error(`confirmation sans retour vers l'application : ${response.status}`);
    }
    return location;
  };

  const authorize = async (url: string, redirectUri: string): Promise<string> => {
    browser.authorizeUrls.push(url);
    let page = await visit(url);
    const location = page.headers.get("location");
    if (page.status === 302 && location !== null && location.startsWith(options.loginUrl)) {
      browser.loginRedirects.push(location);
      await visit(location);
      await signInOnPortal();
      const target = new URL(location).searchParams.get("redirect");
      if (target === null) throw new Error("redirection de connexion sans cible");
      page = await visit(new URL(target, options.portalOrigin).href);
    }
    if (page.status !== 200) throw new Error(`page de confirmation absente : ${page.status}`);
    browser.confirmationPages.push(page);
    return confirm(page, redirectUri);
  };

  const browser: PhoneBrowser = {
    launch: async (url, redirectUri) => {
      try {
        return await authorize(url, redirectUri);
      } catch (error) {
        browser.lastFailure = error instanceof Error ? error.message : String(error);
        throw error;
      }
    },
    jar,
    authorizeUrls: [],
    loginRedirects: [],
    confirmationPages: [],
    confirmations: [],
    webLogins: 0,
    lastFailure: undefined,
  };
  return browser;
}
