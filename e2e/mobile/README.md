# Démonstration mobile de bout en bout, sans cookie

Critère de fin du volet mobile (US #303). Le client compilé `dist/mobile` (`createMobileSession`) est branché
sur la vraie API TB-Api-Auth, démarrée en local avec une section `[oauth]` et une MongoDB locale. Ce
scénario n'est pas dans `npm test` ni dans la CI : il dépend d'un binaire Rust et de MongoDB.

## Prérequis

- Node 24 ou plus (exécute le TypeScript directement).
- `npm run build` fait dans la brique (`dist/mobile` présent).
- Une copie de TB-Api-Auth 0.10.0 ou plus, compilable (`cargo`, et sous Windows rien d'autre : le scénario
  pose `AWS_LC_SYS_PREBUILT_NASM=1`). Par défaut `../TB-Api-Auth` à côté de la brique, sinon `E2E_API_DIR`.
- Une MongoDB locale joignable. Par défaut `mongodb://127.0.0.1:27017`, sinon `E2E_MONGO_URI` (sans nom de
  base). Chaque exécution crée une base neuve `canop_mobile_e2e_<horodatage>`, laissée en place.

## Commande

```sh
E2E_API_DIR=../TB-Api-Auth E2E_MONGO_URI=mongodb://127.0.0.1:27017 node e2e/mobile/run.ts
```

Vérification des types : `npx tsc -p e2e/mobile/tsconfig.json`. Code de sortie 0 si tout est vert, 1 si une
vérification échoue, si une exception interrompt un scénario, ou si une étape attendue d'un scénario n'est pas
menée à terme avec au moins une vérification ; 2 si l'environnement ne démarre pas.

## Ce que fait le scénario

1. Compile l'exemple `minimal` de l'API (`cargo build --locked --example minimal`) et le lance dans un
   dossier temporaire avec un `config.toml` de démonstration : client `example-android`, lien profond
   `com.example.app:/oauth/callback`, `login_url` sur `127.0.0.1`, utilisateur de test créé par
   `ADMIN_EMAIL` / `ADMIN_PASSWORD`, `JWT_SECRET` aléatoire.
2. Démarre un relais HTTP local qui retire le préfixe `/api/auth` (le client appelle `${apiRoot}/auth/v1/…`)
   et relaie requêtes et réponses sans y toucher. Ce n'est ni la Gateway ni le serveur de portail.
3. Exécute le client mobile avec trois adaptateurs : `SecureStore` en mémoire, `PkceCrypto` sur
   `node:crypto`, et un `BrowserLauncher` qui joue le navigateur du téléphone par HTTP. Seul ce faux
   navigateur a des cookies : il se connecte au web quand l'authorize le renvoie vers `login_url`, affiche la
   page de confirmation, poste `allow` et rend la redirection vers le lien profond.
4. Instrumente le `fetch` passé au client : chaque requête et chaque réponse est enregistrée.

## Ce qui est prouvé

| Étape | Vérifications |
|---|---|
| AC1 connexion PKCE | paramètres de l'authorize (S256, challenge et `state` de 43 caractères), renvoi vers la connexion sans session web, lien profond avec `code` et `state`, `base64url(SHA-256(code_verifier)) = code_challenge`, nouvel appareil, jetons persistés hors access token |
| AC1 erreur | code intercepté échangé avec un autre vérificateur : `invalid_grant`, puis code consommé |
| AC2 `/me` en Bearer | une seule requête, `Authorization: Bearer`, 200, profil et appareil ; 401 sans Bearer |
| AC3 rafraîchissement | access token expiré (copie signée avec `exp` passé) : `/me` 401, un seul `/oauth/token`, rejeu 200, rotation persistée |
| Redémarrage | nouvelle session sur le même `SecureStore` : rafraîchissement puis `/me`, sans navigateur |
| AC4 déconnexion | `/oauth/revoke` 200, refresh token effacé, secret d'appareil gardé, refresh révoqué refusé |
| Reconnexion | secret d'appareil présenté à l'échange, même `device_id`, aucun appareil créé |
| AC3 réutilisation | ancien refresh token refusé (`invalid_grant`), famille révoquée, le client reçoit `invalid_grant` |
| AC5 cookies refusés | refresh token natif en cookie sur `/refresh` : 401 sans consommation ; sur `/oauth/token`, le même corps de rafraîchissement valide envoyé avec puis sans les cookies web de session donne 200 et les mêmes champs, sur le même appareil natif ; un corps incomplet donne la même erreur 400 avec ou sans ces cookies ; aucun `Set-Cookie` |
| AC4 révocation d'appareil | 404 pour un appareil inconnu, `DELETE /v1/me/devices/{id}` 200, stockage vidé, session native révoquée, appareil retiré, nouvelle connexion = nouvel appareil |
| En-têtes locaux de la confirmation | `Referrer-Policy: no-referrer`, CSP, `X-Frame-Options: DENY`, `no-store`, `nosniff`, sans script ni `Set-Cookie` |
| AC5 aucun cookie | aucune requête du client avec `Cookie`, toutes en `credentials: "omit"`, aucun `Set-Cookie` sur `/oauth/token` et `/oauth/revoke` (côté client et sur le fil du relais), `no-store` et `Pragma: no-cache` |
| Web | sur la même API : login, `/v1/me`, refresh avec rotation, logout par cookies, refresh refusé après logout |

## Limites

- Le passage par le portail d'authentification réel et la Gateway n'est pas reproduit : les en-têtes reçus
  par un vrai navigateur à travers portail, Gateway et API (fusion de `Referrer-Policy` et des CSP, C-a3)
  restent à vérifier sur la chaîne déployée. Seuls les en-têtes émis par l'API sont vérifiés ici.
- La page de connexion du portail est remplacée par un `POST /login` direct du faux navigateur.
- Le navigateur est simulé par HTTP : aucun moteur de rendu ne contrôle la CSP, et l'ouverture réelle du lien
  profond par le système n'est pas testée.
- « Aucun cookie envoyé » est prouvé avec le `fetch` de Node, qui n'a pas de stockage de cookies. Sur un
  appareil réel, la pile réseau native (`NSURLSession`, `OkHttp` avec un `CookieJar`, `fetch` de React Native)
  peut avoir un stockage de cookies partagé avec le navigateur ou l'application : ce cas n'est pas couvert ici
  et reste à vérifier sur appareil.
- L'expiration de l'access token est simulée par un jeton signé avec le `JWT_SECRET` de démonstration, pour ne
  pas attendre `token.ttl_minutes`.
