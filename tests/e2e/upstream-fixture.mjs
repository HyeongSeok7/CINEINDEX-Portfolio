// Loaded only by the disposable E2E server. Never imported by application code.
if (process.env.CINEINDEX_E2E !== "1") throw new Error("E2E fixture requires isolated test mode");
const original = globalThis.fetch;
const movies = [
  { id: 910001, title: "테스트 우주 여행", original_title: "Test Space", genre_ids: [878], runtime: 110 },
  { id: 910002, title: "테스트 스릴러", original_title: "Test Thriller", genre_ids: [53], runtime: 115 },
  { id: 910003, title: "테스트 긴 영화", original_title: "Test Long", genre_ids: [53], runtime: 160 },
  { id: 910004, title: "테스트 드라마", original_title: "Test Drama", genre_ids: [18], runtime: 100 },
  { id: 910005, title: "테스트 대여 스릴러", original_title: "Test Rental Thriller", genre_ids: [53], runtime: 110 },
].map((movie,index) => ({ ...movie, release_date: "2024-01-01", overview: "자동 검증을 위한 가상 영화입니다.", origin_country: ["KR"], vote_average: 9.5-index, vote_count: 1000, popularity: [80,300,140,90,150][index], adult: false, poster_path: null }));
const titleOrderMovies=Array.from({length:45},(_,index)=>({...movies[1],id:920001+index,title:`인기 정렬 검증 ${index+1}`,original_title:`Popularity fixture ${index+1}`,popularity:index+1,vote_average:10-(index+1)/10}));
const spacingMovies = [
  { ...movies[1], id: 930001, title: "더퍼지", original_title: "The Purge", popularity: 50 },
  { ...movies[1], id: 930002, title: "더 퍼지: 거리의 반란", original_title: "The Purge: Anarchy", popularity: 200 },
  { ...movies[2], id: 930003, title: "더 퍼지: 심판의 날", original_title: "The Purge: Election Year", popularity: 100 },
  { ...movies[1], id: 930004, title: "퍼지 로직", original_title: "Unrelated Film", popularity: 1000 },
];
const mobilePosterMovie = { ...movies[3], id: 940001, title: "모바일 레이아웃 검증 영화", original_title: "Mobile Layout Movie", release_date: "2025-01-01", poster_path: "/e2e-mobile-poster.jpg" };
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname === "api.themoviedb.org") {
    const path = url.pathname.replace(/^\/3/, "");
    let body;
    if (path === "/watch/providers/movie") body = { results: [{ provider_id: 8, provider_name: "Netflix", display_priority: 1 }, { provider_id: 97, provider_name: "조회 실패 테스트", display_priority: 2 }] };
    else if (path === "/discover/movie") {
      if (url.searchParams.size === 5 && url.searchParams.get("sort_by") === "popularity.desc" && url.searchParams.get("page") === "1") {
        await new Promise(resolve => setTimeout(resolve, 1800));
      }
      if (url.searchParams.get("with_watch_providers") === "97") throw new Error("Injected upstream outage");
      const genres = (url.searchParams.get("with_genres") ?? "").split(",").filter(Boolean).map(Number);
      const without = (url.searchParams.get("without_genres") ?? "").split(",").filter(Boolean).map(Number);
      const maxRuntime = Number(url.searchParams.get("with_runtime.lte")) || 999;
      const selected = movies.filter(movie => genres.every(genre => movie.genre_ids.includes(genre)) && !without.some(genre => movie.genre_ids.includes(genre)) && movie.runtime <= maxRuntime
        && (!url.searchParams.has("with_origin_country") || movie.origin_country.includes(url.searchParams.get("with_origin_country")))
        && (!url.searchParams.has("certification") || url.searchParams.get("certification") === "15")
        && (!url.searchParams.has("primary_release_date.gte") || movie.release_date >= url.searchParams.get("primary_release_date.gte"))
        && (!url.searchParams.has("primary_release_date.lte") || movie.release_date <= url.searchParams.get("primary_release_date.lte"))
        && (!(url.searchParams.get("with_watch_providers") === "8" && url.searchParams.get("with_watch_monetization_types") === "flatrate") || movie.id !== 910005))
        .sort((a,b)=>url.searchParams.get("sort_by")==="popularity.desc"?b.popularity-a.popularity:0);
      const paged = url.searchParams.has("with_watch_providers") && selected.length > 1;
      const page = Number(url.searchParams.get("page")) || 1;
      body = { results: paged ? selected.slice(page - 1, page) : selected, total_pages: paged ? selected.length : 1 };
    } else if (path.startsWith("/search/")) {
      if(url.searchParams.get("query")==="인기정렬검증") {
        const page=Number(url.searchParams.get("page"))||1;
        body={results:titleOrderMovies.slice((page-1)*20,page*20),total_pages:3};
      } else body = { results: [...movies, ...spacingMovies, mobilePosterMovie].filter(movie => (movie.title + movie.original_title).toLowerCase().includes((url.searchParams.get("query") ?? "").toLowerCase())), total_pages: 1 };
    }
    else if (path === "/movie/910003/watch/providers") throw new Error("Injected watch provider outage");
    else if (/\/watch\/providers$/.test(path)) body = { results: { KR: { flatrate: [{ provider_id: path.includes("910005") ? 9 : 8, provider_name: "가상 구독 서비스" }], rent: [{ provider_id: 8, provider_name: "Netflix" }], link: `https://www.themoviedb.org/movie/${path.split("/")[2]}/watch?locale=KR` } } };
    else if (/\/videos$/.test(path)) body = { results: [] };
    else if (/\/release_dates$/.test(path)) body = { results: [] };
    else if (/^\/movie\/\d+$/.test(path)) {
      const movie = [...movies,...titleOrderMovies,...spacingMovies,mobilePosterMovie].find(item => item.id === Number(path.split("/").at(-1)));
      body = movie ? { ...movie, popularity:10000-movie.popularity, production_countries: [{ iso_3166_1: "KR" }], release_dates: { results: [{ iso_3166_1: "KR", release_dates: [{ certification: "15" }] }] } } : { success: false };
    } else body = { results: movies, total_pages: 1 };
    return Response.json(body);
  }
  if (url.hostname.includes("kobis.or.kr")) {
    if (url.pathname.endsWith("/searchMovieInfo.json") && url.searchParams.get("movieCd") === "20259999") return Response.json({ movieInfoResult: { movieInfo: {
      movieCd: "20259999", movieNm: "연결 검증용 드라마", prdtYear: "2024", openDt: "20240101", showTm: "100", typeNm: "장편",
      nations: [{ nationNm: "한국" }], genres: [{ genreNm: "드라마" }], audits: [{ watchGradeNm: "15세이상관람가" }],
    } } });
    if (url.pathname.endsWith("/searchMovieInfo.json") && url.searchParams.get("movieCd") === "20250002") return Response.json({ movieInfoResult: { movieInfo: {
      movieCd: "20250002", movieNm: mobilePosterMovie.title, movieNmEn: mobilePosterMovie.original_title, prdtYear: "2025", openDt: "20250101", showTm: "100", typeNm: "장편",
      nations: [{ nationNm: "한국" }], genres: [{ genreNm: "드라마" }], audits: [{ watchGradeNm: "15세이상관람가" }],
    } } });
    if (url.pathname.endsWith("/searchMovieInfo.json") && url.searchParams.get("movieCd") === "20250001") return Response.json({ movieInfoResult: { movieInfo: {
      movieCd: "20250001", movieNm: "통계 검증용 한국 영화", movieNmEn: "Statistics Korean Movie", prdtYear: "2025", openDt: "20250101", showTm: "115", typeNm: "장편",
      nations: [{ nationNm: "한국" }], genres: [{ genreNm: "드라마" }], audits: [{ watchGradeNm: "15세이상관람가" }],
    } } });
    if (url.pathname.endsWith("/searchDailyBoxOfficeList.json")) return Response.json({ boxOfficeResult: { dailyBoxOfficeList: [
      { rank: "1", movieCd: "20250002", movieNm: mobilePosterMovie.title, audiCnt: "11612", audiAcc: "151643", openDt: "2025-01-01" },
    ] } });
    return Response.json({ movieListResult: { totCnt: 0, movieList: [] } });
  }
  return original(input, init);
};
