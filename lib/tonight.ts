import { getRankingGenre } from "./ranking-genres";
import { accessOptions, releasePeriods } from "./viewing-filters";

export type TonightFilters = { genre: string; provider: string; maxRuntime: string; period: string; access: string; page: number };
export type WatchService = { id: string; name: string };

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
    (!filters.period || releasePeriods.some(item => item.value === filters.period)) && (!filters.access || accessOptions.some(item => item.value === filters.access));
  if (!valid) return { filters, error: "검색 조건이 올바르지 않습니다. 아래 항목에서 다시 선택해 주세요." };
  if (query.page !== undefined) {
    if (typeof query.page !== "string" || !/^[1-9]\d?$/.test(query.page) || Number(query.page) > 50) return { filters, error: "페이지 번호는 1부터 50까지 선택할 수 있습니다." };
    filters.page = Number(query.page);
  }
  return { filters, error: null };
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

export function legacyTonightSearchHref(query: Record<string, string | string[] | undefined>): string {
  const { filters, error } = parseTonightFilters(query);
  const params = new URLSearchParams({ advanced: "1" });
  if (error) params.set("invalid", "1");
  else {
    const genre = getRankingGenre(filters.genre);
    if (genre) params.set("genre", genre.name);
    for (const key of ["provider", "period", "access"] as const) if (filters[key]) params.set(key, filters[key]);
    // Submitted/bookmarked searches retain the old default two-hour limit;
    // a plain entry link just opens the unified form without a hidden filter.
    if ((query.find === "1" || query.maxRuntime !== undefined) && filters.maxRuntime) params.set("maxRuntime", filters.maxRuntime);
    if (filters.page > 1) params.set("page", String(filters.page));
  }
  return "/search?" + params.toString();
}
