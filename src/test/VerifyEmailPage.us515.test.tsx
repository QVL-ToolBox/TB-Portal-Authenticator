import { render, screen, waitFor } from "@testing-library/react";
import { createElement, StrictMode } from "react";
import { describe, expect, it } from "vitest";
import { AuthPortal } from "../index";
import {
  enterText,
  findHeading,
  jsonResponse,
  renderPortalAt,
  setupUser,
  stubAuthApi,
  TEST_CONFIG,
  type ApiRoutes,
} from "./authPortalTestKit";
import {
  EMAIL,
  expectFocusOnScreen,
  holdRequests,
  RESEND,
  SENT_FR,
  VERIFY,
} from "./emailVerificationKit";

const URL_WITH_TOKEN = "/verify-email?token=jeton-515";
const ACTIVATE = { name: "Activer mon compte" };
const REQUEST = { name: "Envoyer un nouveau lien" };
const REJECTED = /Ce lien est invalide, expiré ou déjà utilisé/;
const UNCONFIRMED = /L'activation n'a pas pu être confirmée/;

function open(url: string, routes: ApiRoutes = {}) {
  const stub = stubAuthApi({ [VERIFY]: { status: 200, body: {} }, ...routes });
  renderPortalAt(url);
  return { stub, user: setupUser() };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 500));

describe("US515 - page /verify-email avec token", () => {
  it("n'appelle rien au chargement et propose un bouton actif", async () => {
    const { stub } = open(URL_WITH_TOKEN);
    expect(await screen.findByRole("button", ACTIVATE)).toBeEnabled();
    await settle();
    expect(stub.calls.filter((call) => call.method === "POST")).toEqual([]);
  });

  it("200 : succès, focus déplacé et lien vers la connexion", async () => {
    const { stub, user } = open(URL_WITH_TOKEN);
    await user.click(await screen.findByRole("button", ACTIVATE));
    await expectFocusOnScreen("Compte activé");
    expect(stub.callsTo(VERIFY).map((call) => call.body)).toEqual([{ token: "jeton-515" }]);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/login?redirect=1",
    );
    await user.click(screen.getByRole("link", { name: "Se connecter" }));
    expect(await findHeading("Connexion")).toBeInTheDocument();
  });

  it("double clic : un seul appel", async () => {
    const { stub, user } = open(URL_WITH_TOKEN);
    const button = await screen.findByRole("button", ACTIVATE);
    const release = holdRequests("/api/auth/verify-email");
    await user.dblClick(button);
    release();
    expect(await findHeading("Compte activé")).toBeInTheDocument();
    expect(stub.callsTo(VERIFY)).toHaveLength(1);
  });

  it("400 : message en alerte, focus déplacé et formulaire de renvoi fonctionnel", async () => {
    const { stub, user } = open(URL_WITH_TOKEN, {
      [VERIFY]: { status: 400, body: { error: "invalid_token" } },
      [RESEND]: { status: 202 },
    });
    await user.click(await screen.findByRole("button", ACTIVATE));
    expect(await screen.findByRole("alert")).toHaveTextContent(REJECTED);
    await expectFocusOnScreen("Nouveau lien d'activation");
    await enterText(user, screen.getByLabelText(/^e-?mail/i), EMAIL);
    await user.click(screen.getByRole("button", REQUEST));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND).map((call) => call.body)).toEqual([{ email: EMAIL }]);
  });

  it.each(["network", 500, 503] as const)(
    "%s : message distinct puis réussite avec le même token",
    async (failure) => {
      let attempts = 0;
      const { stub, user } = open(URL_WITH_TOKEN, {
        [VERIFY]: () => {
          if (++attempts > 1) return jsonResponse(200, {});
          if (failure === "network") throw new TypeError("Failed to fetch");
          return jsonResponse(failure, { error: "boom" });
        },
      });
      await user.click(await screen.findByRole("button", ACTIVATE));
      expect(await screen.findByRole("alert")).toHaveTextContent(UNCONFIRMED);
      expect(screen.queryByText(REJECTED)).not.toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole("button", ACTIVATE)).toBeEnabled());
      await user.click(screen.getByRole("button", ACTIVATE));
      expect(await findHeading("Compte activé")).toBeInTheDocument();
      expect(stub.callsTo(VERIFY).map((call) => call.body)).toEqual([
        { token: "jeton-515" },
        { token: "jeton-515" },
      ]);
    },
  );

  it("affiche les textes anglais jusqu'au succès", async () => {
    stubAuthApi({ [VERIFY]: { status: 200, body: {} } });
    renderPortalAt(URL_WITH_TOKEN, { config: { ...TEST_CONFIG, defaultLocale: "en" } });
    expect(await findHeading("Activate your account")).toBeInTheDocument();
    await setupUser().click(screen.getByRole("button", { name: "Activate my account" }));
    expect(await findHeading("Account activated")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?redirect=1",
    );
  });

  it("affiche les textes anglais du lien refusé", async () => {
    stubAuthApi({ [VERIFY]: { status: 400, body: { error: "invalid_token" } } });
    renderPortalAt(URL_WITH_TOKEN, { config: { ...TEST_CONFIG, defaultLocale: "en" } });
    await setupUser().click(await screen.findByRole("button", { name: "Activate my account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This link is invalid, expired or already used.",
    );
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
  });
});

describe("US515 - avertissement pour un compte non créé", () => {
  it.each([
    ["fr", "Vous n'avez pas créé ce compte ? N'appuyez pas sur le bouton et ignorez l'email."],
    ["en", "Didn't create this account? Do not press the button and ignore the email."],
  ] as const)("est affiché avant l'activation en %s", async (defaultLocale, warning) => {
    stubAuthApi();
    renderPortalAt(URL_WITH_TOKEN, { config: { ...TEST_CONFIG, defaultLocale } });
    expect(await screen.findByText(warning)).toBeInTheDocument();
  });
});

describe.each([
  ["rendu normal", false],
  ["StrictMode", true],
])("US515 - retrait du token de l'URL (%s)", (_label, strict) => {
  it("retire le token sans entrée d'historique et l'utilise à chaque essai", async () => {
    let attempts = 0;
    const stub = stubAuthApi({
      [VERIFY]: () => jsonResponse(++attempts === 1 ? 503 : 200, {}),
    });
    window.history.replaceState({}, "", URL_WITH_TOKEN);
    const entries = window.history.length;
    const portal = createElement(AuthPortal, { config: TEST_CONFIG });
    render(strict ? createElement(StrictMode, null, portal) : portal);
    const user = setupUser();

    expect(await screen.findByRole("button", ACTIVATE)).toBeEnabled();
    await waitFor(() => expect(window.location.href).not.toContain("jeton-515"));
    await settle();
    expect(window.location.pathname).toBe("/verify-email");
    expect(window.location.search).not.toContain("token");
    expect(window.history.length).toBe(entries);
    expect(screen.getByRole("button", ACTIVATE)).toBeEnabled();
    expect(screen.queryByRole("button", REQUEST)).not.toBeInTheDocument();
    expect(stub.callsTo(VERIFY)).toEqual([]);

    await user.click(screen.getByRole("button", ACTIVATE));
    expect(await screen.findByRole("alert")).toHaveTextContent(UNCONFIRMED);
    await waitFor(() => expect(screen.getByRole("button", ACTIVATE)).toBeEnabled());
    await user.click(screen.getByRole("button", ACTIVATE));
    expect(await findHeading("Compte activé")).toBeInTheDocument();
    expect(stub.callsTo(VERIFY).map((call) => call.body)).toEqual([
      { token: "jeton-515" },
      { token: "jeton-515" },
    ]);
    expect(window.location.href).not.toContain("jeton-515");
    expect(window.history.length).toBe(entries);
  });
});

describe("US515 - page /verify-email sans token", () => {
  it.each(["/verify-email", "/verify-email?token="])(
    "%s : formulaire direct sans appel",
    async (url) => {
      const { stub } = open(url);
      expect(await screen.findByRole("button", REQUEST)).toBeInTheDocument();
      expect(screen.getByLabelText(/^e-?mail/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", ACTIVATE)).not.toBeInTheDocument();
      await settle();
      expect(stub.calls.filter((call) => call.method === "POST")).toEqual([]);
    },
  );

  it("double clic sur l'envoi : une seule demande", async () => {
    const { stub, user } = open("/verify-email", { [RESEND]: { status: 202 } });
    await enterText(user, await screen.findByLabelText(/^e-?mail/i), EMAIL);
    const release = holdRequests("/api/auth/verify-email/resend");
    await user.dblClick(screen.getByRole("button", REQUEST));
    release();
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND)).toHaveLength(1);
  });

  it("429 : erreur en alerte", async () => {
    const { user } = open("/verify-email", { [RESEND]: { status: 429, body: {} } });
    await enterText(user, await screen.findByLabelText(/^e-?mail/i), EMAIL);
    await user.click(screen.getByRole("button", REQUEST));
    expect(await screen.findByRole("alert")).toHaveTextContent("Trop de demandes.");
    expect(screen.queryByText(SENT_FR)).not.toBeInTheDocument();
  });
});
