import { base64UrlEncode } from "./base64Url";
import { clientError } from "./MobileAuthError";
import type { PkceCrypto } from "./mobileTypes";

export const PKCE_CHALLENGE_METHOD = "S256";

const RANDOM_BYTE_LENGTH = 32;
const SHA256_BYTE_LENGTH = 32;

export interface PkcePair {
  verifier: string;
  challenge: string;
}

interface WebCrypto {
  getRandomValues(array: Uint8Array): Uint8Array;
  subtle: { digest(algorithm: string, data: Uint8Array): Promise<ArrayBuffer> };
}

function isWebCrypto(candidate: unknown): candidate is WebCrypto {
  if (typeof candidate !== "object" || candidate === null) return false;
  const subtle: unknown = Reflect.get(candidate, "subtle");
  return (
    typeof Reflect.get(candidate, "getRandomValues") === "function" &&
    typeof subtle === "object" &&
    subtle !== null &&
    typeof Reflect.get(subtle, "digest") === "function"
  );
}

export function webCryptoPkce(): PkceCrypto {
  const webCrypto: unknown = Reflect.get(globalThis, "crypto");
  if (!isWebCrypto(webCrypto)) {
    throw clientError(
      "crypto_unavailable",
      "Aucune cryptographie WebCrypto (globalThis.crypto) : fournir l'adaptateur crypto",
    );
  }
  return {
    randomBytes: (length) => webCrypto.getRandomValues(new Uint8Array(length)),
    sha256: async (text) =>
      new Uint8Array(await webCrypto.subtle.digest("SHA-256", new TextEncoder().encode(text))),
  };
}

function assertByteLength(bytes: unknown, expected: number, source: string): Uint8Array {
  if (!(bytes instanceof Uint8Array) || bytes.length !== expected) {
    throw clientError(
      "invalid_crypto_output",
      `L'adaptateur crypto doit rendre ${expected} octets (Uint8Array) pour ${source}`,
    );
  }
  return bytes;
}

function randomToken(crypto: PkceCrypto): string {
  const bytes = crypto.randomBytes(RANDOM_BYTE_LENGTH);
  return base64UrlEncode(assertByteLength(bytes, RANDOM_BYTE_LENGTH, "randomBytes"));
}

export async function s256Challenge(verifier: string, crypto: PkceCrypto): Promise<string> {
  const digest = await crypto.sha256(verifier);
  return base64UrlEncode(assertByteLength(digest, SHA256_BYTE_LENGTH, "sha256"));
}

export async function createPkcePair(crypto: PkceCrypto): Promise<PkcePair> {
  const verifier = randomToken(crypto);
  return { verifier, challenge: await s256Challenge(verifier, crypto) };
}

export function createState(crypto: PkceCrypto): string {
  return randomToken(crypto);
}
