export type BoxOfficeMetadata = {
  image: string | null;
  age: string | null;
  genres: string[];
  nations: string[];
};

export type PosterReference = {
  title: string;
  englishTitle: string;
  productionYear: string;
  runtimeMinutes: number | null;
  nations: string[];
  directors: string[];
};

export type PosterCandidate = {
  id: number;
  title: string;
  originalTitle: string;
  year: number;
  runtimeMinutes: number | null;
  nations: string[];
  directors: string[];
  image: string | null;
};

function normalized(value: string): string {
  return value.normalize("NFKD").toLocaleLowerCase("en-US")
    .replace(/[\p{M}\p{P}\p{S}\s]/gu, "");
}

function sameText(left: string, right: string): boolean {
  const value = normalized(left);
  return Boolean(value && value === normalized(right));
}

// This is only a presentation check for a poster. It never creates an identity
// link or combines member records. Domestic re-release dates are not compared.
export function plausiblePosterCandidate(reference: PosterReference, candidate: Pick<PosterCandidate, "title" | "originalTitle" | "year">): boolean {
  const year = /^\d{4}$/.test(reference.productionYear) ? Number(reference.productionYear) : 0;
  return year >= 1900 && candidate.year >= 1900 && Math.abs(year - candidate.year) <= 1
    && (sameText(reference.title, candidate.title) || sameText(reference.englishTitle, candidate.originalTitle));
}

export function selectBoxOfficePoster(reference: PosterReference, candidates: readonly PosterCandidate[]): string | null {
  const matches = [...new Map(candidates.map(candidate => [candidate.id, candidate])).values()].filter(candidate => {
    if (!plausiblePosterCandidate(reference, candidate)) return false;
    if (!reference.runtimeMinutes || !candidate.runtimeMinutes || Math.abs(reference.runtimeMinutes - candidate.runtimeMinutes) > 5) return false;
    if (!reference.nations.some(nation => candidate.nations.some(other => sameText(nation, other)))) return false;
    const directorMatches = reference.directors.some(name => candidate.directors.some(other => sameText(name, other)));
    const script = (name: string) => /[가-힣]/u.test(name) ? "korean" : /^[\p{Script=Latin}\p{M}\p{P}\s]+$/u.test(name) ? "latin" : null;
    const comparableDirectors = reference.directors.some(name => script(name) && candidate.directors.some(other => script(name) === script(other)));
    if (comparableDirectors && !directorMatches) return false;
    // A Korean title alone is insufficient. Also require a director match or
    // an exact original title, alongside year, country and running time.
    return directorMatches || sameText(reference.englishTitle, candidate.originalTitle);
  });
  // Ambiguous records remain without a poster, even if only one has an image.
  return matches.length === 1 ? matches[0].image : null;
}

export async function loadVisibleBoxOfficeMetadata(
  entries: readonly { movieCode: string }[],
  load: (movieCode: string) => Promise<BoxOfficeMetadata>,
): Promise<Map<string, BoxOfficeMetadata>> {
  const metadata = new Map<string, BoxOfficeMetadata>();
  const codes = [...new Set(entries.map(entry => entry.movieCode))].filter(code => /^\d{8}$/.test(code)).slice(0, 10);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, codes.length) }, async () => {
    while (next < codes.length) {
      const code = codes[next++];
      try { metadata.set(code, await load(code)); }
      catch { /* Optional metadata must not remove or reorder official rows. */ }
    }
  }));
  return metadata;
}
