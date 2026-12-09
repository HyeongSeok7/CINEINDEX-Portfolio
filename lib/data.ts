import type { Movie } from "./catalog";
import { bayesianScore, type ReviewStat } from "./ranking";
import { rankingGenreNames } from "./ranking-genres";
import { getPool } from "./pg";
import { canonicalMovieId, isKobisMovieId, isTmdbMovieId, linkedMovieIds, type VerifiedMovieLink } from "./movie-identity";
import { MOVIE_REVIEWS_PAGE_SIZE, parseReviewPage } from "./review-pagination";

export type Review = {
  id: string; movieId: string; userId: string; displayName: string;
  rating: number; body: string; spoiler: boolean; createdAt: number; updatedAt: number;
};
const now = () => Math.floor(Date.now() / 1000);
export function databaseReady() { return Boolean(process.env.DATABASE_URL); }

const movieLinkColumns = 'kobis_id AS "kobisId",tmdb_id AS "tmdbId",verified_by AS "verifiedBy",verified_at AS "verifiedAt",evidence';

export async function verifiedMovieLink(movieId: string): Promise<VerifiedMovieLink | null> {
  if (!isKobisMovieId(movieId) && !isTmdbMovieId(movieId)) return null;
  const result = await getPool().query<VerifiedMovieLink>(
    `SELECT ${movieLinkColumns} FROM movie_identity_links WHERE kobis_id=$1 OR tmdb_id=$1 LIMIT 1`, [movieId]);
  return result.rows[0] ?? null;
}

export async function movieIdentity(movieId: string): Promise<{ canonicalId: string; ids: string[]; link: VerifiedMovieLink | null }> {
  const link = await verifiedMovieLink(movieId);
  return { canonicalId: canonicalMovieId(movieId, link), ids: linkedMovieIds(movieId, link), link };
}

export async function listVerifiedMovieLinks(): Promise<VerifiedMovieLink[]> {
  return (await getPool().query<VerifiedMovieLink>(
    `SELECT ${movieLinkColumns} FROM movie_identity_links ORDER BY verified_at DESC LIMIT 100`)).rows;
}

export async function verifiedMovieLinksForKobis(movieCodes: readonly string[]): Promise<VerifiedMovieLink[]> {
  const ids = [...new Set(movieCodes)].filter(code => /^\d{8}$/.test(code)).slice(0, 10).map(code => "kobis-" + code);
  if (!ids.length || !databaseReady()) return [];
  return (await getPool().query<VerifiedMovieLink>(
    `SELECT ${movieLinkColumns} FROM movie_identity_links WHERE kobis_id=ANY($1::text[])`, [ids])).rows;
}

export type MovieLinkAudit = {
  id: string; kobisId: string; tmdbId: string; action: "link" | "unlink";
  reason: string; createdAt: number;
};

export async function listMovieLinkAudit(): Promise<MovieLinkAudit[]> {
  return (await getPool().query<MovieLinkAudit>(`SELECT id,kobis_id AS "kobisId",tmdb_id AS "tmdbId",
    action,reason,created_at AS "createdAt" FROM movie_identity_link_audit
    ORDER BY created_at DESC LIMIT 50`)).rows;
}

export async function createVerifiedMovieLink(kobisId: string, tmdbId: string, verifiedBy: string, evidence: string): Promise<"linked" | "already" | "conflict"> {
  if (!isKobisMovieId(kobisId) || !isTmdbMovieId(tmdbId) || evidence.trim().length < 10 || evidence.length > 500) {
    throw new Error("INVALID_MOVIE_LINK");
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const timestamp = now();
    const result = await client.query(
      `INSERT INTO movie_identity_links(kobis_id,tmdb_id,verified_by,verified_at,evidence)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING kobis_id`,
      [kobisId, tmdbId, verifiedBy, timestamp, evidence.trim()]);
    if (result.rowCount) {
      await client.query(`INSERT INTO movie_identity_link_audit(id,kobis_id,tmdb_id,actor_id,action,reason,created_at)
        VALUES ($1,$2,$3,$4,'link',$5,$6)`,
      [crypto.randomUUID(), kobisId, tmdbId, verifiedBy, evidence.trim(), timestamp]);
      await client.query("COMMIT");
      return "linked";
    }
    const existing = await client.query<{ kobisId: string; tmdbId: string }>(
      'SELECT kobis_id AS "kobisId",tmdb_id AS "tmdbId" FROM movie_identity_links WHERE kobis_id=$1 OR tmdb_id=$2',
      [kobisId, tmdbId]);
    await client.query("COMMIT");
    return existing.rows.some(row => row.kobisId === kobisId && row.tmdbId === tmdbId) ? "already" : "conflict";
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function removeVerifiedMovieLink(kobisId: string, tmdbId: string, actorId: string, reason: string): Promise<"removed" | "missing" | "conflict"> {
  if (!isKobisMovieId(kobisId) || !isTmdbMovieId(tmdbId) || reason.trim().length < 10 || reason.length > 500) {
    throw new Error("INVALID_MOVIE_LINK");
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const link = (await client.query<{ tmdbId: string }>(
      'SELECT tmdb_id AS "tmdbId" FROM movie_identity_links WHERE kobis_id=$1 FOR UPDATE', [kobisId])).rows[0];
    if (!link) { await client.query("ROLLBACK"); return "missing"; }
    if (link.tmdbId !== tmdbId) { await client.query("ROLLBACK"); return "conflict"; }
    await client.query("DELETE FROM movie_identity_links WHERE kobis_id=$1 AND tmdb_id=$2", [kobisId, tmdbId]);
    await client.query(`INSERT INTO movie_identity_link_audit(id,kobis_id,tmdb_id,actor_id,action,reason,created_at)
      VALUES ($1,$2,$3,$4,'unlink',$5,$6)`,
      [crypto.randomUUID(), kobisId, tmdbId, actorId, reason.trim(), now()]);
    await client.query("COMMIT");
    return "removed";
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

// One active opinion per member and verified film. Existing duplicate records
// remain in the database for audit/history, but only the most recently edited
// review participates in ratings and is shown to visitors.
export const effectiveReviewsSql = `WITH blocked_opinions AS (
  SELECT DISTINCT r.user_id,COALESCE(link.tmdb_id,r.movie_id) AS canonical_movie_id
  FROM reviews r LEFT JOIN movie_identity_links link ON link.kobis_id=r.movie_id
  WHERE r.deleted_at IS NOT NULL AND r.deleted_by IS NOT NULL AND r.deleted_by<>r.user_id
), effective_reviews AS (
  SELECT DISTINCT ON (r.user_id,COALESCE(link.tmdb_id,r.movie_id))
    r.id,r.movie_id,r.user_id,r.display_name,r.rating,r.body,r.spoiler,r.created_at,r.updated_at,
    COALESCE(link.tmdb_id,r.movie_id) AS canonical_movie_id
  FROM reviews r LEFT JOIN movie_identity_links link ON link.kobis_id=r.movie_id
  WHERE r.deleted_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM blocked_opinions blocked WHERE blocked.user_id=r.user_id
      AND blocked.canonical_movie_id=COALESCE(link.tmdb_id,r.movie_id))
  ORDER BY r.user_id,COALESCE(link.tmdb_id,r.movie_id),r.updated_at DESC,r.created_at DESC,r.id DESC
)`;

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
const retainedMovieReferenceSql = `SELECT 1 FROM (
  SELECT movie_id FROM reviews WHERE deleted_at IS NULL
  UNION ALL SELECT movie_id FROM favorites UNION ALL SELECT movie_id FROM movie_records
  UNION ALL SELECT unnest(seed_movie_ids) FROM user_taste_preferences
) records LEFT JOIN movie_identity_links link ON link.kobis_id=records.movie_id
WHERE COALESCE(link.tmdb_id,records.movie_id)=movie_cache.id`;
export async function cachedMoviesByIds(ids: string[], includeStale = false): Promise<Movie[]> {
  const uniqueIds = [...new Set(ids)].slice(0, 100);
  if (!uniqueIds.length) return [];
  const cutoff = includeStale ? now() - 14 * 86400 : now();
  const result = await getPool().query<{ payload: Movie }>(
    `SELECT payload FROM movie_cache WHERE id=ANY($1::text[])
      AND (expires_at > $2 OR ($3::boolean AND EXISTS (${retainedMovieReferenceSql})))`,
    [uniqueIds, cutoff, includeStale]);
  return result.rows.map(row => row.payload);
}
export async function cacheReviewedMovie(movie: Movie): Promise<void> {
  // KOBIS API terms do not permit keeping their result payload in our cache.
  if (movie.source === "kobis" || isKobisMovieId(movie.id)) return;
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
    for (const movie of movies.filter(movie => movie.source !== "kobis" && !isKobisMovieId(movie.id))) await client.query(
      "INSERT INTO movie_cache (id,payload,updated_at,expires_at) VALUES ($1,$2::jsonb,$3,$4) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at,expires_at=excluded.expires_at",
      [movie.id, JSON.stringify(movie), timestamp, timestamp + 7 * 86400]);
    await client.query(`DELETE FROM movie_cache WHERE expires_at < $1 AND NOT EXISTS (${retainedMovieReferenceSql})`, [timestamp - 14 * 86400]);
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
export async function reviewStats(movieIds?: readonly string[]): Promise<Map<string, ReviewStat>> {
  const result = await getPool().query<{movieId:string;count:string;average:number}>(
    `${effectiveReviewsSql} SELECT canonical_movie_id AS "movieId",COUNT(*)::text AS count,
      AVG(rating)::float8 AS average FROM effective_reviews
      ${movieIds ? "WHERE canonical_movie_id=ANY($1::text[])" : ""} GROUP BY canonical_movie_id`, movieIds ? [movieIds] : []);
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
  const scored = `${effectiveReviewsSql}, scored AS (
    SELECT canonical_movie_id AS movie_id, COUNT(*)::int AS review_count, AVG(rating)::float8 AS average,
      (SUM(rating)::float8 / 2 + 17.5) / (COUNT(*) + 5) AS score
    FROM effective_reviews GROUP BY canonical_movie_id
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
const canonicalReviewColumns = 'id,canonical_movie_id AS "movieId",user_id AS "userId",display_name AS "displayName",rating,body,spoiler,created_at AS "createdAt",updated_at AS "updatedAt"';
export type MovieReviewPage = { items: Review[]; total: number; page: number; totalPages: number };

export async function movieReviewPage(movieId: string, requestedPage = 1): Promise<MovieReviewPage> {
  const identity = await movieIdentity(movieId);
  // Count, clamp and select in one snapshot, including an empty result after deletion.
  const result = await getPool().query<MovieReviewPage>(`${effectiveReviewsSql}, film_reviews AS (
    SELECT * FROM effective_reviews WHERE canonical_movie_id=$1
  ), review_count AS (
    SELECT COUNT(*)::int AS total FROM film_reviews
  ), page_count AS (
    SELECT total,GREATEST(1,CEIL(total::numeric / $3)::int) AS "totalPages" FROM review_count
  ), current_page AS (
    SELECT total,"totalPages",LEAST($2::int,"totalPages") AS page FROM page_count
  )
  SELECT current_page.*,COALESCE((
    SELECT json_agg(paged ORDER BY paged."createdAt" DESC,paged.id DESC) FROM (
      SELECT ${canonicalReviewColumns} FROM film_reviews
      ORDER BY created_at DESC,id DESC LIMIT $3 OFFSET ((current_page.page-1)*$3)
    ) paged
  ),'[]'::json) AS items FROM current_page`,
  [identity.canonicalId, parseReviewPage(requestedPage), MOVIE_REVIEWS_PAGE_SIZE]);
  return result.rows[0];
}
export async function userReview(userId:string,movieId:string):Promise<Review|null> {
  const identity = await movieIdentity(movieId);
  return (await getPool().query<Review>(`${effectiveReviewsSql}
    SELECT ${canonicalReviewColumns} FROM effective_reviews WHERE user_id=$1 AND canonical_movie_id=$2`,
    [userId, identity.canonicalId])).rows[0]??null;
}
export async function userReviews(userId:string):Promise<Review[]> {
  return (await getPool().query<Review>(`${effectiveReviewsSql}
    SELECT ${canonicalReviewColumns} FROM effective_reviews WHERE user_id=$1 ORDER BY updated_at DESC`,[userId])).rows;
}
export async function allReviews(page=1):Promise<Review[]> {
  return (await getPool().query<Review>(`${effectiveReviewsSql}
    SELECT ${canonicalReviewColumns} FROM effective_reviews ORDER BY created_at DESC LIMIT 50 OFFSET $1`,
    [(Math.max(1,page)-1)*50])).rows;
}
export async function activeReviewCount():Promise<number> {
  return Number((await getPool().query<{count:string}>(
    `${effectiveReviewsSql} SELECT COUNT(*)::text AS count FROM effective_reviews`)).rows[0]?.count??0);
}
export async function userFavorites(userId:string):Promise<string[]> {
  return (await getPool().query<{movieId:string}>(`SELECT canonical_id AS "movieId" FROM (
    SELECT COALESCE(link.tmdb_id,f.movie_id) AS canonical_id,MAX(f.created_at) AS most_recent
    FROM favorites f LEFT JOIN movie_identity_links link ON link.kobis_id=f.movie_id
    WHERE f.user_id=$1 GROUP BY COALESCE(link.tmdb_id,f.movie_id)
  ) favorite_films ORDER BY most_recent DESC`,[userId])).rows.map(row=>row.movieId);
}
export async function isFavorite(userId:string,movieId:string):Promise<boolean> {
  const identity = await movieIdentity(movieId);
  return Boolean((await getPool().query("SELECT 1 FROM favorites WHERE user_id=$1 AND movie_id=ANY($2::text[]) LIMIT 1",[userId,identity.ids])).rowCount);
}
export async function setFavorite(userId:string,movieId:string,active:boolean) {
  const identity = await movieIdentity(movieId);
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",[userId,identity.canonicalId]);
    if(active){
      // Keep the original provider ID. If an incorrect admin link is undone,
      // the member's pre-existing favorite returns to its original page.
      await client.query("INSERT INTO favorites (user_id,movie_id,created_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",[userId,movieId,now()]);
      await client.query("UPDATE movie_records SET watched=false,watched_on=NULL WHERE user_id=$1 AND movie_id=ANY($2::text[])",[userId,identity.ids]);
      await client.query("DELETE FROM movie_records WHERE user_id=$1 AND movie_id=ANY($2::text[]) AND NOT watched AND NOT hidden",[userId,identity.ids]);
    }else await client.query("DELETE FROM favorites WHERE user_id=$1 AND movie_id=ANY($2::text[])",[userId,identity.ids]);
    await client.query("COMMIT");
  } catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
}
export async function saveReview(userId:string,displayName:string,movieId:string,rating:number,body:string,spoiler=false) {
  const identity=await movieIdentity(movieId);
  const client=await getPool().connect();
  const newId=crypto.randomUUID();
  try{
    await client.query("BEGIN");
    // Prevent concurrent writes through the two detail pages from creating a
    // second active opinion for the same verified film and member.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",[userId,identity.canonicalId]);
    const existing=(await client.query<{id:string;deletedAt:number|null;deletedBy:string|null}>(
      `SELECT id,deleted_at AS "deletedAt",deleted_by AS "deletedBy" FROM reviews
       WHERE user_id=$1 AND movie_id=ANY($2::text[])
       ORDER BY (deleted_at IS NULL) DESC,updated_at DESC,created_at DESC,id DESC FOR UPDATE`,
      [userId,identity.ids])).rows;
    if(existing.some(row=>row.deletedAt!==null&&row.deletedBy!==null&&row.deletedBy!==userId))throw new Error("REVIEW_REMOVED");
    const selected=existing[0];
    const timestamp=now();
    if(selected){
      await client.query(`UPDATE reviews SET display_name=$1,rating=$2,body=$3,updated_at=$4,spoiler=$6,
        deleted_at=NULL,deleted_by=NULL WHERE id=$5`,[displayName,rating,body,timestamp,selected.id,spoiler&&Boolean(body)]);
    }else{
      await client.query(`INSERT INTO reviews(id,movie_id,user_id,display_name,rating,body,created_at,updated_at,spoiler)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8)`,[newId,movieId,userId,displayName,rating,body,timestamp,spoiler&&Boolean(body)]);
    }
    await client.query("COMMIT");
    return selected?.id??newId;
  }catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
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
    const candidate=(await client.query<{userId:string;movieId:string}>(
      'SELECT user_id AS "userId",movie_id AS "movieId" FROM reviews WHERE id=$1',[reviewId])).rows[0];
    if(!candidate){await client.query("ROLLBACK");return "missing";}
    if(!admin&&candidate.userId!==actorId){await client.query("ROLLBACK");return "forbidden";}
    const link=(await client.query<VerifiedMovieLink>(
      `SELECT ${movieLinkColumns} FROM movie_identity_links WHERE kobis_id=$1 OR tmdb_id=$1 LIMIT 1`,[candidate.movieId])).rows[0]??null;
    const ids=linkedMovieIds(candidate.movieId,link);
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",[candidate.userId,canonicalMovieId(candidate.movieId,link)]);
    const review=(await client.query<{userId:string;deletedAt:number|null}>(
      'SELECT user_id AS "userId",deleted_at AS "deletedAt" FROM reviews WHERE id=$1 FOR UPDATE',[reviewId])).rows[0];
    if(!review||review.deletedAt){await client.query("ROLLBACK");return "missing";}
    if(!admin&&review.userId!==actorId){await client.query("ROLLBACK");return "forbidden";}
    const related=(await client.query<{id:string}>(
      `SELECT id FROM reviews WHERE user_id=$1 AND movie_id=ANY($2::text[]) AND deleted_at IS NULL ORDER BY id FOR UPDATE`,
      [review.userId,ids])).rows;
    const timestamp=now();
    for(const row of related){
      await client.query("UPDATE reviews SET deleted_at=$1,deleted_by=$2 WHERE id=$3",[timestamp,actorId,row.id]);
      await client.query("INSERT INTO moderation_audit (id,review_id,actor_id,action,reason,created_at) VALUES ($1,$2,$3,'delete',$4,$5)",[crypto.randomUUID(),row.id,actorId,reason,timestamp]);
      if(admin)await client.query("UPDATE review_reports SET status='actioned',resolved_at=$1,resolved_by=$2 WHERE review_id=$3 AND status='open'",[timestamp,actorId,row.id]);
    }
    await client.query("COMMIT");
    return "removed";
  } catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
}
