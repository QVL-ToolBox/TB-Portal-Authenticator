# TB-Portal-Authenticator

Paquet `@canop/auth-portals` : socle commun des portails d'authentification QVL (pages, hooks, client API), repris du portail d'authentification existant et rendu agnostique du projet. Publié sur Verdaccio (`https://npm.qvl-project.com/`) et sur [npmjs](https://www.npmjs.com/package/@canop/auth-portals), suivi en `latest` par chaque projet. Licence MIT.

Miroir public à chaque release : [GitHub `QVL-ToolBox/TB-Portal-Authenticator`](https://github.com/QVL-ToolBox/TB-Portal-Authenticator) (un commit instantané par version, tag `vX.Y.Z`, sans l'historique Azure). Azure DevOps reste la source (PR, CI).

Exemple d'intégration complet : le dépôt ToolBox [`Authenticator`](https://github.com/QVL-ToolBox/Authenticator) (portails `portal-auth/` et `portal-admin/` minces sur ce paquet, prêts à cloner).

## Installation

```json
"@canop/auth-portals": "latest"
```

Le consommateur déclare `latest` dans `dependencies` ; la pipeline met la brique à jour.

Peer dependencies, une seule copie chez le consommateur : `@canop/ui` (>=3.0.0), `react` (^19), `react-router-dom` (^7), ainsi que les peers de `@canop/ui` (MUI, Emotion, framer-motion). Les deux paquets sont sur npmjs : aucun `.npmrc` n'est requis. Un projet QVL peut cibler Verdaccio en déclarant le scope dans `.npmrc` (`@canop:registry=https://npm.qvl-project.com/`).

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
- `legal` (facultatif) : mentions légales, politique de confidentialité et page cookies. Voir « Pages légales ».
- `apiBasePath` (défaut `/api/auth`) : API d'auth derrière la gateway, chemin relatif commençant par un seul `/`. Le refresh de session vise toujours `${apiBasePath}/refresh`.
- `admin` (booléen, défaut `false`) : monte les pages admin `/users`, `/roles` et `/portals`. À activer (`admin: true`) uniquement dans un portail admin ; sans l'option, ces chemins tombent sur la route inconnue (redirection vers `/login`). Une valeur non booléenne lève une `AuthPortalConfigError`.
- `adminApiBasePath` (défaut `apiBasePath`) : préfixe des seuls appels admin (`/users`, `/roles`, `/portals`), même validation que `apiBasePath`. Pour un portail admin derrière la gateway, `/api/admin` est recommandé (filtrage `/validate` de la gateway en plus du contrôle `PortalAdmin` d'Auth) ; le refresh reste sur l'API d'auth, jamais sous le chemin admin.
- `branding.logo`, `header`, `maxWidth`, `showUtilities` : props du `Layout` de `@canop/ui` (logo par défaut : icône `home`).
- `branding.layout` (composant `{ children }`) : remplace le `Layout` de `@canop/ui` autour des pages ; `branding.footer` (`ReactNode`) : affiché sous chaque page, après les liens légaux. Voir « Personnaliser ».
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
- `branding.footer` (défaut : liens CGU, mentions légales, confidentialité et cookies du portail d'auth, `LegalLinks` de `@canop/ui` ; les deux derniers exigent `legal` côté portail d'auth) ; `null` pour aucun pied de page.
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

## Pages légales

Quatre pages publiques, qui n'appellent jamais `/me` : `/cgu`, `/mentions-legales`, `/confidentialite`, `/cookies`. `/informations-legales` laisse choisir entre elles, c'est la destination du bouton « i » des applis sur mobile ; sans `legal`, elle ne propose que les CGU et les mentions légales. Les liens sont affichés sous chaque page ; hors des pages légales, ils ouvrent un nouvel onglet pour garder la saisie en cours.

Les informations du projet vivent dans `legal.json`, à la racine du portail :

```json
{
  "editor": { "name": "", "address": "" },
  "contact": { "email": "" },
  "publicationDirector": "",
  "host": { "name": "", "address": "", "contact": "" },
  "retention": { "backupDays": 14 }
}
```

- Tous ces champs sont obligatoires. `backupDays` : nombre de jours pendant lesquels une donnée supprimée reste dans les sauvegardes.
- Facultatifs, la ligne n'est pas affichée s'ils manquent : `editor.legalForm`, `editor.shareCapital`, `editor.registration`, `editor.vat`, `contact.phone`.
- `retention.loginHistoryMonths` (facultatif) : à remplir **seulement si** l'API d'auth efface vraiment les connexions après ce délai. Absent, la page dit qu'elles sont gardées jusqu'à la suppression du compte, ce qui exige TB-Api-Auth avec #439.

```tsx
import legalIdentity from "../legal.json";

createAuthApp({
  appName: "Acme",
  terms: { version: "v2", effectiveDate: "2027-01-15" },
  legal: { identity: legalIdentity, cookiePrefix: "acme", effectiveDate: "2027-01-15" },
});
```

- `cookiePrefix` : le `token.cookie_prefix` de l'API d'auth (minuscules et chiffres). Le nom du cookie de retour vient de `redirect.cookieName`.
- `effectiveDate` : date des pages confidentialité et cookies, `AAAA-MM-JJ`.
- Sans `legal`, `/confidentialite` et `/cookies` ne sont ni montées ni liées, et `/mentions-legales` affiche les textes `auth.legal.*.value`. Avec `legal`, ces textes sont ignorés.
- Un champ vide s'affiche `[À COMPLÉTER]`. Le serveur ne refuse de démarrer que si `server.js` passe `legal` avec `enforce: true` (voir « Serveur du portail ») ; sans cela, la page est servie incomplète, même en production.

Les textes par défaut supposent une version de TB-Api-Auth qui contient #438 (historique des acceptations des CGU) et #439 (export, et effacement des connexions avec le compte). Avec une API plus ancienne, ils sont inexacts : livrer le portail puis l'API du projet à la suite. Ils décrivent l'API avec ses durées par défaut (cookies de 15 minutes et 7 jours, cookie d'appareil de 2 ans), et citent Cloudflare et Brevo. Un projet qui s'en écarte doit surcharger les textes. Ils se surchargent par `messages` (`auth.privacy.<section>.<title|body|intro|item>`, `auth.cookies.…`), avec les paramètres `{appName}`, `{editorName}`, `{editorAddress}`, `{contactEmail}`, `{cookiePrefix}`, `{redirectCookieName}`, `{loginHistoryMonths}` et `{backupDays}`. `privacySections` et `cookiesSections` suivent les règles de `terms.sections`. Ajouter un destinataire :

```ts
const privacySections = defaultPrivacySections(legalIdentity.retention).map((section) =>
  section.key === "recipients" && section.kind === "list"
    ? { ...section, items: [...section.items, "bank"] }
    : section,
);
const messages = { fr: { "auth.privacy.recipients.bank": "…" } };
```

## Nouvelle version des CGU

Quand l'API d'auth exige une version des CGU que l'utilisateur n'a pas acceptée (403 `terms_update_required` sur `POST /login`), `/login` affiche l'écran d'acceptation : explication, lien vers `/cgu` (nouvel onglet), case à cocher. Accepter renvoie les mêmes identifiants avec `accepted_terms_version` égal à `terms.version`, puis la redirection prévue a lieu ; refuser ramène au formulaire. Les identifiants ne quittent pas la mémoire de la page.

- Ordre de mise en prod : le portail avec la nouvelle `terms.version` et les nouveaux textes, puis la version côté API. Dans l'autre sens, l'API répond 422 `terms_version_mismatch` et l'écran demande de recharger la page.
- Une acceptation consomme deux essais du quota de connexion ; le paquet ne réessaie jamais seul.
- Page de connexion maison sur `useLogin` : rendre `<TermsUpdateScreen login={login} />` quand `login.termsUpdateRequired` est vrai.

## Activation du compte par email

Active seulement si l'API d'auth la demande ; sinon le parcours « en attente d'un administrateur » reste le même.

- **Inscription** : `POST /register` répond `email_verification_required: true`, la page affiche l'adresse et un bouton pour renvoyer le lien.
- **Lien reçu** : `/verify-email?token=…`. Le compte est activé (`POST /verify-email`) à l'appui sur le bouton, jamais au chargement, car les antivirus de messagerie ouvrent les liens. Lien refusé (400) ou token absent : formulaire de demande d'un nouveau lien. Réseau coupé ou 5xx : nouvel essai possible sur la même page. Le token est retiré de l'URL dès sa lecture et reste en mémoire : après un rechargement, rouvrir le lien de l'email.
- **Connexion** : un 403 `email_not_verified` affiche le même bouton de renvoi, pour l'email saisi.
- **Renvoi** (`POST /verify-email/resend`) : le message ne dit jamais si l'adresse a un compte ; un 429 affiche le délai de `Retry-After` s'il est fourni, comme à l'inscription.
- **Application qui fournit ses propres routes** : `LoginPage` et `RegisterPage` suffisent, sans route `/verify-email`. Le lien de l'email doit viser le portail web, qui monte cette route par `AuthPortalRoutes`.
- **Écrans maison** : sur `useLogin`, rendre `<LoginEmailVerificationScreen login={login} />` quand `login.emailVerificationRequired` est vrai ; avec `RegisterForm` ou `useRegister`, passer `onEmailVerificationRequired(email)` et rendre `EmailVerificationScreen`. Sans cette option, l'inscription mène à `/login`.
- Mettre à jour le portail avant d'activer la vérification côté API.

## Exporter ses données et supprimer son compte

La page `/account` propose les deux actions. Chacune redemande le mot de passe, qui reste en mémoire le temps de l'opération et est effacé ensuite, réussite ou échec.

- **Export** (`POST /me/export`) : télécharge `account-export.json` et liste les applications dont les données s'exportent ailleurs (`other_services`).
- **Suppression** (`POST /me/delete`) : conséquences affichées, mot de passe, puis appui maintenu d'une seconde. En cas de réussite, `/account-deleted` confirme et liste les applications qui n'effacent pas encore les données (`uncovered_services`). Cette page est publique et n'appelle pas l'API ; ouverte sans suppression préalable, elle renvoie vers `/login`.
- Aucun envoi n'est rejoué : l'API compte les essais, en commun pour les deux actions.
- Suppression sans réponse exploitable (réseau coupé, délai dépassé) : l'écran dit que le résultat est inconnu et demande de recharger la page. La gateway doit laisser plus de 10 secondes à `/api/auth` (15 conseillées), sinon ce message apparaît pour des suppressions simplement lentes.
- API plus ancienne, sans ces routes (404) : le reste de la page marche, l'action indique qu'elle n'est pas disponible.
- Nom affiché d'une application : clé `auth.admin.portal.<name>` de `messages`, sinon son `name` brut. Textes `auth.account.*` surchargeables ; adapter `auth.account.deletion.consequence.backups` si le projet n'a pas de sauvegardes.
- Page compte maison : `AccountExportSection` et `AccountDeletionSection` (prop `email`, pour les gestionnaires de mots de passe), et une route `AUTH_PORTAL_PATHS.accountDeleted` vers `AccountDeletedPage`.

## Redirection après connexion

`resolvePostLoginTarget({ search, cookieTarget }, policy)` est pure : la cible vient du paramètre `redirect` (ou du cookie si `redirect=1`), puis `safeRedirect` la valide. Sont acceptés uniquement un chemin relatif propre (commence par un seul `/`, sans `\` ni caractère de contrôle, à chaque passe de décodage jusqu'à stabilité) ou une URL http(s) sans identifiants dont l'origine figure dans `trustedOrigins`. Tout le reste (`//x`, `/\x`, `%2f%5Cx`, `javascript:`…) renvoie `fallbackRedirect`.

Les liens entre écrans du portail transmettent le paramètre `redirect`. Les pages ouvertes depuis un email (`/verify-email`, `/reset-password`) mènent à `/login?redirect=1` : le cookie de retour sert s'il n'a pas expiré (5 minutes par défaut dans `buildLoginUrl`) et si le lien est ouvert dans le même navigateur, sinon `fallbackRedirect` s'applique.

## Serveur du portail (`@canop/auth-portals/server`)

Point d'entrée Node (ESM) qui remplace `app.js` / `server.js` du portail : `GET /health` → `{ "status": "ok", "service": <service> }`, `/api` et `/api/*` proxifiés vers la gateway (méthode, chemin et query, corps en flux, `Host` réécrit vers la gateway, `X-Forwarded-For/Proto/Host`, statut et corps relayés, `502` si la gateway est injoignable, `504` après `gatewayTimeoutMs` sans activité), fichiers statiques de `distDir` puis repli sur `index.html`. Les erreurs (404, 416…) répondent le statut seul, sans détail interne. `server.js` du portail :

```js
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { startPortalServer } from "@canop/auth-portals/server";

startPortalServer({
  service: "mon-portail-auth",
  port: Number(process.env.PORT ?? 3000),
  gatewayUrl: process.env.GATEWAY_URL ?? "http://localhost:8080",
  distDir: fileURLToPath(new URL("./dist", import.meta.url)),
  legal: {
    identity: JSON.parse(readFileSync(new URL("./legal.json", import.meta.url), "utf8")),
    enforce: process.env.NODE_ENV === "production",
  },
});
```

- `legal` (facultatif) : contrôle de `legal.json` avant l'écoute. Est incomplet un champ obligatoire absent ou vide, un texte contenant « À COMPLÉTER » ou « TO BE COMPLETED », une durée qui n'est pas un entier positif. `enforce: true` : ligne JSON `ERROR` puis exception, le processus sort en code 1. `enforce: false` : ligne `WARN` et le démarrage continue. Seuls les chemins des champs sont journalisés, jamais leurs valeurs. Le `Dockerfile` doit copier `legal.json` à côté de `server.js` dans l'image finale.
- `startPortalServer` écoute sur `host` (défaut `LOOPBACK_HOST`, `127.0.0.1`) et journalise une ligne JSON au démarrage.
- `securityHeaders` (défaut `true` pour `startPortalServer`, `false` pour `createPortalServer`) : en-têtes posés sur toutes les réponses, erreurs et réponses proxifiées comprises (un en-tête renvoyé par la gateway garde la valeur de la gateway). `true` = `DEFAULT_SECURITY_HEADERS` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`, `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'`) ; `false` : aucun ; objet : surcharge par nom (insensible à la casse), `false` retire un en-tête, par exemple `{ "Content-Security-Policy": "frame-ancestors 'self'", "X-Frame-Options": false }`. Nom ou valeur invalide : `TypeError` au démarrage.
- `gatewayTimeoutMs` (optionnel, défaut `30000`) : délai sans activité vers la gateway avant le `504` ; entier strictement positif, sinon `RangeError` à la création du serveur.
- `createPortalServer({ service, gatewayUrl, distDir, gatewayTimeoutMs })` renvoie le `RequestListener` sans écouter (tests `supertest`, serveur `http` maison).
- Le déploiement du portail doit embarquer `node_modules` (ou lancer `npm ci --omit=dev`) : le serveur n'est plus un fichier autonome.

## Client mobile (`@canop/auth-portals/mobile`)

Sous-export en TypeScript pur pour les applications natives (React Native / Hermes, Capacitor, Node) : aucun import de `react`, `react-router-dom`, `@canop/ui` ni du reste du paquet, aucune API du navigateur (`window`, `document`, `localStorage` ; règles ESLint sur `src/mobile/**`). Il n'est pas branché dans `createPortalSession`, qui reste web. `@canop/ui`, `react` et `react-router-dom` sont des peers optionnelles : une application mobile ne les installe pas. Connexion par le navigateur du téléphone (code d'autorisation + PKCE S256) contre les routes `/v1/oauth/*` de TB-Api-Auth, puis jetons dans le corps JSON, sans cookie.

Intégrer dans une application :

1. Faire déclarer le client côté API : section `[oauth]` du projet, voir « Déclarer un client natif » dans le README de [TB-Api-Auth](https://github.com/QVL-ToolBox/TB-Api-Auth) (au 2026-12-15, aucun projet ne l'active : les routes répondent 404). `clientId` et `redirectUri` sont repris à l'identique.
2. Enregistrer l'URI de retour dans l'application : de préférence un lien `https` vérifié (App Links sur Android, Universal Links sur iOS), à défaut un schéma privé en nom de domaine inversé propre au projet, qu'une autre application peut aussi revendiquer.
3. Fournir les adaptateurs (ci-dessous) et créer la session par `createMobileSession`.

Démonstration de bout en bout contre la vraie API (connexion, appel authentifié, rafraîchissement, déconnexion, révocation, sans cookie) : `e2e/mobile/` et son README. Limites : navigateur simulé, portail et Gateway non traversés, pile réseau native (React Native, Capacitor) non couverte ; à vérifier sur appareil à la première intégration.

Exemple d'intégration (Expo ; avec Capacitor, mêmes adaptateurs sur un plugin de stockage sécurisé et `@capacitor/browser`, WebCrypto étant disponible par défaut) :

```ts
import { createMobileSession, type PkceCrypto, type SecureStore } from "@canop/auth-portals/mobile";
import * as Crypto from "expo-crypto";
import * as ExpoSecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";

const keychain = { keychainAccessible: ExpoSecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const store: SecureStore = {
  get: (key) => ExpoSecureStore.getItemAsync(key, keychain),
  set: (key, value) => ExpoSecureStore.setItemAsync(key, value, keychain),
  remove: (key) => ExpoSecureStore.deleteItemAsync(key, keychain),
};

const crypto: PkceCrypto = {
  randomBytes: (length) => Crypto.getRandomBytes(length),
  sha256: async (text) =>
    new Uint8Array(
      await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(text)),
    ),
};

export const session = createMobileSession({
  apiRoot: "https://app.example.invalid/api",
  clientId: "example-android",
  redirectUri: "com.example.app:/oauth/callback",
  store,
  crypto,
  openBrowser: async (url, redirectUri) => {
    const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
    if (result.type !== "success") throw new Error(result.type);
    return result.url;
  },
});

await session.login();
const me = await session.request<{ email: string }>("/auth/v1/me");
await session.logout();
```

Session (`MobileSession`, créée par `createMobileSession(config)`) :

- `login()` : ouvre l'autorisation dans le navigateur, vérifie le retour puis échange le code (`POST ${apiRoot}/auth/v1/oauth/token`, avec le secret d'appareil s'il est connu). Un seul flux à la fois : des appels simultanés partagent le même. Navigateur fermé ou adaptateur en échec : `browser_cancelled`. Un `logout()` (ou la révocation de l'appareil courant) pendant le flux l'invalide et `login()` rejette avec `login_superseded` : aucun échange si l'invalidation précède le retour du navigateur ; sinon les jetons ne sont pas enregistrés et sont révoqués au mieux. Un `login()` réussi alors qu'une session existait révoque au mieux le refresh token précédent et écarte tout rafraîchissement plus ancien encore en vol.
- `request<T>(path, init?)` : `path` commence par un seul `/` et ne contient pas de barre oblique inverse (sinon `invalid_path`), relatif à `apiRoot` ; `Authorization: Bearer`, `credentials: "omit"`, `redirect: "error"` (une redirection de l'API donne `network_error`), en-tête `Cookie` retiré. Sans access token en mémoire, ou sur 401, un rafraîchissement puis un seul rejeu. Corps JSON rendu (vide : `undefined`), erreur HTTP : `MobileAuthError` avec le `status` et l'`error` du corps.
- Rafraîchissement : à vol unique (requêtes concurrentes en 401 = un seul `POST /oauth/token`), nouveau refresh token persisté avant tout usage. `invalid_grant` : refresh token effacé (secret d'appareil gardé), erreur remontée ; rappeler `login()`.
- `logout()` : clôt la session sans attendre le navigateur (un `login()` ou un rafraîchissement en cours n'enregistre plus rien et révoque au mieux les jetons qu'il reçoit ; un nouveau `login()` démarre un flux neuf), efface aussitôt le refresh token stocké et l'access token, et révoque ce refresh token (`POST /oauth/revoke`). Un échec de l'effacement ou de la révocation est rejeté à l'appelant en `MobileAuthError`, sans masquer l'autre. Le secret d'appareil est gardé.
- Écritures du `SecureStore` : sérialisées et conditionnées à la session en cours (aucune écriture d'un flux supplanté par `logout()` ou `revokeDevice()` ne survit). Si une écriture de jetons échoue, le refresh token stocké est effacé au mieux (l'ancien est déjà consommé côté API), le jeton reçu révoqué au mieux, puis `storage_error` est rejetée.
- `isLoggedIn()` : un refresh token est stocké.
- `revokeDevice(deviceId)` : `DELETE ${apiRoot}/auth/v1/me/devices/{deviceId}` en Bearer (404 `not_found` si l'appareil n'est pas à l'utilisateur, 400 pour le dernier appareil d'un compte restreint). L'identifiant de l'appareil courant est gardé en mémoire depuis la dernière réponse de jetons (après un redémarrage, l'envoi rafraîchit d'abord, il est donc connu avant la comparaison) ; si c'est l'appareil courant, refresh token et secret d'appareil sont effacés.

Adaptateurs fournis par l'application :

- `SecureStore` (`get`, `set`, `remove`, asynchrones) : stockage adossé au trousseau matériel (Keychain `…ThisDeviceOnly`, Android Keystore), exclu des sauvegardes. Seuls le refresh token et le secret d'appareil y sont écrits, sous `canop.auth.<clientId>.refreshToken` et `canop.auth.<clientId>.deviceSecret` ; l'access token, l'identifiant d'appareil, le vérificateur PKCE et le `state` restent en mémoire.
- `BrowserLauncher(url, redirectUri)` : ouvre `url` dans le navigateur système ou ses onglets intégrés (`ASWebAuthenticationSession`, Custom Tabs), jamais une WebView embarquée, et résout avec l'URL de retour qui commence par `redirectUri`.
- `PkceCrypto` (optionnel, `randomBytes(length)` CSPRNG et `sha256(text)`) : défaut `globalThis.crypto` (WebCrypto : Node, Capacitor) ; sans WebCrypto (Hermes), `MobileAuthError` `crypto_unavailable` à la création : fournir un adaptateur (par exemple sur `expo-crypto`).

Config (`MobileSessionConfig`, validée à la création, `MobileAuthError` `invalid_config` sinon) : `apiRoot` (`https://`, sans identifiants, requête ni fragment ; `http://127.0.0.1` et `http://[::1]` admis ; l'auth est sous `${apiRoot}/auth/v1`), `clientId` (`[a-z0-9._-]{3,64}`, déclaré côté API ; le libellé de l'appareil vient du `name` du client côté API), `redirectUri` (exacte, déclarée côté API : `https://<hôte>/<chemin>` sans identifiants, hôte en minuscules, chemin non vide et sans port `:443` explicite (l'URL de retour est comparée exactement : une URI que le système normaliserait n'aboutirait jamais), ou schéma privé en nom de domaine inversé contenant au moins un `.`, par exemple `com.example.app:/oauth/callback` (ce qui exclut `http`, `javascript`, `data`, `file`, `about`, `blob`, `intent`…) ; sans `*`, `?`, `#`, `%`, `\`, `@`, `;`, `,`, `'`, `"`, espace ni caractère de contrôle), `store`, `openBrowser`, `fetch` (défaut `globalThis.fetch`), `crypto`.

Connexion : vérificateur PKCE de 32 octets aléatoires (43 caractères base64url), challenge S256, `state` de 32 octets, gardés en mémoire le temps du flux. L'URL de retour n'est acceptée que si sa partie avant `?` est exactement `redirectUri`, que `state` est présent une seule fois et égal (comparaison à temps constant) et que `code` est présent une seule fois, sans `error`. Un retour `error=…` termine le flux sans échange : `code` vaut l'erreur reçue si elle est `access_denied`, `invalid_request` ou `unsupported_response_type`, sinon `invalid_callback`.

`MobileAuthError` : `status` (code HTTP, `0` pour une erreur côté client) et `code` :

- `MobileApiErrorCode`, `error` du corps `{ error, message }` de l'API : `invalid_request`, `invalid_client`, `invalid_grant`, `unsupported_grant_type`, `device_not_allowed` (compte restreint, appareil inconnu, à l'échange), `too_many_requests`, `unauthorized`, `not_found` ; `undefined` si le corps d'erreur est illisible ;
- `MobileClientErrorCode` : `invalid_config`, `crypto_unavailable`, `invalid_crypto_output`, `redirect_mismatch`, `state_mismatch`, `invalid_callback`, `access_denied`, `invalid_request`, `unsupported_response_type` (retour du navigateur), `browser_cancelled`, `login_superseded`, `storage_error` (rejet de l'adaptateur `SecureStore`, message sans valeur ; au `logout`, si la révocation a aussi échoué, son erreur est dans `cause`), `network_error` (API injoignable ; une annulation par `AbortSignal` reste une `AbortError`), `invalid_response` (succès au corps illisible ou incomplet), `not_logged_in`, `invalid_path`.

## Routes

`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/pending`, `/cgu` (l'ancienne ancre `/cgu#mentions-legales` redirige), `/informations-legales`, `/mentions-legales`, `/confidentialite` et `/cookies` (avec `legal`), `/account`, `/account-deleted` — voir `AUTH_PORTAL_PATHS`.

Portail admin (`createAdminApp`) : `/forbidden`, `/dashboard`, `/users`, `/roles`, `/portals` — voir `ADMIN_APP_PATHS` et « Portail admin ».

Pages admin dans un portail d'auth : `/users`, `/roles`, `/portals` — voir `ADMIN_PORTAL_PATHS`, montées par `AuthPortalRoutes` seulement avec `admin: true` (un portail d'authentification ne les expose pas). Elles appellent l'API sous `adminApiBasePath` via un client admin unique créé par `AuthPortalProvider` (`useAdminApi()` le lit dans le contexte) : un seul verrou de refresh pour tout le portail, donc des 401 simultanés ne déclenchent qu'un `POST /refresh`. Le contrôle d'accès reste côté serveur (403 pour un non-admin).

Libellés des portails : chaque portail déclaré côté Auth s'affiche sous le libellé de la clé `auth.admin.portal.<name>` passée dans `messages` (par exemple `messages: { fr: { "auth.admin.portal.drive": "Drive" }, en: { … } }`), sinon sous son `name` brut.

## Développement

`npm run build` (tsc + Vite lib, ESM + `.d.ts`, entrées `src/index.ts` et `src/mobile/index.ts` ; puis `tsc -p tsconfig.server.json` pour `dist/server`), `npm run lint`, `npm run format:check`, `npm test`. Le code de `src/server/` est du Node pur (`tsconfig.server.json`, NodeNext, imports relatifs en `.js`), exclu de `tsconfig.app.json`.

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
- 2026-12-14 — Client mobile en sous-export `./mobile` du même paquet, TypeScript pur et adaptateurs injectés (`SecureStore`, `BrowserLauncher`, `PkceCrypto`), non branché dans `createPortalSession` ; peers React et `@canop/ui` optionnelles ; ajouts seuls, bundle web inchangé (#302).
- 2026-12-14 — Seuls le refresh token et le secret d'appareil sont persistés (`SecureStore`) ; access token, identifiant d'appareil, vérificateur PKCE et `state` restent en mémoire (#302).
- 2026-12-14 — Aucun adaptateur mobile branché dans `createPortalSession` (session web couplée à `@canop/ui` et `window`, `launchLogin` synchrone inadapté à un échange PKCE) ; ses points d'extension `launchLogin` et `identityCarrier` sont conservés (#302).
- 2026-12-15 — Un client de production utilise de préférence une URI de retour `https` vérifiée (App Links, Universal Links) plutôt qu'un schéma privé (#306).
- 2026-12-23 — Suppression de compte : après une réponse 5xx autre que `erasure_incomplete` ou une coupure réseau, le portail ne conclut ni à la réussite ni à l'échec, car l'API a pu aller au bout (#440).
- 2026-12-23 — Nouvelle acceptation des CGU dans la page de connexion, sans route dédiée : les identifiants restent en mémoire du composant ; la version envoyée est toujours `terms.version`, jamais une valeur lue dans l'API (#438).
- 2026-12-23 — Pages légales communes, remplies par `legal.json` et contrôlées au démarrage du serveur (un portail statique n'a pas d'autre démarrage) ; option `legal` facultative pour ne pas casser les portails qui suivent `latest` ; `loginHistoryMonths` facultatif tant que l'API n'efface pas les connexions seule (#437).
- 2026-12-25 — Écran « Vérifiez vos emails » affiché dans `/register` et `/login`, sans route dédiée : l'adresse reste en mémoire et les applications qui fournissent leurs routes n'ont rien à ajouter (#515).
