import { createHmac } from "node:crypto";
import { isJsonObject } from "./guards.ts";
import { parseJson } from "./httpProbe.ts";

export function expiredCopyOf(accessToken: string, secret: string): string {
  const [header, payload] = accessToken.split(".");
  const claims = parseJson(Buffer.from(payload, "base64url").toString("utf8"));
  if (!isJsonObject(claims)) throw new Error("access token illisible");
  const now = Math.floor(Date.now() / 1000);
  const expired = { ...claims, iat: now - 7200, exp: now - 3600 };
  const signed = `${header}.${Buffer.from(JSON.stringify(expired)).toString("base64url")}`;
  return `${signed}.${createHmac("sha256", secret).update(signed).digest("base64url")}`;
}
