import { describe, expect, it } from "vitest";
import { base64UrlEncode } from "./base64Url";

function referenceBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function bytesOfLength(length: number, seed: number): Uint8Array {
  return Uint8Array.from({ length }, (_, index) => (index * 97 + seed * 31 + 251) % 256);
}

describe("base64UrlEncode", () => {
  it("rend une chaîne vide pour zéro octet", () => {
    expect(base64UrlEncode(new Uint8Array())).toBe("");
  });

  it.each([
    [[0xfb], "-w"],
    [[0xff, 0xff], "__8"],
    [[0xfb, 0xff, 0xbf], "-_-_"],
    [[0x66, 0x6f, 0x6f, 0x62, 0x61, 0x72], "Zm9vYmFy"],
    [[0x66, 0x6f, 0x6f, 0x62, 0x61], "Zm9vYmE"],
    [[0x66, 0x6f, 0x6f, 0x62], "Zm9vYg"],
  ])("encode %j en %s, sans remplissage", (bytes, expected) => {
    expect(base64UrlEncode(Uint8Array.from(bytes))).toBe(expected);
  });

  it.each(Array.from({ length: 66 }, (_, length) => length))(
    "est identique à la référence base64url pour %i octets",
    (length) => {
      const bytes = bytesOfLength(length, length);

      expect(base64UrlEncode(bytes)).toBe(referenceBase64Url(bytes));
    },
  );

  it("encode chacune des 256 valeurs d'octet comme la référence", () => {
    const allBytes = Uint8Array.from({ length: 256 }, (_, value) => value);

    expect(base64UrlEncode(allBytes)).toBe(referenceBase64Url(allBytes));
  });

  it("ne produit que l'alphabet base64url, de longueur ceil(4n/3)", () => {
    for (let length = 1; length <= 48; length += 1) {
      const encoded = base64UrlEncode(globalThis.crypto.getRandomValues(new Uint8Array(length)));

      expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(encoded).toHaveLength(Math.ceil((4 * length) / 3));
    }
  });
});
