import test from "node:test";
import assert from "node:assert/strict";
import { availabilityMatchesViewingFilters, hasViewingFilters, parseViewingFilters, releaseMatchesViewingFilters, runtimeMatchesViewingFilters, viewingDiscoverParams } from "../lib/viewing-filters.ts";
import { legacyTonightSearchHref } from "../lib/tonight.ts";

test("unified search has no implicit runtime or release limit until viewing conditions are selected", () => {
  assert.deepEqual(parseViewingFilters({}).values, { provider: "", maxRuntime: "", period: "", access: "" });
  assert.equal(hasViewingFilters(parseViewingFilters({ provider: "all", maxRuntime: "all" }).values), false);
  assert.deepEqual(viewingDiscoverParams({}, "2026-10-22"), {});
  assert.equal(releaseMatchesViewingFilters(undefined, {}, "2026-10-22"), true);
});

test("viewing conditions send Korean provider, access and known-runtime bounds together", () => {
  const { values, error } = parseViewingFilters({ provider: "8", access: "free", period: "recent", maxRuntime: "120" });
  assert.equal(error, null);
  assert.deepEqual(viewingDiscoverParams(values, "2026-10-22"), {
    include_video: "false", "primary_release_date.lte": "2026-10-22", "primary_release_date.gte": "2022-01-01",
    "with_runtime.gte": "1", "with_runtime.lte": "120", watch_region: "KR", with_watch_providers: "8", with_watch_monetization_types: "free|ads",
  });
});

test("malformed or repeated viewing conditions never silently become an unrestricted search", () => {
  for (const query of [{ provider: "0" }, { provider: "8|9" }, { provider: ["8", "9"] }, { maxRuntime: "0" }, { period: "future" }, { access: "all|flatrate" }]) assert.ok(parseViewingFilters(query).error);
});

test("title filtering rejects unknown runtimes, unknown dates, future releases and out-of-period films", () => {
  for (const runtime of [0, undefined, -1, 121, 2.5]) assert.equal(runtimeMatchesViewingFilters(runtime, "120"), false);
  assert.equal(runtimeMatchesViewingFilters(120, "120"), true);
  assert.equal(runtimeMatchesViewingFilters(undefined, ""), true);
  for (const date of [undefined, "2027-01-01", "2021-12-31"]) assert.equal(releaseMatchesViewingFilters(date, { period: "recent" }, "2026-10-22"), false);
  assert.equal(releaseMatchesViewingFilters("2022-01-01", { period: "recent" }, "2026-10-22"), true);
  assert.equal(releaseMatchesViewingFilters("2009-12-31", { period: "classic" }, "2026-10-22"), true);
  assert.equal(releaseMatchesViewingFilters("2010-01-01", { period: "classic" }, "2026-10-22"), false);
});

test("a rental on one service is not presented as a subscription on that same service", () => {
  const data = { href: null, groups: [
    { kind: "flatrate", providers: [{ id: 9 }] }, { kind: "rent", providers: [{ id: 8 }] }, { kind: "ads", providers: [{ id: 10 }] },
  ] };
  assert.equal(availabilityMatchesViewingFilters(data, { provider: "8", access: "flatrate" }), false);
  assert.equal(availabilityMatchesViewingFilters(data, { provider: "8", access: "rent" }), true);
  assert.equal(availabilityMatchesViewingFilters(data, { provider: "8" }), true);
  assert.equal(availabilityMatchesViewingFilters(data, { access: "free" }), true);
  assert.equal(availabilityMatchesViewingFilters({ groups: [], href: null }, { provider: "8" }), false);
});

test("old movie-night URLs preserve genre, runtime, provider, access and pagination in unified search", () => {
  const url = new URL(legacyTonightSearchHref({ find: "1", genre: "53", provider: "8", period: "recent", access: "flatrate", page: "2" }), "https://example.invalid");
  assert.equal(url.pathname, "/search");
  assert.deepEqual(Object.fromEntries(url.searchParams), { advanced: "1", genre: "스릴러", provider: "8", period: "recent", access: "flatrate", maxRuntime: "120", page: "2" });
  assert.equal(new URL(legacyTonightSearchHref({}), url).searchParams.has("maxRuntime"), false);
  assert.equal(new URL(legacyTonightSearchHref({ provider: ["8", "9"] }), url).searchParams.get("invalid"), "1");
});
