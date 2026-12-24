import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AuthPortalConfigError,
  authPortalMessages,
  createAuthApp,
  DEFAULT_COOKIES_SECTIONS,
  defaultPrivacySections,
  type AuthPortalConfig,
  type AuthPortalLegal,
  type LegalIdentity,
} from "../index";
import {
  enterText,
  findHeading,
  renderPortalAt,
  setupUser,
  stubAuthApi,
  stubMatchMedia,
  TEST_CONFIG,
  TEST_ME,
  type PortalRenderOptions,
} from "./authPortalTestKit";

type Locale = "fr" | "en";

const LEGAL_PATHS = ["/cgu", "/mentions-legales", "/confidentialite", "/cookies"];
const LOCALES: Locale[] = ["fr", "en"];
const TITLES: Record<string, Record<Locale, string>> = {
  "/cgu": { fr: authPortalMessages.fr["auth.cgu.title"] as string, en: "" },
  "/mentions-legales": { fr: "Mentions légales", en: "Legal notice" },
  "/confidentialite": { fr: "Politique de confidentialité", en: "Privacy Policy" },
  "/cookies": { fr: "Cookies et stockage", en: "Cookies and storage" },
};
TITLES["/cgu"].en = authPortalMessages.en["auth.cgu.title"] as string;

const MINIMAL_IDENTITY: LegalIdentity = {
  editor: { name: "Editeur Exemple", address: "1 rue Alpha, 00000 Ville" },
  contact: { email: "contact@example.test" },
  publicationDirector: "Alex Directeur",
  host: { name: "Hebergeur Exemple", address: "2 rue Beta, 00000 Ville", contact: "host-desk" },
  retention: { backupDays: 23 },
};

const FULL_IDENTITY: LegalIdentity = {
  ...MINIMAL_IDENTITY,
  editor: {
    ...MINIMAL_IDENTITY.editor,
    legalForm: "Forme-Zeta",
    shareCapital: "4321 euros-zeta",
    registration: "Registre-Zeta 987",
    vat: "TVA-Zeta-654",
  },
  contact: { ...MINIMAL_IDENTITY.contact, phone: "Tel-Zeta-111" },
  retention: { backupDays: 23, loginHistoryMonths: 17 },
};

const OPTIONAL_VALUES = [
  "Forme-Zeta",
  "4321 euros-zeta",
  "Registre-Zeta 987",
  "TVA-Zeta-654",
  "Tel-Zeta-111",
];

const OPTIONAL_LABELS: Record<Locale, string[]> = {
  fr: (
    [
      "editor.legalForm",
      "editor.shareCapital",
      "editor.rcs",
      "editor.vat",
      "contact.phone",
    ] as const
  ).map((key) => authPortalMessages.fr[`auth.legal.${key}.label`] as string),
  en: (
    [
      "editor.legalForm",
      "editor.shareCapital",
      "editor.rcs",
      "editor.vat",
      "contact.phone",
    ] as const
  ).map((key) => authPortalMessages.en[`auth.legal.${key}.label`] as string),
};

function legalOf(identity: LegalIdentity = MINIMAL_IDENTITY): AuthPortalLegal {
  return { identity, cookiePrefix: "acme", effectiveDate: "2027-03-09" };
}

function configWith(
  legal: AuthPortalLegal | undefined = legalOf(),
  extra: Partial<AuthPortalConfig> = {},
): AuthPortalConfig {
  return { ...TEST_CONFIG, legal, ...extra };
}

const WITHOUT_LEGAL: AuthPortalConfig = TEST_CONFIG;

const pageText = () => document.body.textContent ?? "";

const attributeTexts = () =>
  [...document.querySelectorAll("*")]
    .flatMap((element) =>
      ["aria-label", "title", "alt", "placeholder"].map((name) => element.getAttribute(name) ?? ""),
    )
    .join(" | ");

const linksTo = (path: string) =>
  [...document.querySelectorAll("a")].filter((anchor) => anchor.getAttribute("href") === path);

const legalAnchors = () => LEGAL_PATHS.flatMap(linksTo);

async function open(path: string, options: PortalRenderOptions = {}, locale: Locale = "fr") {
  const stub = stubAuthApi();
  const view = renderPortalAt(path, {
    ...options,
    config: { ...(options.config ?? configWith()), defaultLocale: locale },
  });
  await findHeading(TITLES[path][locale]);
  return { stub, view };
}

async function reach(path: string, config: AuthPortalConfig, ready: () => Promise<unknown>) {
  renderPortalAt(path, { config });
  await ready();
}

function expectNoRawText() {
  const everything = `${pageText()} | ${attributeTexts()} | ${document.title}`;
  expect(everything).not.toMatch(/\{[A-Za-z_][\w.]*\}/);
  expect(everything).not.toMatch(/\bauth\.[a-z]+\.[A-Za-z]/);
  expect(everything).not.toMatch(/\bcanop\.[a-z]+\.[A-Za-z]/);
  expect(everything).not.toMatch(/undefined|\[object |NaN/);
}

const numberedHeadings = () =>
  screen.getAllByRole("heading", { name: /^\d+\. / }).map((heading) => heading.textContent);

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

describe("AC1 - sans legal", () => {
  it.each(["/confidentialite", "/cookies"])("%s mène à /login", async (path) => {
    stubAuthApi();
    renderPortalAt(path, { config: WITHOUT_LEGAL });
    await findHeading(authPortalMessages.fr["auth.login.title"] as string);
    expect(window.location.pathname).toBe("/login");
  });

  it.each([
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password?token=abc",
    "/pending",
    "/cgu",
    "/mentions-legales",
  ])("%s ne contient aucun lien vers confidentialité ni cookies", async (path) => {
    stubAuthApi();
    renderPortalAt(path, { config: WITHOUT_LEGAL });
    await waitFor(() => expect(linksTo("/cgu").length).toBeGreaterThan(0));
    expect(linksTo("/confidentialite")).toHaveLength(0);
    expect(linksTo("/cookies")).toHaveLength(0);
    expect(linksTo("/mentions-legales").length).toBeGreaterThan(0);
  });

  it.each(LOCALES)("l'inscription ne dit rien de la confidentialité (%s)", async (locale) => {
    stubAuthApi();
    renderPortalAt("/register", { config: { ...WITHOUT_LEGAL, defaultLocale: locale } });
    await screen.findByRole("checkbox");
    expect(pageText()).not.toMatch(/confidentialité|privacy/i);
  });

  it.each(LOCALES)("les mentions légales gardent leurs champs à compléter (%s)", async (locale) => {
    await open("/mentions-legales", { config: WITHOUT_LEGAL }, locale);
    const messages = authPortalMessages[locale];
    const placeholders = Object.entries(messages).filter(
      ([key]) => key.startsWith("auth.legal.") && key.endsWith(".value"),
    );
    expect(placeholders).toHaveLength(12);
    for (const [, value] of placeholders) expect(pageText()).toContain(value as string);
    expectNoRawText();
  });

  it("la surcharge auth.legal.*.value reste appliquée", async () => {
    await open("/mentions-legales", {
      config: WITHOUT_LEGAL,
      messages: { fr: { "auth.legal.host.name.value": "Hôte surchargé" } },
    });
    expect(pageText()).toContain("Hôte surchargé");
  });
});

describe("AC1 - avec legal, les quatre pages sont publiques", () => {
  it.each(LEGAL_PATHS.flatMap((path) => LOCALES.map((locale) => [path, locale] as const)))(
    "%s (%s) s'affiche avec ses quatre liens, sans /me ni refresh",
    async (path, locale) => {
      const { stub } = await open(path, {}, locale);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(window.location.pathname).toBe(path);
      for (const target of LEGAL_PATHS) expect(linksTo(target)).toHaveLength(1);
      for (const anchor of legalAnchors()) expect(anchor.textContent?.trim()).toBeTruthy();
      expect(stub.calls.filter((call) => /\/(me|refresh)$/.test(call.url))).toHaveLength(0);
    },
  );

  it.each(LEGAL_PATHS)("%s garde ses quatre liens sur mobile", async (path) => {
    stubMatchMedia(true);
    await open(path);
    for (const target of LEGAL_PATHS) expect(linksTo(target).length).toBeGreaterThan(0);
  });

  it("les liens d'une page légale naviguent dans le même onglet entre les quatre pages", async () => {
    const user = setupUser();
    await open("/cgu");
    for (const path of ["/mentions-legales", "/confidentialite", "/cookies", "/cgu"]) {
      for (const anchor of legalAnchors()) expect(anchor).not.toHaveAttribute("target", "_blank");
      await user.click(linksTo(path)[0]);
      await findHeading(TITLES[path].fr);
      expect(window.location.pathname).toBe(path);
    }
  });

  it("branding.footer reste affiché après les liens légaux", async () => {
    await open("/cookies", {
      config: configWith(legalOf(), { branding: { footer: <p>pied-projet</p> } }),
    });
    const footer = screen.getByText("pied-projet");
    expect(
      linksTo("/cookies")[0].compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("la politique de confidentialité présente les huit sections du contrat", async () => {
    await open("/confidentialite");
    expect(numberedHeadings()).toEqual(
      [
        "controller",
        "data",
        "purposes",
        "recipients",
        "retention",
        "rights",
        "security",
        "complaint",
      ].map((key) => authPortalMessages.fr[`auth.privacy.${key}.title` as never]),
    );
    expect(pageText()).toMatch(/Cloudflare/);
    expect(pageText()).toMatch(/Brevo/);
    expect(pageText()).toMatch(/CNIL/);
  });

  it("la page cookies décrit les cookies au préfixe et au nom de retour du projet", async () => {
    await open("/cookies", {
      config: configWith(legalOf(), {
        redirect: { cookieName: "retour_projet", cookieDomain: "localhost" },
      }),
    });
    expect(numberedHeadings()).toHaveLength(6);
    for (const name of ["acme_token", "acme_refresh", "acme_device", "retour_projet"])
      expect(pageText()).toContain(name);
    expect(pageText()).not.toContain("acme_redirect");
  });

  it("sans redirect.cookieName, la page cookies cite le nom par défaut", async () => {
    await open("/cookies");
    expect(pageText()).toContain("auth_redirect");
  });

  it.each(["/confidentialite", "/cookies"])("%s affiche la date d'effet", async (path) => {
    await open(path);
    expect(pageText()).toContain("09/03/2027");
  });

  it("les mentions légales affichent l'identité du projet et aucun champ à compléter", async () => {
    await open("/mentions-legales");
    for (const value of [
      "Editeur Exemple",
      "1 rue Alpha, 00000 Ville",
      "contact@example.test",
      "Alex Directeur",
      "Hebergeur Exemple",
      "2 rue Beta, 00000 Ville",
      "host-desk",
    ])
      expect(pageText()).toContain(value);
    expect(pageText()).not.toMatch(/À COMPLÉTER|TO BE COMPLETED/);
  });

  it("la politique cite responsable, contact, projet et durée des sauvegardes", async () => {
    await open("/confidentialite");
    for (const value of [
      "Editeur Exemple",
      "1 rue Alpha, 00000 Ville",
      "contact@example.test",
      TEST_CONFIG.appName,
      "23 jours",
    ])
      expect(pageText()).toContain(value);
  });
});

describe("AC1 - conservation des connexions", () => {
  it.each(LOCALES)(
    "sans loginHistoryMonths : jusqu'à la suppression du compte (%s)",
    async (locale) => {
      await open("/confidentialite", {}, locale);
      expect(pageText()).toContain(
        authPortalMessages[locale]["auth.privacy.retention.logins" as never],
      );
      expect(pageText()).not.toMatch(/\d+ (mois|months)/);
      expectNoRawText();
    },
  );

  it.each([
    ["fr", "17 mois"],
    ["en", "17 months"],
  ] as const)("avec loginHistoryMonths : la durée est annoncée (%s)", async (locale, duration) => {
    await open("/confidentialite", { config: configWith(legalOf(FULL_IDENTITY)) }, locale);
    expect(pageText()).toContain(duration);
    expect(pageText()).not.toContain(
      authPortalMessages[locale]["auth.privacy.retention.logins" as never],
    );
  });
});

describe("AC1 - français et anglais sans paramètre ni clé brute", () => {
  const identities = [
    ["identité minimale", MINIMAL_IDENTITY],
    ["identité complète", FULL_IDENTITY],
  ] as const;

  it.each(
    LEGAL_PATHS.flatMap((path) =>
      LOCALES.flatMap((locale) =>
        identities.map(([label, identity]) => [path, locale, label, identity] as const),
      ),
    ),
  )("%s (%s, %s)", async (path, locale, _label, identity) => {
    await open(path, { config: configWith(legalOf(identity)) }, locale);
    expectNoRawText();
    expect(pageText()).not.toMatch(/À COMPLÉTER|TO BE COMPLETED/);
  });

  it.each(["/mentions-legales", "/confidentialite", "/cookies"])(
    "%s en anglais ne laisse pas de texte français",
    async (path) => {
      await open(path, { config: configWith(legalOf(FULL_IDENTITY)) }, "en");
      expect(pageText()).not.toMatch(
        /Éditeur|Hébergeur|Adresse|Mentions|Données|données|Confidentialité|Réglages|En vigueur|Conditions Générales/,
      );
    },
  );

  it.each(LOCALES)("aucun texte brut avec un champ vide (%s)", async (locale) => {
    const identity: LegalIdentity = {
      ...MINIMAL_IDENTITY,
      editor: { name: "", address: "" },
      contact: { email: "" },
    };
    for (const path of ["/mentions-legales", "/confidentialite"]) {
      const { view } = await open(path, { config: configWith(legalOf(identity)) }, locale);
      expectNoRawText();
      expect(pageText()).toContain(authPortalMessages[locale]["auth.legal.missingValue" as never]);
      view.unmount();
    }
  });

  it.each(LOCALES)("les lignes facultatives renseignées sont affichées (%s)", async (locale) => {
    await open("/mentions-legales", { config: configWith(legalOf(FULL_IDENTITY)) }, locale);
    for (const value of OPTIONAL_VALUES) expect(pageText()).toContain(value);
    for (const label of OPTIONAL_LABELS[locale]) expect(pageText()).toContain(label);
  });

  it.each(LOCALES)("les lignes facultatives absentes sont masquées (%s)", async (locale) => {
    await open("/mentions-legales", {}, locale);
    for (const label of OPTIONAL_LABELS[locale]) expect(pageText()).not.toContain(label);
  });

  it.each(LOCALES)(
    "l'inscription renvoie vers la confidentialité, sans seconde case (%s)",
    async (locale) => {
      stubAuthApi();
      renderPortalAt("/register", { config: configWith(legalOf(), { defaultLocale: locale }) });
      await screen.findByRole("checkbox");
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);
      expect(pageText()).toContain(
        authPortalMessages[locale]["auth.register.privacy.intro" as never],
      );
      expect(linksTo("/confidentialite")).toHaveLength(2);
      expectNoRawText();
    },
  );
});

describe("AC1 - textes et sections configurables par projet", () => {
  it.each(LOCALES)("messages surcharge les textes des deux pages (%s)", async (locale) => {
    const messages = {
      [locale]: {
        "auth.privacy.security.body": "Securite-maison de {appName}",
        "auth.cookies.preferences.theme": "Theme-maison {cookiePrefix}",
      },
    };
    const privacy = await open("/confidentialite", { messages }, locale);
    expect(pageText()).toContain(`Securite-maison de ${TEST_CONFIG.appName}`);
    expectNoRawText();
    privacy.view.unmount();
    await open("/cookies", { messages }, locale);
    expect(pageText()).toContain("Theme-maison acme");
    expectNoRawText();
  });

  it("defaultPrivacySections accepte le contenu brut de legal.json", () => {
    const imported = { retention: { backupDays: 14 } };

    expect(defaultPrivacySections(imported.retention)).toEqual(
      defaultPrivacySections(MINIMAL_IDENTITY.retention),
    );
  });

  it("privacySections ajoute une section et un destinataire", async () => {
    const privacySections = [
      ...defaultPrivacySections(MINIMAL_IDENTITY.retention).map((section) =>
        section.key === "recipients" && section.kind === "list"
          ? { ...section, items: [...section.items, "bank"] }
          : section,
      ),
      { key: "extra", kind: "text" as const },
    ];
    await open("/confidentialite", {
      config: configWith({ ...legalOf(), privacySections }),
      messages: {
        fr: {
          "auth.privacy.recipients.bank": "la banque partenaire",
          "auth.privacy.extra.title": "9. Ajout du projet",
          "auth.privacy.extra.body": "Contenu ajouté pour {appName}",
        },
      },
    });
    expect(screen.getByText("la banque partenaire")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "9. Ajout du projet" })).toBeInTheDocument();
    expect(pageText()).toContain(`Contenu ajouté pour ${TEST_CONFIG.appName}`);
    expectNoRawText();
  });

  it("cookiesSections remplace les sections par défaut", async () => {
    const cookiesSections = DEFAULT_COOKIES_SECTIONS.filter((section) =>
      ["session", "device"].includes(section.key),
    );
    await open("/cookies", { config: configWith({ ...legalOf(), cookiesSections }) });
    expect(numberedHeadings()).toHaveLength(2);
    expectNoRawText();
  });

  it("deux projets obtiennent deux contenus différents", async () => {
    const other = {
      ...MINIMAL_IDENTITY,
      editor: { name: "Autre Editeur", address: "3 rue Gamma" },
    };
    await open("/mentions-legales", {
      config: configWith({ ...legalOf(other), cookiePrefix: "zed" }),
    });
    expect(pageText()).toContain("Autre Editeur");
    expect(pageText()).not.toContain("Editeur Exemple");
  });
});

describe("AC2 - anciens liens", () => {
  const configs = [
    ["avec legal", configWith()],
    ["sans legal", WITHOUT_LEGAL],
  ] as const;

  it.each(configs)("/cgu#mentions-legales redirige en remplaçant (%s)", async (_, config) => {
    stubAuthApi();
    window.history.replaceState({}, "", "/");
    const before = window.history.length;
    renderPortalAt("/cgu#mentions-legales", { config });
    await findHeading(TITLES["/mentions-legales"].fr);
    expect(window.location.pathname).toBe("/mentions-legales");
    expect(window.location.hash).toBe("");
    expect(window.history.length).toBe(before);
  });

  it.each(configs)("/cgu seul ne change pas (%s)", async (_, config) => {
    await open("/cgu", { config });
    expect(window.location.pathname).toBe("/cgu");
    expect(numberedHeadings()).toHaveLength(12);
    expect(
      screen.queryByRole("heading", { name: TITLES["/mentions-legales"].fr }),
    ).not.toBeInTheDocument();
  });
});

describe("configuration legal invalide", () => {
  const invalid: Array<[string, unknown]> = [
    ["legal en texte", "legal"],
    ["identity absente", { cookiePrefix: "acme", effectiveDate: "2027-03-09" }],
    ["identity en texte", { ...legalOf(), identity: "x" }],
    ["cookiePrefix absent", { identity: MINIMAL_IDENTITY, effectiveDate: "2027-03-09" }],
    ["cookiePrefix vide", { ...legalOf(), cookiePrefix: "" }],
    ["cookiePrefix avec espace", { ...legalOf(), cookiePrefix: "ac me" }],
    ["cookiePrefix non texte", { ...legalOf(), cookiePrefix: 12 }],
    ["effectiveDate absente", { identity: MINIMAL_IDENTITY, cookiePrefix: "acme" }],
    ["effectiveDate au format français", { ...legalOf(), effectiveDate: "09/03/2027" }],
    ["effectiveDate impossible", { ...legalOf(), effectiveDate: "2027-02-30" }],
    ["privacySections vide", { ...legalOf(), privacySections: [] }],
    ["cookiesSections vide", { ...legalOf(), cookiesSections: [] }],
    ["privacySections non liste", { ...legalOf(), privacySections: {} }],
    [
      "clés de section en double",
      {
        ...legalOf(),
        cookiesSections: [
          { key: "a", kind: "text" },
          { key: "a", kind: "text" },
        ],
      },
    ],
    ["liste sans items", { ...legalOf(), privacySections: [{ key: "a", kind: "list" }] }],
    ["nature de section inconnue", { ...legalOf(), privacySections: [{ key: "a", kind: "z" }] }],
  ];

  it.each(invalid)("%s lève une AuthPortalConfigError explicite", (_, legal) => {
    const build = () => createAuthApp({ ...TEST_CONFIG, legal: legal as AuthPortalLegal });
    expect(build).toThrow(AuthPortalConfigError);
    expect(build).toThrow(/legal/i);
  });

  it.each([
    ["minimale", legalOf()],
    ["complète", legalOf(FULL_IDENTITY)],
    [
      "avec champs vides en développement",
      legalOf({ ...MINIMAL_IDENTITY, publicationDirector: "" }),
    ],
  ])("une configuration %s est acceptée", (_, legal) => {
    expect(() => createAuthApp(configWith(legal))).not.toThrow();
  });
});

describe("aucun lien légal ne fait perdre une saisie", () => {
  const expectAllLegalLinksInNewTab = () => {
    expect(legalAnchors().length).toBeGreaterThanOrEqual(4);
    for (const anchor of legalAnchors()) expect(anchor).toHaveAttribute("target", "_blank");
  };

  it.each([false, true])("inscription (mobile : %s)", async (mobile) => {
    stubMatchMedia(mobile);
    const user = setupUser();
    stubAuthApi();
    renderPortalAt("/register", { config: configWith() });
    const checkbox = await screen.findByRole("checkbox");
    const email = screen.getByLabelText(/e-?mail/i);
    await enterText(user, email, "ada@example.test");
    await user.click(checkbox);
    expectAllLegalLinksInNewTab();
    for (const anchor of legalAnchors()) {
      await user.click(anchor);
      expect(window.location.pathname).toBe("/register");
    }
    expect(screen.getByLabelText(/e-?mail/i)).toHaveValue("ada@example.test");
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("écran d'acceptation des CGU", async () => {
    const user = setupUser();
    stubAuthApi({
      "POST /api/auth/login": { status: 403, body: { error: "terms_update_required" } },
    });
    renderPortalAt("/login", { config: configWith() });
    await enterText(user, await screen.findByLabelText(/e-?mail/i), "ada@example.test");
    await enterText(
      user,
      screen.getByLabelText(/mot de passe/i, { selector: "input" }),
      "Secret123!",
    );
    await user.click(screen.getByRole("button", { name: /se connecter/i }));
    await user.click(await screen.findByRole("checkbox"));
    expectAllLegalLinksInNewTab();
    for (const anchor of legalAnchors()) {
      await user.click(anchor);
      expect(window.location.pathname).toBe("/login");
    }
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByRole("button", { name: /accepter/i })).toBeEnabled();
  });

  it.each(["/login", "/forgot-password", "/reset-password?token=abc", "/pending"])(
    "%s ouvre les liens légaux dans un nouvel onglet",
    async (path) => {
      stubAuthApi();
      await reach(path, configWith(), () =>
        waitFor(() => expect(linksTo("/cgu").length).toBeGreaterThan(0)),
      );
      expectAllLegalLinksInNewTab();
    },
  );

  it("/account ouvre aussi les liens légaux dans un nouvel onglet", async () => {
    stubAuthApi({ "GET /api/auth/me": { status: 200, body: TEST_ME } });
    await reach("/account", configWith(), () => screen.findByText(TEST_ME.email));
    expectAllLegalLinksInNewTab();
  });
});
