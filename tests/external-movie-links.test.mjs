import test from "node:test";
import assert from "node:assert/strict";
import { naverMovieSearchHref } from "../lib/external-movie-links.ts";

test("Naver searches encode Korean titles and punctuation as one query on the fixed search host", () => {
  const title = "암살자(들) & A/B? #1";
  const url = new URL(naverMovieSearchHref(title));
  assert.equal(url.origin, "https://search.naver.com");
  assert.equal(url.pathname, "/search.naver");
  assert.equal(url.searchParams.get("where"), "nexearch");
  assert.equal(url.searchParams.get("query"), `영화 ${title}`);
  assert.equal(url.hash, "");
  assert.equal([...url.searchParams].length, 2);
});

test("movie searches use only the title, preserving numbers that belong to the title", () => {
  assert.equal(new URL(naverMovieSearchHref(" 인턴 ")).searchParams.get("query"), "영화 인턴");
  assert.equal(new URL(naverMovieSearchHref("2001 스페이스 오디세이")).searchParams.get("query"), "영화 2001 스페이스 오디세이");
});
