import { clientError } from "./MobileAuthError";
import type { SecureStore } from "./mobileTypes";

interface MobileSessionStore {
  readRefreshToken(): Promise<string | null>;
  saveRefreshToken(refreshToken: string): Promise<void>;
  forgetRefreshToken(): Promise<void>;
  readDeviceSecret(): Promise<string | null>;
  saveDeviceSecret(deviceSecret: string): Promise<void>;
  forgetDevice(): Promise<void>;
}

function storeKey(clientId: string, entry: string): string {
  return `canop.auth.${clientId}.${entry}`;
}

async function guarded<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch {
    throw clientError("storage_error", "Le stockage sécurisé a échoué");
  }
}

function isRejected(result: PromiseSettledResult<void>): result is PromiseRejectedResult {
  return result.status === "rejected";
}

export function createMobileSessionStore(store: SecureStore, clientId: string): MobileSessionStore {
  const refreshTokenKey = storeKey(clientId, "refreshToken");
  const deviceSecretKey = storeKey(clientId, "deviceSecret");
  async function removeDeviceEntries(): Promise<void> {
    const removals = [refreshTokenKey, deviceSecretKey].map((key) =>
      guarded(() => store.remove(key)),
    );
    const failure = (await Promise.allSettled(removals)).find(isRejected);
    if (failure !== undefined) throw failure.reason;
  }
  return {
    readRefreshToken: () => guarded(() => store.get(refreshTokenKey)),
    saveRefreshToken: (refreshToken) => guarded(() => store.set(refreshTokenKey, refreshToken)),
    forgetRefreshToken: () => guarded(() => store.remove(refreshTokenKey)),
    readDeviceSecret: () => guarded(() => store.get(deviceSecretKey)),
    saveDeviceSecret: (deviceSecret) => guarded(() => store.set(deviceSecretKey, deviceSecret)),
    forgetDevice: removeDeviceEntries,
  };
}
