import test from "node:test";
import assert from "node:assert/strict";
import { selectPersonalRecommendations } from "../lib/ranking.ts";

const movie = (id, genres, rating = 8.8, votes = 1000) => ({
  id, title: id, originalTitle: id, year: 2020, country: "한국",
  genres, kind: "극영화", age: null, overview: "", image: null,
  source: "tmdb", externalRating: rating, externalVotes: votes,
});

test("personal recommendations exclude rated and saved films and unsupported scores", () => {
  const titles = [
    movie("saved", ["드라마"]),
    movie("rated", ["드라마"]),
    movie("recommended", ["드라마"]),
    movie("unrated", ["드라마"], 0, 0),
  ];
  const selected = selectPersonalRecommendations(titles, new Map(), ["saved"], [{ movieId: "rated", rating: 8 }]);
  assert.deepEqual(selected.map(item => item.movie.id), ["recommended"]);
  assert.match(selected[0].reason, /드라마/);
});

test("personal recommendations introduce genre variety when scores are close", () => {
  const titles = [
    movie("liked", ["드라마", "로맨스"]),
    movie("drama-1", ["드라마", "로맨스"], 9),
    movie("drama-2", ["드라마", "로맨스"], 8.9),
    movie("drama-3", ["드라마", "로맨스"], 8.8),
    movie("comedy", ["코미디"], 8.8),
  ];
  const selected = selectPersonalRecommendations(titles, new Map(), ["liked"], [], 3);
  assert.deepEqual(selected.map(item => item.movie.id), ["drama-1", "drama-2", "comedy"]);
});

test("watched films without ratings and hidden recommendations are excluded and can return after undo", () => {
  const titles = [movie("watched", ["드라마"]), movie("hidden", ["드라마"]), movie("eligible", ["드라마"])];
  const selected = selectPersonalRecommendations(titles, new Map(), [], [], 6, ["watched", "hidden"]);
  assert.deepEqual(selected.map(item => item.movie.id), ["eligible"]);
  const restored = selectPersonalRecommendations(titles, new Map(), [], [], 6, ["watched"]);
  assert.equal(restored.some(item => item.movie.id === "hidden"), true);
});
