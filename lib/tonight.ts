import { getRankingGenre } from "./ranking-genres";

export type TonightFilters = { genre: string; provider: string; maxRuntime: string; period: string; access: string; page: number };
export type WatchService = { id: string; name: string };
export const tonightPeriods = [{ value: "", label: "전체 연도" }, { value: "recent", label: "최근 5년" }, { value: "classic", label: "2010년 이전" }];
export const tonightAccess = [{ value: "", label: "전체 이용 방식" }, { value: "flatrate", label: "구독" }, { value: "free", label: "무료·광고 포함" }, { value: "rent", label: "대여" }, { value: "buy", label: "구매" }];

export function parseTonightFilters(query: Record<string, string | string[] | undefined>): { filters: TonightFilters; error: string | null } {
  const filters: TonightFilters = { genre: "", provider: "", maxRuntime: "120", period: "", access: "", page: 1 };
  for (const key of ["genre", "provider", "maxRuntime", "period", "access"] as const) {
    const raw = query[key];
    if (raw === undefined) continue;
    if (typeof raw !== "string") return { filters, error: "검색 조건을 하나씩 선택해 주세요." };
    filters[key] = raw;
  }
  const valid = (!filters.genre || Boolean(getRankingGenre(filters.genre))) &&
    (!filters.provider || /^[1-9]\d{0,5}$/.test(filters.provider)) &&
    ["", "90", "120", "150", "180"].includes(filters.maxRuntime) &&
    tonightPeriods.some(item => item.value === filters.period) && tonightAccess.some(item => item.value === filters.access);
  if (!valid) return { filters, error: "검색 조건이 올바르지 않습니다. 아래 항목에서 다시 선택해 주세요." };
  if (query.page !== undefined) {
    if (typeof query.page !== "string" || !/^[1-9]\d?$/.test(query.page) || Number(query.page) > 50) return { filters, error: "페이지 번호는 1부터 50까지 선택할 수 있습니다." };
    filters.page = Number(query.page);
  }
  return { filters, error: null };
}

export function tonightDiscoverParams(filters: TonightFilters, today: string): Record<string, string> {
  const params: Record<string, string> = { include_adult: "false", include_video: "false", sort_by: "popularity.desc", "vote_count.gte": "20", "primary_release_date.lte": today, page: String(filters.page) };
  if (filters.genre) params.with_genres = filters.genre;
  if (filters.maxRuntime) { params["with_runtime.gte"] = "1"; params["with_runtime.lte"] = filters.maxRuntime; }
  if (filters.period === "recent") params["primary_release_date.gte"] = `${Number(today.slice(0, 4)) - 4}-01-01`;
  if (filters.period === "classic") params["primary_release_date.lte"] = "2009-12-31";
  if (filters.provider || filters.access) params.watch_region = "KR";
  if (filters.provider) params.with_watch_providers = filters.provider;
  if (filters.access) params.with_watch_monetization_types = filters.access === "free" ? "free|ads" : filters.access;
  return params;
}

export function tonightHref(filters: TonightFilters, page = 1): string {
  const params = new URLSearchParams({ find: "1", maxRuntime: filters.maxRuntime });
  for (const key of ["genre", "provider", "period", "access"] as const) if (filters[key]) params.set(key, filters[key]);
  if (page > 1) params.set("page", String(page));
  return "/tonight?" + params.toString() + "#tonight-results";
}

export function normalizeWatchServices(payload: unknown): WatchService[] {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { results?: unknown }).results)) throw new Error("INVALID_WATCH_SERVICE_LIST");
  const rows = (payload as { results: { provider_id?: unknown; provider_name?: unknown; display_priority?: unknown }[] }).results;
  const unique = new Map<string, WatchService>();
  for (const row of [...rows].sort((a, b) => Number(a.display_priority ?? 9999) - Number(b.display_priority ?? 9999))) {
    if (Number.isSafeInteger(row.provider_id) && Number(row.provider_id) > 0 && Number(row.provider_id) <= 999999 && typeof row.provider_name === "string" && row.provider_name.trim()) {
      const id = String(row.provider_id);
      if (!unique.has(id)) unique.set(id, { id, name: row.provider_name.trim().slice(0, 100) });
    }
  }
  return [...unique.values()].slice(0, 150);
}
