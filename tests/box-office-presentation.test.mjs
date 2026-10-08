import test from "node:test";
import assert from "node:assert/strict";
import { plausiblePosterCandidate, selectBoxOfficePoster, loadVisibleBoxOfficeMetadata } from "../lib/box-office-presentation.ts";

const reference = {
  title: "인턴", englishTitle: "The Intern", productionYear: "2026",
  runtimeMinutes: 132, nations: ["한국"], directors: ["김도영", "Kim Do-young"],
};
const candidate = {
  id: 10, title: "인턴", originalTitle: "The Intern", year: 2026,
  runtimeMinutes: 132, nations: ["한국"], directors: ["Kim Do-young"],
  image: "https://image.tmdb.org/t/p/w500/test.jpg",
};

test("poster matching rejects an older same-title film, another country, and conflicting running time", () => {
  assert.equal(selectBoxOfficePoster(reference, [candidate]), candidate.image);
  for (const change of [{ year: 2015 }, { nations: ["미국"] }, { runtimeMinutes: 121 }, { directors: ["Someone Else"] }, { title: "다른 영화", originalTitle: "Other film" }]) {
    assert.equal(selectBoxOfficePoster(reference, [{ ...candidate, ...change }]), null);
  }
  assert.equal(selectBoxOfficePoster({ ...reference, productionYear: "" }, [candidate]), null);
  assert.equal(selectBoxOfficePoster({ ...reference, runtimeMinutes: null }, [candidate]), null);
});

test("a Korean title needs an exact original title or director, with year, country and runtime", () => {
  const noEnglish = { ...reference, englishTitle: "" };
  assert.equal(selectBoxOfficePoster(noEnglish, [candidate]), candidate.image);
  assert.equal(selectBoxOfficePoster(noEnglish, [{ ...candidate, directors: ["Someone Else"] }]), null);
  assert.equal(selectBoxOfficePoster(reference, [{ ...candidate, title: "새 제목", directors: [] }]), candidate.image);
  assert.equal(plausiblePosterCandidate({ ...reference, title: "인 턴!" }, { ...candidate, originalTitle: "" }), true);
});

test("multiple matching records stay ambiguous, including records without a poster", () => {
  assert.equal(selectBoxOfficePoster(reference, [candidate, { ...candidate, id: 11 }]), null);
  assert.equal(selectBoxOfficePoster(reference, [candidate, { ...candidate, id: 11, image: null }]), null);
  assert.equal(selectBoxOfficePoster(reference, [candidate, candidate]), candidate.image);
  assert.equal(selectBoxOfficePoster(reference, [{ ...candidate, image: null }]), null);
});

test("a re-release is compared by production year, not its recent domestic release date", () => {
  const rerelease = { ...reference, productionYear: "2015", releaseDate: "2026-10-07" };
  assert.equal(selectBoxOfficePoster(rerelease, [{ ...candidate, year: 2015 }]), candidate.image);
  assert.equal(selectBoxOfficePoster(rerelease, [candidate]), null);
});

test("optional enrichment is capped at ten unique movies and three concurrent requests; official rows stay unchanged", async () => {
  const entries = Array.from({ length: 20 }, (_, i) => ({
    movieCode: String(20260001 + i), rank: i + 1, audienceToday: 1000 - i, audienceTotal: 50000 + i,
  }));
  entries.push(entries[0], { movieCode: "invalid", rank: 21 });
  const original = structuredClone(entries);
  let active = 0, maximum = 0;
  const calls = [];
  const metadata = await loadVisibleBoxOfficeMetadata(entries, async code => {
    calls.push(code); active++; maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 1)); active--;
    if (code === "20260002") throw new Error("provider unavailable");
    return { image: null, age: "12세이상관람가", genres: [], nations: [] };
  });
  assert.equal(calls.length, 10);
  assert.equal(new Set(calls).size, 10);
  assert.ok(maximum <= 3);
  assert.equal(metadata.has("20260002"), false);
  assert.equal(metadata.size, 9);
  assert.deepEqual(entries, original);
});
