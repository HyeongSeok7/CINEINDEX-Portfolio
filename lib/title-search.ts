import { byTmdbPopularity, loadPopularTitlePool, TITLE_SOURCE_PAGE_LIMIT, validTmdbPopularity } from "./popularity";

export function normalizeTitleQuery(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("ko").replace(/[\u200B\uFEFF]/gu, "").replace(/\s+/gu, " ").trim();
}

export function normalizeTitleSearch(value: string): string {
  return normalizeTitleQuery(value).replace(/ /g, "");
}

export function matchesTitleSearch(query: string, ...titles: string[]): boolean {
  const needle = normalizeTitleSearch(query);
  return !needle || titles.some(title => normalizeTitleSearch(title).includes(needle));
}

// Preserve the complete input as the primary upstream query, including matches
// on alternative titles not present in its response. Broader queries admit only
// full normalized title matches; a fragment is never the final search filter.
export function titleSearchQueries(value: string): string[] {
  const query = normalizeTitleSearch(value);
  if (!query) return [];
  const characters = Array.from(query);
  const queries = new Set([normalizeTitleQuery(value), query]);
  if (characters.length <= 6) {
    for (let index = 1; index < characters.length; index++) {
      queries.add(characters.slice(0, index).join("") + " " + characters.slice(index).join(""));
    }
  }
  const size = /[가-힣]/u.test(query) ? 2 : 3;
  if (characters.length > size) {
    for (const start of [0, Math.floor((characters.length - size) / 2), characters.length - size]) {
      queries.add(characters.slice(start, start + size).join(""));
    }
  }
  return [...queries].slice(0, 8);
}

type TitleSummary = { id: number; title: string; original_title: string; popularity?: number; adult?: boolean };
type TitlePage<T> = { results: T[]; total_pages: number };

export async function loadSpacelessTitlePool<T extends TitleSummary>(
  query: string,
  load: (query: string, page: number) => Promise<TitlePage<T>>,
) {
  const queries = titleSearchQueries(query);
  if (!queries.length) return { candidates: [] as T[], sourcePages: 0, totalSourcePages: 0, missingPopularity: 0 };
  const started = Date.now();
  const primary = await loadPopularTitlePool(page => load(queries[0], page));
  let sourcePages = primary.sourcePages;
  let totalSourcePages = primary.totalSourcePages;
  const additional: T[] = [];
  const read = async (term: string, page: number) => {
    if (Date.now() - started > 16000) throw new Error("TITLE_SEARCH_TIME_LIMIT");
    const result = await load(term, page);
    if (!Array.isArray(result.results) || !Number.isInteger(result.total_pages) || result.total_pages < 0) throw new Error("INVALID_TITLE_SEARCH_PAGE");
    return result;
  };
  const collect = (page: TitlePage<T>) => additional.push(...page.results.filter(movie => Number.isSafeInteger(movie.id) && movie.id > 0 && movie.adult !== true
    && matchesTitleSearch(query, movie.title, movie.original_title)));
  const remainingQueries = queries.slice(1);
  const pending: { term: string; page: number; total: number }[] = [];
  // All spelling variants share the original fifty-page / six-request budget.
  // Keep the primary TMDB results (including alternative-title matches) intact.
  for (let start = 0; start < remainingQueries.length && sourcePages < TITLE_SOURCE_PAGE_LIMIT; start += 6) {
    const terms = remainingQueries.slice(start, start + Math.min(6, TITLE_SOURCE_PAGE_LIMIT - sourcePages));
    const firstPages = await Promise.all(terms.map(term => read(term, 1)));
    sourcePages += terms.length;
    firstPages.forEach((page, index) => {
      collect(page);
      totalSourcePages += page.total_pages;
      if (page.total_pages > 1) pending.push({ term: terms[index], page: 2, total: page.total_pages });
    });
  }
  while (pending.length && sourcePages < TITLE_SOURCE_PAGE_LIMIT) {
    const batch = pending.splice(0, Math.min(6, TITLE_SOURCE_PAGE_LIMIT - sourcePages));
    const pages = await Promise.all(batch.map(item => read(item.term, item.page)));
    pages.forEach(collect);
    sourcePages += batch.length;
    for (const item of batch) if (item.page < item.total) pending.push({ ...item, page: item.page + 1 });
  }
  const candidates = byTmdbPopularity([...primary.candidates, ...additional], movie => movie.popularity);
  if (additional.length && !candidates.length) throw new Error("TITLE_POPULARITY_UNAVAILABLE");
  return { candidates, sourcePages, totalSourcePages, missingPopularity: primary.missingPopularity + additional.filter(movie => !validTmdbPopularity(movie.popularity)).length };
}
