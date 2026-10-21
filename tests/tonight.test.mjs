import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWatchServices, parseTonightFilters, tonightDiscoverParams, tonightHref } from "../lib/tonight.ts";

test("tonight filters combine Korea, provider, access, genre, known runtime and release bounds", () => {
  const parsed = parseTonightFilters({ genre: "53", provider: "8", maxRuntime: "120", period: "recent", access: "flatrate", page: "2" });
  assert.equal(parsed.error, null);
  const params = tonightDiscoverParams(parsed.filters, "2026-10-21");
  assert.equal(params.watch_region, "KR");
  assert.equal(params.with_watch_providers, "8");
  assert.equal(params.with_watch_monetization_types, "flatrate");
  assert.equal(params.with_genres, "53");
  assert.equal(params["with_runtime.gte"], "1");
  assert.equal(params["with_runtime.lte"], "120");
  assert.equal(params["primary_release_date.gte"], "2022-01-01");
  assert.equal(params["primary_release_date.lte"], "2026-10-21");
  assert.equal(params.page, "2");
  const href = tonightHref(parsed.filters, 3);
  assert.ok(href.includes("provider=8") && href.includes("page=3") && href.endsWith("#tonight-results"));
  const free = tonightDiscoverParams({ ...parsed.filters, access: "free", period: "classic" }, "2026-10-21");
  assert.equal(free.with_watch_monetization_types, "free|ads");
  assert.equal(free["primary_release_date.lte"], "2009-12-31");
});

test("invalid or repeated tonight filters cannot silently remove a requested constraint", () => {
  for (const input of [{ genre: "53|28" }, { provider: "8&watch_region=US" }, { provider: "0" }, { maxRuntime: "0" }, { period: "future" }, { access: "invented" }, { page: "51" }, { page: ["1", "2"] }, { genre: ["18", "53"] }]) assert.ok(parseTonightFilters(input).error);
  assert.equal(parseTonightFilters({}).error, null);
});

test("watch service catalog deduplicates IDs and rejects malformed entries", () => {
  assert.deepEqual(normalizeWatchServices({ results: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }, { provider_id: 8, provider_name: "duplicate" }, { provider_id: 0, provider_name: "bad" }, { provider_id: 97, provider_name: " Watcha ", display_priority: 2 }] }), [{ id: "8", name: "Netflix" }, { id: "97", name: "Watcha" }]);
  assert.throws(() => normalizeWatchServices({ results: null }));
});
