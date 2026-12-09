import { isKobisMovieId, isTmdbMovieId } from "./movie-identity";

export const COMPARE_LIMIT = 3;

export function isComparableMovie(id: string): boolean {
  return id.length <= 17 && (isTmdbMovieId(id) || isKobisMovieId(id));
}

export function parseComparison(raw: string | string[] | undefined): string[] {
  if (typeof raw !== "string" || raw.length > 100) return [];
  return [...new Set(raw.split(",").filter(isComparableMovie))].slice(0, COMPARE_LIMIT);
}

export function comparisonHref(ids: readonly string[]): string {
  return ids.length ? "/compare?movies=" + ids.join(",") : "/compare";
}
