import test from "node:test";
import assert from "node:assert/strict";
import { statisticsMonthWindow, recordMovieTitle, resolveStatisticsMovieTitles } from "../lib/library-statistics.ts";
import { koreaToday } from "../lib/library-utils.ts";

test("statistics cross year and leap boundaries using the Korean calendar day", () => {
  assert.equal(koreaToday(new Date("2025-12-31T15:00:00Z")), "2026-01-01");
  assert.deepEqual(statisticsMonthWindow("2026-01-01"), { firstMonth: "2025-08-01", currentMonth: "2026-01-01", nextMonth: "2026-02-01" });
  assert.deepEqual(statisticsMonthWindow("2024-02-29"), { firstMonth: "2023-09-01", currentMonth: "2024-02-01", nextMonth: "2024-03-01" });
  for (const date of ["2026-02-29", "2026-13-01", "2026-01-00", "not a date"]) assert.throws(() => statisticsMonthWindow(date));
});

test("missing titles stay recognizable without inventing film information", () => {
  assert.equal(recordMovieTitle("kobis-20255033", "kobis-20255033"), "제목 확인 필요 (영화 코드 20255033)");
  assert.equal(recordMovieTitle("tmdb-278", "tmdb-278"), "제목 확인 필요 (영화 코드 278)");
  assert.equal(recordMovieTitle("tmdb-278", "쇼생크 탈출"), "쇼생크 탈출");
});

test("KOBIS top-rated titles resolve by exact movie ID without changing ratings, ordering or input", async () => {
  const items = [{ movieId: "tmdb-155", title: "다크 나이트", rating: 10 }, { movieId: "kobis-20255033", title: "kobis-20255033", rating: 9 }];
  const before = structuredClone(items);
  const calls = [];
  const result = await resolveStatisticsMovieTitles(items, async id => { calls.push(id); return { id, title: "정확한 한국 영화 제목" }; });
  assert.deepEqual(calls, ["kobis-20255033"]);
  assert.deepEqual(result, [items[0], { movieId: "kobis-20255033", title: "정확한 한국 영화 제목", rating: 9 }]);
  assert.deepEqual(items, before);
});

test("already loaded library titles are reused and mismatched movie IDs never supply a title", async () => {
  const items = [{ movieId: "kobis-20255033", title: "KOBIS 영화 20255033", rating: 8 }];
  const known = new Map([["kobis-20255033", { id: "kobis-20255033", title: "화면에서 조회한 제목" }]]);
  const reused = await resolveStatisticsMovieTitles(items, async () => { throw new Error("Unnecessary request"); }, known);
  assert.equal(reused[0].title, "화면에서 조회한 제목");
  const wrong = await resolveStatisticsMovieTitles(items, async () => ({ id: "tmdb-155", title: "동명이작 제목" }));
  assert.equal(wrong[0].title, items[0].title);
});

test("title lookup failures preserve other entries and the member's rating instead of hiding statistics", async () => {
  const items = [{ movieId: "kobis-20255033", title: "kobis-20255033", rating: 10 }, { movieId: "kobis-20255034", title: "kobis-20255034", rating: 8 }];
  const result = await resolveStatisticsMovieTitles(items, async id => {
    if (id === "kobis-20255033") throw new Error("Provider unavailable");
    return { id, title: "정상 조회한 영화" };
  });
  assert.deepEqual(result.map(item => [item.movieId, item.rating]), items.map(item => [item.movieId, item.rating]));
  assert.equal(result[1].title, "정상 조회한 영화");
  assert.match(recordMovieTitle(result[0].movieId, result[0].title), /제목 확인 필요/);
});

test("statistics title enrichment deduplicates requests and is capped at five films and three concurrent lookups", async () => {
  let active = 0, maximum = 0;
  const calls = [];
  const items = Array.from({ length: 8 }, (_, index) => ({ movieId: `kobis-2025503${index}`, title: "", rating: 10 - index }));
  const result = await resolveStatisticsMovieTitles([items[0], ...items], async id => {
    calls.push(id); active++; maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 2)); active--;
    return { id, title: "조회한 영화 " + id };
  });
  assert.equal(calls.length, 5);
  assert.equal(maximum, 3);
  assert.equal(new Set(calls).size, 5);
  assert.equal(result.length, 9);
});
