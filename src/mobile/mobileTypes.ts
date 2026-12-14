export interface SecureStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export type BrowserLauncher = (url: string, redirectUri: string) => Promise<string>;

export interface PkceCrypto {
  randomBytes(length: number): Uint8Array;
  sha256(text: string): Promise<Uint8Array>;
}

export interface MobileSessionConfig {
  apiRoot: string;
  clientId: string;
  redirectUri: string;
  store: SecureStore;
  openBrowser: BrowserLauncher;
  fetch?: typeof fetch;
  crypto?: PkceCrypto;
}

export interface MobileSession {
  login(): Promise<void>;
  request<T>(path: string, init?: RequestInit): Promise<T>;
  logout(): Promise<void>;
  isLoggedIn(): Promise<boolean>;
  revokeDevice(deviceId: string): Promise<void>;
}

export interface AuthorizationGrant {
  code: string;
  codeVerifier: string;
}

export interface OAuthTokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  device_id: string;
  device_secret?: string;
}
