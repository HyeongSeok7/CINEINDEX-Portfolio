import test from "node:test";
import assert from "node:assert/strict";
import { parseReviewPage, reviewPageHref, reviewPageNumbers } from "../lib/review-pagination.ts";

test("review pages reject invalid, repeated and unsafe query values", () => {
  assert.equal(parseReviewPage("7"), 7);
  assert.equal(parseReviewPage(999_999_999), 999_999_999);
  for (const value of [undefined, ["1", "2"], "0", "-2", "1.5", "1e3", " 2", "9999999999", NaN, Infinity, 1.5, -1]) {
    assert.equal(parseReviewPage(value), 1);
  }
});

test("review navigation preserves the box-office date and anchors to the review section", () => {
  assert.equal(reviewPageHref("/movie/tmdb-278", 2), "/movie/tmdb-278?reviewPage=2#audience-reviews");
  assert.equal(reviewPageHref("/box-office/movie/20255033?date=2026-10-08&reviewPage=2#old", 3),
    "/box-office/movie/20255033?date=2026-10-08&reviewPage=3#audience-reviews");
  assert.equal(reviewPageHref("/box-office/movie/20255033?date=20261008&reviewPage=2", 1),
    "/box-office/movie/20255033?date=20261008#audience-reviews");
  assert.deepEqual(reviewPageNumbers(1, 1), [1]);
  assert.deepEqual(reviewPageNumbers(2, 2), [1, 2]);
  assert.deepEqual(reviewPageNumbers(50, 100), [1, 49, 50, 51, 100]);
  assert.deepEqual(reviewPageNumbers(100, 100), [1, 98, 99, 100]);
});
