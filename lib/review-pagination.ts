export const MOVIE_REVIEWS_PAGE_SIZE = 5;

export function parseReviewPage(value: unknown): number {
  const page = typeof value === "string" && /^[1-9]\d{0,8}$/.test(value)
    ? Number(value) : typeof value === "number" ? value : 1;
  return Number.isSafeInteger(page) && page >= 1 && page <= 999_999_999 ? page : 1;
}

export function reviewPageHref(moviePath: string, page: number): string {
  const [pathname, query = ""] = moviePath.split("#", 1)[0].split("?", 2);
  const params = new URLSearchParams(query);
  params.delete("reviewPage");
  if (page > 1) params.set("reviewPage", String(page));
  const search = params.toString();
  return `${pathname}${search ? "?" + search : ""}#audience-reviews`;
}

export function reviewPageNumbers(page: number, totalPages: number): number[] {
  const start = Math.max(1, Math.min(page - 1, totalPages - 2));
  return [...new Set([1, ...Array.from({ length: Math.min(3, totalPages) }, (_, index) => start + index), totalPages])];
}
