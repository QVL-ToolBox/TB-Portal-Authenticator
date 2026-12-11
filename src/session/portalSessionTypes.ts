import type { Me } from "../api/authApi";
import type { ApiRequest } from "../api/apiRequest";

export const DEFAULT_PORTAL_API_ROOT = "/api";

export type PortalRequest = ApiRequest;

export interface PortalLoginOptions {
  authPortalUrl: string;
  cookieName: string;
  cookieDomain?: string;
}

export type PortalLoginLauncher = (options: PortalLoginOptions) => void;

export interface PortalIdentityOptions {
  basePath: string;
  refreshPath: string;
}

export type PortalIdentityCarrier = (options: PortalIdentityOptions) => PortalRequest;

export interface PortalSessionRedirectConfig {
  cookieName?: string;
  cookieDomain?: string;
}

export interface PortalSessionConfig {
  authPortalUrl: string;
  apiRoot?: string;
  redirect?: PortalSessionRedirectConfig;
  launchLogin?: PortalLoginLauncher;
  identityCarrier?: PortalIdentityCarrier;
}

export interface PortalSession {
  request: PortalRequest;
  me: (signal?: AbortSignal) => Promise<Me>;
  logout: () => Promise<void>;
  redirectToLogin: () => void;
  cguUrl: (legalNoticeAnchor?: string) => string;
}
