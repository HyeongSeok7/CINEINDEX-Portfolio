CREATE TABLE IF NOT EXISTS reviews (
  id text PRIMARY KEY,
  movie_id text NOT NULL,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 10),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 1000),
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL,
  deleted_at bigint,
  deleted_by text,
  UNIQUE (user_id, movie_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_movie_active ON reviews(movie_id, deleted_at);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS spoiler boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS favorites (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  created_at bigint NOT NULL,
  PRIMARY KEY (user_id, movie_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_movie ON favorites(movie_id);

CREATE TABLE IF NOT EXISTS movie_records (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  watched boolean NOT NULL DEFAULT false,
  watched_on date,
  hidden boolean NOT NULL DEFAULT false,
  updated_at bigint NOT NULL,
  PRIMARY KEY (user_id, movie_id),
  CHECK (watched OR watched_on IS NULL)
);
CREATE INDEX IF NOT EXISTS idx_movie_records_user_updated ON movie_records(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS moderation_audit (
  id text PRIMARY KEY,
  review_id text NOT NULL,
  actor_id text NOT NULL,
  action text NOT NULL,
  reason text NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moderation_review ON moderation_audit(review_id);

CREATE TABLE IF NOT EXISTS review_reports (
  id text PRIMARY KEY,
  review_id text NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reporter_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'actioned')),
  created_at bigint NOT NULL,
  resolved_at bigint,
  resolved_by text REFERENCES "user"(id) ON DELETE SET NULL,
  UNIQUE (review_id, reporter_id)
);
CREATE INDEX IF NOT EXISTS idx_review_reports_status_created ON review_reports(status, created_at DESC);

-- KOBIS and TMDB titles are unified only after an administrator verifies the
-- two source IDs. A title match alone is insufficient evidence.
CREATE TABLE IF NOT EXISTS movie_identity_links (
  kobis_id text PRIMARY KEY CHECK (kobis_id ~ '^kobis-[0-9]{8}$'),
  tmdb_id text NOT NULL UNIQUE CHECK (tmdb_id ~ '^tmdb-[1-9][0-9]*$'),
  verified_by text REFERENCES "user"(id) ON DELETE SET NULL,
  verified_at bigint NOT NULL,
  evidence text NOT NULL CHECK (char_length(evidence) BETWEEN 10 AND 500)
);

CREATE TABLE IF NOT EXISTS movie_identity_link_audit (
  id text PRIMARY KEY,
  kobis_id text NOT NULL,
  tmdb_id text NOT NULL,
  actor_id text NOT NULL,
  action text NOT NULL CHECK (action IN ('link', 'unlink')),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 500),
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_movie_identity_link_audit_created ON movie_identity_link_audit(created_at DESC);

CREATE TABLE IF NOT EXISTS sync_runs (
  id text PRIMARY KEY,
  source text NOT NULL,
  started_at bigint NOT NULL,
  finished_at bigint,
  status text NOT NULL,
  lease_token text NOT NULL,
  item_count integer NOT NULL DEFAULT 0,
  error text
);
CREATE INDEX IF NOT EXISTS idx_sync_runs_source_started ON sync_runs(source, started_at);

CREATE TABLE IF NOT EXISTS movie_cache (
  id text PRIMARY KEY,
  payload jsonb NOT NULL,
  updated_at bigint NOT NULL,
  expires_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_movie_cache_expires ON movie_cache(expires_at);

-- Old KOBIS detail caches contain upstream records retained before the
-- identity-link change. User reviews and favorites are separate tables.
DELETE FROM movie_cache WHERE id LIKE 'kobis-%';

CREATE TABLE IF NOT EXISTS api_rate_limits (
  key text PRIMARY KEY,
  window_start bigint NOT NULL,
  count integer NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_rate_limits_start ON api_rate_limits(window_start);

-- Explicit taste is independent of reviews, favorites and watched records.
CREATE TABLE IF NOT EXISTS user_taste_preferences (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  genres text[] NOT NULL DEFAULT '{}',
  seed_movie_ids text[] NOT NULL DEFAULT '{}',
  status text NOT NULL CHECK (status IN ('configured','skipped')),
  updated_at bigint NOT NULL,
  CHECK (cardinality(genres) <= 5 AND cardinality(seed_movie_ids) <= 5)
);

-- Aggregated operational metadata only: no URLs, query strings, tokens or KOBIS payloads.
CREATE TABLE IF NOT EXISTS upstream_metric_buckets (
  provider text NOT NULL CHECK (provider IN ('tmdb','kobis')),
  endpoint text NOT NULL,
  bucket_start bigint NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('success','http_error','timeout','network_error','invalid_response')),
  request_count integer NOT NULL CHECK (request_count > 0),
  total_ms bigint NOT NULL CHECK (total_ms >= 0),
  max_ms integer NOT NULL CHECK (max_ms >= 0),
  PRIMARY KEY (provider,endpoint,bucket_start,outcome)
);
CREATE INDEX IF NOT EXISTS idx_upstream_metrics_time ON upstream_metric_buckets(bucket_start DESC);
