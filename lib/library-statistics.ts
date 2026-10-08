export type LibraryStatistics = {
  watchedCount: number;
  ratedCount: number;
  watchedThisMonth: number;
  undatedCount: number;
  unknownGenreCount: number;
  months: { month: string; count: number }[];
  genres: { name: string; count: number }[];
  ratings: { rating: number; count: number }[];
  topRated: { movieId: string; title: string; rating: number }[];
};

// Month boundaries use the caller's Korean calendar date, never the server's
// timezone. A six-month window stays readable on a phone.
export function statisticsMonthWindow(today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("INVALID_STATISTICS_DATE");
  const parsed = new Date(today + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== today)
    throw new Error("INVALID_STATISTICS_DATE");
  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const date = (offset: number) => new Date(Date.UTC(year, month + offset, 1)).toISOString().slice(0, 10);
  return { firstMonth: date(-5), currentMonth: date(0), nextMonth: date(1) };
}

export function recordMovieTitle(movieId: string, title: string) {
  if (title && title !== movieId) return title;
  return movieId.startsWith("kobis-") ? `KOBIS 영화 ${movieId.slice(6)}` : `영화 ${movieId.replace("tmdb-", "")}`;
}
