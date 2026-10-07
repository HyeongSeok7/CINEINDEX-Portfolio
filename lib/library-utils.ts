export const libraryViews = [
  "saved",
  "watched",
  "ratings",
  "reviews",
  "hidden",
] as const;
export type LibraryView = (typeof libraryViews)[number];
export type LibrarySort = "recent" | "title" | "rating";
export type LibraryFilters = {
  view: LibraryView;
  sort: LibrarySort;
  q: string;
  page: number;
};
export const LIBRARY_PAGE_SIZE = 12;

export function parseLibraryFilters(
  input: Record<string, unknown>,
): LibraryFilters {
  const view = libraryViews.includes(input.view as LibraryView)
    ? (input.view as LibraryView)
    : "saved";
  const sort = typeof input.sort === "string" && ["recent", "title", "rating"].includes(input.sort)
    ? (input.sort as LibrarySort)
    : "recent";
  const q = typeof input.q === "string" ? input.q.trim().slice(0, 80) : "";
  const rawPage =
    typeof input.page === "string" && /^\d{1,7}$/.test(input.page)
      ? Number(input.page)
      : 1;
  return { view, sort, q, page: Math.max(1, rawPage) };
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => "\\" + character);
}

export function koreaToday(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function validWatchedDate(
  value: unknown,
  today = koreaToday(),
): boolean {
  if (value === null || value === "") return true;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value < "1895-01-01" ||
    value > today
  )
    return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
