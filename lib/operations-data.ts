import { getPool } from "./pg";
import { aggregateMetrics, type UpstreamMetric } from "./observability";

export async function persistUpstreamMetrics(metrics: readonly UpstreamMetric[]): Promise<void> {
  const rows = aggregateMetrics(metrics);
  if (!rows.length) return;
  const query = { text: `WITH expired AS (
    DELETE FROM upstream_metric_buckets WHERE bucket_start < $2
  ), incoming AS (
    SELECT * FROM jsonb_to_recordset($1::jsonb) AS m(provider text,endpoint text,"bucketStart" bigint,outcome text,"requestCount" integer,"totalMs" bigint,"maxMs" integer)
  ) INSERT INTO upstream_metric_buckets(provider,endpoint,bucket_start,outcome,request_count,total_ms,max_ms)
    SELECT provider,endpoint,"bucketStart",outcome,"requestCount","totalMs","maxMs" FROM incoming
    ON CONFLICT(provider,endpoint,bucket_start,outcome) DO UPDATE SET
      request_count=upstream_metric_buckets.request_count+excluded.request_count,
      total_ms=upstream_metric_buckets.total_ms+excluded.total_ms,
      max_ms=GREATEST(upstream_metric_buckets.max_ms,excluded.max_ms)`,
  values: [JSON.stringify(rows), Math.floor(Date.now() / 1000) - 7 * 86400], query_timeout: 2000 };
  await getPool().query(query);
}

export type ProviderOperation = { provider: string; endpoint: string; count: number; failures: number; averageMs: number; maxMs: number; timeouts: number; lastAt: number };
export async function operationsMetrics(): Promise<ProviderOperation[]> {
  return (await getPool().query<ProviderOperation>(`SELECT provider,endpoint,SUM(request_count)::int AS count,
    COALESCE(SUM(request_count) FILTER(WHERE outcome<>'success'),0)::int AS failures,
    ROUND(SUM(total_ms)::numeric / NULLIF(SUM(request_count),0))::int AS "averageMs",MAX(max_ms)::int AS "maxMs",
    COALESCE(SUM(request_count) FILTER(WHERE outcome='timeout'),0)::int AS timeouts,MAX(bucket_start)::float8 AS "lastAt"
    FROM upstream_metric_buckets WHERE bucket_start >= $1 GROUP BY provider,endpoint ORDER BY provider,count DESC`,
  [Math.floor(Date.now() / 1000) - 86400])).rows;
}

export type SyncHistory = { id: string; source: string; startedAt: number; finishedAt: number | null; status: string; itemCount: number; error: string | null };
export async function operationsSyncHistory(): Promise<SyncHistory[]> {
  return (await getPool().query<SyncHistory>(`SELECT id,source,started_at::float8 AS "startedAt",finished_at::float8 AS "finishedAt",status,item_count AS "itemCount",error
    FROM sync_runs ORDER BY started_at DESC LIMIT 30`)).rows;
}

export async function operationsQuota(): Promise<{ provider: string; count: number; limit: number }[]> {
  const window = Math.floor(Date.now() / 60000) * 60;
  const result = await getPool().query<{ key: string; count: number }>("SELECT key,count FROM api_rate_limits WHERE key=ANY($1::text[])", [[`tmdb-outbound:upstream-global:${window}`, `kobis-outbound:upstream-global:${window}`]]);
  return [{ provider: "tmdb", limit: 600 }, { provider: "kobis", limit: 180 }].map(item => ({ ...item, count: result.rows.find(row => row.key.startsWith(item.provider + "-outbound:"))?.count ?? 0 }));
}

export async function operationsSnapshot() {
  const [metrics, quota, syncs] = await Promise.allSettled([operationsMetrics(), operationsQuota(), operationsSyncHistory()]);
  return { metrics, quota, syncs, checkedAt: Math.floor(Date.now() / 1000) };
}
