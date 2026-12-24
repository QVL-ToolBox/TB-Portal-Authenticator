import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPortal, authPortalMessages } from "../index";
import {
  TEST_CONFIG,
  TEST_ME,
  currentLocation,
  findHeading,
  jsonResponse,
  renderPortalAt,
  stubAuthApi,
  type ApiRoutes,
} from "./authPortalTestKit";

const ME = "GET /api/auth/me";
const EXPORT = "POST /api/auth/me/export";
const DELETE = "POST /api/auth/me/delete";
const PASSWORD = "Mot-De-Passe-Tres-Secret-440";
const HOLD_LONG = 1_350;
const HOLD_SHORT = 300;

const EXPORT_BODY = {
  exported_at: "2026-12-23T10:00:00Z",
  service: "hb-api-authenticator",
  profile: {
    user_id: "u-1",
    name: "Camille Test",
    email: "camille@example.test",
    roles: ["lecteur"],
    status: "active",
    whitelist_only: false,
    created_at: "2026-06-01T10:00:00Z",
    updated_at: "2026-06-02T10:00:00Z",
  },
  terms_acceptances: [{ version: "v1", accepted_at: "2026-06-01T10:00:00Z" }],
  devices: [],
  logins: [{ at: "2026-06-03T10:00:00Z", portals: ["roadeo"] }],
  other_services: ["roadeo", "budgy"],
};

const ERASED = { erased_services: ["roadeo"], uncovered_services: ["servpulse", "cockpit"] };

type User = ReturnType<typeof userEvent.setup>;
type Locale = "fr" | "en";

const LABELS = {
  fr: {
    exportStart: "Exporter mes données",
    exportSubmit: "Télécharger le fichier",
    deleteStart: "Supprimer mon compte",
    next: "Continuer",
    confirm: "Supprimer",
    cancel: "Annuler",
    password: /^Mot de passe actuel/,
  },
  en: {
    exportStart: "Export my data",
    exportSubmit: "Download the file",
    deleteStart: "Delete my account",
    next: "Continue",
    confirm: "Delete",
    cancel: "Cancel",
    password: /^Current password/,
  },
};

const consoleOutput: unknown[][] = [];
const downloads: { name: string; href: string }[] = [];
const blobs: Blob[] = [];
const revoked: string[] = [];

beforeEach(() => {
  consoleOutput.length = 0;
  downloads.length = 0;
  blobs.length = 0;
  revoked.length = 0;
  sessionStorage.clear();
  for (const method of ["log", "info", "warn", "error", "debug", "trace"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleOutput.push(args);
    });
  }
  URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
    blobs.push(blob as Blob);
    return `blob:test/${blobs.length}`;
  });
  URL.revokeObjectURL = vi.fn((url: string) => {
    revoked.push(url);
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (this.hasAttribute("download")) {
      downloads.push({ name: this.download, href: this.getAttribute("href") ?? "" });
    }
  });
});

const sleep = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
const newUser = () => userEvent.setup({ delay: null, pointerEventsCheck: 0 });
const button = (name: string) => screen.getByRole("button", { name });
const passwordField = (locale: Locale = "fr") =>
  screen.getByLabelText(LABELS[locale].password, { selector: "input" }) as HTMLInputElement;
const dialog = () => screen.queryByRole("dialog");
const pageText = () => document.body.textContent ?? "";
const alertText = () =>
  screen
    .queryAllByRole("alert")
    .map((alert) => alert.textContent ?? "")
    .join(" ")
    .trim();

function deferred() {
  let resolve!: (response: Response) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Response>((ok, ko) => {
    resolve = ok;
    reject = ko;
  });
  return { promise, resolve, reject };
}

function api(routes: ApiRoutes = {}) {
  return stubAuthApi({ [ME]: { status: 200, body: TEST_ME }, ...routes });
}

function pendingApi(route: string, routes: ApiRoutes = {}) {
  const reply = deferred();
  const stub = api(routes);
  const recorded = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await recorded(input, init);
    return `${init?.method ?? "GET"} ${String(input)}` === route ? reply.promise : response;
  });
  return { reply, stub };
}

const networkFailure = () => () => {
  throw new TypeError("Failed to fetch");
};

async function openAccount(options: Parameters<typeof renderPortalAt>[1] = {}) {
  const view = renderPortalAt("/account", options);
  await screen.findByText(TEST_ME.email);
  return view;
}

async function typePassword(user: User, value = PASSWORD, locale: Locale = "fr") {
  await user.click(passwordField(locale));
  await user.paste(value);
}

async function fillExport(user: User, value = PASSWORD, locale: Locale = "fr") {
  await user.click(button(LABELS[locale].exportStart));
  await typePassword(user, value, locale);
}

async function submitExport(user: User, value = PASSWORD, locale: Locale = "fr") {
  await fillExport(user, value, locale);
  await user.click(button(LABELS[locale].exportSubmit));
}

async function openConfirmation(user: User, value = PASSWORD, locale: Locale = "fr") {
  await user.click(button(LABELS[locale].deleteStart));
  await typePassword(user, value, locale);
  await user.click(button(LABELS[locale].next));
  return screen.findByRole("dialog");
}

const confirmButton = (locale: Locale = "fr") =>
  within(screen.getByRole("dialog")).getByRole("button", { name: LABELS[locale].confirm });

async function hold(user: User, duration = HOLD_LONG, locale: Locale = "fr") {
  const target = confirmButton(locale);
  await user.pointer({ keys: "[MouseLeft>]", target });
  await sleep(duration);
  await user.pointer({ keys: "[/MouseLeft]", target });
}

async function deleteAccount(user: User, value = PASSWORD, locale: Locale = "fr") {
  await openConfirmation(user, value, locale);
  await hold(user, HOLD_LONG, locale);
}

const ACTIONS = {
  export: { route: EXPORT, run: submitExport, opener: LABELS.fr.exportStart },
  delete: { route: DELETE, run: deleteAccount, opener: LABELS.fr.deleteStart },
} as const;

type Action = keyof typeof ACTIONS;

function traces(): string {
  return [
    JSON.stringify(Object.entries(localStorage)),
    JSON.stringify(Object.entries(sessionStorage)),
    document.cookie,
    window.location.href,
    JSON.stringify(window.history.state),
    consoleOutput.map((args) => args.map((arg) => String(arg)).join(" ")).join("\n"),
    consoleOutput.map((args) => JSON.stringify(args)).join("\n"),
  ].join("|");
}

function expectPasswordForgotten() {
  expect(traces()).not.toContain(PASSWORD);
  for (const input of document.querySelectorAll("input")) {
    expect(input.value).not.toBe(PASSWORD);
  }
  expect(document.body.innerHTML).not.toContain(PASSWORD);
}

function textReply(status: number, body: string, headers: Record<string, string> = {}) {
  return () => new Response(body, { status, headers });
}

function failureReply(status: number, error: string, headers: Record<string, string> = {}) {
  return () =>
    new Response(JSON.stringify({ error, message: `BRUT ${error}` }), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
}

describe("US440 AC1 - export réussi", () => {
  it("télécharge account-export.json avec le contenu reçu, libère l'URL et liste les autres applis", async () => {
    const stub = api({ [EXPORT]: { status: 200, body: EXPORT_BODY } });
    await openAccount({
      messages: {
        fr: { "auth.admin.portal.roadeo": "Roadeo Rallye" },
        en: {},
      },
    });
    const user = newUser();
    await fillExport(user);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.click(button(LABELS.fr.exportSubmit));

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0]).toEqual({ name: "account-export.json", href: "blob:test/1" });
    expect(JSON.parse(await blobs[0].text())).toEqual(EXPORT_BODY);
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(revoked).toEqual(["blob:test/1"]);
    vi.useRealTimers();
    expect(screen.getByText("Roadeo Rallye")).toBeInTheDocument();
    expect(screen.getByText("budgy")).toBeInTheDocument();
    expect(pageText()).toContain("son téléchargement est lancé");
    expect(stub.callsTo(EXPORT)).toEqual([
      { method: "POST", url: "/api/auth/me/export", body: { password: PASSWORD } },
    ]);
    expectPasswordForgotten();
  });

  it("n'affiche aucune liste quand other_services est vide", async () => {
    api({ [EXPORT]: { status: 200, body: { ...EXPORT_BODY, other_services: [] } } });
    await openAccount();
    await submitExport(newUser());

    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(pageText()).not.toContain("Ce fichier ne contient pas les données");
  });

  it.each([
    [
      "déconnexion",
      async (user: User) => {
        await user.click(button("Se déconnecter"));
        await findHeading("Connexion");
      },
    ],
    ["démontage", async () => undefined],
  ])("ne télécharge rien si la page a été quittée (%s)", async (kind, leave) => {
    const { reply, stub } = pendingApi(EXPORT, { "POST /api/auth/logout": { status: 204 } });
    const view = await openAccount();
    const user = newUser();
    await submitExport(user);
    await waitFor(() => expect(stub.callsTo(EXPORT)).toHaveLength(1));
    await leave(user);
    if (kind === "démontage") view.unmount();
    reply.resolve(jsonResponse(200, EXPORT_BODY));
    await sleep(500);

    expect(downloads).toHaveLength(0);
    expect(blobs).toHaveLength(0);
  });
});

describe("US440 AC2 - suppression avec confirmation maintenue", () => {
  it("affiche les conséquences, puis exige la confirmation avant tout appel", async () => {
    const stub = api({ [DELETE]: { status: 200, body: ERASED } });
    await openAccount();
    expect(pageText()).toContain("La suppression est définitive");
    expect(pageText()).toContain("Portail Générique avec ce compte");
    const user = newUser();
    await openConfirmation(user);

    expect(screen.getByRole("dialog")).toHaveTextContent(/Supprimer définitivement ce compte/);
    expect(screen.getByRole("dialog")).toHaveTextContent(/Maintenez le bouton/);
    expect(stub.callsTo(DELETE)).toHaveLength(0);
  });

  it("un appui maintenu supprime et mène à /account-deleted avec la liste, sans appel à /me", async () => {
    const stub = api({ [DELETE]: { status: 200, body: ERASED } });
    await openAccount({
      messages: { fr: { "auth.admin.portal.servpulse": "Serv Pulse" }, en: {} },
    });
    const meCalls = stub.callsTo(ME).length;
    await deleteAccount(newUser());

    expect(await findHeading("Compte supprimé")).toBeInTheDocument();
    expect(currentLocation()).toBe("/account-deleted");
    expect(screen.getByText("Serv Pulse")).toBeInTheDocument();
    expect(screen.getByText("cockpit")).toBeInTheDocument();
    await sleep(300);
    expect(stub.callsTo(ME)).toHaveLength(meCalls);
    expect(stub.callsTo(DELETE)).toEqual([
      { method: "POST", url: "/api/auth/me/delete", body: { password: PASSWORD } },
    ]);
    expectPasswordForgotten();
  });

  it("ne montre aucune liste quand uncovered_services est vide", async () => {
    api({ [DELETE]: { status: 200, body: { ...ERASED, uncovered_services: [] } } });
    await openAccount();
    await deleteAccount(newUser());

    expect(await findHeading("Compte supprimé")).toBeInTheDocument();
    expect(pageText()).not.toContain("n'effacent pas encore");
    expect(screen.queryByText("roadeo")).not.toBeInTheDocument();
  });

  it.each([
    ["clic bref", async (user: User) => user.click(confirmButton())],
    ["appui relâché trop tôt", async (user: User) => hold(user, HOLD_SHORT)],
    [
      "Entrée relâchée trop tôt",
      async (user: User) => {
        confirmButton().focus();
        await user.keyboard("{Enter>}");
        await sleep(HOLD_SHORT);
        await user.keyboard("{/Enter}");
      },
    ],
    [
      "Espace relâché trop tôt",
      async (user: User) => {
        confirmButton().focus();
        await user.keyboard("[Space>]");
        await sleep(HOLD_SHORT);
        await user.keyboard("[/Space]");
      },
    ],
    [
      "pointeur sorti du bouton",
      async (user: User) => {
        const target = confirmButton();
        await user.pointer({ keys: "[MouseLeft>]", target });
        await sleep(HOLD_SHORT);
        await user.pointer({ target: document.body });
        await sleep(HOLD_LONG);
        await user.pointer({ keys: "[/MouseLeft]" });
      },
    ],
  ])("%s : aucun appel et la fenêtre reste ouverte", async (_kind, gesture) => {
    const stub = api({ [DELETE]: { status: 200, body: ERASED } });
    await openAccount();
    const user = newUser();
    await openConfirmation(user);
    await gesture(user);
    await sleep(HOLD_LONG);

    expect(stub.callsTo(DELETE)).toHaveLength(0);
    expect(dialog()).toBeInTheDocument();
  });

  it.each(["{Enter>}|{/Enter}", "[Space>]|[/Space]"])(
    "le maintien au clavier %s envoie une seule suppression",
    async (keys) => {
      const [down, up] = keys.split("|");
      const stub = api({ [DELETE]: { status: 200, body: ERASED } });
      await openAccount();
      const user = newUser();
      await openConfirmation(user);
      confirmButton().focus();
      await user.keyboard(down);
      fireEvent.keyDown(confirmButton(), {
        key: down.includes("Enter") ? "Enter" : " ",
        repeat: true,
      });
      await sleep(HOLD_LONG);
      await user.keyboard(up);

      expect(await findHeading("Compte supprimé")).toBeInTheDocument();
      expect(stub.callsTo(DELETE)).toHaveLength(1);
    },
  );

  it("Échap et « Annuler » ne ferment pas la fenêtre pendant l'envoi, un second appui n'envoie rien", async () => {
    const { reply, stub } = pendingApi(DELETE);
    await openAccount();
    const user = newUser();
    await openConfirmation(user);
    await hold(user);
    await waitFor(() => expect(stub.callsTo(DELETE)).toHaveLength(1));
    await user.keyboard("{Escape}");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Annuler" }));
    const buttons = within(screen.getByRole("dialog")).getAllByRole("button");
    const pendingConfirm = buttons[buttons.length - 1];
    await user.pointer({ keys: "[MouseLeft>]", target: pendingConfirm });
    await sleep(HOLD_LONG);
    await user.pointer({ keys: "[/MouseLeft]", target: pendingConfirm });
    fireEvent.click(pendingConfirm, { detail: 0 });
    await sleep(500);

    expect(dialog()).toBeInTheDocument();
    expect(stub.callsTo(DELETE)).toHaveLength(1);
    reply.resolve(jsonResponse(200, ERASED));
    expect(await findHeading("Compte supprimé")).toBeInTheDocument();
    expect(stub.callsTo(DELETE)).toHaveLength(1);
  });

  it("une double activation simple (lecteur d'écran) n'envoie qu'un POST", async () => {
    const { stub } = pendingApi(DELETE);
    await openAccount();
    await openConfirmation(newUser());
    const target = confirmButton();
    act(() => {
      fireEvent.click(target, { detail: 0 });
      fireEvent.click(target, { detail: 0 });
    });
    await sleep(500);

    expect(stub.callsTo(DELETE)).toHaveLength(1);
  });
});

describe("US440 - un seul POST par export", () => {
  it.each([
    ["double clic", async (user: User) => user.dblClick(button(LABELS.fr.exportSubmit))],
    [
      "deux soumissions dans le même instant",
      async () => {
        const form = passwordField().form!;
        act(() => {
          fireEvent.submit(form);
          fireEvent.submit(form);
        });
      },
    ],
    [
      "Entrée répétée",
      async (user: User) => {
        await user.click(passwordField());
        await user.keyboard("{Enter}{Enter}{Enter}");
      },
    ],
  ])("%s", async (_kind, gesture) => {
    const { reply, stub } = pendingApi(EXPORT);
    await openAccount();
    const user = newUser();
    await fillExport(user);
    await gesture(user);
    await sleep(500);

    expect(stub.callsTo(EXPORT)).toHaveLength(1);
    reply.resolve(jsonResponse(200, EXPORT_BODY));
    await waitFor(() => expect(downloads).toHaveLength(1));
  });

  it("un envoi sans mot de passe ne consomme aucun essai", async () => {
    const stub = api();
    await openAccount();
    const user = newUser();
    await user.click(button(LABELS.fr.exportStart));
    await user.click(button(LABELS.fr.exportSubmit));
    await user.click(button(LABELS.fr.deleteStart));
    await sleep(300);

    expect(stub.callsTo(EXPORT)).toHaveLength(0);
    expect(stub.callsTo(DELETE)).toHaveLength(0);
  });
});

interface Failure {
  name: string;
  reply: ApiRoutes[string];
  expected: Partial<Record<Action, RegExp>>;
}

const both = (expected: RegExp) => ({ export: expected, delete: expected });
const unknownOutcome = {
  export: /Le fichier n'a pas pu être récupéré/,
  delete: /Nous ne savons pas si la suppression a abouti/,
};

const FAILURES: Failure[] = [
  {
    name: "403 invalid_password",
    reply: failureReply(403, "invalid_password"),
    expected: both(/Mot de passe incorrect/),
  },
  {
    name: "403 account_pending",
    reply: failureReply(403, "account_pending"),
    expected: both(/en attente de validation.*administrateur/),
  },
  {
    name: "403 account_disabled",
    reply: failureReply(403, "account_disabled"),
    expected: both(/désactivé.*administrateur/),
  },
  {
    name: "401",
    reply: failureReply(401, "unauthorized"),
    expected: both(/session n'est plus active/),
  },
  {
    name: "404 API ancienne",
    reply: textReply(404, "Not Found"),
    expected: both(/pas encore disponible.*administrateur/),
  },
  {
    name: "429 avec Retry-After 300",
    reply: failureReply(429, "too_many_requests", { "Retry-After": "300" }),
    expected: both(/Trop d'essais\. Réessayez dans 5 min\./),
  },
  {
    name: "429 avec Retry-After 61",
    reply: failureReply(429, "too_many_requests", { "Retry-After": "61" }),
    expected: both(/Réessayez dans 2 min\./),
  },
  {
    name: "429 avec Retry-After 1",
    reply: failureReply(429, "too_many_requests", { "Retry-After": "1" }),
    expected: both(/Réessayez dans 1 min\./),
  },
  {
    name: "429 sans Retry-After",
    reply: failureReply(429, "too_many_requests"),
    expected: both(/Trop d'essais\. Patientez quelques minutes/),
  },
  {
    name: "429 avec Retry-After 0",
    reply: failureReply(429, "too_many_requests", { "Retry-After": "0" }),
    expected: both(/Trop d'essais\. (Patientez|Réessayez dans 1 min)/),
  },
  {
    name: "500 texte brut",
    reply: textReply(500, "BRUT Internal Server Error"),
    expected: {
      export: unknownOutcome.export,
      delete: /suppression (a été refusée|a abouti)/,
    },
  },
  {
    name: "504 texte brut",
    reply: textReply(504, "BRUT Gateway Timeout"),
    expected: unknownOutcome,
  },
  { name: "coupure réseau", reply: networkFailure(), expected: unknownOutcome },
  {
    name: "409 last_admin",
    reply: failureReply(409, "last_admin"),
    expected: { delete: /dernier administrateur actif.*rien n'a été effacé/ },
  },
  {
    name: "502 erasure_incomplete",
    reply: failureReply(502, "erasure_incomplete"),
    expected: { delete: /pas confirmé l'effacement.*compte est conservé.*Réessayez/ },
  },
];

const CASES = FAILURES.flatMap((failure) =>
  (Object.keys(failure.expected) as Action[]).map(
    (action) => [action, failure.name, failure] as const,
  ),
);

describe("US440 AC1 - erreurs des deux actions", () => {
  it.each(CASES)(
    "%s / %s : un seul POST, message annoncé, focus rendu, mot de passe vidé, issue possible",
    async (action, _name, failure) => {
      const { route, run, opener } = ACTIONS[action];
      const stub = api({ [route]: failure.reply });
      await openAccount();
      const user = newUser();
      await run(user);

      await waitFor(() => expect(alertText()).toMatch(failure.expected[action]!));
      await sleep(600);
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getAllByRole("alert").filter((node) => node.textContent)).toHaveLength(1);
      expect(pageText()).not.toContain("BRUT");
      expect(stub.callsTo(route)).toHaveLength(1);
      expect(stub.calls.filter((call) => call.url.includes("refresh"))).toHaveLength(0);
      expect(currentLocation()).toBe("/account");
      expect(downloads).toHaveLength(0);
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toBeVisible();
      expectPasswordForgotten();

      await user.click(button("Annuler"));
      await waitFor(() => expect(button(opener)).toHaveFocus());
      await user.click(button(opener));
      expect(passwordField()).toHaveValue("");
      expect(alertText()).toBe("");
      expect(stub.callsTo(route)).toHaveLength(1);
    },
  );

  it.each(["export", "delete"] as const)(
    "%s : après un mot de passe faux, un nouvel essai réussit",
    async (action) => {
      const { route, run } = ACTIONS[action];
      let attempts = 0;
      const stub = api({
        [route]: () =>
          attempts++ === 0
            ? jsonResponse(403, { error: "invalid_password" })
            : jsonResponse(200, action === "export" ? EXPORT_BODY : ERASED),
      });
      await openAccount();
      const user = newUser();
      await run(user, "faux");
      await waitFor(() => expect(alertText()).toMatch(/Mot de passe incorrect/));
      await sleep(600);
      expect(passwordField()).toHaveFocus();
      expect(passwordField()).toHaveValue("");
      await user.paste(PASSWORD);
      await user.click(button(action === "export" ? LABELS.fr.exportSubmit : LABELS.fr.next));
      if (action === "delete") {
        await screen.findByRole("dialog");
        await hold(user);
        await findHeading("Compte supprimé");
      } else {
        await waitFor(() => expect(downloads).toHaveLength(1));
      }

      expect(stub.callsTo(route).map((call) => call.body)).toEqual([
        { password: "faux" },
        { password: PASSWORD },
      ]);
    },
  );

  it.each(["export", "delete"] as const)(
    "%s / 401 : « Se reconnecter » mène à la connexion avec retour sur /account",
    async (action) => {
      const { route, run } = ACTIONS[action];
      let connected = true;
      const stub = api({
        [ME]: () =>
          connected ? jsonResponse(200, TEST_ME) : jsonResponse(401, { error: "unauthorized" }),
        [route]: () => {
          connected = false;
          return jsonResponse(401, { error: "unauthorized" });
        },
      });
      await openAccount();
      const user = newUser();
      await run(user);
      await waitFor(() => expect(alertText()).toMatch(/session/));
      const exit =
        screen.queryByRole("link", { name: "Se reconnecter" }) ?? button("Se reconnecter");
      await user.click(exit);

      expect(await findHeading("Connexion")).toBeInTheDocument();
      expect(window.location.pathname).toBe("/login");
      expect(new URLSearchParams(window.location.search).get("redirect")).toBe("/account");
      expect(stub.callsTo(route)).toHaveLength(1);
    },
  );
});

describe("US440 - annulation", () => {
  it.each(["export", "delete"] as const)(
    "%s : « Annuler » vide le mot de passe et rend le focus au bouton d'ouverture",
    async (action) => {
      const stub = api();
      await openAccount();
      const user = newUser();
      const { opener, route } = ACTIONS[action];
      await user.click(button(opener));
      await typePassword(user);
      await user.click(button("Annuler"));

      await waitFor(() => expect(button(opener)).toHaveFocus());
      expectPasswordForgotten();
      await user.click(button(opener));
      expect(passwordField()).toHaveValue("");
      expect(stub.callsTo(route)).toHaveLength(0);
    },
  );

  it.each([
    [
      "« Annuler »",
      async (user: User) =>
        user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Annuler" })),
    ],
    ["Échap", async (user: User) => user.keyboard("{Escape}")],
  ])("fenêtre fermée par %s : aucun appel, mot de passe vidé, focus rendu", async (_k, close) => {
    const stub = api();
    await openAccount();
    const user = newUser();
    await openConfirmation(user);
    await close(user);
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    await sleep(600);

    expect(stub.callsTo(DELETE)).toHaveLength(0);
    expect(document.activeElement).not.toBe(document.body);
    expectPasswordForgotten();
  });
});

describe("US440 - /account-deleted", () => {
  async function reachedState() {
    api({ [DELETE]: { status: 200, body: ERASED } });
    const view = await openAccount();
    await deleteAccount(newUser());
    await findHeading("Compte supprimé");
    const state = structuredClone(window.history.state);
    view.unmount();
    return state;
  }

  it.each([
    ["sans état", null],
    ["état étranger", { usr: { other: true }, key: "k", idx: 0 }],
    ["état texte", { usr: "supprimé", key: "k", idx: 0 }],
  ])("accès direct (%s) renvoyé vers /login", async (_kind, state) => {
    api({ [ME]: { status: 401, body: { error: "unauthorized" } } });
    window.history.replaceState(state, "", "/account-deleted");
    render(<AuthPortal config={TEST_CONFIG} />);

    expect(await findHeading("Connexion")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
    expect(screen.queryByRole("heading", { name: "Compte supprimé" })).not.toBeInTheDocument();
  });

  it.each([
    ["chaîne", "servpulse"],
    ["nombre", 42],
    ["null", null],
    ["objet", { a: 1 }],
    ["liste mixte", [1, null, { a: 1 }, "cockpit"]],
  ])("tolère une liste remplacée par : %s", async (_kind, junk) => {
    const state = await reachedState();
    const replaceLists = (value: unknown): unknown => {
      if (Array.isArray(value)) return junk;
      if (value && typeof value === "object") {
        return Object.fromEntries(
          Object.entries(value).map(([key, entry]) => [key, replaceLists(entry)]),
        );
      }
      return value;
    };
    const altered = replaceLists(state);
    expect(altered).not.toEqual(state);
    const stub = api();
    window.history.replaceState(altered, "", "/account-deleted");
    render(<AuthPortal config={TEST_CONFIG} />);

    await screen.findByRole("heading", { name: /Compte supprimé|Connexion/ });
    expect(pageText()).not.toContain("[object Object]");
    if (window.location.pathname === "/account-deleted") {
      expect(stub.callsTo(ME)).toHaveLength(0);
    }
  });

  it("rechargée après suppression, garde la confirmation et la liste sans appeler /me", async () => {
    const state = await reachedState();
    const stub = api();
    window.history.replaceState(state, "", "/account-deleted");
    render(<AuthPortal config={TEST_CONFIG} />);

    expect(await findHeading("Compte supprimé")).toBeInTheDocument();
    expect(screen.getByText("cockpit")).toBeInTheDocument();
    await sleep(300);
    expect(stub.callsTo(ME)).toHaveLength(0);
  });
});

const RAW_TEXT = /auth\.[a-z]|canop\.[a-z]|\{\w+\}|\[object|undefined|NaN/;

describe.each(["fr", "en"] as const)("US440 - textes en %s", (locale) => {
  const config = { ...TEST_CONFIG, defaultLocale: locale };
  const catalogue = authPortalMessages[locale] as Record<string, string>;
  const keys = Object.keys(catalogue).filter((key) => key.startsWith("auth.account."));
  const overrides = Object.fromEntries(
    keys.map((key) => [
      key,
      `«${key.replaceAll(".", "_")}» ${(catalogue[key].match(/\{\w+\}/g) ?? []).join(" ")}`,
    ]),
  );
  const otherLocale = locale === "fr" ? "en" : "fr";

  const scenarios: [string, ApiRoutes, (user: User) => Promise<unknown>][] = [
    ["page compte", {}, async () => undefined],
    [
      "formulaires",
      {},
      async (user) => {
        await user.click(button(catalogue["auth.account.export.start"]));
      },
    ],
    [
      "export réussi",
      { [EXPORT]: { status: 200, body: EXPORT_BODY } },
      async (user) => {
        await submitExport(user, PASSWORD, locale);
        await waitFor(() => expect(downloads).toHaveLength(1));
      },
    ],
    ["fenêtre de confirmation", {}, async (user) => openConfirmation(user, PASSWORD, locale)],
    [
      "compte supprimé",
      { [DELETE]: { status: 200, body: ERASED } },
      async (user) => {
        await deleteAccount(user, PASSWORD, locale);
        await waitFor(() => expect(window.location.pathname).toBe("/account-deleted"));
      },
    ],
    ...FAILURES.flatMap((failure) =>
      (Object.keys(failure.expected) as Action[]).map(
        (action): [string, ApiRoutes, (user: User) => Promise<unknown>] => [
          `${action} ${failure.name}`,
          { [ACTIONS[action].route]: failure.reply },
          async (user) => {
            await ACTIONS[action].run(user, PASSWORD, locale);
            await waitFor(() => expect(alertText()).not.toBe(""));
          },
        ],
      ),
    ),
  ];

  it.each(scenarios)("%s : aucun texte brut ni paramètre", async (_name, routes, play) => {
    api(routes);
    await openAccount({ config });
    await play(newUser());

    expect(pageText()).not.toMatch(RAW_TEXT);
    expect(pageText()).not.toContain("BRUT");
    if (locale === "en") {
      expect(alertText()).not.toMatch(/[éèàêç]/);
    }
  });

  it("surcharge par messages : conséquences, confirmation et page de suppression", async () => {
    api({ [DELETE]: { status: 200, body: ERASED } });
    await openAccount({
      config,
      messages: { [locale]: overrides, [otherLocale]: {} } as never,
    });
    const user = newUser();
    const text = (key: string) => overrides[`auth.account.${key}`].trim();
    expect(pageText()).toContain(text("export.title"));
    expect(pageText()).toContain(text("export.description"));
    expect(pageText()).toContain(text("deletion.consequence.backups"));
    expect(pageText()).toContain("Portail Générique");
    await user.click(button(text("deletion.start")));
    await user.click(
      screen.getByLabelText(new RegExp(text("currentPassword")), { selector: "input" }),
    );
    await user.paste(PASSWORD);
    await user.click(button(text("deletion.continue")));
    const confirmation = await screen.findByRole("dialog");
    expect(confirmation).toHaveTextContent(text("deletion.confirmTitle"));
    expect(confirmation).toHaveTextContent(text("deletion.confirmMessage"));
    expect(within(confirmation).getByRole("button", { name: text("cancel") })).toBeInTheDocument();
    const target = within(confirmation).getByRole("button", { name: text("deletion.confirm") });
    await user.pointer({ keys: "[MouseLeft>]", target });
    await sleep(HOLD_LONG);
    await user.pointer({ keys: "[/MouseLeft]", target });

    await waitFor(() => expect(pageText()).toContain(text("deleted.title")));
    expect(pageText()).toContain(text("deleted.message"));
    expect(pageText()).toContain(text("deleted.uncoveredServices"));
  });

  it("surcharge par messages : export et erreur avec sa durée", async () => {
    api({ [EXPORT]: failureReply(429, "too_many_requests", { "Retry-After": "300" }) });
    await openAccount({
      config,
      messages: { [locale]: overrides, [otherLocale]: {} } as never,
    });
    const user = newUser();
    const text = (key: string) => overrides[`auth.account.${key}`].trim();
    await user.click(button(text("export.start")));
    await user.click(
      screen.getByLabelText(new RegExp(text("currentPassword")), { selector: "input" }),
    );
    await user.paste(PASSWORD);
    await user.click(button(text("export.submit")));

    await waitFor(() => expect(alertText()).toBe("«auth_account_error_tooManyAttemptsFor» 5"));
  });
});
