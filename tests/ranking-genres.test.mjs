import test from "node:test";
import assert from "node:assert/strict";
import { getRankingGenre, movieMatchesRankingGenre, rankingGenres } from "../lib/ranking-genres.ts";

test("ranking URLs accept only known TMDB movie genre IDs", () => {
  assert.equal(getRankingGenre("18")?.name, "드라마");
  assert.equal(getRankingGenre(878)?.name, "SF");
  assert.equal(getRankingGenre("99")?.name, "다큐멘터리");
  assert.equal(getRankingGenre("10770")?.name, "TV 영화");
  for (const untrusted of ["-1", "0", "999999", "18&sort_by=popularity.desc", "18,53", "drama"]) {
    assert.equal(getRankingGenre(untrusted), null, untrusted);
  }
  assert.equal(getRankingGenre(undefined), null);
  assert.equal(getRankingGenre(""), null);
  assert.equal(new Set(rankingGenres.map(genre => genre.id)).size, rankingGenres.length);
});

test("a movie in multiple genres can compete in each matching genre ranking", () => {
  const movie = { genres: ["SF", "모험"] };
  assert.equal(movieMatchesRankingGenre(movie, getRankingGenre("878")), true);
  assert.equal(movieMatchesRankingGenre(movie, getRankingGenre("12")), true);
  assert.equal(movieMatchesRankingGenre(movie, getRankingGenre("18")), false);
  assert.equal(movieMatchesRankingGenre(movie, null), true);
  assert.equal(movieMatchesRankingGenre({ genres: ["멜로/로맨스"] }, getRankingGenre(10749)), true);
  assert.equal(movieMatchesRankingGenre({ genres: [] }, getRankingGenre(10749)), false);
});
