// TMDB movie genre IDs. Keep this list explicit so ranking URLs accept only
// known genre IDs and cannot turn arbitrary query text into an upstream filter.
export const rankingGenres = [
  { id: 28, name: "액션" },
  { id: 12, name: "모험" },
  { id: 16, name: "애니메이션" },
  { id: 35, name: "코미디" },
  { id: 80, name: "범죄" },
  { id: 99, name: "다큐멘터리" },
  { id: 18, name: "드라마" },
  { id: 10751, name: "가족" },
  { id: 14, name: "판타지" },
  { id: 36, name: "역사" },
  { id: 27, name: "공포" },
  { id: 10402, name: "음악" },
  { id: 9648, name: "미스터리" },
  { id: 10749, name: "로맨스" },
  { id: 878, name: "SF" },
  { id: 53, name: "스릴러" },
  { id: 10770, name: "TV 영화" },
  { id: 10752, name: "전쟁" },
  { id: 37, name: "서부" },
] as const;

export type RankingGenre = (typeof rankingGenres)[number];

const genreAliases: Record<string, readonly string[]> = {
  모험: ["어드벤처"],
  공포: ["공포(호러)"],
  로맨스: ["멜로/로맨스"],
  역사: ["사극"],
  음악: ["뮤지컬"],
  서부: ["서부극"],
  "TV 영화": ["TV영화"],
};

export function rankingGenreNames(name: string): readonly string[] {
  return rankingGenres.some(genre => genre.name === name)
    ? [name, ...(genreAliases[name] ?? [])]
    : [];
}

export function getRankingGenre(raw: string | number | null | undefined): RankingGenre | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const id = typeof raw === "number" ? raw : /^\d+$/.test(raw) ? Number(raw) : NaN;
  return rankingGenres.find(genre => genre.id === id) ?? null;
}

export function movieMatchesRankingGenre(
  movie: { genres: readonly string[] },
  genre: { name: string } | null | undefined,
): boolean {
  return !genre || rankingGenreNames(genre.name).some(name => movie.genres.includes(name));
}
