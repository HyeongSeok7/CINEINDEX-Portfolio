import test from "node:test";
import assert from "node:assert/strict";
import { parseTasteInput, preferredGenres } from "../lib/taste.ts";
import { selectPersonalRecommendations } from "../lib/ranking.ts";

test("explicit taste validates bounded real genres and TMDB seed IDs without creating movie records", () => {
  assert.deepEqual(parseTasteInput({ action: "save", genres: ["드라마", "드라마"], seedMovieIds: ["tmdb-278"] }), { action: "save", genres: ["드라마"], seedMovieIds: ["tmdb-278"] });
  for (const value of [null, [], { action: "save", genres: [], seedMovieIds: [] }, { action: "save", genres: ["fake"], seedMovieIds: [] },
    { action: "save", genres: [], seedMovieIds: ["kobis-20260001"] }, { action: "save", genres: ["드라마"], seedMovieIds: ["tmdb-1?token=secret"] },
    { action: "save", genres: Array(6).fill("드라마"), seedMovieIds: [] }]) assert.equal(parseTasteInput(value), null);
  assert.deepEqual(parseTasteInput({ action: "skip" }), { action: "skip" });
  assert.deepEqual(parseTasteInput({ action: "reset" }), { action: "reset" });
  assert.deepEqual(preferredGenres(new Map([["어드벤처", 9], ["드라마", 3]]), ["SF", "모험"]), ["SF", "모험", "드라마"]);
});

test("cold-start recommendations use explicit genres, preserve exclusions and never alter public scores", () => {
  const movie = (id, genres) => ({ id, title: id, genres, source: "tmdb", externalRating: 8, externalVotes: 2000 });
  const movies = [movie("tmdb-1", ["드라마"]), movie("tmdb-2", ["SF"]), movie("tmdb-3", ["SF"])];
  const selected = selectPersonalRecommendations(movies, new Map(), [], [], 3, ["tmdb-3"], ["SF"]);
  assert.equal(selected[0].movie.id, "tmdb-2");
  assert.match(selected[0].reason, /설정한 SF/);
  assert.equal(selected.some(item => item.movie.id === "tmdb-3"), false);
  assert.equal(movies[1].externalRating, 8);
  const baseline = selectPersonalRecommendations(movies, new Map(), [], [], 3, []);
  assert.equal(baseline[0].personalScore, baseline[1].personalScore);
});
