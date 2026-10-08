import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWatchAvailability, selectOfficialTrailer, optionalMovieExtra } from "../lib/movie-extras.ts";

const provider = (id, name, logo = "/valid.jpg") => ({ provider_id: id, provider_name: name, logo_path: logo });
test("watch providers use only Korea and keep subscription, free, rental and purchase separate", () => {
  const payload = { results: { US: { flatrate: [provider(99, "미국 전용")] }, KR: {
    link: "https://www.themoviedb.org/movie/278/watch?locale=KR",
    flatrate: [provider(8, "Netflix"), provider(8, "Duplicate"), provider(0, "Invalid")],
    free: [provider(3, "무료 서비스")], rent: [provider(8, "Netflix")], buy: [provider(4, "구매 서비스")],
  } } };
  const original = structuredClone(payload);
  const result = normalizeWatchAvailability(payload, "278");
  assert.deepEqual(result.groups.map(group => [group.kind, group.providers.map(item => item.id)]),
    [["flatrate", [8]], ["free", [3]], ["rent", [8]], ["buy", [4]]]);
  assert.equal(result.href, payload.results.KR.link);
  assert.equal(result.groups[0].providers[0].logo, "https://image.tmdb.org/t/p/w92/valid.jpg");
  assert.deepEqual(payload, original);
  assert.deepEqual(normalizeWatchAvailability({ results: { US: payload.results.US } }, "278"), { groups: [], href: null });
  const sluggedLink = "https://www.themoviedb.org/movie/278-the-shawshank-redemption/watch?locale=KR";
  assert.equal(normalizeWatchAvailability({ results: { KR: { link: sluggedLink } } }, "278").href, sluggedLink);
});

test("provider URLs cannot send users to a different host or movie, and bad logos retain the provider name", () => {
  for (const link of ["javascript:alert(1)", "https://www.themoviedb.org.evil.test/movie/278/watch", "https://www.themoviedb.org/movie/279/watch", "https://www.themoviedb.org/movie/2789-other-movie/watch", "http://www.themoviedb.org/movie/278/watch", "https://name:password@www.themoviedb.org/movie/278/watch"]) {
    const result = normalizeWatchAvailability({ results: { KR: { link, flatrate: [provider(8, " Netflix ", "//evil.test/p.jpg")] } } }, "278");
    assert.equal(result.href, null);
    assert.deepEqual(result.groups[0].providers[0], { id: 8, name: "Netflix", logo: null });
  }
});

const video = (key, language, changes = {}) => ({ key, iso_639_1: language, name: "공식 예고편", official: true, type: "Trailer", site: "YouTube", published_at: "2026-01-01", ...changes });
test("only official YouTube trailers are selected and Korean takes priority over a newer English video", () => {
  const source = { results: [
    video("english1234", "en", { published_at: "2026-10-01" }), video("korean12345", "ko"),
    video("unofficial1", "ko", { official: false }), video("clip1234567", "ko", { type: "Clip" }),
    video("elsewhere12", "ko", { site: "Vimeo" }), video("france12345", "fr"), video("inject&url=", "ko"),
  ] };
  const original = structuredClone(source);
  assert.deepEqual(selectOfficialTrailer(source), { name: "공식 예고편", href: "https://www.youtube.com/watch?v=korean12345", language: "ko" });
  assert.deepEqual(source, original);
  assert.equal(selectOfficialTrailer({ results: [video("english1234", "en")] }).language, "en");
  assert.equal(selectOfficialTrailer({ results: [video("unofficial1", "en", { official: false })] }), null);
});

test("successful absence and a failed lookup have different states and siblings stay usable", async () => {
  const [providers, trailer] = await Promise.all([
    optionalMovieExtra(async () => { throw new Error("timeout"); }),
    optionalMovieExtra(async () => selectOfficialTrailer({ results: [video("english1234", "en")] })),
  ]);
  assert.deepEqual(providers, { state: "unavailable" });
  assert.equal(trailer.state, "ready");
  assert.ok(trailer.data.href.startsWith("https://www.youtube.com/"));
  assert.deepEqual(await optionalMovieExtra(async () => null), { state: "ready", data: null });
  assert.deepEqual(await optionalMovieExtra(async () => normalizeWatchAvailability({ results: null }, "278")), { state: "unavailable" });
  assert.deepEqual(await optionalMovieExtra(async () => selectOfficialTrailer({ error: "invalid response" })), { state: "unavailable" });
});
