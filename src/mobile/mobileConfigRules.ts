const HTTPS_API_ROOT = /^https:\/\/[^\s/?#@\\]+(\/[^\s?#\\]*)?$/;
const LOOPBACK_API_ROOT = /^http:\/\/(127\.0\.0\.1|\[::1\])(:\d{1,5})?(\/[^\s?#\\]*)?$/;
const CLIENT_ID = /^[a-z0-9._-]{3,64}$/;
const HTTPS_REDIRECT_URI = /^https:\/\/[a-z0-9.-]+(?::(\d{1,5}))?\/.+$/;
const DEFAULT_HTTPS_PORT = 443;
const PRIVATE_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*\.[A-Za-z0-9+.-]*$/;
const REDIRECT_URI_FORBIDDEN_CHARACTERS = /[?#%\\\s*@;,'"]/;
const FIRST_PRINTABLE_CODE_POINT = 0x20;
const FIRST_CONTROL_AFTER_ASCII = 0x7f;
const LAST_C1_CONTROL = 0x9f;

function isControlCharacter(character: string): boolean {
  const codePoint = character.codePointAt(0) ?? 0;
  return (
    codePoint < FIRST_PRINTABLE_CODE_POINT ||
    (codePoint >= FIRST_CONTROL_AFTER_ASCII && codePoint <= LAST_C1_CONTROL)
  );
}

function hasControlCharacter(text: string): boolean {
  return [...text].some(isControlCharacter);
}

export function withoutTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

export function isApiRoot(value: string): boolean {
  return (
    !hasControlCharacter(value) && (HTTPS_API_ROOT.test(value) || LOOPBACK_API_ROOT.test(value))
  );
}

export function isClientId(value: string): boolean {
  return CLIENT_ID.test(value);
}

function isHttpsRedirectUri(value: string): boolean {
  const match = HTTPS_REDIRECT_URI.exec(value);
  if (match === null) return false;
  const [, port] = match;
  return port === undefined || Number(port) !== DEFAULT_HTTPS_PORT;
}

function isPrivateSchemeUri(value: string): boolean {
  const separator = value.indexOf(":");
  if (separator <= 0 || separator === value.length - 1) return false;
  return PRIVATE_SCHEME.test(value.slice(0, separator));
}

export function isRedirectUri(value: string): boolean {
  if (REDIRECT_URI_FORBIDDEN_CHARACTERS.test(value) || hasControlCharacter(value)) return false;
  return isHttpsRedirectUri(value) || isPrivateSchemeUri(value);
}
