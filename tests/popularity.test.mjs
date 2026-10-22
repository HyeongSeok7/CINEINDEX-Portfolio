import test from "node:test";
import assert from "node:assert/strict";
import { byTmdbPopularity, loadPopularTitlePool, popularTitleWindow, popularityLabel } from "../lib/popularity.ts";

test("TMDB popularity, not rating, votes or release year, determines catalog order", () => {
  const rows = [
    { id: "classic", externalPopularity: 5, externalRating: 9.8, externalVotes: 800000, year: 1972 },
    { id: "current", externalPopularity: 200.451, externalRating: 5.2, externalVotes: 25, year: 2026 },
    { id: "middle", externalPopularity: 70, externalRating: 8.1, externalVotes: 5000, year: 2024 },
  ];
  assert.deepEqual(byTmdbPopularity(rows, row => row.externalPopularity).map(row => row.id), ["current", "middle", "classic"]);
  assert.deepEqual(rows.map(row => row.id), ["classic", "current", "middle"]);
});

test("missing, nonnumeric and invalid popularity never masquerade as a known popularity score", () => {
  const rows = [{ id: 1 }, { id: 2, popularity: NaN }, { id: 3, popularity: -1 }, { id: 4, popularity: Infinity }, { id: 5, popularity: "90" }, { id: 6, popularity: 0 }, { id: 7, popularity: 12 }, { id: 7, popularity: 12 }];
  assert.deepEqual(byTmdbPopularity(rows, row => row.popularity).map(row => row.id), [7, 6]);
  assert.equal(popularityLabel(0), "TMDB 인기 지수 0.00");
  assert.equal(popularityLabel(undefined), "TMDB 인기 지수 미확인");
});

test("a popular title on a later source page appears before less popular titles on earlier pages", async () => {
  const rows = Array.from({ length: 75 }, (_, i) => ({ id: i + 1, popularity: i + 1 }));
  const pool = await loadPopularTitlePool(async page => ({ results: rows.slice((page - 1) * 20, page * 20), total_pages: 4 }));
  const first = popularTitleWindow(1, pool.candidates.length, false);
  const next = popularTitleWindow(2, pool.candidates.length, false);
  assert.equal(pool.candidates[0].id, 75);
  assert.equal(pool.candidates[first.to - 1].popularity, 56);
  assert.equal(pool.candidates[next.offset].popularity, 55);
  assert.deepEqual(popularTitleWindow(2, 75, true), { page: 2, totalPages: 2, offset: 60, size: 60, from: 61, to: 75 });
  assert.equal(popularTitleWindow(999, 75, false).page, 4);
});

test("title candidate collection is bounded to fifty pages and six concurrent requests", async () => {
  let active = 0, maximum = 0;
  const calls = [];
  const pool = await loadPopularTitlePool(async page => {
    active++; maximum = Math.max(active, maximum); calls.push(page);
    await new Promise(resolve => setTimeout(resolve, 1)); active--;
    return { results: [{ id: page, popularity: page }], total_pages: 500 };
  });
  assert.equal(pool.sourcePages, 50);
  assert.equal(pool.totalSourcePages, 500);
  assert.equal(pool.candidates.length, 50);
  assert.equal(maximum, 6);
  assert.equal(new Set(calls).size, 50);
  assert.equal(Math.max(...calls), 50);
});

test("an incomplete or malformed title pool fails instead of claiming a globally sorted snapshot", async () => {
  await assert.rejects(loadPopularTitlePool(async page => {
    if (page === 2) throw new Error("UPSTREAM_FAILED");
    return { results: [{ id: 1, popularity: 8 }], total_pages: 2 };
  }), /UPSTREAM_FAILED/);
  await assert.rejects(loadPopularTitlePool(async () => ({ results: [{ id: 1 }], total_pages: 1 })), /POPULARITY_UNAVAILABLE/);
  await assert.rejects(loadPopularTitlePool(async () => ({ results: [], total_pages: "2" })), /INVALID_TITLE_SEARCH_PAGE/);
});
