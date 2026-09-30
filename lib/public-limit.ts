import { headers } from "next/headers";
import { withinWriteLimit } from "./data";
import { publicClientBucket } from "./client-ip";

export async function withinPublicLimit(action: string, clientMax: number, globalMax: number): Promise<boolean> {
  const bucket = publicClientBucket(await headers(), process.env.BETTER_AUTH_SECRET, process.env.NODE_ENV === "development");
  // A missing or malformed trusted header in production is a proxy configuration
  // failure; do not collapse visitors into one small shared quota.
  if (!bucket) return false;
  if (!await withinWriteLimit(bucket, `public-${action}`, clientMax)) return false;
  return withinWriteLimit("global-upstream", `public-${action}`, globalMax);
}
