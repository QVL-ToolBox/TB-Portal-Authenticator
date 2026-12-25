import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  captureCookieWrites,
  captureDocumentNavigation,
  currentLocation,
  enterText,
  findHeading,
  renderPortalAt,
  setupUser,
  stubAuthApi,
  TEST_CONFIG,
  type ApiRoutes,
} from "./authPortalTestKit";
import { carryRedirectIntent } from "../redirect/carryRedirectIntent";
import { EMAIL, VERIFY } from "./emailVerificationKit";

const APP = "https://app.example.test/lecons";
const COOKIE_NAME = "acme_redirect";
const CONFIG = {
  ...TEST_CONFIG,
  redirect: { trustedOrigins: ["https://app.example.test"], cookieName: COOKIE_NAME },
};

let navigations: string[];

beforeEach(() => {
  navigations = captureDocumentNavigation();
  captureCookieWrites();
});

function open(url: string, routes: ApiRoutes = {}) {
  stubAuthApi({
    [VERIFY]: { status: 200, body: {} },
    "POST /api/auth/login": { status: 200, body: {} },
    "GET /api/auth/settings/registration": { status: 200, body: { enabled: true } },
    ...routes,
  });
  renderPortalAt(url, { config: CONFIG });
  return setupUser();
}

function rememberApp() {
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(APP)}; Path=/`;
}

function field(selector: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`champ introuvable : ${selector}`);
  return input;
}

async function signIn(user: ReturnType<typeof setupUser>) {
  await enterText(user, field('input[type="email"]'), EMAIL);
  await enterText(user, field('input[type="password"]'), "Secret123!");
  await user.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("retour vers l'application demandée", () => {
  it("survit à l'activation du compte par email", async () => {
    rememberApp();
    const user = open("/verify-email?token=jeton-515");
    await user.click(await screen.findByRole("button", { name: "Activer mon compte" }));
    await user.click(await screen.findByRole("link", { name: "Se connecter" }));
    await signIn(user);
    await waitFor(() => expect(navigations).toEqual([APP]));
  });

  it("mène au compte si le cookie de retour a expiré", async () => {
    const user = open("/verify-email?token=jeton-515");
    await user.click(await screen.findByRole("button", { name: "Activer mon compte" }));
    await user.click(await screen.findByRole("link", { name: "Se connecter" }));
    await signIn(user);
    await waitFor(() => expect(navigations).toEqual(["/account"]));
  });

  it.each(["/register", "/forgot-password", "/pending"])(
    "survit à un passage par %s",
    async (path) => {
      rememberApp();
      open(`${path}?redirect=1`);
      const link = await screen.findByRole("link", { name: /connecter|connexion|compte/i });
      expect(link).toHaveAttribute("href", "/login?redirect=1");
    },
  );

  it("est transmis par les liens de la page de connexion", async () => {
    open(`/login?redirect=${encodeURIComponent(APP)}`);
    await screen.findByRole("button", { name: "Se connecter" });
    const targets = Array.from(document.querySelectorAll("nav a"), (link) =>
      link.getAttribute("href"),
    );
    const query = `?redirect=${encodeURIComponent(APP)}`;
    expect(targets).toEqual(
      expect.arrayContaining([`/forgot-password${query}`, `/register${query}`]),
    );
  });

  it("n'ajoute rien quand aucune application n'est demandée", async () => {
    rememberApp();
    open("/register");
    const link = await screen.findByRole("link", { name: /connecter|connexion|compte/i });
    expect(link).toHaveAttribute("href", "/login");
  });

  it("survit à une inscription sans vérification d'email", async () => {
    const user = open("/register?redirect=1", {
      "POST /api/auth/register": { status: 201, body: {} },
    });
    await enterText(user, await screen.findByLabelText(/^nom/i), "Camille");
    await enterText(user, screen.getByLabelText(/^email/i), EMAIL);
    await enterText(user, screen.getByLabelText(/^mot de passe/i), "Secret123!");
    await enterText(user, screen.getByLabelText(/confirmation/i), "Secret123!");
    await user.click(screen.getByRole("checkbox", { name: /j'ai lu et j'accepte les/i }));
    await user.click(screen.getByRole("button", { name: /créer le compte/i }));
    await findHeading("Connexion");
    expect(currentLocation()).toBe("/login?redirect=1");
  });

  it("survit à un compte en attente de validation", async () => {
    const user = open("/login?redirect=1", {
      "POST /api/auth/login": { status: 403, body: { error: "account_pending" } },
    });
    await screen.findByRole("button", { name: "Se connecter" });
    await signIn(user);
    await waitFor(() => expect(currentLocation()).toBe("/pending?redirect=1"));
  });

  it.each(["https://evil.test/", "/cgu", "/login?x=1", "/login#a"])(
    "ne transmet jamais la cible à %s",
    (path) => {
      expect(carryRedirectIntent(path, { pathname: "/login", search: "?redirect=1" })).toBe(path);
    },
  );
});
