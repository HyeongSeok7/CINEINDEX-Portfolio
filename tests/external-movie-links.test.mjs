import test from "node:test";
import assert from "node:assert/strict";
import { naverMovieSearchHref } from "../lib/external-movie-links.ts";

test("Naver searches encode Korean titles and punctuation as one query on the fixed search host", () => {
  const title = "암살자(들) & A/B? #1";
  const url = new URL(naverMovieSearchHref(title, "2026"));
  assert.equal(url.origin, "https://search.naver.com");
  assert.equal(url.pathname, "/search.naver");
  assert.equal(url.searchParams.get("where"), "nexearch");
  assert.equal(url.searchParams.get("query"), `영화 ${title} 2026`);
  assert.equal(url.hash, "");
  assert.equal([...url.searchParams].length, 2);
});

test("same-title films are distinguished by their supplied production year", () => {
  assert.equal(new URL(naverMovieSearchHref("인턴", 2015)).searchParams.get("query"), "영화 인턴 2015");
  assert.equal(new URL(naverMovieSearchHref(" 인턴 ", "2026")).searchParams.get("query"), "영화 인턴 2026");
  for (const year of [undefined, 0, "", "2026-10-07", "미상"]) {
    assert.equal(new URL(naverMovieSearchHref("인턴", year)).searchParams.get("query"), "영화 인턴");
  }
});
