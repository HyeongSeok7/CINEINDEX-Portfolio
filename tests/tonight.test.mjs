import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWatchServices, parseTonightFilters } from "../lib/tonight.ts";

test("legacy movie-night parser retains the original selected conditions and default runtime", () => {
  const parsed = parseTonightFilters({ genre: "53", provider: "8", maxRuntime: "120", period: "recent", access: "flatrate", page: "2" });
  assert.equal(parsed.error, null);
  assert.deepEqual(parsed.filters, { genre: "53", provider: "8", maxRuntime: "120", period: "recent", access: "flatrate", page: 2 });
  assert.equal(parseTonightFilters({}).filters.maxRuntime, "120");
});

test("invalid or repeated tonight filters cannot silently remove a requested constraint", () => {
  for (const input of [{ genre: "53|28" }, { provider: "8&watch_region=US" }, { provider: "0" }, { maxRuntime: "0" }, { period: "future" }, { access: "invented" }, { page: "51" }, { page: ["1", "2"] }, { genre: ["18", "53"] }]) assert.ok(parseTonightFilters(input).error);
  assert.equal(parseTonightFilters({}).error, null);
});

test("watch service catalog deduplicates IDs and rejects malformed entries", () => {
  assert.deepEqual(normalizeWatchServices({ results: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }, { provider_id: 8, provider_name: "duplicate" }, { provider_id: 0, provider_name: "bad" }, { provider_id: 97, provider_name: " Watcha ", display_priority: 2 }] }), [{ id: "8", name: "Netflix" }, { id: "97", name: "Watcha" }]);
  assert.throws(() => normalizeWatchServices({ results: null }));
});
