import test from "node:test";
import assert from "node:assert/strict";
import { canonicalMovieId, isKobisMovieId, isTmdbMovieId, linkedMovieIds } from "../lib/movie-identity.ts";

const verified = { kobisId: "kobis-20256308", tmdbId: "tmdb-123456" };

test("only exact provider IDs qualify for verified links", () => {
  assert.equal(isKobisMovieId("kobis-20256308"), true);
  assert.equal(isKobisMovieId("kobis-20256308/other"), false);
  assert.equal(isKobisMovieId("kobis-123"), false);
  assert.equal(isTmdbMovieId("tmdb-123456"), true);
  assert.equal(isTmdbMovieId("tmdb-0"), false);
  assert.equal(isTmdbMovieId("tmdb-123x"), false);
});

test("a verified link shares one canonical TMDB identity from either page", () => {
  assert.equal(canonicalMovieId(verified.kobisId, verified), verified.tmdbId);
  assert.equal(canonicalMovieId(verified.tmdbId, verified), verified.tmdbId);
  assert.deepEqual(linkedMovieIds(verified.kobisId, verified), [verified.tmdbId, verified.kobisId]);
  assert.deepEqual(linkedMovieIds(verified.tmdbId, verified), [verified.tmdbId, verified.kobisId]);
});

test("unverified or unrelated films never merge by a matching title", () => {
  assert.deepEqual(linkedMovieIds("kobis-20256308", null), ["kobis-20256308"]);
  assert.equal(canonicalMovieId("kobis-20256309", verified), "kobis-20256309");
  assert.deepEqual(linkedMovieIds("tmdb-654321", verified), ["tmdb-654321"]);
});
