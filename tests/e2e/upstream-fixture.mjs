// Loaded only by the disposable E2E server. Never imported by application code.
if (process.env.CINEINDEX_E2E !== "1") throw new Error("E2E fixture requires isolated test mode");
const original = globalThis.fetch;
const movies = [
  { id: 910001, title: "테스트 우주 여행", original_title: "Test Space", genre_ids: [878], runtime: 110 },
  { id: 910002, title: "테스트 스릴러", original_title: "Test Thriller", genre_ids: [53], runtime: 115 },
  { id: 910003, title: "테스트 긴 영화", original_title: "Test Long", genre_ids: [53], runtime: 160 },
  { id: 910004, title: "테스트 드라마", original_title: "Test Drama", genre_ids: [18], runtime: 100 },
].map(movie => ({ ...movie, release_date: "2024-01-01", overview: "자동 검증을 위한 가상 영화입니다.", origin_country: ["KR"], vote_average: 8.5, vote_count: 1000, adult: false, poster_path: null }));
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname === "api.themoviedb.org") {
    const path = url.pathname.replace(/^\/3/, "");
    let body;
    if (path === "/watch/providers/movie") body = { results: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }, { provider_id: 97, provider_name: "조회 실패 테스트", display_priority: 2 }] };
    else if (path === "/discover/movie") {
      if (url.searchParams.get("with_watch_providers") === "97") throw new Error("Injected upstream outage");
      const genre = Number(url.searchParams.get("with_genres"));
      const maxRuntime = Number(url.searchParams.get("with_runtime.lte")) || 999;
      body = { results: movies.filter(movie => (!genre || movie.genre_ids.includes(genre)) && movie.runtime <= maxRuntime), total_pages: 1 };
    } else if (path.startsWith("/search/")) body = { results: movies.filter(movie => (movie.title + movie.original_title).includes(url.searchParams.get("query") ?? "")), total_pages: 1 };
    else if (/\/watch\/providers$/.test(path)) body = { results: { KR: { flatrate: [{ provider_id: 8, provider_name: "Netflix" }], link: "https://www.themoviedb.org/movie/910002/watch?locale=KR" } } };
    else if (/\/videos$/.test(path)) body = { results: [] };
    else if (/\/release_dates$/.test(path)) body = { results: [] };
    else if (/^\/movie\/\d+$/.test(path)) {
      const movie = movies.find(item => item.id === Number(path.split("/").at(-1)));
      body = movie ? { ...movie, production_countries: [{ iso_3166_1: "KR" }], release_dates: { results: [] } } : { success: false };
    } else body = { results: movies, total_pages: 1 };
    return Response.json(body);
  }
  if (url.hostname.includes("kobis.or.kr")) return Response.json({ movieListResult: { totCnt: 0, movieList: [] } });
  return original(input, init);
};
