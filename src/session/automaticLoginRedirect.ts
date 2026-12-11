import type { PortalSession } from "./portalSessionTypes";

const automaticLoginRedirects = new WeakMap<PortalSession["me"], () => void>();

export function registerAutomaticLoginRedirect(session: PortalSession, redirect: () => void): void {
  automaticLoginRedirects.set(session.me, redirect);
}

export function automaticLoginRedirectOf(session: PortalSession): () => void {
  return automaticLoginRedirects.get(session.me) ?? session.redirectToLogin;
}
