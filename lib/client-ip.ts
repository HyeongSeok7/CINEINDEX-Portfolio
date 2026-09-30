import { createHmac } from "node:crypto";
import { isIP } from "node:net";

// Render's public web traffic passes through Cloudflare, which overwrites this
// header. X-Forwarded-For can contain a caller-supplied leftmost address.
export function trustedRenderClientIp(headers: Pick<Headers, "get">): string | null {
  const value = headers.get("cf-connecting-ip");
  if (!value || value !== value.trim() || value.includes(",") || !isIP(value)) return null;
  return value;
}

export function publicClientBucket(headers: Pick<Headers, "get">, pepper: string | undefined, development = false): string | null {
  const ip = trustedRenderClientIp(headers) ?? (development ? "127.0.0.1" : null);
  if (!ip) return null;
  if (!pepper || pepper.length < 32) throw new Error("RATE_LIMIT_PEPPER_NOT_CONFIGURED");
  return createHmac("sha256", pepper).update("cineindex-public-limit-v1\0").update(ip).digest("hex");
}
