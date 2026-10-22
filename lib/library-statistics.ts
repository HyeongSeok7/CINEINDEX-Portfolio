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
  if (hasRecordMovieTitle(movieId, title)) return title.trim();
  return `제목 확인 필요 (영화 코드 ${movieId.replace(/^(kobis|tmdb)-/, "")})`;
}

export function hasRecordMovieTitle(movieId: string, title: unknown): title is string {
  if (typeof title !== "string" || !title.trim() || title.trim() === movieId) return false;
  const code = movieId.replace(/^(kobis|tmdb)-/, "");
  return title.trim() !== `KOBIS 영화 ${code}` && title.trim() !== `영화 ${code}`;
}

type MovieTitleReference = { id: string; title: string };

// Resolve display names only. Counts, IDs, ratings and ordering stay exactly as
// returned by the member's single database snapshot. KOBIS data is not stored.
export async function resolveStatisticsMovieTitles(
  items: LibraryStatistics["topRated"],
  load: (id: string) => Promise<MovieTitleReference | null>,
  knownMovies: ReadonlyMap<string, MovieTitleReference> = new Map(),
): Promise<LibraryStatistics["topRated"]> {
  const result = items.map(item => ({ ...item }));
  const titles = new Map<string, string>();
  for (const item of result) {
    if (hasRecordMovieTitle(item.movieId, item.title)) continue;
    const known = knownMovies.get(item.movieId);
    if (known?.id === item.movieId && hasRecordMovieTitle(item.movieId, known.title)) titles.set(item.movieId, known.title.trim());
  }
  const pending = [...new Set(result.filter(item => !hasRecordMovieTitle(item.movieId, item.title) && !titles.has(item.movieId)).map(item => item.movieId))].slice(0, 5);
  for (let start = 0; start < pending.length; start += 3) {
    await Promise.all(pending.slice(start, start + 3).map(async id => {
      try {
        const movie = await load(id);
        if (movie?.id === id && hasRecordMovieTitle(id, movie.title)) titles.set(id, movie.title.trim());
      } catch { /* A failed display-name lookup must not hide the member's statistics. */ }
    }));
  }
  return result.map(item => ({ ...item, title: titles.get(item.movieId) ?? item.title }));
}
