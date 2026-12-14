import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileAuthError } from "./MobileAuthError";
import type { PkceCrypto } from "./mobileTypes";
import {
  createPkcePair,
  createState,
  PKCE_CHALLENGE_METHOD,
  s256Challenge,
  webCryptoPkce,
} from "./pkce";

const RFC7636_VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const RFC7636_CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const BASE64URL_43 = /^[A-Za-z0-9_-]{43}$/;

async function sha256WithWebCrypto(text: string): Promise<Uint8Array> {
  return new Uint8Array(
    await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
  );
}

function cryptoReturning(randomLength: number, digestLength = 32): PkceCrypto {
  return {
    randomBytes: () => new Uint8Array(randomLength).fill(0xfb),
    sha256: async () => new Uint8Array(digestLength).fill(0xfb),
  };
}

function recordingCrypto(): PkceCrypto & { requestedLengths: number[] } {
  const requestedLengths: number[] = [];
  return {
    requestedLengths,
    randomBytes: (length) => {
      requestedLengths.push(length);
      return globalThis.crypto.getRandomValues(new Uint8Array(length));
    },
    sha256: sha256WithWebCrypto,
  };
}

async function expectMobileAuthError(action: () => unknown): Promise<void> {
  await expect(Promise.resolve().then(action)).rejects.toBeInstanceOf(MobileAuthError);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("challenge S256", () => {
  it("rend le défi du vecteur RFC 7636 annexe B avec un sha256 injecté", async () => {
    await expect(s256Challenge(RFC7636_VERIFIER, recordingCrypto())).resolves.toBe(
      RFC7636_CHALLENGE,
    );
  });

  it("rend le défi du vecteur RFC 7636 annexe B avec la WebCrypto par défaut", async () => {
    await expect(s256Challenge(RFC7636_VERIFIER, webCryptoPkce())).resolves.toBe(RFC7636_CHALLENGE);
  });

  it("annonce la seule méthode S256", () => {
    expect(PKCE_CHALLENGE_METHOD).toBe("S256");
  });

  it("refuse une empreinte sha256 qui ne fait pas 32 octets", async () => {
    await expectMobileAuthError(() => s256Challenge(RFC7636_VERIFIER, cryptoReturning(32, 31)));
    await expectMobileAuthError(() => s256Challenge(RFC7636_VERIFIER, cryptoReturning(32, 33)));
  });
});

describe("vérificateur et state", () => {
  it("tire 32 octets pour le vérificateur et 32 pour le state", async () => {
    const crypto = recordingCrypto();

    await createPkcePair(crypto);
    createState(crypto);

    expect(crypto.requestedLengths).toEqual([32, 32]);
  });

  it("rend un vérificateur de 43 caractères base64url dont le défi est son S256", async () => {
    const crypto = recordingCrypto();

    const { verifier, challenge } = await createPkcePair(crypto);

    expect(verifier).toMatch(BASE64URL_43);
    expect(challenge).toMatch(BASE64URL_43);
    await expect(s256Challenge(verifier, crypto)).resolves.toBe(challenge);
  });

  it("rend un state de 43 caractères base64url", () => {
    expect(createState(recordingCrypto())).toMatch(BASE64URL_43);
  });

  it("encode en base64url des octets qui donneraient + et / en base64", async () => {
    const { verifier } = await createPkcePair({
      ...cryptoReturning(32),
      sha256: sha256WithWebCrypto,
    });

    expect(verifier).toMatch(BASE64URL_43);
    expect(createState(cryptoReturning(32))).toMatch(BASE64URL_43);
  });

  it("tire des valeurs différentes à chaque appel avec la WebCrypto par défaut", async () => {
    const crypto = webCryptoPkce();

    const first = await createPkcePair(crypto);
    const second = await createPkcePair(crypto);

    expect(first.verifier).not.toBe(second.verifier);
    expect(createState(crypto)).not.toBe(createState(crypto));
  });

  it.each([0, 16, 31, 33, 64])("refuse un tirage aléatoire de %i octets", async (length) => {
    const crypto = { ...cryptoReturning(length), sha256: sha256WithWebCrypto };

    await expectMobileAuthError(() => createPkcePair(crypto));
    await expectMobileAuthError(() => createState(crypto));
  });
});

describe("WebCrypto absente", () => {
  it.each([
    ["absente", undefined],
    ["sans getRandomValues", { subtle: globalThis.crypto.subtle }],
    ["sans subtle", { getRandomValues: () => new Uint8Array(32) }],
  ])("lève MobileAuthError quand globalThis.crypto est %s", async (_label, value) => {
    vi.stubGlobal("crypto", value);

    await expectMobileAuthError(() => createPkcePair(webCryptoPkce()));
  });
});
