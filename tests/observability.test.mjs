import test from "node:test";
import assert from "node:assert/strict";
import { aggregateMetrics, observeUpstream, syncFailureLabel, tmdbMetricEndpoint, UpstreamResponseError } from "../lib/observability.ts";

test("metric collection cannot change successful provider responses or replace original errors", async () => {
  const payload = { title: "영화" };
  assert.equal(await observeUpstream("tmdb", "detail", async () => payload, () => { throw new Error("metrics database offline"); }), payload);
  const original = new Error("upstream down");
  await assert.rejects(observeUpstream("kobis", "box-office", async () => { throw original; }, () => { throw new Error("metrics offline"); }), error => error === original);
});

test("metrics contain only safe aggregated labels and distinguish timeout, HTTP and malformed responses", async () => {
  const collected = [];
  for (const error of [new DOMException("aborted", "TimeoutError"), new UpstreamResponseError("http_error", 429), new UpstreamResponseError("invalid_response")]) {
    await assert.rejects(observeUpstream("tmdb", "unsafe?api_key=secret", async () => { throw error; }, metric => collected.push(metric)));
  }
  assert.deepEqual(collected.map(row => row.outcome), ["timeout", "http_error", "invalid_response"]);
  assert.ok(collected.every(row => row.endpoint === "other"));
  assert.equal(JSON.stringify(collected).includes("secret"), false);
  assert.equal(tmdbMetricEndpoint("/movie/278/watch/providers"), "watch");
  assert.equal(tmdbMetricEndpoint("/movie/278/videos"), "videos");
  const aggregate = aggregateMetrics([collected[0], collected[0]]);
  assert.equal(aggregate[0].requestCount, 2);
  assert.equal(collected[0].requestCount, 1);
  assert.equal(syncFailureLabel("request https://host?key=secret").includes("secret"), false);
  assert.match(syncFailureLabel("UPSTREAM_HTTP_401"), /인증/);
});
