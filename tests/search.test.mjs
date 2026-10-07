import assert from "node:assert/strict";
import test from "node:test";
import { detailHasCountry, detailHasKoreanCertification, discoverGenreParams, matchingSummariesAcrossPages, searchPageWindow, summaryMatchesMovieFilters } from "../lib/search-utils.ts";

test("title searches with filters inspect adjacent TMDB source pages without skipping a page", () => {
  assert.deepEqual(searchPageWindow(1, 50), { page: 1, totalPages: 17, from: 1, to: 3, totalRawPages: 50 });
  assert.deepEqual(searchPageWindow(2, 50), { page: 2, totalPages: 17, from: 4, to: 6, totalRawPages: 50 });
  assert.deepEqual(searchPageWindow(17, 50), { page: 17, totalPages: 17, from: 49, to: 50, totalRawPages: 50 });
  assert.deepEqual(searchPageWindow(99, 2), { page: 1, totalPages: 1, from: 1, to: 2, totalRawPages: 2 });
});

test("genre and animation filters combine instead of overwriting each other", () => {
  assert.deepEqual(discoverGenreParams(18, "애니메이션"), { with_genres: "18,16" });
  assert.deepEqual(discoverGenreParams(16, "애니메이션"), { with_genres: "16" });
  assert.deepEqual(discoverGenreParams(18, "극영화"), { with_genres: "18", without_genres: "16" });
  assert.deepEqual(discoverGenreParams(undefined, "극영화"), { without_genres: "16" });
});

test("summary filtering requires both a selected genre and the selected animation kind", () => {
  const matching = { genre_ids: [18, 16], adult: false };
  assert.equal(summaryMatchesMovieFilters(matching, 18, "애니메이션"), true);
  assert.equal(summaryMatchesMovieFilters({ genre_ids: [18] }, 18, "애니메이션"), false);
  assert.equal(summaryMatchesMovieFilters({ genre_ids: [16] }, 18, "애니메이션"), false);
  assert.equal(summaryMatchesMovieFilters(matching, 18, "극영화"), false);
  assert.equal(summaryMatchesMovieFilters({ genre_ids: [18], adult: true }, 18, undefined), false);
});

test("a title match on the second TMDB page survives when the first page has no matching genre", () => {
  const firstPage = { results: [{ id: 1, genre_ids: [35] }] };
  const secondPage = { results: [{ id: 2, genre_ids: [18] }] };
  assert.deepEqual(matchingSummariesAcrossPages([firstPage, secondPage], 18, undefined).map(movie => movie.id), [2]);
});

test("country and Korean age filters use all detail entries, not only the first one", () => {
  const detail = {
    production_countries: [{ iso_3166_1: "US" }, { iso_3166_1: "KR" }],
    release_dates: { results: [
      { iso_3166_1: "US", release_dates: [{ certification: "R" }] },
      { iso_3166_1: "KR", release_dates: [{ certification: "" }, { certification: "15" }] },
    ] },
  };
  assert.equal(detailHasCountry(detail, "KR"), true);
  assert.equal(detailHasCountry(detail, "JP"), false);
  assert.equal(detailHasCountry({ production_countries: [{ iso_3166_1: "US" }], origin_country: ["KR"] }, "KR"), false);
  assert.equal(detailHasKoreanCertification(detail, "15"), true);
  assert.equal(detailHasKoreanCertification(detail, "12"), false);
  assert.equal(detailHasKoreanCertification({ release_dates: { results: [
    { iso_3166_1: "KR", release_dates: [{ certification: "18" }] },
  ] } }, "19"), true);
});
