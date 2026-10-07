import test from "node:test";
import assert from "node:assert/strict";
import { koreanMovieAge, normalizeKoreanCertification } from "../lib/movie-certification.ts";
import { loadVisibleMovieAges } from "../lib/ranking-presentation.ts";

const movie = (id, age = null) => ({ id, age, title: id, source: id.startsWith("tmdb-") ? "tmdb" : "kobis" });

test("only known Korean certifications are displayed, without borrowing foreign ratings", () => {
  assert.equal(koreanMovieAge({ results: [{ iso_3166_1: "US", release_dates: [{ certification: "12" }] }] }), null);
  assert.equal(koreanMovieAge({ results: [{ iso_3166_1: "KR", release_dates: [{ certification: "R" }, { certification: "" }] }] }), null);
  assert.equal(koreanMovieAge(), null);
  for (const [source, age] of [[" all ", "전체 관람가"], ["G", "전체 관람가"], ["12+", "12세 이상"], ["15", "15세 이상"], ["18", "19세 이상"], ["19+", "19세 이상"]]) {
    assert.equal(normalizeKoreanCertification(source), age);
  }
  for (const unknown of [null, undefined, 12, "PG-13", "NR"]) assert.equal(normalizeKoreanCertification(unknown), null);
});

test("Korean theatrical certification takes priority, and latest theatrical re-release wins", () => {
  const releases = [
    { type: 4, certification: "19", release_date: "2026-01-01" },
    { type: 3, certification: "15", release_date: "2000-01-01" },
    { type: 2, certification: "12", release_date: "2025-01-01" },
    { type: 3, certification: "", release_date: "2026-01-01" },
  ];
  const original = structuredClone(releases);
  assert.equal(koreanMovieAge({ results: [{ iso_3166_1: "KR", release_dates: releases }] }), "12세 이상");
  assert.deepEqual(releases, original, "source release records must not be reordered");
  assert.equal(koreanMovieAge({ results: [{ iso_3166_1: "KR", release_dates: [{ type: 4, certification: "15" }] }] }), "15세 이상");
});

test("visible age enrichment deduplicates films and preserves known ages, rows and order after failures", async () => {
  const movies = [movie("tmdb-1"), movie("tmdb-2", "12세 이상"), movie("tmdb-1"), movie("kobis-20260001", "전체관람가"), movie("tmdb-3"), movie("tmdb-not-an-id")];
  const original = structuredClone(movies);
  const calls = [];
  const ages = await loadVisibleMovieAges(movies, async id => {
    calls.push(id);
    if (id === "tmdb-3") throw new Error("provider timeout");
    return "15세 이상";
  });
  assert.deepEqual(calls.sort(), ["tmdb-1", "tmdb-3"]);
  assert.equal(ages.get("tmdb-1"), "15세 이상");
  assert.equal(ages.get("tmdb-2"), "12세 이상");
  assert.equal(ages.get("kobis-20260001"), "전체관람가");
  assert.equal(ages.get("tmdb-3"), null);
  assert.deepEqual(movies, original);
  assert.deepEqual([...ages.keys()], [...new Set(movies.map(movie => movie.id))]);
});

test("metadata fan-out is bounded to six concurrent requests and thirty distinct films", async () => {
  let active = 0;
  let maximum = 0;
  let calls = 0;
  const movies = Array.from({ length: 100 }, (_, i) => movie(`tmdb-${i + 1}`));
  const ages = await loadVisibleMovieAges(movies, async () => {
    calls++;
    active++;
    maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return "전체 관람가";
  });
  assert.equal(calls, 30);
  assert.ok(maximum <= 6);
  assert.equal(ages.size, 100);
  assert.equal(ages.get("tmdb-31"), null);
});
