import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { Pool } from "pg";

if (!process.env.TEST_DATABASE_URL) {
  test(
    "library database integration (requires TEST_DATABASE_URL)",
    { skip: true },
    () => {},
  );
} else {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (error) {
        if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier))
          return nextResolve(specifier + ".ts", context);
        throw error;
      }
    },
  });
  const schemaName =
    "cineindex_test_" + crypto.randomUUID().replaceAll("-", "");
  // Neon pooled endpoints reject startup search_path; isolate tests through
  // the direct endpoint instead. No production tables are used by this pool.
  const testConnection = new URL(process.env.TEST_DATABASE_URL);
  if (testConnection.hostname.endsWith(".neon.tech"))
    testConnection.hostname = testConnection.hostname.replace("-pooler.", ".");
  const adminPool = new Pool({
    connectionString: process.env.TEST_DATABASE_URL,
    max: 1,
  });
  const pool = new Pool({
    connectionString: testConnection.href,
    options: "-c search_path=" + schemaName,
    max: 4,
  });
  const schemaSql = await readFile(
    new URL("../db/pg-schema.sql", import.meta.url),
    "utf8",
  );
  globalThis.cineindexPool = pool;
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const data = await import("../lib/data.ts");
  const library = await import("../lib/library-data.ts");
  const taste = await import("../lib/taste-data.ts");
  const operations = await import("../lib/operations-data.ts");
  const filters = (view = "saved", q = "", sort = "recent", page = 1) => ({
    view,
    q,
    sort,
    page,
  });

  before(async () => {
    await adminPool.query(`CREATE SCHEMA "${schemaName}"`);
    await pool.query(
      'CREATE TABLE "user"(id text PRIMARY KEY,role text,email text)',
    );
    await pool.query(
      'INSERT INTO "user"(id,role,email) VALUES ($1,$2,$3),($4,$5,$6)',
      [
        "member-a",
        "user",
        "a@example.invalid",
        "member-b",
        "user",
        "b@example.invalid",
      ],
    );
    // A real pre-upgrade row checks that the additive migration preserves data.
    await pool.query(`CREATE TABLE reviews(id text PRIMARY KEY,movie_id text NOT NULL,user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      display_name text NOT NULL,rating integer NOT NULL,body text NOT NULL DEFAULT '',created_at bigint NOT NULL,updated_at bigint NOT NULL,
      deleted_at bigint,deleted_by text,UNIQUE(user_id,movie_id))`);
    await pool.query(
      "INSERT INTO reviews VALUES ('legacy','tmdb-1','member-a','관객',8,'기존 리뷰',1,1,NULL,NULL)",
    );
    await pool.query(schemaSql);
    await pool.query(schemaSql);
    for (let index = 1; index <= 28; index++) {
      await pool.query("INSERT INTO favorites VALUES ($1,$2,$3)", [
        "member-a",
        `tmdb-${index}`,
        index,
      ]);
      await pool.query("INSERT INTO movie_cache VALUES ($1,$2::jsonb,$3,$4)", [
        `tmdb-${index}`,
        JSON.stringify({
          id: `tmdb-${index}`,
          title:
            index === 3
              ? "100% 영화"
              : `Movie ${String(index).padStart(2, "0")}`,
          originalTitle: `Original ${index}`,
          genres: ["드라마"],
          source: "tmdb",
        }),
        1,
        1,
      ]);
    }
    await pool.query("INSERT INTO favorites VALUES ('member-b','tmdb-99',100)");
  });
  after(async () => {
    await pool.end();
    // The target is generated here and validated before removing test data.
    assert.match(schemaName, /^cineindex_test_[a-f0-9]{32}$/);
    await adminPool.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
    await adminPool.end();
    delete globalThis.cineindexPool;
  });

  test("additive migration preserves old reviews and initializes their spoiler flag", async () => {
    const review = await data.userReview("member-a", "tmdb-1");
    assert.equal(review.body, "기존 리뷰");
    assert.equal(review.spoiler, false);
  });
  test("library pagination searches all own rows and never returns another member's data", async () => {
    const page = await library.userLibrary(
      "member-a",
      filters("saved", "", "recent", 2),
    );
    assert.equal(page.total, 28);
    assert.equal(page.items.length, 12);
    assert.equal(page.totalPages, 3);
    assert.equal(page.items[0].movieId, "tmdb-16");
    const last = await library.userLibrary(
      "member-a",
      filters("saved", "", "recent", 999),
    );
    assert.equal(last.page, 3);
    assert.equal(last.items.length, 4);
    const literal = await library.userLibrary(
      "member-a",
      filters("saved", "100%"),
    );
    assert.deepEqual(
      literal.items.map((row) => row.movieId),
      ["tmdb-3"],
    );
    assert.equal(
      (await library.userLibrary("member-a", filters("saved", "tmdb-99")))
        .total,
      0,
    );
    const title = await library.userLibrary(
      "member-a",
      filters("saved", "Movie", "title"),
    );
    assert.equal(title.items[0].title, "Movie 01");
  });
  test("watched and hidden settings share a verified identity, undo independently and survive repeated writes", async () => {
    await pool.query(
      "INSERT INTO movie_identity_links VALUES ('kobis-00000001','tmdb-1','member-a',1,'테스트용 검증 근거')",
    );
    await pool.query(
      "INSERT INTO favorites VALUES ('member-a','kobis-00000001',100)",
    );
    await library.setMovieRecord(
      "member-a",
      "kobis-00000001",
      "watched",
      true,
      "2024-02-29",
    );
    assert.equal(await data.isFavorite("member-a", "tmdb-1"), false);
    assert.deepEqual(await library.movieRecord("member-a", "tmdb-1"), {
      watched: true,
      watchedOn: "2024-02-29",
      hidden: false,
    });
    await library.setMovieRecord("member-a", "tmdb-1", "hidden", true, null);
    await library.setMovieRecord("member-a", "tmdb-1", "watched", false, null);
    assert.deepEqual(await library.movieRecord("member-a", "kobis-00000001"), {
      watched: false,
      watchedOn: null,
      hidden: true,
    });
    let signals = await library.recommendationSignals("member-a");
    assert.equal(signals.hiddenIds.includes("tmdb-1"), true);
    await library.setMovieRecord(
      "member-a",
      "kobis-00000001",
      "hidden",
      false,
      null,
    );
    signals = await library.recommendationSignals("member-a");
    assert.equal(signals.excludedIds.includes("tmdb-1"), false);
    await library.setMovieRecord("member-a", "tmdb-2", "watched", true, null);
    await library.setMovieRecord("member-a", "tmdb-2", "watched", true, null);
    assert.equal(
      (await library.userLibrary("member-a", filters("watched"))).total,
      1,
    );
    await data.setFavorite("member-a", "tmdb-2", true);
    assert.equal(
      (await library.movieRecord("member-a", "tmdb-2")).watched,
      false,
    );
  });
  test("concurrent watch and save writes cannot put a film in both lists", async () => {
    await Promise.all([
      data.setFavorite("member-a", "tmdb-4", true),
      library.setMovieRecord("member-a", "tmdb-4", "watched", true, null),
    ]);
    const [favorite, record] = await Promise.all([
      data.isFavorite("member-a", "tmdb-4"),
      library.movieRecord("member-a", "tmdb-4"),
    ]);
    assert.notEqual(favorite, record.watched);
  });
  test("spoiler changes preserve rating behavior and reviews can be searched and sorted", async () => {
    await data.saveReview(
      "member-a",
      "관객",
      "tmdb-5",
      10,
      "반전이 있는 결말",
      true,
    );
    const review = await data.userReview("member-a", "tmdb-5");
    assert.equal(review.spoiler, true);
    assert.equal(
      (await library.userLibrary("member-a", filters("reviews", "결말")))
        .items[0].movieId,
      "tmdb-5",
    );
    assert.equal(
      (await library.userLibrary("member-a", filters("ratings", "", "rating")))
        .items[0].rating,
      10,
    );
    await data.saveReview("member-a", "관객", "tmdb-5", 10, "", true);
    assert.equal((await data.userReview("member-a", "tmdb-5")).spoiler, false);
    assert.equal((await data.reviewStats()).get("tmdb-5").count, 1);
  });
  test("account deletion cascades into watched and hidden records", async () => {
    await library.setMovieRecord("member-b", "tmdb-99", "watched", true, null);
    await library.setMovieRecord("member-b", "tmdb-99", "hidden", true, null);
    await pool.query('DELETE FROM "user" WHERE id=$1', ["member-b"]);
    assert.equal(
      (await pool.query("SELECT 1 FROM movie_records WHERE user_id='member-b'"))
        .rowCount,
      0,
    );
  });
  test("statistics cover all own films, deduplicate verified identities and exclude undated or unknown metadata from breakdowns", async () => {
    await pool.query(`INSERT INTO "user" VALUES ('stats-owner','user','stats@example.invalid'),('stats-other','user','other@example.invalid')`);
    await pool.query(`INSERT INTO movie_identity_links VALUES ('kobis-00000901','tmdb-901','stats-owner',1,'통계용 검증된 동일 작품')`);
    for (const [id, title, genres] of [["tmdb-901", "첫 영화", ["드라마", "드라마", "SF"]], ["tmdb-902", "둘째 영화", ["드라마"]]]) {
      await pool.query("INSERT INTO movie_cache VALUES ($1,$2::jsonb,1,1)", [id, JSON.stringify({ id, title, genres, source: "tmdb" })]);
    }
    await pool.query(`INSERT INTO movie_records VALUES
      ('stats-owner','kobis-00000901',true,'2026-01-31',false,1),
      ('stats-owner','tmdb-901',true,'2026-02-01',false,2),
      ('stats-owner','tmdb-902',true,'2026-02-28',false,3),
      ('stats-owner','kobis-00000903',true,NULL,false,4),
      ('stats-other','tmdb-999',true,'2026-02-01',false,5)`);
    await data.saveReview("stats-owner", "관객", "kobis-00000901", 6, "");
    await data.saveReview("stats-owner", "관객", "tmdb-901", 10, "");
    await data.saveReview("stats-owner", "관객", "tmdb-902", 8, "");
    await data.saveReview("stats-owner", "관객", "tmdb-904", 9, "평점만 등록");
    await data.saveReview("stats-other", "다른 관객", "tmdb-999", 1, "다른 회원");
    const stats = await library.userLibraryStatistics("stats-owner", "2026-02-28");
    assert.equal(stats.watchedCount, 3);
    assert.equal(stats.ratedCount, 3, "a rating must not imply watched, and linked source IDs count once");
    assert.equal(stats.watchedThisMonth, 2);
    assert.equal(stats.undatedCount, 1);
    assert.equal(stats.unknownGenreCount, 1);
    assert.equal(stats.months.length, 6);
    assert.deepEqual(stats.months.at(-1), { month: "2026-02", count: 2 });
    assert.equal(stats.months.find(month => month.month === "2026-01").count, 0);
    assert.deepEqual(stats.genres, [{ name: "드라마", count: 2 }, { name: "SF", count: 1 }]);
    assert.equal(stats.ratings.reduce((sum, bucket) => sum + bucket.count, 0), 3);
    assert.equal(stats.ratings.find(bucket => bucket.rating === 10).count, 1);
    assert.deepEqual(stats.topRated.map(film => film.movieId), ["tmdb-901", "tmdb-904", "tmdb-902"]);
    const empty = await library.userLibraryStatistics("missing-member", "2026-02-28");
    assert.equal(empty.watchedCount, 0);
    assert.equal(empty.ratedCount, 0);
    assert.deepEqual(empty.genres, []);
    assert.deepEqual(empty.topRated, []);
    assert.ok(empty.months.every(month => month.count === 0));
  });
  test("public review pagination covers more than 100 reviews, shares verified identities and clamps pages after moderation or deletion", async () => {
    await pool.query(`INSERT INTO "user"(id,role,email)
      SELECT 'page-member-' || n,'user','page-' || n || '@example.invalid' FROM generate_series(1,103) n`);
    await pool.query(`INSERT INTO movie_identity_links VALUES ('kobis-00000980','tmdb-980','member-a',1,'리뷰 페이지 검증용 동일 작품')`);
    await pool.query(`INSERT INTO reviews(id,movie_id,user_id,display_name,rating,body,created_at,updated_at,spoiler)
      SELECT 'page-review-' || LPAD(n::text,3,'0'),'tmdb-980','page-member-' || n,'테스트 관객',8,
        '리뷰 ' || n,1000,1000,n%3=0 FROM generate_series(1,103) n`);
    await pool.query(`INSERT INTO reviews(id,movie_id,user_id,display_name,rating,body,created_at,updated_at,spoiler) VALUES
      ('page-review-duplicate','kobis-00000980','page-member-103','테스트 관객',10,'최신 의견',1000,2000,true),
      ('page-review-other-film','tmdb-981','page-member-1','테스트 관객',4,'다른 영화',2000,2000,false)`);
    await pool.query(`UPDATE reviews SET deleted_at=3000,deleted_by='member-a' WHERE id='page-review-102'`);
    const first = await data.movieReviewPage("tmdb-980");
    assert.equal(first.total, 102, "duplicate opinions and moderated reviews do not inflate counts");
    assert.equal(first.totalPages, 21);
    assert.equal(first.page, 1);
    assert.equal(first.items.length, 5);
    assert.deepEqual(first.items.map(review => review.id), ["page-review-duplicate", "page-review-101", "page-review-100", "page-review-099", "page-review-098"]);
    assert.equal(first.items[0].spoiler, true);
    assert.equal(first.items[0].rating, 10);
    assert.deepEqual(await data.movieReviewPage("kobis-00000980"), first);
    const second = await data.movieReviewPage("tmdb-980", 2);
    assert.equal(second.page, 2);
    assert.ok(second.items.every(review => !first.items.some(previous => previous.id === review.id)));
    const last = await data.movieReviewPage("tmdb-980", 999_999_999);
    assert.equal(last.page, 21);
    assert.deepEqual(last.items.map(review => review.id), ["page-review-002", "page-review-001"]);
    assert.deepEqual(await data.movieReviewPage("tmdb-980", NaN), first);
    await pool.query(`UPDATE reviews SET deleted_at=3000,deleted_by=user_id WHERE id IN ('page-review-001','page-review-002')`);
    const afterDeletion = await data.movieReviewPage("tmdb-980", 21);
    assert.equal(afterDeletion.total, 100);
    assert.equal(afterDeletion.page, 20);
    assert.equal(afterDeletion.totalPages, 20);
    assert.equal(afterDeletion.items.length, 5);
    assert.deepEqual(await data.movieReviewPage("tmdb-982", 999), { total: 0, page: 1, totalPages: 1, items: [] });
  });
  test("taste preferences are private, reset independently, survive skipping and cascade on account deletion", async () => {
    const savedBefore = (await data.userFavorites("member-a")).length;
    const ratedBefore = (await data.userReviews("member-a")).length;
    const watchedBefore = (await library.userLibraryStatistics("member-a")).watchedCount;
    const input = { action: "save", genres: ["SF", "드라마"], seedMovieIds: ["tmdb-9900"] };
    await pool.query("INSERT INTO movie_cache VALUES ('tmdb-9900',$1::jsonb,1,1)", [JSON.stringify({ id: "tmdb-9900", title: "취향에만 선택한 영화", source: "tmdb", genres: ["SF"] })]);
    await taste.saveUserTaste("member-a", input);
    assert.deepEqual((await taste.userTaste("member-a")).genres, ["SF", "드라마"]);
    assert.equal(await taste.userTaste("unknown-member"), null);
    await taste.saveUserTaste("member-a", { action: "skip" });
    assert.equal((await taste.userTaste("member-a")).status, "configured");
    await data.cacheMovies([]);
    assert.equal((await data.cachedMoviesByIds(["tmdb-9900"], true)).length, 1, "seed-only metadata is retained while selected");
    await taste.saveUserTaste("member-a", { action: "reset" });
    await data.cacheMovies([]);
    assert.equal((await pool.query("SELECT 1 FROM movie_cache WHERE id='tmdb-9900'")).rowCount, 0);
    assert.deepEqual((await taste.userTaste("member-a")).seedMovieIds, []);
    assert.equal((await taste.userTaste("member-a")).status, "skipped");
    assert.equal((await data.userFavorites("member-a")).length, savedBefore);
    assert.equal((await data.userReviews("member-a")).length, ratedBefore);
    assert.equal((await library.userLibraryStatistics("member-a")).watchedCount, watchedBefore);
    await assert.rejects(taste.saveUserTaste("member-a", { action: "save", genres: ["fake"], seedMovieIds: [] }));
    await pool.query(`INSERT INTO "user" VALUES ('taste-delete','user','taste-delete@example.invalid')`);
    await taste.saveUserTaste("taste-delete", input);
    await pool.query(`DELETE FROM "user" WHERE id='taste-delete'`);
    assert.equal(await taste.userTaste("taste-delete"), null);
  });
  test("operational metrics aggregate concurrent writes, retain bounded history and do not alter provider quotas or sync leases", async () => {
    const bucket = Math.floor(Date.now() / 900000) * 900;
    const metric = { provider: "tmdb", endpoint: "discover", bucketStart: bucket, outcome: "success", requestCount: 1, totalMs: 100, maxMs: 100 };
    await Promise.all([operations.persistUpstreamMetrics([metric]), operations.persistUpstreamMetrics([metric])]);
    await operations.persistUpstreamMetrics([{ ...metric, outcome: "timeout", totalMs: 6000, maxMs: 6000 }]);
    const row = (await operations.operationsMetrics()).find(item => item.provider === "tmdb" && item.endpoint === "discover");
    assert.equal(row.count, 3);
    assert.equal(row.failures, 1);
    assert.equal(row.timeouts, 1);
    assert.equal(row.maxMs, 6000);
    assert.equal(row.averageMs, 2067);
    await pool.query(`INSERT INTO upstream_metric_buckets VALUES ('tmdb','other',$1,'success',1,10,10)`, [bucket - 8 * 86400]);
    await operations.persistUpstreamMetrics([metric]);
    assert.equal((await pool.query("SELECT 1 FROM upstream_metric_buckets WHERE bucket_start < $1", [bucket - 7 * 86400])).rowCount, 0);
    const quota = await operations.operationsQuota();
    assert.equal(quota.find(item => item.provider === "tmdb").limit, 600);
    const lease = await data.startSync("operations-test");
    assert.ok(lease);
    assert.equal(await data.startSync("operations-test"), null);
    await data.finishSync(lease, 4);
    const history = await operations.operationsSyncHistory();
    assert.equal(history.find(item => item.id === lease.id).itemCount, 4);
    assert.equal(history.find(item => item.id === lease.id).status, "success");
  });
  test("sync retains old TMDB metadata referenced through a verified KOBIS watch record", async () => {
    await pool.query(
      "INSERT INTO movie_identity_links VALUES ('kobis-00000028','tmdb-28','member-a',1,'테스트용 검증 근거')",
    );
    await library.setMovieRecord(
      "member-a",
      "kobis-00000028",
      "watched",
      true,
      null,
    );
    assert.equal((await data.cachedMoviesByIds(["tmdb-28"], true)).length, 1);
    await data.cacheMovies([]);
    assert.equal(
      (await pool.query("SELECT 1 FROM movie_cache WHERE id='tmdb-28'"))
        .rowCount,
      1,
    );
  });
}
