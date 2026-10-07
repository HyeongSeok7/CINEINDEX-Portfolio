import { getPool } from "./pg";
import { effectiveReviewsSql, movieIdentity } from "./data";
import {
  escapeLike,
  LIBRARY_PAGE_SIZE,
  type LibraryFilters,
  type LibraryView,
} from "./library-utils";

export type MovieRecord = {
  watched: boolean;
  watchedOn: string | null;
  hidden: boolean;
};
export type LibraryItem = MovieRecord & {
  movieId: string;
  title: string;
  originalTitle: string;
  saved: boolean;
  rating: number | null;
  reviewId: string | null;
  body: string;
  spoiler: boolean;
  updatedAt: number;
};
export type LibraryCounts = Record<LibraryView, number>;

const librarySql = `${effectiveReviewsSql}, own_reviews AS (
  SELECT * FROM effective_reviews WHERE user_id=$1
), record_films AS (
  SELECT COALESCE(link.tmdb_id,r.movie_id) AS movie_id,BOOL_OR(r.watched) AS watched,
    MAX(r.watched_on::text) FILTER (WHERE r.watched) AS watched_on,BOOL_OR(r.hidden) AS hidden,MAX(r.updated_at) AS updated_at
  FROM movie_records r LEFT JOIN movie_identity_links link ON link.kobis_id=r.movie_id
  WHERE r.user_id=$1 GROUP BY COALESCE(link.tmdb_id,r.movie_id)
), favorite_films AS (
  SELECT COALESCE(link.tmdb_id,f.movie_id) AS movie_id,MAX(f.created_at) AS created_at
  FROM favorites f LEFT JOIN movie_identity_links link ON link.kobis_id=f.movie_id
  WHERE f.user_id=$1 GROUP BY COALESCE(link.tmdb_id,f.movie_id)
), film_ids AS (
  SELECT canonical_movie_id AS movie_id FROM own_reviews UNION SELECT movie_id FROM record_films UNION SELECT movie_id FROM favorite_films
), library AS (
  SELECT ids.movie_id,COALESCE(mc.payload->>'title',ids.movie_id) AS title,COALESCE(mc.payload->>'originalTitle','') AS original_title,
    f.movie_id IS NOT NULL AND NOT COALESCE(r.watched,false) AS saved,
    COALESCE(r.watched,false) AS watched,r.watched_on,COALESCE(r.hidden,false) AS hidden,
    opinion.id AS review_id,opinion.rating,COALESCE(opinion.body,'') AS body,COALESCE(opinion.spoiler,false) AS spoiler,
    GREATEST(COALESCE(r.updated_at,0),COALESCE(f.created_at,0),COALESCE(opinion.updated_at,0)) AS updated_at,
    COALESCE(opinion.updated_at,0) AS review_updated_at,COALESCE(f.created_at,0) AS saved_at
  FROM film_ids ids LEFT JOIN record_films r ON r.movie_id=ids.movie_id
    LEFT JOIN favorite_films f ON f.movie_id=ids.movie_id LEFT JOIN own_reviews opinion ON opinion.canonical_movie_id=ids.movie_id
    LEFT JOIN movie_cache mc ON mc.id=ids.movie_id
)`;
const viewConditions: Record<LibraryView, string> = {
  saved: "saved",
  watched: "watched",
  ratings: "rating IS NOT NULL",
  reviews: "body<>''",
  hidden: "hidden",
};
const itemColumns = `movie_id AS "movieId",title,original_title AS "originalTitle",saved,watched,watched_on AS "watchedOn",hidden,
  review_id AS "reviewId",rating,body,spoiler,updated_at AS "updatedAt"`;

export async function userLibrary(
  userId: string,
  filters: LibraryFilters,
  matchedProviderIds: string[] = [],
) {
  const condition = viewConditions[filters.view];
  const search = `(title ILIKE $2 OR original_title ILIKE $2 OR movie_id ILIKE $2
    OR movie_id=ANY($3::text[]) OR ($4::boolean AND body ILIKE $2))`;
  const parameters = [
    userId,
    "%" + escapeLike(filters.q) + "%",
    matchedProviderIds,
    filters.view === "reviews",
  ];
  const summary = (
    await getPool().query<LibraryCounts & { total: number }>(
      `${librarySql} SELECT
    COUNT(*) FILTER (WHERE saved)::int AS saved,COUNT(*) FILTER (WHERE watched)::int AS watched,
    COUNT(*) FILTER (WHERE rating IS NOT NULL)::int AS ratings,COUNT(*) FILTER (WHERE body<>'')::int AS reviews,
    COUNT(*) FILTER (WHERE hidden)::int AS hidden,COUNT(*) FILTER (WHERE (${condition}) AND ${search})::int AS total FROM library`,
      parameters,
    )
  ).rows[0];
  const total = summary?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIBRARY_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const recent =
    filters.view === "ratings" || filters.view === "reviews"
      ? "review_updated_at"
      : filters.view === "saved"
        ? "saved_at"
        : "updated_at";
  const order =
    filters.sort === "title"
      ? "title ASC,movie_id ASC"
      : filters.sort === "rating"
        ? `rating DESC NULLS LAST,${recent} DESC,movie_id ASC`
        : `${recent} DESC,movie_id ASC`;
  const items = (
    await getPool().query<LibraryItem>(
      `${librarySql} SELECT ${itemColumns.replace('updated_at AS "updatedAt"', `${recent} AS "updatedAt"`)} FROM library
    WHERE (${condition}) AND ${search} ORDER BY ${order} LIMIT ${LIBRARY_PAGE_SIZE} OFFSET $5`,
      [...parameters, (page - 1) * LIBRARY_PAGE_SIZE],
    )
  ).rows;
  const counts: LibraryCounts = {
    saved: summary?.saved ?? 0,
    watched: summary?.watched ?? 0,
    ratings: summary?.ratings ?? 0,
    reviews: summary?.reviews ?? 0,
    hidden: summary?.hidden ?? 0,
  };
  return { items, counts, total, page, totalPages };
}

export async function movieRecord(
  userId: string,
  movieId: string,
): Promise<MovieRecord> {
  const identity = await movieIdentity(movieId);
  const result = await getPool().query<MovieRecord>(
    `SELECT COALESCE(BOOL_OR(watched),false) AS watched,
    MAX(watched_on::text) FILTER (WHERE watched) AS "watchedOn",COALESCE(BOOL_OR(hidden),false) AS hidden
    FROM movie_records WHERE user_id=$1 AND movie_id=ANY($2::text[])`,
    [userId, identity.ids],
  );
  return result.rows[0];
}

export async function knownUserMovie(
  userId: string,
  movieId: string,
): Promise<boolean> {
  const identity = await movieIdentity(movieId);
  const result = await getPool().query(
    `SELECT 1 FROM (
    SELECT movie_id FROM favorites WHERE user_id=$1 UNION SELECT movie_id FROM movie_records WHERE user_id=$1
    UNION SELECT movie_id FROM reviews WHERE user_id=$1
  ) records WHERE movie_id=ANY($2::text[]) LIMIT 1`,
    [userId, identity.ids],
  );
  return Boolean(result.rowCount);
}

export async function hasUnlinkedKobisRecords(
  userId: string,
): Promise<boolean> {
  return Boolean(
    (
      await getPool().query(
        `SELECT 1 FROM (
    SELECT movie_id FROM favorites WHERE user_id=$1 UNION SELECT movie_id FROM movie_records WHERE user_id=$1
    UNION SELECT movie_id FROM reviews WHERE user_id=$1 AND deleted_at IS NULL
  ) records LEFT JOIN movie_identity_links link ON link.kobis_id=records.movie_id
  WHERE records.movie_id LIKE 'kobis-%' AND link.tmdb_id IS NULL LIMIT 1`,
        [userId],
      )
    ).rowCount,
  );
}

export async function setMovieRecord(
  userId: string,
  movieId: string,
  action: "watched" | "hidden",
  active: boolean,
  watchedOn: string | null,
) {
  const identity = await movieIdentity(movieId);
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",
      [userId, identity.canonicalId],
    );
    const field = action === "watched" ? "watched" : "hidden";
    // Clear previous linked representations before writing the original source ID.
    // This also makes cancellation work from either verified detail page.
    await client.query(
      `UPDATE movie_records SET ${field}=false${action === "watched" ? ",watched_on=NULL" : ""},updated_at=$3
      WHERE user_id=$1 AND movie_id=ANY($2::text[])`,
      [userId, identity.ids, Math.floor(Date.now() / 1000)],
    );
    if (active) {
      const timestamp = Math.floor(Date.now() / 1000);
      await client.query(
        `INSERT INTO movie_records(user_id,movie_id,watched,watched_on,hidden,updated_at)
        VALUES ($1,$2,$3,$4::date,$5,$6) ON CONFLICT(user_id,movie_id) DO UPDATE SET ${field}=true,
        ${action === "watched" ? "watched_on=excluded.watched_on," : ""}updated_at=excluded.updated_at`,
        [
          userId,
          movieId,
          action === "watched",
          action === "watched" ? watchedOn : null,
          action === "hidden",
          timestamp,
        ],
      );
      if (action === "watched")
        await client.query(
          "DELETE FROM favorites WHERE user_id=$1 AND movie_id=ANY($2::text[])",
          [userId, identity.ids],
        );
    }
    await client.query(
      "DELETE FROM movie_records WHERE user_id=$1 AND movie_id=ANY($2::text[]) AND NOT watched AND NOT hidden",
      [userId, identity.ids],
    );
    const result = await client.query<MovieRecord>(
      `SELECT COALESCE(BOOL_OR(watched),false) AS watched,
      MAX(watched_on::text) FILTER (WHERE watched) AS "watchedOn",COALESCE(BOOL_OR(hidden),false) AS hidden
      FROM movie_records WHERE user_id=$1 AND movie_id=ANY($2::text[])`,
      [userId, identity.ids],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function recommendationSignals(userId: string) {
  const [favorites, reviews, excluded] = await Promise.all([
    getPool().query<{ movieId: string }>(
      `SELECT DISTINCT COALESCE(link.tmdb_id,f.movie_id) AS "movieId"
      FROM favorites f LEFT JOIN movie_identity_links link ON link.kobis_id=f.movie_id WHERE f.user_id=$1`,
      [userId],
    ),
    getPool().query<{ movieId: string; rating: number }>(
      `${effectiveReviewsSql}
      SELECT canonical_movie_id AS "movieId",rating FROM effective_reviews WHERE user_id=$1 ORDER BY updated_at DESC`,
      [userId],
    ),
    getPool().query<{ movieId: string; hidden: boolean }>(
      `SELECT COALESCE(link.tmdb_id,r.movie_id) AS "movieId",BOOL_OR(r.hidden) AS hidden
      FROM movie_records r LEFT JOIN movie_identity_links link ON link.kobis_id=r.movie_id WHERE r.user_id=$1 AND (r.watched OR r.hidden)
      GROUP BY COALESCE(link.tmdb_id,r.movie_id)`,
      [userId],
    ),
  ]);
  return {
    favoriteIds: favorites.rows.map((row) => row.movieId),
    reviews: reviews.rows,
    excludedIds: excluded.rows.map((row) => row.movieId),
    hiddenIds: excluded.rows
      .filter((row) => row.hidden)
      .map((row) => row.movieId),
  };
}
