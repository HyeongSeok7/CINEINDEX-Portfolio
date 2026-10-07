export type MovieReleaseDates = {
  results: {
    iso_3166_1: string;
    release_dates: { certification: string; type?: number; release_date?: string }[];
  }[];
};

export function normalizeKoreanCertification(value: unknown): string | null {
  if (typeof value !== "string") return null;
  switch (value.trim().toUpperCase()) {
    case "ALL": case "G": return "전체 관람가";
    case "12": case "12+": return "12세 이상";
    case "15": case "15+": return "15세 이상";
    case "18": case "18+": case "19": case "19+": return "19세 이상";
    default: return null;
  }
}

export function koreanMovieAge(data?: MovieReleaseDates): string | null {
  const releases = (data?.results ?? [])
    .filter(country => country.iso_3166_1 === "KR")
    .flatMap(country => country.release_dates ?? [])
    .filter(release => normalizeKoreanCertification(release.certification) !== null);
  // TMDB release types 2/3 are theatrical. Prefer those over a TV or digital
  // edition; use the latest dated entry within that group for re-releases.
  const theatrical = releases.filter(release => release.type === 2 || release.type === 3);
  const candidates = theatrical.length ? theatrical : releases;
  const selected = [...candidates].sort((a, b) =>
    (Date.parse(b.release_date ?? "") || 0) - (Date.parse(a.release_date ?? "") || 0))[0];
  return selected ? normalizeKoreanCertification(selected.certification) : null;
}
