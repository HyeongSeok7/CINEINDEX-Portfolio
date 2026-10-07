import test from "node:test";
import assert from "node:assert/strict";
import {
  parseLibraryFilters,
  validWatchedDate,
  escapeLike,
  koreaToday,
} from "../lib/library-utils.ts";

test("personal library URLs reject unrecognized views, sort values and invalid page values", () => {
  assert.deepEqual(
    parseLibraryFilters({
      view: "all-users",
      sort: "rating;DROP TABLE",
      page: "-1",
      q: ["title"],
    }),
    { view: "saved", sort: "recent", q: "", page: 1 },
  );
  assert.deepEqual(
    parseLibraryFilters({
      view: "watched",
      sort: "rating",
      page: "7",
      q: "  기생충  ",
    }),
    { view: "watched", sort: "rating", q: "기생충", page: 7 },
  );
  assert.equal(parseLibraryFilters({ page: "Infinity" }).page, 1);
  assert.equal(parseLibraryFilters({ sort: ["title"] }).sort, "recent");
});

test("watch dates accept unknown and leap days but reject impossible or future dates", () => {
  assert.equal(validWatchedDate(null, "2026-10-07"), true);
  assert.equal(validWatchedDate("2024-02-29", "2026-10-07"), true);
  for (const value of [
    "2025-02-29",
    "2026-04-31",
    "2026-10-08",
    "2026-13-01",
    20261007,
    "0000-01-01",
  ])
    assert.equal(validWatchedDate(value, "2026-10-07"), false, String(value));
  assert.equal(koreaToday(new Date("2026-10-06T16:00:00Z")), "2026-10-07");
});

test("library search treats percent, underscore and backslash as literal input", () => {
  assert.equal(escapeLike("100%_\\"), "100\\%\\_\\\\");
});
