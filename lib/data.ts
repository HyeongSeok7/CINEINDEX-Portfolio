import type { Movie } from "./catalog";
import { bayesianScore, type ReviewStat } from "./ranking";
import { rankingGenreNames } from "./ranking-genres";
import { getPool } from "./pg";

export type Review = {
  id: string; movieId: string; userId: string; displayName: string;
  rating: number; body: string; createdAt: number; updatedAt: number;
};
const now = () => Math.floor(Date.now() / 1000);
export function databaseReady() { return Boolean(process.env.DATABASE_URL); }

export async function cachedMovies(includeStale = false): Promise<Movie[]> {
  // Fresh entries live for seven days. Keep a further fourteen days for
  // provider outages and quota exhaustion, then remove them on the next sync.
  const cutoff = includeStale ? now() - 14 * 86400 : now();
  const result = await getPool().query<{ payload: Movie }>(
    "SELECT payload FROM movie_cache WHERE expires_at > $1 ORDER BY updated_at DESC LIMIT 120", [cutoff]);
  return result.rows.map(row => row.payload);
}
export async function cachedMovie(id: string, includeStale = false): Promise<Movie | null> {
  const cutoff = includeStale ? now() - 14 * 86400 : now();
  const result = await getPool().query<{ payload: Movie }>(
    "SELECT payload FROM movie_cache WHERE id=$1 AND expires_at > $2", [id, cutoff]);
  return result.rows[0]?.payload ?? null;
}
export async function cachedMoviesByIds(ids: string[], includeStale = false): Promise<Movie[]> {
  const uniqueIds = [...new Set(ids)].slice(0, 100);
  if (!uniqueIds.length) return [];
  const cutoff = includeStale ? now() - 14 * 86400 : now();
  const result = await getPool().query<{ payload: Movie }>(
    `SELECT payload FROM movie_cache WHERE id=ANY($1::text[])
      AND (expires_at > $2 OR ($3::boolean AND EXISTS (
        SELECT 1 FROM reviews WHERE reviews.movie_id=movie_cache.id AND reviews.deleted_at IS NULL)))`,
    [uniqueIds, cutoff, includeStale]);
  return result.rows.map(row => row.payload);
}
export async function cacheReviewedMovie(movie: Movie): Promise<void> {
  const timestamp = now();
  await getPool().query(
    "INSERT INTO movie_cache (id,payload,updated_at,expires_at) VALUES ($1,$2::jsonb,$3,$4) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at,expires_at=excluded.expires_at",
    [movie.id, JSON.stringify(movie), timestamp, timestamp + 7 * 86400]);
}
export async function cacheMovies(movies: Movie[]) {
  const client = await getPool().connect();
  const timestamp = now();
  try {
    await client.query("BEGIN");
    for (const movie of movies) await client.query(
      "INSERT INTO movie_cache (id,payload,updated_at,expires_at) VALUES ($1,$2::jsonb,$3,$4) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at,expires_at=excluded.expires_at",
      [movie.id, JSON.stringify(movie), timestamp, timestamp + 7 * 86400]);
    await client.query("DELETE FROM movie_cache WHERE expires_at < $1 AND NOT EXISTS (SELECT 1 FROM reviews WHERE reviews.movie_id=movie_cache.id AND reviews.deleted_at IS NULL)", [timestamp - 14 * 86400]);
    await client.query("DELETE FROM api_rate_limits WHERE window_start < $1", [timestamp - 86400]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
export type SyncLease={id:string;leaseToken:string};
export async function startSync(source: string): Promise<SyncLease | null> {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const id = source + "-" + date;
  const timestamp = now();
  const leaseToken=crypto.randomUUID();
  const result = await getPool().query<{ id: string; leaseToken: string }>(
    "INSERT INTO sync_runs (id,source,started_at,status,lease_token) VALUES ($1,$2,$3,'running',$4) ON CONFLICT(id) DO UPDATE SET status='running',started_at=excluded.started_at,finished_at=NULL,error=NULL,lease_token=excluded.lease_token WHERE sync_runs.status <> 'success' AND (sync_runs.status <> 'running' OR sync_runs.started_at < $5) RETURNING id,lease_token AS \"leaseToken\"",
    [id, source, timestamp, leaseToken, timestamp - 1800]);
  return result.rows[0]??null;
}
export async function finishSync(lease: SyncLease, count: number, error?: string) {
  await getPool().query("UPDATE sync_runs SET status=$1,finished_at=$2,item_count=$3,error=$4 WHERE id=$5 AND lease_token=$6",
    [error ? "failed" : "success", now(), count, error ?? null, lease.id, lease.leaseToken]);
}
export async function latestSync() {
  const result = await getPool().query<{source:string;status:string;startedAt:number;finishedAt:number|null;itemCount:number;error:string|null}>(
    'SELECT source,status,started_at AS "startedAt",finished_at AS "finishedAt",item_count AS "itemCount",error FROM sync_runs ORDER BY started_at DESC LIMIT 1');
  return result.rows[0] ?? null;
}
export async function reviewStats(): Promise<Map<string, ReviewStat>> {
  const result = await getPool().query<{movieId:string;count:string;average:number}>(
    'SELECT movie_id AS "movieId",COUNT(*)::text AS count,AVG(rating)::float8 AS average FROM reviews WHERE deleted_at IS NULL GROUP BY movie_id');
  return new Map(result.rows.map(row => {
    const count = Number(row.count);
    return [row.movieId, {movieId:row.movieId,count,average:row.average,score:bayesianScore(row.average/2,count)}];
  }));
}

export type ReviewedGenreMovies = {
  movies: Movie[];
  stats: Map<string, ReviewStat>;
  ratedMovieCount: number;
  unavailableCount: number;
  missingIds: string[];
};

// Select from every actively reviewed title before taking the top 100. A
// genre-filtered slice of the global top 100 would omit valid genre entries.
// Older reviews without cached metadata are returned separately for bounded
// provider hydration by the ranking loader (avoiding a data/providers cycle).
export async function reviewedMoviesByGenre(genreName: string): Promise<ReviewedGenreMovies> {
  const acceptedNames = rankingGenreNames(genreName);
  if (!acceptedNames.length) throw new Error("UNSUPPORTED_RANKING_GENRE");
  type RankedRow = { payload: Movie; movieId: string; reviewCount: number; average: number; ratedMovieCount: number };
  type MissingRow = { movieId: string; reviewCount: number; average: number; unavailableCount: number };
  const scored = `WITH scored AS (
    SELECT movie_id, COUNT(*)::int AS review_count, AVG(rating)::float8 AS average,
      (SUM(rating)::float8 / 2 + 17.5) / (COUNT(*) + 5) AS score
    FROM reviews WHERE deleted_at IS NULL GROUP BY movie_id
  )`;
  const [matched, missing] = await Promise.all([
    getPool().query<RankedRow>(`${scored}
      SELECT movie_cache.payload, scored.movie_id AS "movieId",
        scored.review_count AS "reviewCount", scored.average,
        COUNT(*) OVER()::int AS "ratedMovieCount"
      FROM scored JOIN movie_cache ON movie_cache.id = scored.movie_id
      WHERE CASE WHEN jsonb_typeof(movie_cache.payload->'genres') = 'array'
        THEN jsonb_array_length(movie_cache.payload->'genres') > 0
          AND (movie_cache.payload->'genres') ?| $1::text[]
        ELSE false END
      ORDER BY scored.score DESC, scored.review_count DESC,
        movie_cache.payload->>'title' ASC, scored.movie_id ASC LIMIT 220`, [acceptedNames]),
    getPool().query<MissingRow>(`${scored}
      SELECT scored.movie_id AS "movieId", scored.review_count AS "reviewCount",
        scored.average, COUNT(*) OVER()::int AS "unavailableCount"
      FROM scored LEFT JOIN movie_cache ON movie_cache.id = scored.movie_id
      WHERE movie_cache.id IS NULL
        OR CASE WHEN jsonb_typeof(movie_cache.payload->'genres') = 'array'
          THEN jsonb_array_length(movie_cache.payload->'genres') = 0
          ELSE true END
      ORDER BY scored.score DESC, scored.review_count DESC, scored.movie_id ASC LIMIT 120`),
  ]);
  const stats = new Map<string, ReviewStat>();
  for (const row of [...matched.rows, ...missing.rows]) {
    stats.set(row.movieId, {
      movieId: row.movieId,
      count: row.reviewCount,
      average: row.average,
      score: bayesianScore(row.average / 2, row.reviewCount),
    });
  }
  return {
    movies: matched.rows.map(row => row.payload),
    stats,
    ratedMovieCount: matched.rows[0]?.ratedMovieCount ?? 0,
    unavailableCount: missing.rows[0]?.unavailableCount ?? 0,
    missingIds: missing.rows.map(row => row.movieId),
  };
}
const reviewColumns = 'id,movie_id AS "movieId",user_id AS "userId",display_name AS "displayName",rating,body,created_at AS "createdAt",updated_at AS "updatedAt"';
export async function movieReviews(movieId:string):Promise<Review[]> {
  return (await getPool().query<Review>(`SELECT ${reviewColumns} FROM reviews WHERE movie_id=$1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 100`,[movieId])).rows;
}
export async function userReview(userId:string,movieId:string):Promise<Review|null> {
  return (await getPool().query<Review>(`SELECT ${reviewColumns} FROM reviews WHERE user_id=$1 AND movie_id=$2 AND deleted_at IS NULL`,[userId,movieId])).rows[0]??null;
}
export async function userReviews(userId:string):Promise<Review[]> {
  return (await getPool().query<Review>(`SELECT ${reviewColumns} FROM reviews WHERE user_id=$1 AND deleted_at IS NULL ORDER BY updated_at DESC`,[userId])).rows;
}
export async function allReviews(page=1):Promise<Review[]> {
  return (await getPool().query<Review>(`SELECT ${reviewColumns} FROM reviews WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 50 OFFSET $1`,[(Math.max(1,page)-1)*50])).rows;
}
export async function activeReviewCount():Promise<number> {
  return Number((await getPool().query<{count:string}>("SELECT COUNT(*)::text AS count FROM reviews WHERE deleted_at IS NULL")).rows[0]?.count??0);
}
export async function userFavorites(userId:string):Promise<string[]> {
  return (await getPool().query<{movieId:string}>('SELECT movie_id AS "movieId" FROM favorites WHERE user_id=$1 ORDER BY created_at DESC',[userId])).rows.map(row=>row.movieId);
}
export async function isFavorite(userId:string,movieId:string):Promise<boolean> {
  return Boolean((await getPool().query("SELECT 1 FROM favorites WHERE user_id=$1 AND movie_id=$2",[userId,movieId])).rowCount);
}
export async function setFavorite(userId:string,movieId:string,active:boolean) {
  if(active)await getPool().query("INSERT INTO favorites (user_id,movie_id,created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",[userId,movieId,now()]);
  else await getPool().query("DELETE FROM favorites WHERE user_id=$1 AND movie_id=$2",[userId,movieId]);
}
export async function saveReview(userId:string,displayName:string,movieId:string,rating:number,body:string) {
  const timestamp=now();
  const result=await getPool().query<{id:string}>(
    "INSERT INTO reviews (id,movie_id,user_id,display_name,rating,body,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$7) ON CONFLICT(user_id,movie_id) DO UPDATE SET rating=excluded.rating,body=excluded.body,updated_at=excluded.updated_at,deleted_at=NULL,deleted_by=NULL WHERE reviews.deleted_at IS NULL OR reviews.deleted_by=excluded.user_id RETURNING id",
    [crypto.randomUUID(),movieId,userId,displayName,rating,body,timestamp]);
  if(!result.rows[0])throw new Error("REVIEW_REMOVED");
  return result.rows[0].id;
}
export async function isAdmin(userId:string,_email?:string):Promise<boolean> {
  const result=await getPool().query<{role:string|null}>('SELECT role FROM "user" WHERE id=$1',[userId]);
  return result.rows[0]?.role?.split(",").includes("admin")??false;
}
export async function withinWriteLimit(userId:string,action:string,maxCount=30,windowSeconds=60):Promise<boolean> {
  const windowStart=Math.floor(now()/windowSeconds)*windowSeconds;
  const key=action+":"+userId+":"+windowStart;
  const result=await getPool().query<{count:number}>(
    "INSERT INTO api_rate_limits (key,window_start,count) VALUES ($1,$2,1) ON CONFLICT(key) DO UPDATE SET count=LEAST(api_rate_limits.count+1,$3) RETURNING count",
    [key,windowStart,maxCount+1]);
  return (result.rows[0]?.count??maxCount+1)<=maxCount;
}
export async function removeReview(reviewId:string,actorId:string,reason:string,admin:boolean) {
  const client=await getPool().connect();
  try {
    await client.query("BEGIN");
    const review=(await client.query<{userId:string;deletedAt:number|null}>('SELECT user_id AS "userId",deleted_at AS "deletedAt" FROM reviews WHERE id=$1 FOR UPDATE',[reviewId])).rows[0];
    if(!review||review.deletedAt){await client.query("ROLLBACK");return "missing";}
    if(!admin&&review.userId!==actorId){await client.query("ROLLBACK");return "forbidden";}
    const timestamp=now();
    await client.query("UPDATE reviews SET deleted_at=$1,deleted_by=$2 WHERE id=$3",[timestamp,actorId,reviewId]);
    await client.query("INSERT INTO moderation_audit (id,review_id,actor_id,action,reason,created_at) VALUES ($1,$2,$3,'delete',$4,$5)",[crypto.randomUUID(),reviewId,actorId,reason,timestamp]);
    await client.query("COMMIT");
    return "removed";
  } catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
}
