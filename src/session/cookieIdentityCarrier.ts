import { createApiClient } from "@canop/ui";
import type { PortalIdentityOptions, PortalRequest } from "./portalSessionTypes";

export function cookieIdentityCarrier({
  basePath,
  refreshPath,
}: PortalIdentityOptions): PortalRequest {
  return createApiClient({ basePath, withRefresh: true, refreshPath }).request;
}
