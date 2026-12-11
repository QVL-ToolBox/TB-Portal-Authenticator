import { CanopApiError, CanopThemeProvider, useCurrentUser } from "@canop/ui";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { MemoryRouter, Route, Routes as RouterRoutes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  createPortalSession,
  RequirePortalSession,
  usePortalSessionGuard,
  type Me,
  type PortalSession,
} from "../index";
import { captureDocumentNavigation } from "./authPortalTestKit";
import {
  apiError,
  AUTH_PORTAL_URL,
  LOGIN_TARGET,
  PORTAL_USER,
  SESSION_EXPIRED,
  settle,
  SIGNED_IN,
  stubBackend,
  type Routes,
} from "./portalSessionKit";

const LOADING = "Chargement du portail";
const LOAD_ERROR = "Impossible de charger le portail";
const FORBIDDEN = "Acces refuse";
const PROTECTED = "Contenu protege";

const isDriveUser = (me: Me) => me.roles.includes("drive");
const nobody = () => false;

function CurrentUserName() {
  return <p>{useCurrentUser<Me>().name}</p>;
}

function Providers({ children }: { children: ReactNode }) {
  return <CanopThemeProvider>{children}</CanopThemeProvider>;
}

function guardFor(session: PortalSession, hasAccess: (me: Me) => boolean, children?: ReactNode) {
  return (
    <RequirePortalSession
      session={session}
      hasAccess={hasAccess}
      loadingLabel={LOADING}
      errorLabel={LOAD_ERROR}
      renderForbidden={() => <p>{FORBIDDEN}</p>}
    >
      {children}
    </RequirePortalSession>
  );
}

function renderGuard(
  routes: Routes,
  hasAccess: (me: Me) => boolean = isDriveUser,
  children: ReactNode = <p>{PROTECTED}</p>,
) {
  const backend = stubBackend(routes);
  const navigations = captureDocumentNavigation();
  const session = createPortalSession({ authPortalUrl: AUTH_PORTAL_URL });
  render(
    <Providers>
      <MemoryRouter>{guardFor(session, hasAccess, children)}</MemoryRouter>
    </Providers>,
  );
  return { backend, navigations };
}

describe("US 277 - AC5 : garde de route RequirePortalSession", () => {
  it("Given /me en attente, When la garde est rendue, Then le libelle de chargement s'affiche sans le contenu", async () => {
    renderGuard({ ...SIGNED_IN, "GET /api/auth/me": "pending" });

    expect(await screen.findByRole("progressbar", { name: LOADING })).toBeInTheDocument();
    expect(screen.queryByText(PROTECTED)).not.toBeInTheDocument();
  });

  it("Given un utilisateur autorise, When la garde est rendue, Then le contenu protege s'affiche sans redirection", async () => {
    const { navigations } = renderGuard(SIGNED_IN);

    expect(await screen.findByText(PROTECTED)).toBeInTheDocument();
    expect(navigations).toEqual([]);
  });

  it("Given un utilisateur autorise, When le contenu lit l'utilisateur courant, Then il recoit le Me charge", async () => {
    renderGuard(SIGNED_IN, isDriveUser, <CurrentUserName />);

    expect(await screen.findByText(PORTAL_USER.name)).toBeInTheDocument();
  });

  it("Given une garde sans enfants dans une route parente, When l'utilisateur est autorise, Then la route enfant s'affiche", async () => {
    stubBackend(SIGNED_IN);
    captureDocumentNavigation();
    const session = createPortalSession({ authPortalUrl: AUTH_PORTAL_URL });

    render(
      <Providers>
        <MemoryRouter initialEntries={["/files"]}>
          <RouterRoutes>
            <Route element={guardFor(session, isDriveUser)}>
              <Route path="/files" element={<p>Liste des fichiers</p>} />
            </Route>
          </RouterRoutes>
        </MemoryRouter>
      </Providers>,
    );

    expect(await screen.findByText("Liste des fichiers")).toBeInTheDocument();
  });

  it("Given un utilisateur que la regle d'acces refuse, When la garde est rendue, Then l'ecran interdit du portail s'affiche sans redirection", async () => {
    const { navigations } = renderGuard(SIGNED_IN, nobody);

    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
    expect(screen.queryByText(PROTECTED)).not.toBeInTheDocument();
    await settle();
    expect(navigations).toEqual([]);
  });

  it("Given la regle d'acces du portail, When la garde est rendue, Then elle est appelee avec l'utilisateur charge", async () => {
    const hasAccess = vi.fn(() => true);
    renderGuard(SIGNED_IN, hasAccess);

    await screen.findByText(PROTECTED);
    expect(hasAccess).toHaveBeenCalledWith(PORTAL_USER);
  });

  it("Given /me en 401 et un refresh refuse, When la garde est rendue, Then elle redirige une seule fois vers la connexion", async () => {
    const { navigations } = renderGuard(SESSION_EXPIRED);

    await waitFor(() => expect(navigations).toHaveLength(1));
    await settle();

    expect(navigations).toEqual([LOGIN_TARGET]);
    expect(screen.queryByText(PROTECTED)).not.toBeInTheDocument();
    expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument();
  });

  it.each(["account_disabled", "account_pending"])(
    "Given /me en 403 %s, When la garde est rendue, Then elle redirige une seule fois vers la connexion",
    async (code) => {
      const { navigations } = renderGuard({
        ...SIGNED_IN,
        "GET /api/auth/me": apiError(403, code),
      });

      await waitFor(() => expect(navigations).toHaveLength(1));
      await settle();

      expect(navigations).toEqual([LOGIN_TARGET]);
      expect(screen.queryByText(PROTECTED)).not.toBeInTheDocument();
    },
  );

  it("Given /me en 401 en StrictMode, When la garde est rendue, Then la redirection reste unique", async () => {
    stubBackend(SESSION_EXPIRED);
    const navigations = captureDocumentNavigation();
    const session = createPortalSession({ authPortalUrl: AUTH_PORTAL_URL });

    render(
      <StrictMode>
        <Providers>
          <MemoryRouter>{guardFor(session, isDriveUser, <p>{PROTECTED}</p>)}</MemoryRouter>
        </Providers>
      </StrictMode>,
    );

    await waitFor(() => expect(navigations).toHaveLength(1));
    await settle(150);
    expect(navigations).toEqual([LOGIN_TARGET]);
  });

  it.each([
    ["en 500", apiError(500, "internal")],
    ["en 403 missing_role", apiError(403, "missing_role")],
    ["en panne reseau", "network-error" as const],
  ])(
    "Given /me %s, When la garde est rendue, Then le libelle d'erreur s'affiche sans redirection",
    async (_label, reply) => {
      const { navigations } = renderGuard({ ...SIGNED_IN, "GET /api/auth/me": reply });

      expect(await screen.findByText(LOAD_ERROR)).toBeInTheDocument();
      expect(screen.queryByText(PROTECTED)).not.toBeInTheDocument();
      await settle();
      expect(navigations).toEqual([]);
    },
  );
});

describe("US 277 - AC5 : hook usePortalSessionGuard", () => {
  function fakeSession(): PortalSession {
    return {
      request: vi.fn(),
      me: vi.fn(async () => PORTAL_USER),
      logout: vi.fn(async () => undefined),
      redirectToLogin: vi.fn(),
      cguUrl: vi.fn(() => `${AUTH_PORTAL_URL}/cgu`),
    };
  }

  it("Given une session et une regle d'acces, When le hook est utilise, Then il charge l'utilisateur via me et garde la regle du portail", async () => {
    const session = fakeSession();
    const { result } = renderHook(() => usePortalSessionGuard(session, isDriveUser));

    await expect(result.current.fetchUser()).resolves.toEqual(PORTAL_USER);
    expect(session.me).toHaveBeenCalledTimes(1);
    expect(result.current.hasAccess(PORTAL_USER)).toBe(true);
    expect(result.current.hasAccess({ ...PORTAL_USER, roles: [] })).toBe(false);
  });

  it("Given une session, When la garde signale une session perdue, Then la connexion est lancee via la session", () => {
    const session = fakeSession();
    const { result } = renderHook(() => usePortalSessionGuard(session, isDriveUser));

    result.current.onUnauthorized();

    expect(session.redirectToLogin).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["401", new CanopApiError(401, "x", "unauthorized"), true],
    ["403 account_disabled", new CanopApiError(403, "x", "account_disabled"), true],
    ["403 account_pending", new CanopApiError(403, "x", "account_pending"), true],
    ["403 missing_role", new CanopApiError(403, "x", "missing_role"), false],
    ["403 sans code", new CanopApiError(403, "x"), false],
    ["500", new CanopApiError(500, "x", "internal"), false],
    ["erreur non HTTP", new TypeError("Failed to fetch"), false],
    ["valeur non erreur", "boom", false],
  ])(
    "Given une erreur %s, When la garde la qualifie, Then session perdue vaut %s",
    (_label, error, expected) => {
      const { result } = renderHook(() => usePortalSessionGuard(fakeSession(), isDriveUser));

      expect(result.current.isUnauthorizedError(error)).toBe(expected);
    },
  );
});
