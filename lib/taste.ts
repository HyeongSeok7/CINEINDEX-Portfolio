import { rankingGenres, rankingGenreNames } from "./ranking-genres";

export type TastePreferences = { genres: string[]; seedMovieIds: string[]; status: "configured" | "skipped"; updatedAt: number };
export type TasteInput = { action: "save"; genres: string[]; seedMovieIds: string[] } | { action: "skip" | "reset" };
export const TASTE_MAX_SELECTIONS = 5;

export function parseTasteInput(value: unknown): TasteInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (input.action === "skip" || input.action === "reset") return { action: input.action };
  if (input.action !== "save" || !Array.isArray(input.genres) || !Array.isArray(input.seedMovieIds)) return null;
  if (input.genres.length > TASTE_MAX_SELECTIONS || input.seedMovieIds.length > TASTE_MAX_SELECTIONS) return null;
  if (!input.genres.every(item => typeof item === "string" && rankingGenres.some(genre => genre.name === item)) ||
      !input.seedMovieIds.every(item => typeof item === "string" && /^tmdb-[1-9]\d{0,11}$/.test(item))) return null;
  const genres = [...new Set(input.genres as string[])];
  const seedMovieIds = [...new Set(input.seedMovieIds as string[])];
  return genres.length || seedMovieIds.length ? { action: "save", genres, seedMovieIds } : null;
}

export function preferredGenres(observed: ReadonlyMap<string, number>, explicit: readonly string[] = []): string[] {
  const inferred = [...observed].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).map(([name]) =>
    rankingGenres.find(genre => rankingGenreNames(genre.name).includes(name))?.name ?? name);
  return [...new Set([...explicit, ...inferred])].slice(0, 5);
}
