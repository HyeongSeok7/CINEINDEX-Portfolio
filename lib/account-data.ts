import { getPool } from "./pg";
import { canonicalMovieId, linkedMovieIds, type VerifiedMovieLink } from "./movie-identity";

const now = () => Math.floor(Date.now() / 1000);

export type ReviewReport = {
  id: string;
  reviewId: string;
  movieId: string;
  movieTitle: string;
  displayName: string;
  rating: number;
  body: string;
  reason: string;
  status: "open" | "dismissed" | "actioned";
  createdAt: number;
  deletedAt: number | null;
};

export async function createReviewReport(reviewId: string, reporterId: string, reason: string): Promise<"created" | "duplicate" | "own" | "missing"> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const review = (await client.query<{ userId: string }>(
      'SELECT user_id AS "userId" FROM reviews WHERE id=$1 AND deleted_at IS NULL FOR UPDATE', [reviewId])).rows[0];
    if (!review) { await client.query("ROLLBACK"); return "missing"; }
    if (review.userId === reporterId) { await client.query("ROLLBACK"); return "own"; }
    const inserted = await client.query(
      "INSERT INTO review_reports (id,review_id,reporter_id,reason,created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (review_id,reporter_id) DO NOTHING RETURNING id",
      [crypto.randomUUID(), reviewId, reporterId, reason, now()]);
    await client.query("COMMIT");
    return inserted.rowCount ? "created" : "duplicate";
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function reviewReports(page = 1): Promise<ReviewReport[]> {
  const result = await getPool().query<ReviewReport>(`
    SELECT rr.id,rr.review_id AS "reviewId",r.movie_id AS "movieId",
      COALESCE(mc.payload->>'title',r.movie_id) AS "movieTitle",
      r.display_name AS "displayName",r.rating,r.body,rr.reason,rr.status,
      rr.created_at AS "createdAt",r.deleted_at AS "deletedAt"
    FROM review_reports rr JOIN reviews r ON r.id=rr.review_id
      LEFT JOIN movie_identity_links link ON link.kobis_id=r.movie_id
      LEFT JOIN movie_cache mc ON mc.id=COALESCE(link.tmdb_id,r.movie_id)
    ORDER BY CASE WHEN rr.status='open' THEN 0 ELSE 1 END,
      rr.created_at DESC LIMIT 50 OFFSET $1`, [(Math.max(1, page) - 1) * 50]);
  return result.rows;
}

export async function reviewReportCount(): Promise<number> {
  const result = await getPool().query<{ count: string }>("SELECT COUNT(*)::text AS count FROM review_reports");
  return Number(result.rows[0]?.count ?? 0);
}

export async function resolveReviewReport(id: string, actorId: string, action: "dismiss" | "delete"): Promise<"resolved" | "missing" | "already"> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Read the review ID before locking. For deletion, use the same advisory
    // lock and ordered row locks as saveReview/removeReview. A verified link
    // may represent two historical rows by one member; both must be removed
    // so neither can reappear if an incorrect link is later undone.
    const lookup = (await client.query<{ reviewId: string }>(
      'SELECT review_id AS "reviewId" FROM review_reports WHERE id=$1', [id])).rows[0];
    if (!lookup) { await client.query("ROLLBACK"); return "missing"; }
    let related: { id: string; deletedAt: number | null }[] = [];
    if (action === "delete") {
      const candidate = (await client.query<{ userId: string; movieId: string }>(
        'SELECT user_id AS "userId",movie_id AS "movieId" FROM reviews WHERE id=$1', [lookup.reviewId])).rows[0];
      if (!candidate) { await client.query("ROLLBACK"); return "missing"; }
      const link = (await client.query<VerifiedMovieLink>(
        'SELECT kobis_id AS "kobisId",tmdb_id AS "tmdbId",verified_by AS "verifiedBy",verified_at AS "verifiedAt",evidence FROM movie_identity_links WHERE kobis_id=$1 OR tmdb_id=$1 LIMIT 1 FOR SHARE',
        [candidate.movieId])).rows[0] ?? null;
      const ids = linkedMovieIds(candidate.movieId, link);
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
        [candidate.userId, canonicalMovieId(candidate.movieId, link)]);
      related = (await client.query<{ id: string; deletedAt: number | null }>(
        'SELECT id,deleted_at AS "deletedAt" FROM reviews WHERE user_id=$1 AND movie_id=ANY($2::text[]) ORDER BY id FOR UPDATE',
        [candidate.userId, ids])).rows;
    }
    const report = (await client.query<{ status: string }>(
      'SELECT status FROM review_reports WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (!report) { await client.query("ROLLBACK"); return "missing"; }
    if (report.status !== "open") { await client.query("ROLLBACK"); return "already"; }
    const timestamp = now();
    if (action === "delete") {
      for (const review of related.filter(row => row.deletedAt === null)) {
        await client.query('UPDATE reviews SET deleted_at=$1,deleted_by=$2 WHERE id=$3', [timestamp, actorId, review.id]);
        await client.query(
          "INSERT INTO moderation_audit (id,review_id,actor_id,action,reason,created_at) VALUES ($1,$2,$3,'delete',$4,$5)",
          [crypto.randomUUID(), review.id, actorId, `신고 검토 (${id})`, timestamp]);
      }
      await client.query(
        "UPDATE review_reports SET status='actioned',resolved_at=$2,resolved_by=$3 WHERE review_id=ANY($1::text[]) AND status='open'",
        [[...new Set([lookup.reviewId, ...related.map(row => row.id)])], timestamp, actorId]);
    } else {
      await client.query(
        "UPDATE review_reports SET status='dismissed',resolved_at=$2,resolved_by=$3 WHERE id=$1 AND status='open'",
        [id, timestamp, actorId]);
    }
    await client.query("COMMIT");
    return "resolved";
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

export async function deleteMemberData(userId: string): Promise<"deleted" | "admin" | "missing"> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const row = (await client.query<{ role: string | null; email: string }>(
      'SELECT role,email FROM "user" WHERE id=$1 FOR UPDATE', [userId])).rows[0];
    if (!row) { await client.query("ROLLBACK"); return "missing"; }
    if (row.role?.split(",").includes("admin")) { await client.query("ROLLBACK"); return "admin"; }
    // Reviews, favorites, sessions, credential accounts and reports are
    // removed by FK cascades. Audit rows have no FK and need explicit erasure.
    await client.query(
      "DELETE FROM moderation_audit WHERE actor_id=$1 OR review_id IN (SELECT id FROM reviews WHERE user_id=$1)", [userId]);
    await client.query('DELETE FROM verification WHERE value=$1 OR value=$2', [userId, row.email]);
    await client.query("DELETE FROM api_rate_limits WHERE key LIKE '%' || ':' || $1 || ':%'", [userId]);
    await client.query('DELETE FROM "user" WHERE id=$1', [userId]);
    await client.query("COMMIT");
    return "deleted";
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
