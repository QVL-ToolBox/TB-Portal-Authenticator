import { CanopApiError, type CanopTranslateVars } from "@canop/ui";
import { retryAfterMinutes } from "./retryAfterMinutes";

const BAD_REQUEST_STATUS = 400;
const TOO_MANY_REQUESTS_STATUS = 429;

export interface EmailVerificationFailure {
  messageKey: string;
  vars?: CanopTranslateVars;
}

export function isLinkRejected(err: unknown): boolean {
  return err instanceof CanopApiError && err.status === BAD_REQUEST_STATUS;
}

export function emailVerificationFailure(
  err: unknown,
  fallbackKey: string,
): EmailVerificationFailure {
  if (!(err instanceof CanopApiError) || err.status !== TOO_MANY_REQUESTS_STATUS) {
    return { messageKey: fallbackKey };
  }
  if (err.retryAfterSeconds === undefined) return { messageKey: "auth.verify.tooManyRequests" };
  return {
    messageKey: "auth.verify.tooManyRequestsFor",
    vars: { minutes: retryAfterMinutes(err.retryAfterSeconds) },
  };
}
