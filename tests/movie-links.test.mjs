import test from "node:test";
import assert from "node:assert/strict";
import { kobisCodeFromId, movieHref } from "../lib/movie-links.ts";

test("KOBIS reviews return to their box-office detail page",()=>{
  assert.equal(kobisCodeFromId("kobis-20256308"),"20256308");
  assert.equal(movieHref("kobis-20256308"),"/box-office/movie/20256308");
  assert.equal(movieHref("tmdb-969681"),"/movie/tmdb-969681");
  assert.equal(kobisCodeFromId("kobis-20256308/extra"),null);
});
