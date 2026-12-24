import type { SecurityHeadersOption } from "./securityHeaders.js";

export type PortalServerOptions = {
  service: string;
  gatewayUrl: string;
  distDir: string;
  gatewayTimeoutMs?: number;
  securityHeaders?: SecurityHeadersOption;
};

export type PortalLegalOptions = {
  identity: unknown;
  enforce: boolean;
};

export type StartPortalServerOptions = PortalServerOptions & {
  port: number;
  host?: string;
  legal?: PortalLegalOptions;
};
