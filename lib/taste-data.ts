import { getPool } from "./pg";
import { parseTasteInput, type TasteInput, type TastePreferences } from "./taste";

export async function userTaste(userId: string): Promise<TastePreferences | null> {
  const result = await getPool().query<TastePreferences>(
    'SELECT genres,seed_movie_ids AS "seedMovieIds",status,updated_at::float8 AS "updatedAt" FROM user_taste_preferences WHERE user_id=$1', [userId]);
  return result.rows[0] ?? null;
}

export async function saveUserTaste(userId: string, input: TasteInput): Promise<void> {
  const parsed = parseTasteInput(input);
  if (!parsed) throw new Error("INVALID_TASTE_INPUT");
  const genres = parsed.action === "save" ? parsed.genres : [];
  const ids = parsed.action === "save" ? parsed.seedMovieIds : [];
  const status = parsed.action === "save" ? "configured" : "skipped";
  // Skipping an initial prompt cannot overwrite an already configured preference.
  const conflict = parsed.action === "skip" ? "DO NOTHING" :
    "DO UPDATE SET genres=excluded.genres,seed_movie_ids=excluded.seed_movie_ids,status=excluded.status,updated_at=excluded.updated_at";
  await getPool().query(`INSERT INTO user_taste_preferences(user_id,genres,seed_movie_ids,status,updated_at)
    VALUES ($1,$2::text[],$3::text[],$4,$5) ON CONFLICT(user_id) ${conflict}`,
  [userId, genres, ids, status, Math.floor(Date.now() / 1000)]);
}
