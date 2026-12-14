import { readAuthorizationCode } from "./authorizationCallback";
import { clientError } from "./MobileAuthError";
import type { AuthorizationGrant } from "./mobileTypes";
import { authorizeUrl } from "./oauthApi";
import { createPkcePair, createState } from "./pkce";
import type { ResolvedMobileSessionConfig } from "./resolveMobileSessionConfig";

type BrowserAuthorizationConfig = Pick<
  ResolvedMobileSessionConfig,
  "authRoot" | "clientId" | "redirectUri" | "openBrowser" | "crypto"
>;

async function openInBrowser(config: BrowserAuthorizationConfig, url: string): Promise<unknown> {
  try {
    return await config.openBrowser(url, config.redirectUri);
  } catch {
    throw clientError("browser_cancelled", "Connexion interrompue dans le navigateur");
  }
}

export async function authorizeInBrowser(
  config: BrowserAuthorizationConfig,
): Promise<AuthorizationGrant> {
  const { verifier, challenge } = await createPkcePair(config.crypto);
  const state = createState(config.crypto);
  const url = authorizeUrl(config.authRoot, {
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    codeChallenge: challenge,
    state,
  });
  const callbackUrl = await openInBrowser(config, url);
  return {
    code: readAuthorizationCode(callbackUrl, config.redirectUri, state),
    codeVerifier: verifier,
  };
}
