import assert from "node:assert/strict";
import test from "node:test";
import { filterMovies, demoMovies } from "../lib/catalog.ts";
import { loadSpacelessTitlePool, matchesTitleSearch, normalizeTitleQuery, normalizeTitleSearch, titleSearchQueries } from "../lib/title-search.ts";
import { popularTitleWindow } from "../lib/popularity.ts";

const movies = [
  { id: 1, title: "더퍼지", original_title: "The Purge", popularity: 15 },
  { id: 2, title: "더 퍼지: 거리의 반란", original_title: "The Purge: Anarchy", popularity: 40 },
  { id: 3, title: "더 퍼지: 심판의 날", original_title: "The Purge: Election Year", popularity: 25 },
  { id: 4, title: "퍼지 로직", original_title: "Unrelated", popularity: 900 },
  { id: 5, title: "해리 포터와 마법사의 돌", original_title: "Harry Potter and the Philosopher's Stone", popularity: 60 },
];
const search = async (query, page) => {
  const matches = movies.filter(movie => (movie.title + movie.original_title).toLowerCase().includes(query));
  return { results: matches.slice(page - 1, page), total_pages: matches.length };
};

test("spacing, wide spaces, tabs, zero-width spaces and Latin case share the same title search", () => {
  const queries = ["더퍼지", "더 퍼지", "  더　퍼　지  ", "더\t퍼지", "더\u200B퍼지"];
  for (const query of queries) {
    assert.equal(normalizeTitleSearch(query), "더퍼지");
    assert.ok(titleSearchQueries(query).includes("더퍼지"));
    assert.ok(titleSearchQueries(query).length <= 8);
  }
  assert.equal(normalizeTitleSearch("ＴＨＥ ＰＵＲＧＥ"), "thepurge");
  assert.equal(normalizeTitleQuery("  더　 퍼지 \t"), "더 퍼지");
  assert.equal(matchesTitleSearch("더퍼지", "더 퍼지: 심판의 날"), true);
  assert.equal(matchesTitleSearch("더퍼지", "퍼지 로직"), false);
  assert.equal(matchesTitleSearch("Ａ Ｂ", "ab"), true);
  assert.equal(matchesTitleSearch("ab", "a", "b"), false);
});

test("compact and spaced queries collect the same sequels even when the compact upstream search already returns one film", async () => {
  for (const query of ["더퍼지", "더 퍼지", "더 퍼 지"]) {
    const pool = await loadSpacelessTitlePool(query, search);
    assert.deepEqual(pool.candidates.map(movie => movie.id), [2, 3, 1]);
    assert.equal(new Set(pool.candidates.map(movie => movie.id)).size, 3);
    assert.deepEqual(popularTitleWindow(1, pool.candidates.length, false), { page: 1, totalPages: 1, offset: 0, size: 20, from: 1, to: 3 });
  }
});

test("long multiword Korean titles and unspaced original English titles can retrieve matching candidates", async () => {
  const korean = await loadSpacelessTitlePool("해리포터와마법사의돌", search);
  assert.deepEqual(korean.candidates.map(movie => movie.id), [5]);
  const english = await loadSpacelessTitlePool("THEPURGE", search);
  assert.deepEqual(english.candidates.map(movie => movie.id), [2, 3, 1]);
  assert.ok(titleSearchQueries("해리포터와마법사의돌").length <= 8);
});

test("primary alternative-title matches survive while unrelated fragment matches are discarded", async () => {
  const pool = await loadSpacelessTitlePool("다른 별칭", async query => ({ results: query === "다른 별칭"
    ? [{ id: 10, title: "공식 제목", original_title: "Official Name", popularity: 20 }]
    : [{ id: 11, title: "관계없는 영화", original_title: "Unrelated Film", popularity: 500 }], total_pages: 1 }));
  assert.deepEqual(pool.candidates.map(movie => movie.id), [10]);
});

test("spelling variants share the fifty-page and six-concurrent-request budget; failed or malformed pages are not cached as empty success", async () => {
  let active = 0, maximum = 0, calls = 0;
  const pool = await loadSpacelessTitlePool("더퍼지", async (query, page) => {
    active++; calls++; maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 1)); active--;
    return { results: [{ id: page, title: "더 퍼지", original_title: "The Purge", popularity: page }], total_pages: query === "더퍼지" ? 1 : 500 };
  });
  assert.equal(calls, 50);
  assert.equal(pool.sourcePages, 50);
  assert.ok(maximum <= 6);
  assert.ok(pool.totalSourcePages > pool.sourcePages);
  await assert.rejects(loadSpacelessTitlePool("더퍼지", async query => {
    if (query !== "더퍼지") throw new Error("UPSTREAM_FAILED");
    return { results: [], total_pages: 0 };
  }), /UPSTREAM_FAILED/);
  await assert.rejects(loadSpacelessTitlePool("더퍼지", async () => ({ results: [], total_pages: "1" })), /INVALID_TITLE_SEARCH_PAGE/);
});

test("saved and demo catalog fallbacks use the same whitespace-insensitive matching and retain selected filters", () => {
  assert.deepEqual(filterMovies(demoMovies, { q: "헤어질결심", genre: "스릴러" }).map(movie => movie.title), ["헤어질 결심"]);
  assert.equal(filterMovies(demoMovies, { q: "헤어질결심", genre: "코미디" }).length, 0);
  assert.deepEqual(filterMovies(demoMovies, { q: "PASTLIVES" }).map(movie => movie.title), ["패스트 라이브즈"]);
});
