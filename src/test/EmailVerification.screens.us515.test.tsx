import { render, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { LoginPage, RegisterPage } from "../index";
import {
  currentLocation,
  findHeading,
  jsonResponse,
  renderPortalAt,
  setupUser,
  stubAuthApi,
  TEST_CONFIG,
  TestProviders,
  type ApiRoutes,
} from "./authPortalTestKit";
import {
  EMAIL,
  expectFocusOnScreen,
  holdRequests,
  LOGIN,
  recordUrls,
  register,
  REGISTER,
  RESEND,
  SENT_FR,
  signIn,
} from "./emailVerificationKit";

const PENDING_VERIFICATION = { user_id: "u-1", email_verification_required: true };
const NOT_VERIFIED = { status: 403, body: { error: "email_not_verified" } };
const RESEND_BUTTON = { name: "Renvoyer le lien" };

async function reachRegisterScreen(routes: ApiRoutes = {}) {
  const stub = stubAuthApi({
    [REGISTER]: { status: 201, body: PENDING_VERIFICATION },
    [RESEND]: { status: 202 },
    ...routes,
  });
  renderPortalAt("/register");
  const user = await register();
  await findHeading("Vérifiez vos emails");
  return { stub, user };
}

async function reachLoginScreen(routes: ApiRoutes = {}) {
  const stub = stubAuthApi({ [LOGIN]: NOT_VERIFIED, [RESEND]: { status: 202 }, ...routes });
  renderPortalAt("/login");
  const user = await signIn();
  await findHeading("Compte à activer");
  return { stub, user };
}

async function findAlert(text: string) {
  const content = await screen.findByText(text, { exact: false });
  return content.closest('[role="alert"]') as HTMLElement;
}

function tooMany(retryAfter?: string) {
  return () =>
    new Response(JSON.stringify({ error: "too_many_requests" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        ...(retryAfter ? { "Retry-After": retryAfter } : {}),
      },
    });
}

describe("US515 - inscription avec vérification d'email", () => {
  it("affiche l'écran avec l'adresse, sans jamais la placer dans l'URL", async () => {
    const urls = recordUrls();
    await reachRegisterScreen();
    expect(document.body).toHaveTextContent(EMAIL);
    expect(urls.join("|")).not.toMatch(/nouveau(@|%40)/);
  });

  it("déplace le focus sur le nouvel écran", async () => {
    await reachRegisterScreen();
    await expectFocusOnScreen("Vérifiez vos emails");
  });

  it.each([
    ["absent", {}],
    ["false", { email_verification_required: false }],
  ])("garde le comportement actuel quand le drapeau est %s", async (_label, body) => {
    const stub = stubAuthApi({ [REGISTER]: { status: 201, body } });
    renderPortalAt("/register");
    await register();
    expect(await findHeading("Connexion")).toBeInTheDocument();
    expect(currentLocation()).toBe("/login");
    expect(screen.queryByRole("heading", { name: "Vérifiez vos emails" })).not.toBeInTheDocument();
    expect(stub.callsTo(RESEND)).toHaveLength(0);
  });

  it("affiche les textes anglais", async () => {
    stubAuthApi({ [REGISTER]: { status: 201, body: PENDING_VERIFICATION } });
    renderPortalAt("/register", { config: { ...TEST_CONFIG, defaultLocale: "en" } });
    await register(/create/i);
    expect(await findHeading("Check your email")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend the link" })).toBeInTheDocument();
    expect(document.body).toHaveTextContent("Your account has been created.");
    expect(document.body).toHaveTextContent("Check your spam folder.");
  });
});

describe("US515 - inscription limitée", () => {
  it.each([
    ["avec Retry-After", "120", "Trop de demandes. Réessayez dans 2 min."],
    [
      "sans Retry-After",
      undefined,
      "Trop de demandes. Patientez quelques minutes avant de réessayer.",
    ],
  ])("429 %s : message annoncé en alerte", async (_label, retryAfter, message) => {
    const stub = stubAuthApi({ [REGISTER]: tooMany(retryAfter) });
    renderPortalAt("/register");
    await register();
    expect(await findAlert(message)).toBeInTheDocument();
    expect(screen.queryByText("L'inscription a échoué. Réessayez.")).not.toBeInTheDocument();
    expect(currentLocation()).toBe("/register");
    expect(stub.callsTo(REGISTER)).toHaveLength(1);
  });

  it("409 : message inchangé", async () => {
    stubAuthApi({ [REGISTER]: { status: 409, body: { error: "conflict" } } });
    renderPortalAt("/register");
    await register();
    expect(await findAlert("Un compte existe déjà avec cet email.")).toBeInTheDocument();
    expect(screen.queryByText("Trop de demandes.", { exact: false })).not.toBeInTheDocument();
  });
});

describe("US515 - connexion avec email non vérifié", () => {
  it("affiche l'écran avec l'email saisi et permet le renvoi", async () => {
    const urls = recordUrls();
    const { stub, user } = await reachLoginScreen();
    expect(document.body).toHaveTextContent(EMAIL);
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND).map((call) => call.body)).toEqual([{ email: EMAIL }]);
    expect(urls.join("|")).not.toMatch(/nouveau(@|%40)/);
  });

  it("déplace le focus sur le nouvel écran", async () => {
    await reachLoginScreen();
    await expectFocusOnScreen("Compte à activer");
  });

  it("apparaît aussi après l'écran d'acceptation des CGU", async () => {
    let attempts = 0;
    const stub = stubAuthApi({
      [LOGIN]: () =>
        ++attempts === 1
          ? jsonResponse(403, { error: "terms_update_required" })
          : jsonResponse(403, { error: "email_not_verified" }),
      [RESEND]: { status: 202 },
    });
    renderPortalAt("/login");
    const user = await signIn();
    await user.click(await screen.findByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /accepter/i }));
    await expectFocusOnScreen("Compte à activer");
    expect(document.body).toHaveTextContent(EMAIL);
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND).map((call) => call.body)).toEqual([{ email: EMAIL }]);
  });

  it("laisse account_pending inchangé", async () => {
    const stub = stubAuthApi({ [LOGIN]: { status: 403, body: { error: "account_pending" } } });
    renderPortalAt("/login");
    await signIn();
    expect(await findHeading("Compte en attente")).toBeInTheDocument();
    expect(currentLocation()).toBe("/pending");
    expect(screen.queryByRole("button", RESEND_BUTTON)).not.toBeInTheDocument();
    expect(stub.callsTo(RESEND)).toHaveLength(0);
  });

  it("affiche les textes anglais", async () => {
    stubAuthApi({ [LOGIN]: NOT_VERIFIED });
    renderPortalAt("/login", { config: { ...TEST_CONFIG, defaultLocale: "en" } });
    await signIn(/sign in/i);
    expect(await findHeading("Account not activated")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend the link" })).toBeInTheDocument();
    expect(document.body).toHaveTextContent("Your account is not activated yet.");
  });
});

describe("US515 - renvoi du lien", () => {
  it.each([
    ["inscription", reachRegisterScreen],
    ["connexion", reachLoginScreen],
  ])("double clic depuis %s : un seul envoi", async (_origin, reach) => {
    const { stub, user } = await reach();
    const release = holdRequests("/api/auth/verify-email/resend");
    await user.dblClick(screen.getByRole("button", RESEND_BUTTON));
    release();
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND)).toHaveLength(1);
  });

  it.each([
    ["adresse connue", { status: 202, body: { sent: true } }],
    ["adresse inconnue", { status: 202 }],
  ])("message neutre identique : %s", async (_label, reply) => {
    const { user } = await reachLoginScreen({ [RESEND]: reply });
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
  });

  it("429 avec délai : annonce le délai en alerte", async () => {
    const { user } = await reachLoginScreen({ [RESEND]: tooMany("120") });
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await findAlert("Trop de demandes. Réessayez dans 2 min.")).toBeInTheDocument();
    expect(screen.queryByText(SENT_FR)).not.toBeInTheDocument();
  });

  it("429 sans délai : message générique en alerte", async () => {
    const { user } = await reachLoginScreen({ [RESEND]: tooMany() });
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(
      await findAlert("Trop de demandes. Patientez quelques minutes avant de réessayer."),
    ).toBeInTheDocument();
    expect(screen.queryByText(SENT_FR)).not.toBeInTheDocument();
  });

  it("429 avec délai illisible : aucun délai aberrant", async () => {
    const { user } = await reachLoginScreen({ [RESEND]: tooMany("bientot") });
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    const alert = await findAlert("Trop de demandes.");
    expect(alert).toBeInTheDocument();
    expect(alert).not.toHaveTextContent(/NaN|undefined|null/);
  });

  it("erreur serveur : alerte puis nouvel essai réussi", async () => {
    let attempts = 0;
    const { stub, user } = await reachLoginScreen({
      [RESEND]: () => jsonResponse(++attempts === 1 ? 500 : 202),
    });
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await findAlert("La demande n'a pas abouti.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(stub.callsTo(RESEND)).toHaveLength(2);
  });
});

describe("US515 - application sans route /verify-email", () => {
  function renderHostApp(url: string) {
    return render(
      <TestProviders url={url}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<p>page inconnue de l'application</p>} />
        </Routes>
      </TestProviders>,
    );
  }

  async function expectWorkingScreen(title: string) {
    expect(await findHeading(title)).toBeInTheDocument();
    const user = setupUser();
    await user.click(screen.getByRole("button", RESEND_BUTTON));
    expect(await screen.findByText(SENT_FR)).toBeInTheDocument();
    expect(screen.queryByText("page inconnue de l'application")).not.toBeInTheDocument();
    for (const link of screen.queryAllByRole("link")) {
      expect(link.getAttribute("href")).not.toContain("/verify-email");
    }
  }

  it("mène l'inscription jusqu'au renvoi", async () => {
    stubAuthApi({
      [REGISTER]: { status: 201, body: PENDING_VERIFICATION },
      [RESEND]: { status: 202 },
    });
    renderHostApp("/register");
    await register();
    await expectWorkingScreen("Vérifiez vos emails");
  });

  it("mène la connexion jusqu'au renvoi", async () => {
    stubAuthApi({ [LOGIN]: NOT_VERIFIED, [RESEND]: { status: 202 } });
    renderHostApp("/login");
    await signIn();
    await expectWorkingScreen("Compte à activer");
  });
});
