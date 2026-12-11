import { vi } from "vitest";
import type { Me } from "../index";
import { jsonResponse } from "./authPortalTestKit";

export const AUTH_PORTAL_URL = "https://auth.example.test";
export const LOGIN_TARGET = `${AUTH_PORTAL_URL}/login?redirect=1`;

export const PORTAL_USER: Me = {
  user_id: "u-drive",
  name: "Dora Drive",
  email: "dora@example.test",
  roles: ["drive"],
  whitelist_only: false,
  created_at: "2026-01-01T00:00:00Z",
};

export type Reply = { status: number; body?: unknown } | "network-error" | "pending";
export type Routes = Record<string, Reply | Reply[]>;

export const apiError = (status: number, error: string): Reply => ({
  status,
  body: { error, message: `${error} message` },
});

export const SIGNED_IN: Routes = {
  "GET /api/auth/me": { status: 200, body: PORTAL_USER },
  "POST /api/auth/logout": { status: 204 },
  "POST /api/auth/refresh": apiError(401, "unauthorized"),
};

export const SESSION_EXPIRED: Routes = {
  ...SIGNED_IN,
  "GET /api/auth/me": apiError(401, "unauthorized"),
};

export interface Backend {
  requests: string[];
  inits: RequestInit[];
}

function replyTo(reply: Reply): Promise<Response> {
  if (reply === "network-error") return Promise.reject(new TypeError("Failed to fetch"));
  if (reply === "pending") return new Promise<Response>(() => undefined);
  return Promise.resolve(jsonResponse(reply.status, reply.body));
}

function nextReply(route: Reply | Reply[] | undefined, callIndex: number): Reply {
  if (route === undefined) return apiError(404, "not_found");
  if (!Array.isArray(route)) return route;
  return route[Math.min(callIndex, route.length - 1)];
}

export function stubBackend(routes: Routes): Backend {
  const requests: string[] = [];
  const inits: RequestInit[] = [];
  const callCounts = new Map<string, number>();
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const method = (init?.method ?? "GET").toUpperCase();
      const url = new URL(String(input), window.location.origin);
      const key = `${method} ${url.pathname}`;
      const callIndex = callCounts.get(key) ?? 0;
      callCounts.set(key, callIndex + 1);
      requests.push(key);
      inits.push(init ?? {});
      return replyTo(nextReply(routes[key], callIndex));
    }),
  );
  return { requests, inits };
}

export function backForwardRestore(persisted: boolean): void {
  const event = new Event("pageshow");
  Object.defineProperty(event, "persisted", { value: persisted });
  window.dispatchEvent(event);
}

export function settle(ms = 50): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
}
