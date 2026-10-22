export const TITLE_SOURCE_PAGE_LIMIT = 50;
const TITLE_PAGE_SIZE = 20;

export function validTmdbPopularity(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function byTmdbPopularity<T extends { id: string | number }>(items: readonly T[], valueOf: (item: T) => unknown): T[] {
  const unique = new Map<T["id"], T>();
  for (const item of items) if (!unique.has(item.id) && validTmdbPopularity(valueOf(item))) unique.set(item.id, item);
  return [...unique.values()].sort((a, b) => Number(valueOf(b)) - Number(valueOf(a)) || String(a.id).localeCompare(String(b.id), "en"));
}

type TitleSummary = { id: number; popularity?: number; adult?: boolean };
type TitlePage<T> = { results: T[]; total_pages: number };

// TMDB title search has no sort parameter. Load a bounded, cached summary pool
// first, then sort BEFORE choosing a window so later windows cannot jump ahead
// of earlier ones in the same snapshot. Detail lookups remain bounded per window.
export async function loadPopularTitlePool<T extends TitleSummary>(load: (page: number) => Promise<TitlePage<T>>) {
  const started = Date.now();
  const validate = (page: TitlePage<T>) => {
    if (!Array.isArray(page.results) || !Number.isInteger(page.total_pages) || page.total_pages < 0) throw new Error("INVALID_TITLE_SEARCH_PAGE");
    return page;
  };
  const first = validate(await load(1));
  const sourcePages = Math.max(1, Math.min(TITLE_SOURCE_PAGE_LIMIT, first.total_pages));
  const pages = [first];
  for (let from = 2; from <= sourcePages; from += 6) {
    if (Date.now() - started > 16000) throw new Error("TITLE_SEARCH_TIME_LIMIT");
    const numbers = Array.from({ length: Math.min(6, sourcePages - from + 1) }, (_, index) => from + index);
    pages.push(...await Promise.all(numbers.map(async page => validate(await load(page)))));
  }
  const summaries = pages.flatMap(page => page.results).filter(row => Number.isSafeInteger(row.id) && row.id > 0 && row.adult !== true);
  const candidates = byTmdbPopularity(summaries, row => row.popularity);
  const missingPopularity = summaries.filter(row => !validTmdbPopularity(row.popularity)).length;
  if (summaries.length && !candidates.length) throw new Error("TITLE_POPULARITY_UNAVAILABLE");
  return { candidates, sourcePages, totalSourcePages: first.total_pages, missingPopularity };
}

export function popularTitleWindow(page: number, candidateCount: number, filtered: boolean) {
  const size = filtered ? TITLE_PAGE_SIZE * 3 : TITLE_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(candidateCount / size));
  const currentPage = Math.max(1, Math.min(totalPages, Math.trunc(page) || 1));
  const offset = (currentPage - 1) * size;
  return { page: currentPage, totalPages, offset, size, from: candidateCount ? offset + 1 : 0, to: Math.min(candidateCount, offset + size) };
}

export function popularityLabel(value: unknown): string {
  return validTmdbPopularity(value) ? `TMDB 인기 지수 ${value.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "TMDB 인기 지수 미확인";
}
