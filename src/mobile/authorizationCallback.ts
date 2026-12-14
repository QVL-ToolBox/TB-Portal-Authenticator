import { constantTimeEquals } from "./constantTimeEquals";
import {
  AUTHORIZATION_ERROR_CODES,
  clientError,
  type AuthorizationErrorCode,
  type MobileClientErrorCode,
} from "./MobileAuthError";
import { parseQuery, singleParam } from "./queryString";

function isAuthorizationErrorCode(value: string | undefined): value is AuthorizationErrorCode {
  return AUTHORIZATION_ERROR_CODES.some((code) => code === value);
}

function authorizationErrorCode(error: string | undefined): MobileClientErrorCode {
  return isAuthorizationErrorCode(error) ? error : "invalid_callback";
}

interface SplitCallback {
  base: string;
  query: string | undefined;
}

function splitCallback(callbackUrl: string): SplitCallback {
  const [withoutFragment] = callbackUrl.split("#", 1);
  const queryStart = withoutFragment.indexOf("?");
  return queryStart === -1
    ? { base: withoutFragment, query: undefined }
    : { base: withoutFragment.slice(0, queryStart), query: withoutFragment.slice(queryStart + 1) };
}

export function readAuthorizationCode(
  callbackUrl: unknown,
  redirectUri: string,
  expectedState: string,
): string {
  if (typeof callbackUrl !== "string") {
    throw clientError("invalid_callback", "Le navigateur n'a pas rendu d'URL de retour");
  }
  const { base, query } = splitCallback(callbackUrl);
  if (base !== redirectUri || query === undefined) {
    throw clientError("redirect_mismatch", "URL de retour différente de redirectUri suivie de ?");
  }
  const params = parseQuery(query);
  if (params === undefined) {
    throw clientError("invalid_callback", "Paramètres de l'URL de retour illisibles");
  }
  const state = singleParam(params, "state");
  if (state === undefined || !constantTimeEquals(state, expectedState)) {
    throw clientError("state_mismatch", "state de l'URL de retour différent de celui envoyé");
  }
  if (params.has("error")) {
    throw clientError(
      authorizationErrorCode(singleParam(params, "error")),
      "Autorisation refusée par l'API",
    );
  }
  const code = singleParam(params, "code");
  if (code === undefined) {
    throw clientError("invalid_callback", "URL de retour sans code d'autorisation");
  }
  return code;
}
