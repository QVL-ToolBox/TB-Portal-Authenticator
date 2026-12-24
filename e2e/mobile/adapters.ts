import { createHash, randomBytes } from "node:crypto";
import type { PkceCrypto, SecureStore } from "../../dist/mobile/index.js";

export interface InspectableSecureStore extends SecureStore {
  read(key: string): string | undefined;
  keys(): string[];
}

export function createMemorySecureStore(): InspectableSecureStore {
  const entries = new Map<string, string>();
  return {
    get: async (key) => entries.get(key) ?? null,
    set: async (key, value) => {
      entries.set(key, value);
    },
    remove: async (key) => {
      entries.delete(key);
    },
    read: (key) => entries.get(key),
    keys: () => [...entries.keys()],
  };
}

export const nodePkceCrypto: PkceCrypto = {
  randomBytes: (length) => new Uint8Array(randomBytes(length)),
  sha256: async (text) => new Uint8Array(createHash("sha256").update(text, "utf8").digest()),
};

export function base64UrlSha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("base64url");
}
