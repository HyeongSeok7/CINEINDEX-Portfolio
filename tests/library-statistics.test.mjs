import test from "node:test";
import assert from "node:assert/strict";
import { statisticsMonthWindow, recordMovieTitle } from "../lib/library-statistics.ts";
import { koreaToday } from "../lib/library-utils.ts";

test("statistics cross year and leap boundaries using the Korean calendar day", () => {
  assert.equal(koreaToday(new Date("2025-12-31T15:00:00Z")), "2026-01-01");
  assert.deepEqual(statisticsMonthWindow("2026-01-01"), { firstMonth: "2025-08-01", currentMonth: "2026-01-01", nextMonth: "2026-02-01" });
  assert.deepEqual(statisticsMonthWindow("2024-02-29"), { firstMonth: "2023-09-01", currentMonth: "2024-02-01", nextMonth: "2024-03-01" });
  for (const date of ["2026-02-29", "2026-13-01", "2026-01-00", "not a date"]) assert.throws(() => statisticsMonthWindow(date));
});

test("missing titles stay recognizable without inventing film information", () => {
  assert.equal(recordMovieTitle("kobis-20255033", "kobis-20255033"), "KOBIS 영화 20255033");
  assert.equal(recordMovieTitle("tmdb-278", "tmdb-278"), "영화 278");
  assert.equal(recordMovieTitle("tmdb-278", "쇼생크 탈출"), "쇼생크 탈출");
});
