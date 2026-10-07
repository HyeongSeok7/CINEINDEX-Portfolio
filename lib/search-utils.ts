// TMDB movie search does not accept Discover's genre, origin-country or
// certification filters. Search a small, explicit range of its result pages
// and show every matching title in that range; never label an unchecked range
// as an exhaustive filtered result.
export const SEARCH_WINDOW_SIZE = 3;
export const SEARCH_MAX_PAGES = 50;

export function searchPageWindow(page: number, rawTotalPages: number) {
  const totalRawPages = Math.max(1, Math.min(SEARCH_MAX_PAGES, Math.trunc(rawTotalPages) || 1));
  const totalPages = Math.ceil(totalRawPages / SEARCH_WINDOW_SIZE);
  const currentPage = Math.max(1, Math.min(totalPages, Math.trunc(page) || 1));
  const from = (currentPage - 1) * SEARCH_WINDOW_SIZE + 1;
  const to = Math.min(totalRawPages, from + SEARCH_WINDOW_SIZE - 1);
  return { page: currentPage, totalPages, from, to, totalRawPages };
}

export function discoverGenreParams(genreId: number | undefined, kind: string | undefined) {
  const ids = [genreId, kind === "애니메이션" ? 16 : undefined].filter((id): id is number => id !== undefined);
  const uniqueIds = [...new Set(ids)];
  return {
    ...(uniqueIds.length ? { with_genres: uniqueIds.join(",") } : {}),
    ...(kind === "극영화" ? { without_genres: "16" } : {}),
  };
}

export function summaryMatchesMovieFilters(
  summary: { adult?: boolean; genre_ids?: number[] },
  genreId: number | undefined,
  kind: string | undefined,
) {
  if (summary.adult === true) return false;
  if (genreId !== undefined && !summary.genre_ids?.includes(genreId)) return false;
  if (kind === "애니메이션" && !summary.genre_ids?.includes(16)) return false;
  if (kind === "극영화" && summary.genre_ids?.includes(16)) return false;
  return true;
}

export function matchingSummariesAcrossPages<T extends { adult?: boolean; genre_ids?: number[] }>(
  pages: readonly { results: readonly T[] }[],
  genreId: number | undefined,
  kind: string | undefined,
): T[] {
  return pages.flatMap(page => page.results.filter(summary => summaryMatchesMovieFilters(summary, genreId, kind)));
}

export function detailHasCountry(
  detail: { production_countries?: { iso_3166_1: string }[]; origin_country?: string[] },
  code: string,
): boolean {
  if(detail.production_countries?.length){
    return detail.production_countries.some(country => country.iso_3166_1 === code);
  }
  return detail.origin_country?.includes(code) ?? false;
}

export function detailHasKoreanCertification(
  detail: { release_dates?: { results: { iso_3166_1: string; release_dates: { certification: string }[] }[] } },
  expected: string,
): boolean {
  const certifications = detail.release_dates?.results.find(item => item.iso_3166_1 === "KR")
    ?.release_dates.map(item => item.certification.toUpperCase()) ?? [];
  const equivalents: Record<string, string[]> = {
    ALL: ["ALL", "G"], "12": ["12", "12+"], "15": ["15", "15+"], "19": ["18", "18+", "19", "19+"],
  };
  return (equivalents[expected] ?? [expected]).some(value => certifications.includes(value));
}
