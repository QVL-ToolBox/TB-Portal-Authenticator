import { describe, expect, it } from "vitest";
import { createMobileSessionStore } from "./mobileSessionStore";
import type { SecureStore } from "./mobileTypes";

function memoryStore(): SecureStore & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    get: async (key) => entries.get(key) ?? null,
    set: async (key, value) => {
      entries.set(key, value);
    },
    remove: async (key) => {
      entries.delete(key);
    },
  };
}

describe("stockage de la session mobile", () => {
  it("ne rend rien tant que rien n'est enregistré", async () => {
    const store = createMobileSessionStore(memoryStore(), "example-android");

    await expect(store.readRefreshToken()).resolves.toBeNull();
    await expect(store.readDeviceSecret()).resolves.toBeNull();
  });

  it("relit le refresh token et le secret d'appareil depuis le SecureStore", async () => {
    const secureStore = memoryStore();
    await createMobileSessionStore(secureStore, "example-android").saveRefreshToken("refresh-1");
    await createMobileSessionStore(secureStore, "example-android").saveDeviceSecret("secret-1");

    const reopened = createMobileSessionStore(secureStore, "example-android");

    await expect(reopened.readRefreshToken()).resolves.toBe("refresh-1");
    await expect(reopened.readDeviceSecret()).resolves.toBe("secret-1");
    expect([...secureStore.entries.values()].sort()).toEqual(["refresh-1", "secret-1"]);
  });

  it("remplace le refresh token précédent", async () => {
    const store = createMobileSessionStore(memoryStore(), "example-android");

    await store.saveRefreshToken("refresh-1");
    await store.saveRefreshToken("refresh-2");

    await expect(store.readRefreshToken()).resolves.toBe("refresh-2");
  });

  it("oublie le refresh token en gardant le secret d'appareil", async () => {
    const secureStore = memoryStore();
    const store = createMobileSessionStore(secureStore, "example-android");
    await store.saveRefreshToken("refresh-1");
    await store.saveDeviceSecret("secret-1");

    await store.forgetRefreshToken();

    await expect(store.readRefreshToken()).resolves.toBeNull();
    await expect(store.readDeviceSecret()).resolves.toBe("secret-1");
    expect([...secureStore.entries.values()]).toEqual(["secret-1"]);
  });

  it("utilise des clés distinctes pour le refresh token et le secret d'appareil", async () => {
    const secureStore = memoryStore();
    const store = createMobileSessionStore(secureStore, "example-android");

    await store.saveRefreshToken("refresh-1");
    await store.saveDeviceSecret("secret-1");

    expect(secureStore.entries.size).toBe(2);
  });
});
