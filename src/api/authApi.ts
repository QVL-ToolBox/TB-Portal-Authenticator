import { createApiClient } from "@canop/ui";
import type { ApiRequest } from "./apiRequest";

export type AccountStatus = "active" | "pending_validation" | "disabled";

export interface AccountDevice {
  id: string;
  label: string;
  first_seen: string;
  last_seen: string;
  last_ip: string | null;
}

export interface Me {
  user_id: string;
  name: string;
  email: string;
  roles: string[];
  whitelist_only: boolean;
  devices?: AccountDevice[];
  created_at: string;
}

export interface AccountExport {
  exported_at: string;
  service: string;
  profile: {
    user_id: string;
    name: string;
    email: string;
    roles: string[];
    status: AccountStatus;
    whitelist_only: boolean;
    created_at: string;
    updated_at: string;
  };
  terms_acceptances: { version: string; accepted_at: string }[];
  devices: AccountDevice[];
  logins: { at: string; portals: string[] }[];
  other_services: string[];
}

export interface AccountErasure {
  erased_services: string[];
  uncovered_services: string[];
}

export interface RegistrationSetting {
  enabled: boolean;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  acceptedTermsVersion: string;
}

export interface AuthApi {
  login: (email: string, password: string, acceptedTermsVersion?: string) => Promise<unknown>;
  register: (payload: RegisterPayload) => Promise<unknown>;
  forgotPassword: (email: string) => Promise<unknown>;
  resetPassword: (token: string, newPassword: string) => Promise<unknown>;
  getRegistrationEnabled: () => Promise<RegistrationSetting>;
  getMe: (signal?: AbortSignal) => Promise<Me>;
  logout: () => Promise<unknown>;
  exportAccount: (password: string) => Promise<AccountExport>;
  deleteAccount: (password: string) => Promise<AccountErasure>;
}

function postJson(body: unknown): RequestInit {
  return { method: "POST", body: JSON.stringify(body) };
}

export function createAuthApi(basePath: string): AuthApi {
  return authApiFrom(createApiClient({ basePath }).request);
}

export function authApiFrom(request: ApiRequest): AuthApi {
  return {
    login: (email, password, acceptedTermsVersion) =>
      request<unknown>(
        "/login",
        postJson({ email, password, accepted_terms_version: acceptedTermsVersion }),
      ),
    register: ({ name, email, password, acceptedTermsVersion }) =>
      request<unknown>(
        "/register",
        postJson({ name, email, password, accepted_terms_version: acceptedTermsVersion }),
      ),
    forgotPassword: (email) => request<unknown>("/password/forgot", postJson({ email })),
    resetPassword: (token, newPassword) =>
      request<unknown>("/password/reset", postJson({ token, new_password: newPassword })),
    getRegistrationEnabled: () => request<RegistrationSetting>("/settings/registration"),
    getMe: (signal) => request<Me>("/me", { signal }),
    logout: () => request<unknown>("/logout", { method: "POST" }),
    exportAccount: (password) => request<AccountExport>("/me/export", postJson({ password })),
    deleteAccount: (password) => request<AccountErasure>("/me/delete", postJson({ password })),
  };
}
