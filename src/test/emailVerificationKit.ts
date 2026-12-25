import { screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";
import { enterText, setupUser, STRONG_PASSWORD } from "./authPortalTestKit";

export const EMAIL = "nouveau@example.test";
export const REGISTER = "POST /api/auth/register";
export const LOGIN = "POST /api/auth/login";
export const VERIFY = "POST /api/auth/verify-email";
export const RESEND = "POST /api/auth/verify-email/resend";
export const SENT_FR =
  "Si un compte est à activer avec cet email, un nouveau lien vient d'être envoyé.";

export function holdRequests(path: string) {
  const answer = globalThis.fetch;
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await answer(input, init);
    if (String(input) === path) await gate;
    return response;
  });
  return () => release();
}

export function recordUrls() {
  const urls: string[] = [window.location.href];
  for (const method of ["pushState", "replaceState"] as const) {
    const original = window.history[method].bind(window.history);
    vi.spyOn(window.history, method).mockImplementation((state, title, url) => {
      original(state, title, url);
      urls.push(`${window.location.href} ${JSON.stringify(url ?? "")}`);
    });
  }
  return urls;
}

export async function expectFocusOnScreen(title: string) {
  const heading = await screen.findByRole("heading", { name: title });
  await waitFor(() => {
    const focused = document.activeElement as HTMLElement;
    expect([document.body, document.documentElement]).not.toContain(focused);
    expect(focused).toHaveAccessibleName(heading.textContent ?? title);
  });
}

export async function register(submit: RegExp = /créer le compte/i) {
  const user = setupUser();
  await enterText(user, await screen.findByLabelText(/^(nom|name)/i), "Camille");
  await enterText(user, screen.getByLabelText(/^e-?mail/i), EMAIL);
  await enterText(
    user,
    screen.getByLabelText(/^(mot de passe|password)(?!.*confirm)/i, { selector: "input" }),
    STRONG_PASSWORD,
  );
  await enterText(user, screen.getByLabelText(/confirm/i, { selector: "input" }), STRONG_PASSWORD);
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: submit }));
  return user;
}

export async function signIn(submit: RegExp = /se connecter/i) {
  const user = setupUser();
  await enterText(user, await screen.findByLabelText(/^e-?mail/i), EMAIL);
  await enterText(
    user,
    screen.getByLabelText(/^(mot de passe|password)(?!.*confirm)/i, { selector: "input" }),
    STRONG_PASSWORD,
  );
  await user.click(screen.getByRole("button", { name: submit }));
  return user;
}
