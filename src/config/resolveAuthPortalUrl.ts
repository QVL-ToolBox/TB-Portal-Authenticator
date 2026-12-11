import { parseTrustedOrigin } from "../redirect/trustedOrigins";
import { invalidAuthPortalConfig } from "./AuthPortalConfigError";

export function resolveAuthPortalUrl(authPortalUrl: string): string {
  const origin = parseTrustedOrigin(authPortalUrl);
  if (origin === null) {
    invalidAuthPortalConfig(
      `authPortalUrl doit etre une origine http(s), sans identifiants ni chemin : "${authPortalUrl}"`,
    );
  }
  return origin;
}
