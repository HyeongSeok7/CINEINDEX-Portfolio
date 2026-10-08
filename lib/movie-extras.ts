export type WatchProvider = { id: number; name: string; logo: string | null };
export type WatchProviderGroup = { kind: string; label: string; providers: WatchProvider[] };
export type WatchAvailability = { groups: WatchProviderGroup[]; href: string | null };
export type MovieTrailer = { name: string; href: string; language: "ko" | "en" };
export type MovieExtraResult<T> = { state: "ready"; data: T } | { state: "unavailable" };

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

export function normalizeWatchAvailability(payload: unknown, movieId: string): WatchAvailability {
  const results = object(payload).results;
  if (results === null || typeof results !== "object" || Array.isArray(results)) throw new Error("INVALID_WATCH_AVAILABILITY");
  const region = object(object(results).KR);
  const labels = [["flatrate", "구독"], ["free", "무료"], ["ads", "광고 포함"], ["rent", "대여"], ["buy", "구매"]];
  const groups: WatchProviderGroup[] = [];
  for (const [kind, label] of labels) {
    const providers = new Map<number, WatchProvider>();
    const entries = Array.isArray(region[kind]) ? region[kind] as unknown[] : [];
    for (const entry of entries) {
      const provider = object(entry);
      const id = provider.provider_id;
      const name = typeof provider.provider_name === "string" ? provider.provider_name.trim().slice(0, 100) : "";
      if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0 || !name || providers.has(id)) continue;
      const path = provider.logo_path;
      const logo = typeof path === "string" && /^\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(path)
        ? "https://image.tmdb.org/t/p/w92" + path : null;
      providers.set(id, { id, name, logo });
    }
    if (providers.size) groups.push({ kind, label, providers: [...providers.values()] });
  }
  let href: string | null = null;
  if (typeof region.link === "string") {
    try {
      const url = new URL(region.link);
      const match = url.pathname.match(/^\/movie\/([1-9]\d*)(?:-[^/]+)?\/watch\/?$/);
      if (url.protocol === "https:" && url.hostname === "www.themoviedb.org" && !url.username && !url.password
        && !url.port && match?.[1] === movieId) href = url.href;
    } catch { /* Invalid provider links are never exposed. */ }
  }
  return { groups, href };
}

export function selectOfficialTrailer(payload: unknown): MovieTrailer | null {
  const results = object(payload).results;
  if (!Array.isArray(results)) throw new Error("INVALID_MOVIE_VIDEOS");
  const candidates = results.map(object).filter(video =>
    video.official === true && video.type === "Trailer" && video.site === "YouTube"
    && (video.iso_639_1 === "ko" || video.iso_639_1 === "en")
    && typeof video.key === "string" && /^[a-zA-Z0-9_-]{11}$/.test(video.key));
  candidates.sort((a, b) => Number(b.iso_639_1 === "ko") - Number(a.iso_639_1 === "ko")
    || String(b.published_at ?? "").localeCompare(String(a.published_at ?? ""))
    || String(a.key).localeCompare(String(b.key)));
  const video = candidates[0];
  if (!video) return null;
  const url = new URL("https://www.youtube.com/watch");
  url.searchParams.set("v", video.key as string);
  return { name: typeof video.name === "string" ? video.name.trim().slice(0, 160) : "공식 예고편",
    href: url.href, language: video.iso_639_1 as "ko" | "en" };
}

// A failed lookup is distinct from a successful lookup with no information.
// Catch outside the cache so transient failures are not retained as empty data.
export async function optionalMovieExtra<T>(load: () => Promise<T>): Promise<MovieExtraResult<T>> {
  try { return { state: "ready", data: await load() }; }
  catch { return { state: "unavailable" }; }
}
