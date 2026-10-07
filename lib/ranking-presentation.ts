import type { Movie } from "./catalog";

// Only enrich the displayed page, never the entire candidate pool. A Top 10
// overview has at most 30 distinct films; a detail page has at most 20.
export async function loadVisibleMovieAges(
  movies: readonly Movie[],
  loadAge: (id: string) => Promise<string | null>,
): Promise<Map<string, string | null>> {
  const ages = new Map(movies.map(movie => [movie.id, movie.age]));
  const pending = [...new Map(movies.map(movie => [movie.id, movie])).values()]
    .filter(movie => /^tmdb-[1-9]\d*$/.test(movie.id) && !movie.age)
    .slice(0, 30);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, pending.length) }, async () => {
    while (next < pending.length) {
      const movie = pending[next++];
      try { ages.set(movie.id, await loadAge(movie.id)); }
      catch { /* Keep the row and its score when optional metadata is unavailable. */ }
    }
  }));
  return ages;
}
