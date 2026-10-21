import type { WatchAvailability } from "./movie-extras";

export const viewingKeys = ["provider", "maxRuntime", "period", "access"] as const;
export type ViewingKey = typeof viewingKeys[number];
export type ViewingFilters = Partial<Record<ViewingKey, string>>;
export const runtimeOptions = [90, 120, 150, 180].map(minutes => ({ value: String(minutes), label: `${minutes}분 이하` }));
export const releasePeriods = [{ value: "recent", label: "최근 5년" }, { value: "classic", label: "2010년 이전" }];
export const accessOptions = [{ value: "flatrate", label: "구독" }, { value: "free", label: "무료·광고 포함" }, { value: "rent", label: "대여" }, { value: "buy", label: "구매" }];

export function parseViewingFilters(query: Record<string, string | string[] | undefined>) {
  const values: Record<ViewingKey, string> = { provider: "", maxRuntime: "", period: "", access: "" };
  let error: string | null = null;
  for (const key of viewingKeys) {
    const raw = query[key];
    if (raw === undefined || raw === "" || raw === "all") continue;
    const valid = typeof raw === "string" && (key === "provider" ? /^[1-9]\d{0,5}$/.test(raw)
      : (key === "maxRuntime" ? runtimeOptions : key === "period" ? releasePeriods : accessOptions).some(item => item.value === raw));
    if (valid) values[key] = raw;
    else error = "시청 조건이 올바르지 않습니다. 세부 조건에서 다시 선택해 주세요.";
  }
  return { values, error };
}

export function hasViewingFilters(filters: ViewingFilters): boolean {
  return viewingKeys.some(key => Boolean(filters[key]));
}

export function viewingDiscoverParams(filters: ViewingFilters, today: string): Record<string, string> {
  if (!hasViewingFilters(filters)) return {};
  const params: Record<string, string> = { include_video: "false", "primary_release_date.lte": today };
  if (filters.maxRuntime) { params["with_runtime.gte"] = "1"; params["with_runtime.lte"] = filters.maxRuntime; }
  if (filters.period === "recent") params["primary_release_date.gte"] = `${Number(today.slice(0, 4)) - 4}-01-01`;
  if (filters.period === "classic") params["primary_release_date.lte"] = today < "2009-12-31" ? today : "2009-12-31";
  if (filters.provider || filters.access) params.watch_region = "KR";
  if (filters.provider) params.with_watch_providers = filters.provider;
  if (filters.access) params.with_watch_monetization_types = filters.access === "free" ? "free|ads" : filters.access;
  return params;
}

// Search by title has no Discover filters. Check its bounded candidate window
// against actual metadata instead of silently ignoring the selected conditions.
export function releaseMatchesViewingFilters(date: string | undefined, filters: ViewingFilters, today: string): boolean {
  if (!hasViewingFilters(filters)) return true;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return false;
  if (filters.period === "recent" && date < `${Number(today.slice(0, 4)) - 4}-01-01`) return false;
  if (filters.period === "classic" && date > "2009-12-31") return false;
  return true;
}

export function runtimeMatchesViewingFilters(runtime: number | undefined, maximum: string | undefined): boolean {
  return !maximum || (Number.isInteger(runtime) && runtime! > 0 && runtime! <= Number(maximum));
}

export function availabilityMatchesViewingFilters(availability: WatchAvailability, filters: ViewingFilters): boolean {
  if (!filters.provider && !filters.access) return true;
  const kinds = filters.access === "free" ? ["free", "ads"] : filters.access ? [filters.access] : null;
  // Provider and payment type must match within the SAME group: a provider's
  // rental offer must never be mistaken for an included subscription elsewhere.
  return availability.groups.some(group => (!kinds || kinds.includes(group.kind)) &&
    group.providers.some(provider => !filters.provider || String(provider.id) === filters.provider));
}
