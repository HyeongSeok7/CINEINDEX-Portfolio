import type { Movie } from "@/lib/catalog";
import { cacheReviewedMovie, cachedMoviesByIds, reviewedMoviesByGenre, reviewStats } from "@/lib/data";
import { rankExternalMovies, rankMovies, type RankedMovie } from "@/lib/ranking";
import { movieMatchesRankingGenre } from "@/lib/ranking-genres";
import { getMovie, getMultiYearRankingCandidates, getPopularRankingCandidates } from "@/lib/providers";

export async function loadPopularRanking(genreId?: number) {
  const result = await getPopularRankingCandidates(genreId);
  return { result, ranked: rankExternalMovies(result.movies, 100) };
}

export async function loadAllTimeRanking(genreId?: number) {
  const result = await getMultiYearRankingCandidates(genreId);
  return { result, ranked: rankExternalMovies(result.movies, 100) };
}

export async function loadExternalRankings() {
  const [popularRanking, allTimeRanking] = await Promise.all([
    loadPopularRanking(),
    loadAllTimeRanking(),
  ]);
  return {
    popularResult: popularRanking.result,
    allTimeResult: allTimeRanking.result,
    popular: popularRanking.ranked,
    allTime: allTimeRanking.ranked,
  };
}

export type CommunityRankingResult = {
  ranked: RankedMovie[];
  hasRatings: boolean;
  ratedMovieCount: number;
  candidateCount: number;
  unavailableCount: number;
  error: boolean;
};

export async function loadCommunityRanking(genreName?: string): Promise<CommunityRankingResult> {
  try {
    if (genreName) {
      const selected = await reviewedMoviesByGenre(genreName);
      const byId = new Map(selected.movies.map(movie => [movie.id, movie]));
      let confirmedUnknownCount = selected.unavailableCount;
      let hydratedGenreCount = 0;
      // Older reviews can predate the movie cache. Resolve a bounded group of
      // those titles before filtering so a genre rank is not just a subset of
      // the global top 100.
      for (let index = 0; index < selected.missingIds.length; index += 12) {
        const batch = await Promise.allSettled(selected.missingIds.slice(index, index + 12).map(id => getMovie(id)));
        const recovered: Movie[] = [];
        for (const outcome of batch) {
          const movie = outcome.status === "fulfilled" ? outcome.value : null;
          if (!movie?.genres.length) continue;
          recovered.push(movie);
          confirmedUnknownCount--;
          if (!movieMatchesRankingGenre(movie, { name: genreName })) continue;
          byId.set(movie.id, movie);
          hydratedGenreCount++;
        }
        // Avoid re-fetching the same legacy reviews for each genre visit.
        await Promise.allSettled(recovered.map(movie => cacheReviewedMovie(movie)));
      }
      const ranked = rankMovies([...byId.values()], selected.stats).slice(0, 100);
      return {
        ranked,
        hasRatings: selected.ratedMovieCount + hydratedGenreCount > 0,
        ratedMovieCount: selected.ratedMovieCount + hydratedGenreCount,
        candidateCount: ranked.length,
        unavailableCount: confirmedUnknownCount,
        error: false,
      };
    }
    const stats = await reviewStats();
    const candidateIds = [...stats.values()]
      .sort((a, b) => b.score - a.score || b.count - a.count || a.movieId.localeCompare(b.movieId))
      .slice(0, 120)
      .map(stat => stat.movieId);
    const cached = (await Promise.all([
      cachedMoviesByIds(candidateIds.slice(0, 100), true),
      cachedMoviesByIds(candidateIds.slice(100), true),
    ])).flat();
    const byId = new Map(cached.map(movie => [movie.id, movie]));
    let unavailableCount = 0;

    // Limit simultaneous detail requests if older reviews have no cached movie.
    const hydrate = async (ids: string[]) => {
      const missing = ids.filter(id => !byId.has(id));
      for (let index = 0; index < missing.length; index += 12) {
        const batch = await Promise.allSettled(missing.slice(index, index + 12).map(id => getMovie(id)));
        for (const outcome of batch) {
          const movie = outcome.status === "fulfilled" ? outcome.value : null;
          if (movie) byId.set(movie.id, movie);
          else unavailableCount++;
        }
      }
    };
    await hydrate(candidateIds.slice(0, 100));
    if (byId.size < 100) {
      const extras = candidateIds.slice(100);
      for (let index = 0; index < extras.length && byId.size < 100; index += 12) {
        await hydrate(extras.slice(index, index + 12));
      }
    }

    const movies = candidateIds.map(id => byId.get(id)).filter((movie): movie is Movie => Boolean(movie));
    const ranked = rankMovies(movies, stats).slice(0, 100);
    return {
      ranked,
      hasRatings: stats.size > 0,
      ratedMovieCount: stats.size,
      candidateCount: candidateIds.length,
      unavailableCount,
      error: false,
    };
  } catch (error) {
    console.error("community-ranking", error);
    return { ranked: [], hasRatings: false, ratedMovieCount: 0, candidateCount: 0, unavailableCount: 0, error: true };
  }
}
