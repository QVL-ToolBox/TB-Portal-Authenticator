# Changelog — @canop/auth-portals

Toutes les modifications notables de ce paquet sont documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
et ce paquet adhère au [Semantic Versioning](https://semver.org/lang/fr/). La version publiée est celle
de `package.json` : ce fichier n'est pas lu par la pipeline.

## [0.10.1] - 2026-12-25

### Corrigé

- Retour vers l'application demandée : le paramètre `redirect` suit maintenant l'utilisateur entre connexion, inscription, mot de passe oublié et compte en attente. Avant, passer par un de ces écrans menait à `fallbackRedirect` après la connexion. Depuis un lien reçu par email (`/verify-email`, `/reset-password`), la connexion lit le cookie de retour s'il existe encore : il dure 5 minutes par défaut. `AuthNav` et les navigations de `useLogin`, `useRegister` et `useResetPassword` ajoutent ce paramètre aux chemins `/login`, `/register`, `/forgot-password` et `/pending` seulement (#515).
- `/register` : la page ne saute plus quand le formulaire remplace le chargement, sa hauteur est réservée.

## [0.10.0] - 2026-12-25

### Ajouté

- Activation du compte par email. Quand `POST /register` répond `email_verification_required: true`, `/register` affiche l'adresse à vérifier et un bouton pour renvoyer le lien, sans changer de route ni mettre l'adresse dans l'URL. Champ absent ou `false` (API plus ancienne) : rien ne change (#515).
- Route publique `/verify-email?token=…` (`AUTH_PORTAL_PATHS.verifyEmail`, `VerifyEmailPage`) : le compte n'est activé qu'à l'appui sur le bouton, jamais au chargement. Le token est retiré de la barre d'adresse et de l'historique dès sa lecture. Lien refusé ou sans token : formulaire de demande d'un nouveau lien. Une application qui monte `LoginPage` et `RegisterPage` dans ses propres routes n'a pas besoin de cette route, le lien s'ouvre dans le navigateur (#515).
- Inscription : un 429 affiche « trop de demandes », avec le délai de `Retry-After` s'il est fourni (#515).
- Connexion : sur un 403 `email_not_verified`, `/login` propose de renvoyer le lien à l'email saisi (#515).
- `AuthApi.verifyEmail(token)` et `AuthApi.resendVerificationEmail(email)`, type `Registration`. Une implémentation maison d'`AuthApi` doit ajouter ces deux méthodes, et `register` y renvoie `Registration | undefined` (#515).
- `useLogin` expose `emailVerificationRequired` et `leaveEmailVerification` ; option facultative `onEmailVerificationRequired` de `useRegister` et `RegisterForm`, sans laquelle l'inscription mène toujours à `/login`. Exports `EmailVerificationScreen`, `LoginEmailVerificationScreen`, `useResendVerification` et `useVerifyEmail` (#515).
- Textes fr/en `auth.verify.*`, `auth.register.verifyEmail.*` et `auth.login.emailNotVerified.*`, surchargeables par `messages` (#515).

## [0.9.0] - 2026-12-24

### Ajouté

- Page publique `/informations-legales` : le choix entre CGU, mentions légales, confidentialité et cookies. C'est la destination du bouton « i » des applis sur mobile. Sans `legal`, seules les CGU et les mentions légales sont proposées. Export `LegalInfoPage`, chemin `AUTH_PORTAL_PATHS.legalInfo`, textes fr/en `auth.legalInfo.*` surchargeables par `messages` (#437).

### Modifié

- Portail admin : avec le pied de page par défaut, le menu des réglages mobile n'a plus de bouton « i » séparé vers les CGU, déjà présentes dans les liens légaux. Il reste avec un `branding.footer` sur mesure (#437).

## [0.8.0] - 2026-12-24

### Ajouté

- Page `/account` : exporter ses données (fichier JSON) et supprimer son compte (conséquences, mot de passe, appui maintenu), puis page publique `/account-deleted`. Demande une API d'auth avec `POST /me/export` et `POST /me/delete` ; sans elles, l'action indique qu'elle n'est pas disponible (#440).
- `AuthApi.exportAccount(password)` et `AuthApi.deleteAccount(password)`, types `AccountExport`, `AccountErasure` et `AccountDevice`, champ facultatif `Me.devices`. Une implémentation maison d'`AuthApi` doit ajouter ces deux méthodes (#440).
- Exports `AccountExportSection`, `AccountDeletionSection`, `AccountDeletedPage`, chemin `AUTH_PORTAL_PATHS.accountDeleted`, textes fr/en `auth.account.*` surchargeables par `messages` (#440).
- Pages légales publiques `/mentions-legales`, `/confidentialite` et `/cookies`, avec textes communs fr/en surchargeables par `messages` (`auth.privacy.*`, `auth.cookies.*`). Elles se remplissent par l'option facultative `legal` (`identity`, `cookiePrefix`, `effectiveDate`, `privacySections`, `cookiesSections`). Sans `legal`, `/confidentialite` et `/cookies` ne sont ni montées ni liées, et `/mentions-legales` montre les champs `auth.legal.*` actuels. Les textes par défaut supposent TB-Api-Auth avec #438 et #439 : livrer le portail et l'API du projet à la suite (#437).
- Liens légaux sous chaque page du portail d'auth, avant `branding.footer`. Hors des pages légales, ils ouvrent un nouvel onglet pour ne pas perdre une saisie en cours (#437).
- Inscription : avec `legal`, une phrase sous la case des CGU renvoie vers la politique de confidentialité, sans case à cocher (#437).
- Serveur : option `legal: { identity, enforce }` de `startPortalServer`. Champs incomplets : refus de démarrer avec `enforce: true`, avertissement sinon ; seuls les chemins des champs sont journalisés. Export `incompleteLegalFields` (#437).
- Exports `LegalNoticePage`, `PrivacyPage`, `CookiesPage`, `defaultPrivacySections`, `DEFAULT_COOKIES_SECTIONS`, types `AuthPortalLegal`, `LegalIdentity`, `ResolvedAuthPortalLegal`, et `PortalLegalOptions` depuis `./server` ; prop `color` d'`AppLink` (#437).
- Connexion : sur un 403 `terms_update_required`, la page `/login` explique que les CGU ont changé, donne le lien vers `/cgu` et demande une acceptation explicite, puis renvoie les mêmes identifiants avec `accepted_terms_version` égal à `terms.version`. Les identifiants restent en mémoire de la page ; refuser ramène au formulaire. Sans ce code (API plus ancienne ou version des CGU non activée), rien ne change (#438).
- `AuthApi.login` accepte un troisième paramètre facultatif, `acceptedTermsVersion` (#438).
- `useLogin` expose `termsUpdateRequired`, `termsAccepted`, `setTermsAccepted`, `submitTerms`, `refuseTerms` et `screenChanged` ; exports `TermsUpdateScreen` et type `LoginState`. Une page de connexion maison bâtie sur `useLogin` doit afficher `<TermsUpdateScreen login={login} />` quand `termsUpdateRequired` est vrai, avant l'activation de la version des CGU côté API (#438).
- Textes fr/en `auth.login.terms.*`, surchargeables par `messages` (#438).
- Configuration : une `terms.version` entourée d'espaces est refusée au démarrage, car l'API la compare à l'identique (#438).

### Modifié

- **Rupture** : peerDependency `@canop/ui` passée à `>=3.0.0` (`LegalDocument`, `LEGAL_PATHS`, `LegalLinks` en mode `links`) (#437).
- `/cgu` ne contient plus que les CGU ; `/cgu#mentions-legales` redirige vers `/mentions-legales` (#437).
- Pied de page par défaut du portail admin : quatre liens. Mettre à jour le portail d'auth et sa configuration `legal` avant le portail admin, sinon Confidentialité et Cookies mènent à la connexion (#437).
- CGU, article « Modification » : la phrase « la poursuite de l'utilisation vaut acceptation » est retirée, l'acceptation étant désormais explicite. Le texte des CGU change donc dès la reconstruction du portail : reconstruire un portail en même temps que son passage à `terms.version: "v2"`, pour ne pas afficher un texte différent sous une version déjà acceptée (#437).

## [0.7.0] - 2026-12-14

### Ajouté

- Sous-export `@canop/auth-portals/mobile` (`dist/mobile`), client des applications natives en TypeScript pur, sans React, `@canop/ui` ni API du navigateur (#302) :
  - `createMobileSession(config)` : `login` (navigateur système, PKCE S256, `state` vérifié, un seul flux à la fois), `request` (Bearer, `credentials: "omit"`, rafraîchissement à vol unique et un seul rejeu sur 401), `logout` (révocation puis effacement local, même en cas d'échec ; un `login` en cours est invalidé, `login_superseded` ; un nouveau `login` révoque au mieux la session précédente), `isLoggedIn`, `revokeDevice` ;
  - adaptateurs `SecureStore`, `BrowserLauncher`, `PkceCrypto` (défaut WebCrypto), `fetch` injectable ; access token et identifiant d'appareil en mémoire seulement, refresh token et secret d'appareil seuls dans le `SecureStore` ;
  - écritures du `SecureStore` sérialisées et liées à la session en cours : rien d'un `login` ou d'un rafraîchissement supplanté par `logout` ou `revokeDevice` ne survit ; rejet de l'adaptateur traduit en `storage_error` ; requêtes en `redirect: "error"` ;
  - `MobileAuthError` (`status`, `code`, `cause` éventuelle), types `MobileApiErrorCode` et `MobileClientErrorCode`.

### Modifié

- `peerDependenciesMeta` : `@canop/ui`, `react` et `react-router-dom` optionnelles (inutiles au client mobile ; les portails les déclarent déjà). Point d'entrée `.` et `./server` inchangés (#302).

## [0.6.1] - 2026-12-11

### Corrigé

- Module de session : la garde « une seule fois » (réarmée au retour arrière du navigateur) ne s'applique plus qu'à la redirection automatique sur session perdue (`request`, `me`, `RequirePortalSession`). `redirectToLogin()` et `logout()` sont des actions explicites : elles lancent la connexion à chaque appel, y compris après une navigation annulée par l'utilisateur (`beforeunload` puis « Rester »), qui ne bloque plus la session. Un lanceur `launchLogin` fourni suit la même règle. L'appel `POST /auth/logout` ne déclenche plus la redirection automatique : un `logout()` en 401 navigue une seule fois. Promesse de `logout()` toujours rejetée si l'appel échoue (#277).

## [0.6.0] - 2026-12-11

### Ajouté

- Module de session pour portails métier : `createPortalSession(config)` (URL du portail d'auth, nom et domaine du cookie de retour, racine de l'API `apiRoot`, défaut `/api` exporté sous `DEFAULT_PORTAL_API_ROOT`) renvoie `request` (client API qui renvoie vers la connexion sur session perdue), `me`, `logout` (déconnexion puis connexion, promesse rejetée si l'appel échoue), `redirectToLogin` (une seule fois, réarmée au retour arrière du navigateur) et `cguUrl` (#277).
- Garde de route `RequirePortalSession` et son hook `usePortalSessionGuard` (session perdue : 401, 403 `account_disabled` ou `account_pending`) (#277).
- Points de remplacement `launchLogin` (défaut `cookieLoginLauncher` : cookie de retour et `buildLoginUrl` de `@canop/ui`) et `identityCarrier` (défaut `cookieIdentityCarrier` : cookie de session et refresh) (#277). Portails d'auth et d'admin inchangés.

## [0.5.1] - 2026-11-25

### Ajouté

- Pipeline : tag de build `qvl-release` après la publication sur Verdaccio. Les portails qui suivent `@canop/auth-portals` en `latest` (ressource de pipeline `authportals`) se reconstruisent et se redéploient sur la nouvelle version.

### Modifié

- peerDependency `@canop/ui` passée à `>=1.3.1` : les versions majeures futures sont acceptées. `@canop/ui` en `latest` en dépendance de développement. Code inchangé (#273).

## [0.5.0] - 2026-10-29

### Modifié

- Compatible `@canop/ui` 2.x : peerDependency élargie à `^1.3.1 || ^2.0.0`, `@canop/ui` 2.1.1 en dépendance de développement. Aucun export ni prop utilisé par le paquet n'est retiré ou modifié en 2.0 : code inchangé. Rendu suivant la 2.x : fond de `Layout` en trame lave et titre de marque à la couleur de texte du thème, état vide des grilles admin (`EmptyState surface="plain"`) sans surface propre, squelettes à la place des `Spinner` medium dans `PageContent` (#226).

## [0.4.1] - 2026-10-20

### Modifié

- Publication publique : licence MIT, paquet publié sur npmjs (en plus du registre QVL), chaque release reflétée sur https://github.com/QVL-ToolBox/TB-Portal-Authenticator. `@canop/ui` 1.3.3 en dépendance de développement. Code inchangé.

## [0.4.0] - 2026-10-19

### Ajouté

- Slots du portail d'auth : `branding.layout` (composant `{ children }`) remplace le `Layout` de `@canop/ui` autour des pages, `branding.footer` s'affiche sous chaque page. Sans eux, rendu inchangé ; le `Layout` par défaut est exporté sous `AuthBrandLayout`.
- Portail admin clé en main : `createAdminApp(config)` et `<AdminPortalApp config>` (garde admin, tableau de bord, pages Utilisateurs, Rôles et Portails, page Accès refusé, redirection vers le portail d'auth à la perte de session, pied de page légal par défaut). Config : `appName`, `authPortalUrl` (requis), `apiBasePath` (défaut `/api/auth`), `adminApiBasePath` (défaut `/api/admin`), `adminRole` (défaut `admin`), `branding.theme`, `branding.footer`, `adminLayout`, `messages`, `defaultLocale`, `redirect.cookieName` / `cookieDomain`.
- Client admin du portail admin : un seul client HTTP (un seul refresh) pour l'API d'auth et l'API admin ; une 401 ou un compte bloqué (`account_disabled`, `account_pending`) renvoie une seule fois vers la connexion.
- `AdminApi` : `getRegistrationSetting`, `setRegistrationSetting`, `getTraffic` (`/settings/registration`, `/analytics/traffic`).
- Exports headless : `AuthPortalShell`, `AdminPortalShell`, `AdminPortalProvider`, `AdminPortalRoutes`, `RequireAdmin`, `AdminLayout`, `DashboardPage`, `ForbiddenPage`, les cartes du tableau de bord, `useAdminNav`, `useAdminPortalNav`, `useAdminLayout`, `useRequireAdmin`, `useCurrentAdmin`, `useDashboardPage`, `useDashboardStats`, `useRegistrationSetting`, `useTraffic`, `useTrafficCard`, `useForbiddenPage`, `isSessionLostError`, `hasRole`, `ADMIN_APP_PATHS`.
- Textes admin fr/en du tableau de bord, de la garde et de la page Accès refusé (`auth.admin.dashboard.*`, `auth.admin.forbidden.*`, `auth.admin.guard.loadError`), surchargeables par `messages`.
- Serveur : option `securityHeaders` de `startPortalServer` (défaut : `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`, exportés sous `DEFAULT_SECURITY_HEADERS`), posée sur toutes les réponses, erreurs et réponses proxifiées comprises. `false` la coupe, un objet surcharge ou retire (`false`) un en-tête ; valeur invalide refusée au démarrage.

### Modifié

- `startPortalServer` pose désormais les en-têtes de sécurité par défaut ; `createPortalServer` n'en pose toujours aucun sans `securityHeaders`.
- `AdminPageContent` n'affiche plus la navigation segmentée dans le portail admin, déjà doté de sa barre de navigation ; inchangé dans un portail d'auth en `admin: true`.
- `useUsers` expose `notify`.

## [0.3.0] - 2026-10-16

### Modifié

- **Changement cassant** : les pages admin `/users`, `/roles` et `/portals` ne sont plus montées par défaut. Un portail admin doit passer `admin: true` à `createAuthApp` ; sans l'option (défaut `false`), ces chemins redirigent vers `/login` et aucun appel admin n'est émis (#176).
- **Changement cassant** : `ResolvedAuthPortalConfig.admin` devient obligatoire (#176).
- Option `admin` validée au démarrage : une valeur non booléenne lève une `AuthPortalConfigError`, sans coercition (#176).

### Sécurité

- Une valeur de config non affichable (objet sans prototype, Proxy révoqué…) lève désormais une `AuthPortalConfigError`, et non plus une `TypeError` (SEC-176-02, #176).

## [0.2.0] - 2026-10-16

### Ajouté

- Option `terms.sections` : sections des CGU injectables (descripteurs de clés, textes portés par `messages`), validées au démarrage, et export `defaultCguSections` (#115).
- Pages admin `/users`, `/roles` et `/portals`, portails chargés dynamiquement via `GET /portals` (#116).
- Client admin unique par portail porté par `AuthPortalProvider` : un seul refresh de session à la fois (#116).
- Option `adminApiBasePath` (défaut `apiBasePath`) pour les seuls appels admin ; le refresh vise toujours `${apiBasePath}/refresh` (#116).
- Annonces d'erreur accessibles et messages explicites pour `last_admin` et `self_modification` (#116).

## [0.1.0] - 2026-10-15

### Ajouté

- Socle `@canop/auth-portals`, repris du portail d'authentification existant et rendu agnostique du projet : pages, hooks, client API et routes (`AUTH_PORTAL_PATHS`), `@canop/ui`, `react` et `react-router-dom` en peerDependencies (#113).
- Serveur de portail mutualisé `@canop/auth-portals/server` : `createPortalServer` et `startPortalServer`, `GET /health`, fichiers statiques avec repli sur `index.html`, `/api` proxifié vers la gateway par un proxy maison sur `node:http`/`node:https` (`502` gateway injoignable, `504` après `gatewayTimeoutMs`), écoute sur `127.0.0.1` par défaut, aucun en-tête de sécurité côté portail (#113).
- Pipeline de publication sur Verdaccio (Qualite, Version, Release derrière l'environnement `verdaccio`) (#113).
- Point d'entrée `createAuthApp(config)` : branding, textes fr/en, CGU et redirection pilotés par la seule config projet, config validée dès l'appel (`AuthPortalConfigError`), aucune variable d'environnement lue par le paquet (#114).
- Anti open-redirect : `resolvePostLoginTarget` et `safeRedirect` n'acceptent qu'un chemin relatif propre (décodage répété jusqu'à stabilité) ou une URL http(s) d'une origine de `redirect.trustedOrigins`, sinon `fallbackRedirect` ; nom de cookie par défaut neutre `auth_redirect` (#114).

### Sécurité

- `http-proxy-middleware` écarté au profit du proxy maison : sa dépendance `braces@3.0.3` (GHSA-vfj7-8cjw-p6xm) n'a pas de correctif (#113).
