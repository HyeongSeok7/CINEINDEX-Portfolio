import test from "node:test";
import assert from "node:assert/strict";
import { publicClientBucket, trustedRenderClientIp } from "../lib/client-ip.ts";

const pepper = "local-test-pepper-with-at-least-32-characters";
const headers = (cf, xff) => new Headers({
  ...(cf ? { "cf-connecting-ip": cf } : {}),
  ...(xff ? { "x-forwarded-for": xff } : {}),
});

test("only Render's overwritten single-IP header identifies a public client", () => {
  assert.equal(trustedRenderClientIp(headers("203.0.113.4", "1.2.3.4, 203.0.113.4")), "203.0.113.4");
  assert.equal(trustedRenderClientIp(headers("2001:db8::1", "1.2.3.4")), "2001:db8::1");
  assert.equal(trustedRenderClientIp(headers(null, "1.2.3.4")), null);
  assert.equal(trustedRenderClientIp(headers("1.2.3.4, 5.6.7.8")), null);
  assert.equal(trustedRenderClientIp(headers("not-an-ip", "203.0.113.4")), null);
});

test("quota keys are stable keyed hashes and do not store the raw IP", () => {
  const a = publicClientBucket(headers("203.0.113.4"), pepper);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, publicClientBucket(headers("203.0.113.4", "9.9.9.9"), pepper));
  assert.notEqual(a, publicClientBucket(headers("203.0.113.5"), pepper));
  assert.notEqual(a, publicClientBucket(headers("203.0.113.4"), "another-secret-with-at-least-32-characters"));
  assert.equal(publicClientBucket(headers(null, "203.0.113.4"), pepper), null);
  assert.throws(() => publicClientBucket(headers("203.0.113.4"), "short"), /RATE_LIMIT_PEPPER/);
});
