# TB-Portal-Authenticator

Paquet `@canop/auth-portals` : socle commun des portails d'authentification QVL (pages, hooks, client API), repris du portail d'authentification existant et rendu agnostique du projet. Publié sur Verdaccio (`https://npm.qvl-project.com/`) et sur [npmjs](https://www.npmjs.com/package/@canop/auth-portals), suivi en `latest` par chaque projet. Licence MIT.

Miroir public à chaque release : [GitHub `QVL-ToolBox/TB-Portal-Authenticator`](https://github.com/QVL-ToolBox/TB-Portal-Authenticator) (un commit instantané par version, tag `vX.Y.Z`, sans l'historique Azure). Azure DevOps reste la source (PR, CI).

Exemple d'intégration complet : le dépôt ToolBox [`Authenticator`](https://github.com/QVL-ToolBox/Authenticator) (portails `portal-auth/` et `portal-admin/` minces sur ce paquet, prêts à cloner).

## Installation

```json
"@canop/auth-portals": "latest"
```

Le consommateur déclare `latest` dans `dependencies` ; la pipeline met la brique à jour.

Peer dependencies, une seule copie chez le consommateur : `@canop/ui` (>=1.3.1), `react` (^19), `react-router-dom` (^7), ainsi que les peers de `@canop/ui` (MUI, Emotion, framer-motion). Les deux paquets sont sur npmjs : aucun `.npmrc` n'est requis. Un projet QVL peut cibler Verdaccio en déclarant le scope dans `.npmrc` (`@canop:registry=https://npm.qvl-project.com/`).

## Usage

```tsx
import { createAuthApp } from "@canop/auth-portals";
import "@canop/ui/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Logo } from "./Logo";
import { trustedOrigins } from "./env";

const AuthApp = createAuthApp({
  appName: "Acme",
  terms: { version: "v1", effectiveDate: "2026-07-03", services: ["authenticator", "admin"] },
  branding: { logo: <Logo />, theme: { storageKey: "acme-theme" } },
  messages: { fr: { "auth.cgu.services.admin": "…", "auth.legal.host.name.value": "…" } },
  redirect: { trustedOrigins, cookieName: "acme_redirect", cookieDomain: ".acme.example" },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthApp />
  </StrictMode>,
);
```

`createAuthApp(config)` valide la config dès l'appel et rend le composant racine (i18n, thème, routeur, routes). Une config invalide lève une `AuthPortalConfigError` explicite. Le paquet ne lit aucune variable d'environnement : le projet lit les siennes et les passe dans la config.

- `appName` (requis, non vide) : nom affiché dans l'en-tête, le titre d'onglet et les CGU.
- `terms` (requis) : `version` non vide, `effectiveDate` au format `AAAA-MM-JJ` et date réelle, `services` listés dans les CGU (défaut `["authenticator"]`).
- `terms.sections` (défaut `defaultCguSections(services)`) : sections des CGU, dans l'ordre d'affichage. `{ key, kind: "text" }` lit `auth.cgu.<key>.title` et `.body` ; `{ key, kind: "list", items }` lit `.title`, `.intro` puis `auth.cgu.<key>.<item>` pour chaque item. Les textes viennent de `messages` (`{appName}` interpolé) ; clés et items en lettres, chiffres, `_` ou `-`, clés uniques, liste non vide. `services` n'alimente que les sections par défaut : pour en garder une partie, partir de `defaultCguSections(services)` (exporté).
- `apiBasePath` (défaut `/api/auth`) : API d'auth derrière la gateway, chemin relatif commençant par un seul `/`. Le refresh de session vise toujours `${apiBasePath}/refresh`.
- `admin` (booléen, défaut `false`) : monte les pages admin `/users`, `/roles` et `/portals`. À activer (`admin: true`) uniquement dans un portail admin ; sans l'option, ces chemins tombent sur la route inconnue (redirection vers `/login`). Une valeur non booléenne lève une `AuthPortalConfigError`.
- `adminApiBasePath` (défaut `apiBasePath`) : préfixe des seuls appels admin (`/users`, `/roles`, `/portals`), même validation que `apiBasePath`. Pour un portail admin derrière la gateway, `/api/admin` est recommandé (filtrage `/validate` de la gateway en plus du contrôle `PortalAdmin` d'Auth) ; le refresh reste sur l'API d'auth, jamais sous le chemin admin.
- `branding.logo`, `header`, `maxWidth`, `showUtilities` : props du `Layout` de `@canop/ui` (logo par défaut : icône `home`).
- `branding.layout` (composant `{ children }`) : remplace le `Layout` de `@canop/ui` autour des pages ; `branding.footer` (`ReactNode`) : affiché sous chaque page. Voir « Personnaliser ».
- `branding.animatedShapes` (défaut `true`) : formes animées du fond.
- `branding.theme` (défaut `{ defaultMode: "system" }`) : props de `CanopThemeProvider` (`defaultMode`, `mode`, `storageKey`, `season`, `seasonalDecor`).
- `messages`, `defaultLocale` (`fr` ou `en`, défaut `fr`) : surcharge des textes fr/en d'`authPortalMessages` (marque, services des CGU, mentions légales `auth.legal.*`).
- `redirect.trustedOrigins` (défaut `[]`) : origines http(s) acceptées après connexion, sans identifiants ni chemin (`https://app.acme.example`) ; les entrées vides sont ignorées.
- `redirect.fallbackRedirect` (défaut `/account`) : cible si la redirection demandée est absente ou refusée ; doit elle-même passer la validation.
- `redirect.cookieName` (défaut neutre `auth_redirect`) : chaque projet passe le nom de cookie de ses portails, celui donné à `buildLoginUrl` de `@canop/ui`. Lettres, chiffres, `_` et `-` uniquement, préfixes `__Host-` et `__Secure-` refusés (le paquet ne saurait pas les effacer).
- `redirect.cookieDomain` : doit être identique au `redirectCookieDomain` passé à `buildLoginUrl` par les portails producteurs, sinon le cookie n'est pas effacé après connexion.

Avec le composant `<AuthPortal config={config} />` plutôt que `createAuthApp`, déclarer `config` au niveau module (référence stable). Pour composer ses propres routes : `AuthPortalProvider` (qui reçoit la config résolue par `resolveAuthPortalConfig`) + `AuthPortalRoutes`, ou les pages (`LoginPage`, `RegisterPage`…) et hooks (`useLogin`, `useRegister`…) exportés un à un.

## Portail admin

```tsx
import { createAdminApp } from "@canop/auth-portals";
import "@canop/ui/styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { authPortalUrl, cookieDomain } from "./env";

const AdminApp = createAdminApp({
  appName: "Acme",
  authPortalUrl,
  branding: { theme: { storageKey: "acme-theme" } },
  messages: { fr: { "auth.admin.portal.files": "Fichiers" } },
  redirect: { cookieName: "acme_redirect", cookieDomain },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
);
```

`createAdminApp(config)` (ou `<AdminPortalApp config={config} />`, config au niveau module) valide la config dès l'appel (`AuthPortalConfigError`) et rend : `/forbidden`, puis derrière la garde admin `/dashboard` (statistiques, ouverture des inscriptions, trafic, comptes en attente), `/users`, `/roles`, `/portals` ; `/` et toute route inconnue mènent au tableau de bord — voir `ADMIN_APP_PATHS`.

- `appName` (requis) : titre de la barre de navigation et de l'onglet.
- `authPortalUrl` (requis) : origine http(s) du portail d'auth, sans chemin. Connexion (`/login?redirect=1`, cookie de retour posé avant de partir) et CGU (`/cgu`) y pointent.
- `apiBasePath` (défaut `/api/auth`) : `me`, `logout` et `refresh`. `adminApiBasePath` (défaut `/api/admin`) : appels admin. Un seul client HTTP sert les deux, donc un seul refresh à la fois.
- `adminRole` (défaut `admin`) : rôle exigé par la garde. Non connecté (401, `account_disabled`, `account_pending`) : redirection unique vers la connexion ; connecté sans le rôle : `/forbidden`.
- `branding.theme`, `messages`, `defaultLocale` : comme pour le portail d'auth (textes `auth.admin.*`).
- `branding.footer` (défaut : liens CGU et mentions légales du portail d'auth, `LegalLinks` de `@canop/ui`) ; `null` pour aucun pied de page.
- `adminLayout` (composant `{ children }`) : remplace `AdminLayout` (`PageScaffold` de `@canop/ui`).
- `redirect.cookieName` (défaut `auth_redirect`), `redirect.cookieDomain` : identiques à ceux du portail d'auth.

## Session d'un portail métier

Un portail métier (hors portails d'auth et d'admin) délègue sa session à `createPortalSession`, appelée une fois au niveau module :

```ts
import { createPortalSession } from "@canop/auth-portals";
import { authPortalUrl, cookieDomain } from "./env";

export const session = createPortalSession({
  authPortalUrl,
  redirect: { cookieName: "acme_redirect", cookieDomain },
});

export const listFiles = () => session.request<AcmeFile[]>("/acme/files");
```

```tsx
import { RequirePortalSession, hasRole, type Me } from "@canop/auth-portals";
import { useTranslation } from "@canop/ui";
import { Navigate } from "react-router-dom";
import { session } from "./session";

const isAcmeUser = (me: Me) => hasRole(me, "acme");

export function RequireAcme() {
  const { t } = useTranslation();
  return (
    <RequirePortalSession
      session={session}
      hasAccess={isAcmeUser}
      loadingLabel={t("acme.loading")}
      errorLabel={t("acme.guard.loadError")}
      renderForbidden={() => <Navigate to="/forbidden" replace />}
    />
  );
}
```

Config (validée dès l'appel, `AuthPortalConfigError` sinon) :

- `authPortalUrl` (requis) : origine http(s) du portail d'auth, sans chemin.
- `redirect.cookieName` (défaut `auth_redirect`), `redirect.cookieDomain` : cookie de retour, identiques à ceux du portail d'auth. Un domaine vide vaut « aucun domaine » (local).
- `apiRoot` (défaut `/api`, constante `DEFAULT_PORTAL_API_ROOT`) : racine de l'API derrière la gateway, sans le segment du service. L'API d'auth est attendue sous `${apiRoot}/auth` (`me`, `logout`, `refresh`).

Session renvoyée (`PortalSession`) :

- `request<T>(path, init?)` : appel sous `apiRoot` (`session.request("/acme/files")` vise `/api/acme/files`), refresh automatique sur 401 ; une session perdue (401, 403 `account_disabled` ou `account_pending`, voir `isSessionLostError`) renvoie vers la connexion puis l'erreur est relancée. Cette redirection automatique (comme celle de `me` et de `RequirePortalSession`) n'a lieu qu'une seule fois, réarmée au retour arrière du navigateur (`pageshow` restauré du cache) : des appels en échec simultanés ou React StrictMode ne produisent qu'une navigation.
- `me(signal?)`, `logout()` : `logout` appelle l'API puis part vers la connexion à chaque appel, même en cas d'échec ; dans ce cas la redirection a lieu et la promesse est quand même rejetée avec l'erreur de l'appel. Un `logout` en 401 ne navigue qu'une fois.
- `redirectToLogin()` : action explicite (bouton « changer de compte ») : part vers la connexion à chaque appel, hors garde « une seule fois ». Une navigation annulée (`beforeunload` puis « Rester ») peut donc être relancée par un nouveau clic.
- `cguUrl(anchor?)` : CGU du portail d'auth (`buildCguUrl` de `@canop/ui`).

`RequirePortalSession` (logique dans `usePortalSessionGuard(session, hasAccess)`) charge `me`, renvoie vers la connexion si la session est perdue, appelle `renderForbidden` si `hasAccess` refuse, sinon rend `children` ou `<Outlet />` sous `CurrentUserProvider` (`useCurrentUser<Me>()` de `@canop/ui`). `session` doit être une référence stable (niveau module).

Points de remplacement, tous deux optionnels :

- `launchLogin(options)` : lance la connexion, reçoit `{ authPortalUrl, cookieName, cookieDomain }`. Défaut `cookieLoginLauncher` : pose le cookie de retour et navigue via `buildLoginUrl` de `@canop/ui`. Suit la même règle que le lanceur par défaut : gardé « une seule fois » pour la redirection automatique sur session perdue (un lanceur qui reste sur la page n'y est pas relancé avant un retour arrière du navigateur), appelé à chaque fois par `redirectToLogin()` et `logout()`.
- `identityCarrier({ basePath, refreshPath })` : renvoie la fonction `request` qui porte l'identité. Défaut `cookieIdentityCarrier` : `createApiClient` de `@canop/ui` (cookie de session, refresh sur `refreshPath`). La détection de session perdue s'applique par-dessus.

## Personnaliser

Trois niveaux, du plus simple au plus libre :

1. **Thème** : `branding.theme` (props de `CanopThemeProvider`), `branding.logo`, `appName`, `messages` (tout texte fr/en, libellés des portails `auth.admin.portal.<name>`).
2. **Slots** : `branding.layout` remplace le cadre des pages d'auth, `branding.footer` ajoute un pied de page, `adminLayout` remplace le cadre du portail admin. Un slot reçoit `{ children }` (type `PortalLayoutProps`) et peut s'appuyer sur `useAuthPortal()` ou `useAdminLayout()` (navigation, utilisateur, déconnexion, pied de page) :

   ```tsx
   import { useAdminLayout, type PortalLayoutProps } from "@canop/auth-portals";

   function AcmeAdminLayout({ children }: PortalLayoutProps) {
     const { items, onNavigate, userName, onLogout, footer } = useAdminLayout();
     return <AcmeShell nav={items} onNavigate={onNavigate} user={userName} onLogout={onLogout} footer={footer}>{children}</AcmeShell>;
   }

   createAdminApp({ appName: "Acme", authPortalUrl, adminLayout: AcmeAdminLayout });
   ```

3. **Headless** : composer ses propres routes avec `AuthPortalShell` / `AdminPortalShell` (config résolue par `resolveAuthPortalConfig` / `resolveAdminPortalConfig`), ou `AuthPortalProvider` / `AdminPortalProvider` + ses écrans, en réutilisant les pages (`DashboardPage`, `UsersPage`…), `RequireAdmin` et les hooks (`useLogin`, `useRequireAdmin`, `useCurrentAdmin`, `useAdminNav`, `useAdminPortalNav`, `useDashboardPage`, `useRegistrationSetting`, `useTraffic`…).

## Redirection après connexion

`resolvePostLoginTarget({ search, cookieTarget }, policy)` est pure : la cible vient du paramètre `redirect` (ou du cookie si `redirect=1`), puis `safeRedirect` la valide. Sont acceptés uniquement un chemin relatif propre (commence par un seul `/`, sans `\` ni caractère de contrôle, à chaque passe de décodage jusqu'à stabilité) ou une URL http(s) sans identifiants dont l'origine figure dans `trustedOrigins`. Tout le reste (`//x`, `/\x`, `%2f%5Cx`, `javascript:`…) renvoie `fallbackRedirect`.

## Serveur du portail (`@canop/auth-portals/server`)

Point d'entrée Node (ESM) qui remplace `app.js` / `server.js` du portail : `GET /health` → `{ "status": "ok", "service": <service> }`, `/api` et `/api/*` proxifiés vers la gateway (méthode, chemin et query, corps en flux, `Host` réécrit vers la gateway, `X-Forwarded-For/Proto/Host`, statut et corps relayés, `502` si la gateway est injoignable, `504` après `gatewayTimeoutMs` sans activité), fichiers statiques de `distDir` puis repli sur `index.html`. Les erreurs (404, 416…) répondent le statut seul, sans détail interne. `server.js` du portail :

```js
import { fileURLToPath } from "node:url";
import { startPortalServer } from "@canop/auth-portals/server";

startPortalServer({
  service: "mon-portail-auth",
  port: Number(process.env.PORT ?? 3000),
  gatewayUrl: process.env.GATEWAY_URL ?? "http://localhost:8080",
  distDir: fileURLToPath(new URL("./dist", import.meta.url)),
});
```

- `startPortalServer` écoute sur `host` (défaut `LOOPBACK_HOST`, `127.0.0.1`) et journalise une ligne JSON au démarrage.
- `securityHeaders` (défaut `true` pour `startPortalServer`, `false` pour `createPortalServer`) : en-têtes posés sur toutes les réponses, erreurs et réponses proxifiées comprises (un en-tête renvoyé par la gateway garde la valeur de la gateway). `true` = `DEFAULT_SECURITY_HEADERS` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`, `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'`) ; `false` : aucun ; objet : surcharge par nom (insensible à la casse), `false` retire un en-tête, par exemple `{ "Content-Security-Policy": "frame-ancestors 'self'", "X-Frame-Options": false }`. Nom ou valeur invalide : `TypeError` au démarrage.
- `gatewayTimeoutMs` (optionnel, défaut `30000`) : délai sans activité vers la gateway avant le `504` ; entier strictement positif, sinon `RangeError` à la création du serveur.
- `createPortalServer({ service, gatewayUrl, distDir, gatewayTimeoutMs })` renvoie le `RequestListener` sans écouter (tests `supertest`, serveur `http` maison).
- Le déploiement du portail doit embarquer `node_modules` (ou lancer `npm ci --omit=dev`) : le serveur n'est plus un fichier autonome.

## Routes

`/login`, `/register`, `/forgot-password`, `/reset-password`, `/pending`, `/cgu` (ancre `#mentions-legales`), `/account` — voir `AUTH_PORTAL_PATHS`.

Portail admin (`createAdminApp`) : `/forbidden`, `/dashboard`, `/users`, `/roles`, `/portals` — voir `ADMIN_APP_PATHS` et « Portail admin ».

Pages admin dans un portail d'auth : `/users`, `/roles`, `/portals` — voir `ADMIN_PORTAL_PATHS`, montées par `AuthPortalRoutes` seulement avec `admin: true` (un portail d'authentification ne les expose pas). Elles appellent l'API sous `adminApiBasePath` via un client admin unique créé par `AuthPortalProvider` (`useAdminApi()` le lit dans le contexte) : un seul verrou de refresh pour tout le portail, donc des 401 simultanés ne déclenchent qu'un `POST /refresh`. Le contrôle d'accès reste côté serveur (403 pour un non-admin).

Libellés des portails : chaque portail déclaré côté Auth s'affiche sous le libellé de la clé `auth.admin.portal.<name>` passée dans `messages` (par exemple `messages: { fr: { "auth.admin.portal.drive": "Drive" }, en: { … } }`), sinon sous son `name` brut.

## Développement

`npm run build` (tsc + Vite lib, ESM + `.d.ts` ; puis `tsc -p tsconfig.server.json` pour `dist/server`), `npm run lint`, `npm run format:check`, `npm test`. Le code de `src/server/` est du Node pur (`tsconfig.server.json`, NodeNext, imports relatifs en `.js`), exclu de `tsconfig.app.json`.

## Publication

`azure-pipelines.yml` (pool `QVL-Local`, agent Linux `qvl-prod-paquets` sans sudo, étapes bash, calquée sur CanopUI, `version.mjs` de `QVL-ToolBox/Pipelines` en mode registre) :

| Stage | Branches | Contenu |
|---|---|---|
| Qualite | toutes | `version.mjs check`, osv-scanner épinglé (`scanners.sh` de `QVL-ToolBox/Pipelines`), `npm ci` (build via `prepare`), lint, Prettier, osv-scanner, Vitest |
| Version | `main` | `version.mjs release` : la version de `package.json` est-elle à publier ? |
| Release | `main`, si nouvelle version | approbation de l'environnement `verdaccio`, tag `vX.Y.Z` (message `@canop/auth-portals vX.Y.Z`), `npm pack` puis publication du tarball sur Verdaccio, artefact du paquet ; puis job `Npmjs` (même tarball publié sur npmjs, `npmjs-publish.yml`) et job `Miroir` (instantané sur GitHub, `mirror-github.yml`) |

La version se monte sur la branche (`package.json`), le merge sur `main` publie ; tags jamais posés à la main. Définition Azure `TB-Portal-Authenticator` (id 26). Prérequis : variables secrètes `NPM_TOKEN` (Verdaccio), `NPMJS_TOKEN` (npmjs) et `GITHUB_MIRROR_TOKEN` (miroir ; sans l'un de ces deux derniers, l'étape correspondante ne tourne pas), accès à l'environnement `verdaccio` et au dépôt `QVL-ToolBox/Pipelines`.

## Décisions

- 2026-10-15 — Socle repris du portail d'authentification existant, `@canop/ui` en peerDependency ; aucun projet réel cité dans le paquet publié (#113).
- 2026-10-15 — Serveur du portail mutualisé (`./server`) ; `express` seul en `dependencies` (détail d'implémentation, API publique typée sur `node:http` seul) ; proxy maison sur `node:http`/`node:https` à la place de `http-proxy-middleware` (dépendance `braces@3.0.3`, GHSA-vfj7-8cjw-p6xm, sans correctif) ; pipeline sans vitrine, déploiement ni rebuild des fronts (#113).
- 2026-10-15 — Point d'entrée `createAuthApp(config)` : branding, textes, CGU et redirection pilotés par la seule config projet, aucune variable `VITE_*` lue par le paquet, anti open-redirect repris du portail d'origine et durci (décodage multiple, config validée au démarrage), nom de cookie par défaut neutre `auth_redirect` (#114).
- 2026-10-16 — Sections des CGU injectables par `terms.sections` (descripteurs de clés, textes toujours portés par `messages` pour rester bilingues), validées au démarrage ; défaut inchangé (#115).
- 2026-10-16 — Client admin unique par portail porté par `AuthPortalProvider` (un seul verrou de refresh : des refresh concurrents étaient vus comme un rejeu et révoquaient la famille de tokens) ; option `adminApiBasePath` (défaut `apiBasePath`, `/api/admin` recommandé derrière la gateway), refresh toujours sur `${apiBasePath}/refresh` (#116).
- 2026-10-16 — Pages admin montées seulement sur option `admin: true` (défaut `false`) : un portail d'authentification n'expose plus `/users`, `/roles` ni `/portals` ; changement de comportement par défaut par rapport à la 0.2.0 (#176, D11).
- 2026-10-19 — Personnalisation à trois niveaux (thème, slots `branding.layout` / `branding.footer` / `adminLayout`, headless) et portail admin `createAdminApp` remonté du portail admin existant ; client HTTP unique par portail admin ; en-têtes de sécurité posés par défaut par `startPortalServer` (jeu de la gateway), `createPortalServer` inchangé (D2).
- 2026-10-19 — Dépôt renommé `AuthPortals` → `TB-Portal-Authenticator` (l'ancienne URL `_git/AuthPortals` ne redirige pas) ; nom du paquet npm `@canop/auth-portals` inchangé.
- 2026-10-29 — Peer `@canop/ui` élargie à `^1.3.1 || ^2.0.0` (0.5.0) : aucune API utilisée n'est touchée par les ruptures de la 2.0, les portails qui suivent `@canop/ui@latest` installent sans ERESOLVE ; tests et build sur la 2.1.1 (#226).
- 2026-11-25 — Peer `@canop/ui` passée à `>=1.3.1` (0.5.1), versions majeures futures acceptées ; `@canop/ui` en `latest` en dépendance de développement, les consommateurs déclarent `@canop/auth-portals` en `latest` (#273).
- 2026-12-11 — Module de session des portails métier (0.6.0) : socle commun Drive/Budgy remonté (`createPortalSession`, `RequirePortalSession`), deux seuls points de remplacement (`launchLogin`, `identityCarrier`) avec le comportement cookie par défaut ; écarts propres à un portail (403 `missing_role`, mode autonome de dev, libellés) laissés au portail ; ajouts seuls, portails d'auth et d'admin inchangés (#277).
- 2026-12-11 — Garde « une seule fois » réservée à la redirection automatique sur session perdue (0.6.1) ; `redirectToLogin()` et `logout()` relancent la connexion à chaque appel, `logout` appelle l'API hors détection de session perdue pour ne naviguer qu'une fois (#277).
