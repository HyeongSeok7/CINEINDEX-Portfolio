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

CREATE TABLE IF NOT EXISTS favorites (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  movie_id text NOT NULL,
  created_at bigint NOT NULL,
  PRIMARY KEY (user_id, movie_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_movie ON favorites(movie_id);

CREATE TABLE IF NOT EXISTS moderation_audit (
  id text PRIMARY KEY,
  review_id text NOT NULL,
  actor_id text NOT NULL,
  action text NOT NULL,
  reason text NOT NULL,
  created_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moderation_review ON moderation_audit(review_id);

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

CREATE TABLE IF NOT EXISTS api_rate_limits (
  key text PRIMARY KEY,
  window_start bigint NOT NULL,
  count integer NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_rate_limits_start ON api_rate_limits(window_start);
