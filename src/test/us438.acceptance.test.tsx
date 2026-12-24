import { navigateTo } from "@canop/ui";
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  TEST_CONFIG,
  TEST_TERMS_VERSION,
  captureCookieWrites,
  currentLocation,
  enterText,
  findHeading,
  jsonResponse,
  renderPortalAt,
  setupUser,
  stubAuthApi,
  type ApiStub,
} from "./authPortalTestKit";

vi.mock("@canop/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@canop/ui")>()),
  navigateTo: vi.fn(),
}));

const LOGIN = "POST /api/auth/login";
const EMAIL = "ada@example.test";
const PASSWORD = "Mot-De-Passe-Tres-Secret-438";
const WRONG_CREDENTIALS = "Email ou mot de passe incorrect.";
const TRUSTED = "https://app.example.test";
const REDIRECT_CONFIG = {
  ...TEST_CONFIG,
  redirect: { trustedOrigins: [TRUSTED], cookieName: "acme_redirect", cookieDomain: "localhost" },
};

type Outcome = { status: number; body?: unknown } | "network" | "pending";

const TERMS_REQUIRED: Outcome = { status: 403, body: { error: "terms_update_required" } };
const SUCCESS: Outcome = { status: 200, body: {} };

function failure(status: number, error: string): Outcome {
  return { status, body: { error, message: `${error} message` } };
}

function loginAnswers(...outcomes: Outcome[]): ApiStub {
  let call = 0;
  return stubAuthApi({
    [LOGIN]: () => {
      const outcome = outcomes[Math.min(call++, outcomes.length - 1)];
      if (outcome === "network") throw new TypeError("Failed to fetch");
      if (outcome === "pending") return new Promise<Response>(() => undefined) as never;
      return jsonResponse(outcome.status, outcome.body);
    },
  });
}

async function signIn(user: ReturnType<typeof setupUser>, submit = /se connecter/i) {
  await enterText(user, await screen.findByLabelText(/e-?mail/i), EMAIL);
  await enterText(
    user,
    screen.getByLabelText(/mot de passe|password/i, { selector: "input" }),
    PASSWORD,
  );
  await user.click(screen.getByRole("button", { name: submit }));
}

async function reachTermsScreen(url = "/login", config = TEST_CONFIG) {
  const user = setupUser();
  renderPortalAt(url, { config });
  await signIn(user);
  await screen.findByRole("checkbox");
  return user;
}

const acceptButton = () => screen.getByRole("button", { name: /accepter/i });
const refuseButton = () => screen.getByRole("button", { name: /refuser/i });

async function accept(user: ReturnType<typeof setupUser>) {
  await user.click(screen.getByRole("checkbox"));
  await user.click(acceptButton());
}

const EXPLANATION = /ont changé|terms of use have changed/i;

async function findErrorAlert() {
  return waitFor(() => {
    const errors = screen
      .getAllByRole("alert")
      .filter((alert) => !EXPLANATION.test(alert.textContent ?? ""));
    expect(errors).toHaveLength(1);
    return errors[0];
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 1_500));

function storedContent(): string {
  const dump = (storage: Storage) => JSON.stringify(Object.entries(storage));
  return [
    dump(localStorage),
    dump(sessionStorage),
    document.cookie,
    window.location.href,
    JSON.stringify(window.history.state),
  ].join("|");
}

beforeEach(() => {
  vi.mocked(navigateTo).mockReset();
  sessionStorage.clear();
});

describe("US438 - écran d'acceptation sur 403 terms_update_required", () => {
  it("explique le changement, pointe vers /cgu, case non cochée et bouton inactif", async () => {
    const api = loginAnswers(TERMS_REQUIRED);
    await reachTermsScreen();

    expect(document.body).toHaveTextContent(/Conditions Générales d'Utilisation ont changé/);
    expect(screen.getAllByRole("link").some((link) => link.getAttribute("href") === "/cgu")).toBe(
      true,
    );
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByRole("checkbox")).toHaveAccessibleName(/.+/);
    expect(acceptButton()).toBeDisabled();
    expect(screen.queryByText(WRONG_CREDENTIALS)).not.toBeInTheDocument();
    expect(api.callsTo(LOGIN)).toHaveLength(1);
    expect(navigateTo).not.toHaveBeenCalled();
  });

  it("active le bouton seulement tant que la case est cochée", async () => {
    loginAnswers(TERMS_REQUIRED);
    const user = await reachTermsScreen();

    await user.click(screen.getByRole("checkbox"));
    expect(acceptButton()).toBeEnabled();
    await user.click(screen.getByRole("checkbox"));
    expect(acceptButton()).toBeDisabled();
  });

  it("n'envoie rien au clavier tant que la case n'est pas cochée", async () => {
    const api = loginAnswers(TERMS_REQUIRED, SUCCESS);
    const user = await reachTermsScreen();

    screen.getByRole("checkbox").focus();
    await user.keyboard("{Enter}");
    await settle();

    expect(api.callsTo(LOGIN)).toHaveLength(1);
    expect(navigateTo).not.toHaveBeenCalled();
  });
});

describe("US438 - acceptation", () => {
  it("renvoie les mêmes identifiants avec la version du portail puis redirige", async () => {
    const api = loginAnswers(TERMS_REQUIRED, SUCCESS);
    const user = await reachTermsScreen();

    await accept(user);

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith("/account"));
    expect(api.callsTo(LOGIN)).toHaveLength(2);
    expect(api.callsTo(LOGIN)[0].body).toEqual({ email: EMAIL, password: PASSWORD });
    expect(api.callsTo(LOGIN)[1].body).toEqual({
      email: EMAIL,
      password: PASSWORD,
      accepted_terms_version: TEST_TERMS_VERSION,
    });
  });

  it("n'envoie jamais une version lue dans la réponse de l'API", async () => {
    const api = loginAnswers(
      {
        status: 403,
        body: { error: "terms_update_required", version: "v-api", terms_version: "v-api" },
      },
      SUCCESS,
    );
    const user = await reachTermsScreen();

    await accept(user);

    await waitFor(() => expect(api.callsTo(LOGIN)).toHaveLength(2));
    expect(api.callsTo(LOGIN)[1].body).toMatchObject({
      accepted_terms_version: TEST_TERMS_VERSION,
    });
  });

  it("applique la redirection demandée par le paramètre redirect", async () => {
    loginAnswers(TERMS_REQUIRED, SUCCESS);
    const target = `${TRUSTED}/dossier?x=1`;
    const user = await reachTermsScreen(
      `/login?redirect=${encodeURIComponent(target)}`,
      REDIRECT_CONFIG,
    );

    await accept(user);

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(target));
  });

  it("applique la redirection posée en cookie", async () => {
    loginAnswers(TERMS_REQUIRED, SUCCESS);
    const target = `${TRUSTED}/depuis-cookie`;
    document.cookie = `acme_redirect=${encodeURIComponent(target)}; Path=/`;
    const user = await reachTermsScreen("/login?redirect=1", REDIRECT_CONFIG);

    await accept(user);

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(target));
  });

  it("n'envoie qu'une acceptation lors d'un double clic", async () => {
    const api = loginAnswers(TERMS_REQUIRED, "pending");
    const user = await reachTermsScreen();

    await user.click(screen.getByRole("checkbox"));
    await user.dblClick(acceptButton());
    await settle();

    expect(api.callsTo(LOGIN)).toHaveLength(2);
  });
});

describe("US438 - refus", () => {
  it("revient au formulaire sans autre appel et redemande une case non cochée", async () => {
    const api = loginAnswers(TERMS_REQUIRED);
    const user = await reachTermsScreen();
    await user.click(screen.getByRole("checkbox"));

    await user.click(refuseButton());

    expect(await screen.findByRole("button", { name: /se connecter/i })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText(WRONG_CREDENTIALS)).not.toBeInTheDocument();
    expect(api.callsTo(LOGIN)).toHaveLength(1);
    expect(navigateTo).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(document.body);

    await enterText(user, screen.getByLabelText(/mot de passe/i, { selector: "input" }), "");
    const email = screen.getByLabelText<HTMLInputElement>(/e-?mail/i);
    const password = screen.getByLabelText<HTMLInputElement>(/mot de passe/i, {
      selector: "input",
    });
    await user.clear(email);
    await user.clear(password);
    await signIn(user);
    expect(await screen.findByRole("checkbox")).not.toBeChecked();
    expect(api.callsTo(LOGIN)).toHaveLength(2);
    expect(api.callsTo(LOGIN)[1].body).toEqual({ email: EMAIL, password: PASSWORD });
  });
});

describe("US438 - erreurs pendant l'acceptation", () => {
  it.each<[string, Outcome]>([
    ["422", failure(422, "terms_version_mismatch")],
    ["429", failure(429, "too_many_requests")],
    ["réseau", "network"],
    ["401", failure(401, "invalid_credentials")],
    ["500", failure(500, "internal_error")],
  ])("%s : annonce l'erreur, ne redirige pas et ne réessaie pas seul", async (_, outcome) => {
    const api = loginAnswers(TERMS_REQUIRED, outcome);
    const user = await reachTermsScreen();

    await accept(user);

    expect((await findErrorAlert()).textContent).not.toBe("");
    await settle();
    expect(api.callsTo(LOGIN)).toHaveLength(2);
    expect(api.calls.filter((call) => call.url.endsWith("/refresh"))).toHaveLength(0);
    expect(navigateTo).not.toHaveBeenCalled();
  });

  it.each<[string, Outcome, RegExp]>([
    ["422", failure(422, "terms_version_mismatch"), /recharge/i],
    ["429", failure(429, "too_many_requests"), /tentatives|patient/i],
    ["réseau", "network", /réessay|connexion|réseau/i],
    ["401", failure(401, "invalid_credentials"), /incorrect/i],
  ])("%s : le message correspond à la cause", async (_, outcome, expected) => {
    loginAnswers(TERMS_REQUIRED, outcome);
    const user = await reachTermsScreen();

    await accept(user);

    expect(await findErrorAlert()).toHaveTextContent(expected);
  });

  it("permet de réessayer manuellement après une panne réseau", async () => {
    const api = loginAnswers(TERMS_REQUIRED, "network", SUCCESS);
    const user = await reachTermsScreen();
    await accept(user);
    await findErrorAlert();

    const checkbox = screen.getByRole<HTMLInputElement>("checkbox");
    if (!checkbox.checked) await user.click(checkbox);
    await user.click(acceptButton());

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith("/account"));
    expect(api.callsTo(LOGIN)).toHaveLength(3);
  });

  it("suit le parcours habituel si le compte est passé en attente", async () => {
    loginAnswers(TERMS_REQUIRED, failure(403, "account_pending"));
    const user = await reachTermsScreen();

    await accept(user);

    expect(await findHeading("Compte en attente")).toBeInTheDocument();
    expect(currentLocation()).toBe("/pending");
  });

  it("affiche le message habituel si le compte a été désactivé", async () => {
    loginAnswers(TERMS_REQUIRED, failure(403, "account_disabled"));
    const user = await reachTermsScreen();

    await accept(user);

    expect(
      await screen.findByText("Ce compte a été désactivé. Contactez un administrateur."),
    ).toBeInTheDocument();
    expect(navigateTo).not.toHaveBeenCalled();
  });
});

describe("US438 - mot de passe jamais persisté", () => {
  it.each<[string, Outcome]>([
    ["succès", SUCCESS],
    ["422", failure(422, "terms_version_mismatch")],
    ["429", failure(429, "too_many_requests")],
    ["réseau", "network"],
    ["401", failure(401, "invalid_credentials")],
  ])("aucune écriture du mot de passe, issue %s", async (_, outcome) => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const cookies = captureCookieWrites();
    const pushState = vi.spyOn(window.history, "pushState");
    const replaceState = vi.spyOn(window.history, "replaceState");
    const api = loginAnswers(TERMS_REQUIRED, outcome);
    const user = await reachTermsScreen();
    expect(storedContent()).not.toContain(PASSWORD);

    await accept(user);
    await waitFor(() => expect(api.callsTo(LOGIN)).toHaveLength(2));
    await settle();

    expect(storedContent()).not.toContain(PASSWORD);
    const writes = JSON.stringify([
      setItem.mock.calls,
      cookies,
      pushState.mock.calls,
      replaceState.mock.calls,
    ]);
    expect(writes).not.toContain(PASSWORD);
  });
});

describe("US438 - API plus ancienne ou CGU non activées", () => {
  it("connecte en un seul appel sans champ de version ni écran d'acceptation", async () => {
    const api = loginAnswers(SUCCESS);
    const user = setupUser();
    renderPortalAt("/login");

    await signIn(user);

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith("/account"));
    expect(api.callsTo(LOGIN)).toHaveLength(1);
    expect(api.callsTo(LOGIN)[0].body).toEqual({ email: EMAIL, password: PASSWORD });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it.each([
    [401, "invalid_credentials"],
    [403, "device_not_allowed"],
    [429, "too_many_requests"],
    [422, "terms_version_mismatch"],
  ])("n'affiche pas l'écran d'acceptation sur %i %s", async (status, error) => {
    const api = loginAnswers(failure(status, error));
    const user = setupUser();
    renderPortalAt("/login");

    await signIn(user);
    await screen.findByRole("alert");

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(api.callsTo(LOGIN)).toHaveLength(1);
  });
});

describe("US438 - accessibilité et langues", () => {
  it("place le focus sur le nouvel écran pour qu'il soit annoncé", async () => {
    loginAnswers(TERMS_REQUIRED);
    await reachTermsScreen();

    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    expect(document.activeElement).toHaveTextContent(/conditions/i);
  });

  it("présente l'écran en français", async () => {
    loginAnswers(TERMS_REQUIRED);
    await reachTermsScreen();

    expect(screen.getByRole("heading", { name: "Conditions mises à jour" })).toBeInTheDocument();
    expect(acceptButton()).toBeInTheDocument();
    expect(refuseButton()).toBeInTheDocument();
  });

  it("présente l'écran en anglais, sans clé ni texte français", async () => {
    loginAnswers(TERMS_REQUIRED, failure(429, "too_many_requests"));
    const user = setupUser();
    renderPortalAt("/login", { config: { ...TEST_CONFIG, defaultLocale: "en" } });
    await signIn(user, /sign in|log in/i);

    await screen.findByRole("checkbox");

    expect(screen.getByRole("heading", { name: "Updated terms" })).toBeInTheDocument();
    expect(document.body).toHaveTextContent(/terms of use have changed/i);
    expect(screen.getByRole("button", { name: /decline/i })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/auth\.|Conditions Générales|Refuser/);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /accept/i }));
    expect(await findErrorAlert()).toHaveTextContent(/too many/i);
  });
});
