// These two providers do not share a trustworthy external movie identifier.
// Only a link explicitly verified by an administrator can unite their records.
export type VerifiedMovieLink = {
  kobisId: string;
  tmdbId: string;
  verifiedBy: string | null;
  verifiedAt: number;
  evidence: string;
};

export function isKobisMovieId(id: string): boolean {
  return /^kobis-\d{8}$/.test(id);
}

export function isTmdbMovieId(id: string): boolean {
  return /^tmdb-[1-9]\d*$/.test(id);
}

export function linkedMovieIds(id: string, link: Pick<VerifiedMovieLink, "kobisId" | "tmdbId"> | null): string[] {
  if (!link || (id !== link.kobisId && id !== link.tmdbId)) return [id];
  return [link.tmdbId, link.kobisId];
}

export function canonicalMovieId(id: string, link: Pick<VerifiedMovieLink, "kobisId" | "tmdbId"> | null): string {
  return linkedMovieIds(id, link)[0];
}
