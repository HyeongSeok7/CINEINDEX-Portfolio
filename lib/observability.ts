export type UpstreamProvider = "tmdb" | "kobis";
export type UpstreamOutcome = "success" | "http_error" | "timeout" | "network_error" | "invalid_response";
export type UpstreamMetric = { provider: UpstreamProvider; endpoint: string; bucketStart: number; outcome: UpstreamOutcome; requestCount: number; totalMs: number; maxMs: number };
export const metricEndpoints = ["catalog", "search", "discover", "detail", "certification", "watch", "videos", "providers", "box-office", "movie-detail", "movie-search", "other"];

export class UpstreamResponseError extends Error {
  readonly outcome: "http_error" | "invalid_response";
  constructor(outcome: "http_error" | "invalid_response", status?: number) {
    super(status ? `UPSTREAM_HTTP_${status}` : "UPSTREAM_INVALID_RESPONSE");
    this.outcome = outcome;
  }
}

export function tmdbMetricEndpoint(path: string): string {
  if (path.startsWith("/search/")) return "search";
  if (path.startsWith("/discover/")) return "discover";
  if (path.startsWith("/watch/providers/")) return "providers";
  if (/^\/movie\/\d+\/watch\/providers$/.test(path)) return "watch";
  if (/^\/movie\/\d+\/videos$/.test(path)) return "videos";
  if (/^\/movie\/\d+\/release_dates$/.test(path)) return "certification";
  if (/^\/movie\/\d+$/.test(path)) return "detail";
  if (/^\/movie\/(popular|top_rated|now_playing)$/.test(path)) return "catalog";
  return "other";
}

export async function observeUpstream<T>(provider: UpstreamProvider, endpoint: string, action: () => Promise<T>, report: (metric: UpstreamMetric) => void): Promise<T> {
  const started = performance.now();
  let outcome: UpstreamOutcome = "success";
  try { return await action(); }
  catch (cause) {
    outcome = cause instanceof UpstreamResponseError ? cause.outcome :
      cause instanceof Error && ["TimeoutError", "AbortError"].includes(cause.name) ? "timeout" : "network_error";
    throw cause;
  } finally {
    const elapsed = Math.max(0, Math.min(120000, Math.round(performance.now() - started)));
    try { report({ provider, endpoint: metricEndpoints.includes(endpoint) ? endpoint : "other", bucketStart: Math.floor(Date.now() / 900000) * 900, outcome, requestCount: 1, totalMs: elapsed, maxMs: elapsed }); }
    catch { /* Observability must never change a provider result or its error. */ }
  }
}

export function aggregateMetrics(rows: readonly UpstreamMetric[]): UpstreamMetric[] {
  const buckets = new Map<string, UpstreamMetric>();
  for (const row of rows) {
    if (!metricEndpoints.includes(row.endpoint) || !["tmdb", "kobis"].includes(row.provider) ||
      !["success", "http_error", "timeout", "network_error", "invalid_response"].includes(row.outcome) ||
      !Number.isSafeInteger(row.bucketStart) || row.bucketStart < 0 || !Number.isSafeInteger(row.requestCount) || row.requestCount < 1 ||
      !Number.isSafeInteger(row.totalMs) || row.totalMs < 0 || !Number.isSafeInteger(row.maxMs) || row.maxMs < 0) continue;
    const key = `${row.provider}:${row.endpoint}:${row.bucketStart}:${row.outcome}`;
    const previous = buckets.get(key);
    if (previous) { previous.requestCount += row.requestCount; previous.totalMs += row.totalMs; previous.maxMs = Math.max(previous.maxMs, row.maxMs); }
    else if (buckets.size < 240) buckets.set(key, { ...row });
  }
  return [...buckets.values()];
}

export function syncFailureLabel(value: string | null): string {
  if (!value) return "실패 원인이 기록되지 않았습니다.";
  if (/HTTP_(401|403)\b/.test(value)) return "제공처 인증·권한 확인이 필요합니다.";
  if (/HTTP_429|UPSTREAM_LIMIT/.test(value)) return "제공처 또는 사이트의 요청 보호 한도에 도달했습니다.";
  if (/NOT_CONFIGURED/.test(value)) return "제공처 연결 설정을 확인해 주세요.";
  if (/timeout|aborted/i.test(value)) return "응답 시간 제한을 초과했습니다.";
  if (/INVALID_RESPONSE|INVALID_ROW/.test(value)) return "제공처 응답 형식을 확인할 수 없었습니다.";
  return "제공처 연결 또는 처리 중 오류가 발생했습니다. 서버 로그를 확인해 주세요.";
}
