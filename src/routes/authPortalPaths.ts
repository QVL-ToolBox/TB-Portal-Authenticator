import { LEGAL_PATHS } from "@canop/ui";

export const AUTH_PORTAL_PATHS = {
  root: "/",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  pending: "/pending",
  legalInfo: "/informations-legales",
  cgu: LEGAL_PATHS.cgu,
  legalNotice: LEGAL_PATHS.notice,
  privacy: LEGAL_PATHS.privacy,
  cookies: LEGAL_PATHS.cookies,
  account: "/account",
  accountDeleted: "/account-deleted",
} as const;

export type AuthPortalPath = (typeof AUTH_PORTAL_PATHS)[keyof typeof AUTH_PORTAL_PATHS];
