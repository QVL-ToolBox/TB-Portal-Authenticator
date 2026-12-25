const SECONDS_PER_MINUTE = 60;

export function retryAfterMinutes(retryAfterSeconds: number): number {
  return Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE));
}
