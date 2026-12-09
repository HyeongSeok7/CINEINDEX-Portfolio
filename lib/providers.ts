import { demoMovie, demoMovies, filterMovies, type Movie } from "./catalog";
import { cachedMovie, cachedMovies, verifiedMovieLinksForKobis, withinWriteLimit } from "./data";
import { withinPublicLimit } from "./public-limit";
import { kobisCodeFromId } from "./movie-links";
import { rankExternalMovies } from "./ranking";
import { getRankingGenre, movieMatchesRankingGenre, rankingGenres } from "./ranking-genres";
import { detailHasCountry, detailHasKoreanCertification, discoverGenreParams, matchingSummariesAcrossPages, SEARCH_MAX_PAGES } from "./search-utils";
import { byTmdbPopularity, popularTitleWindow, validTmdbPopularity } from "./popularity";
import { loadSpacelessTitlePool, normalizeTitleQuery } from "./title-search";
import { unstable_cache } from "next/cache";
import { koreanMovieAge, type MovieReleaseDates } from "./movie-certification";
import { loadVisibleMovieAges } from "./ranking-presentation";
import { loadVisibleBoxOfficeMetadata, plausiblePosterCandidate, selectBoxOfficePoster, type BoxOfficeMetadata, type PosterCandidate, type PosterReference } from "./box-office-presentation";
import { normalizeWatchAvailability, selectOfficialTrailer, optionalMovieExtra } from "./movie-extras";
import { normalizeWatchServices, type WatchService } from "./tonight";
import { availabilityMatchesViewingFilters, hasViewingFilters, releaseMatchesViewingFilters, runtimeMatchesViewingFilters, viewingDiscoverParams, type ViewingFilters } from "./viewing-filters";
import { koreaToday } from "./library-utils";
import { observeUpstream, tmdbMetricEndpoint, UpstreamResponseError, type UpstreamProvider } from "./observability";
import { queueUpstreamMetric } from "./provider-observability";

export { getRankingGenre, rankingGenres } from "./ranking-genres";

const API = "https://api.themoviedb.org/3";
const genreNames:Record<number,string>=Object.fromEntries(rankingGenres.map(genre=>[genre.id,genre.name]));
const countryNames:Record<string,string>={KR:"한국",US:"미국",JP:"일본",FR:"프랑스",GB:"영국",CA:"캐나다",DE:"독일",CN:"중국",HK:"홍콩",IN:"인도"};
const genreIdsByName:Record<string,number>=Object.fromEntries(Object.entries(genreNames).map(([id,name])=>[name,Number(id)]));
const countryCodesByName:Record<string,string>=Object.fromEntries(Object.entries(countryNames).map(([code,name])=>[name,code]));
const certificationByAge:Record<string,string>={"전체 관람가":"ALL","12세 이상":"12","15세 이상":"15","19세 이상":"19"};
type TmdbSummary={id:number;title:string;original_title:string;release_date?:string;overview?:string;poster_path?:string|null;genre_ids?:number[];origin_country?:string[];original_language?:string;vote_average?:number;vote_count?:number;popularity?:number;adult?:boolean};
type TmdbDetail=TmdbSummary & {genres?:{id:number;name:string}[];production_countries?:{iso_3166_1:string}[];release_dates?:MovieReleaseDates;runtime?:number;credits?:{crew?:{job?:string;name?:string;original_name?:string}[]}};

export function tmdbReady(){return Boolean(process.env.TMDB_ACCESS_TOKEN);}
export function kobisReady(){return Boolean(process.env.KOBIS_API_KEY);}
async function providerJson<T>(provider: UpstreamProvider, endpoint: string, url: URL, init: RequestInit & { next?: { revalidate: number } }): Promise<T> {
  return observeUpstream(provider, endpoint, async () => {
    const response = await fetch(url, init);
    if (!response.ok) throw new UpstreamResponseError("http_error", response.status);
    let payload: unknown;
    try { payload = await response.json(); } catch { throw new UpstreamResponseError("invalid_response"); }
    if (!payload || typeof payload !== "object" || ("faultInfo" in payload && payload.faultInfo) || ("success" in payload && payload.success === false)) throw new UpstreamResponseError("invalid_response");
    return payload as T;
  }, queueUpstreamMetric);
}
async function tmdb<T>(path:string,params:Record<string,string>={},options:{timeoutMs?:number;revalidate?:number}={}):Promise<T>{
  if(!process.env.TMDB_ACCESS_TOKEN) throw new Error("TMDB_NOT_CONFIGURED");
  // Count every attempted external call, including detail fan-out and cron sync.
  if(!await withinWriteLimit("upstream-global","tmdb-outbound",600))throw new Error("TMDB_UPSTREAM_LIMIT");
  const url=new URL(API+path);url.searchParams.set("language","ko-KR");
  for(const [key,value] of Object.entries(params)) if(value)url.searchParams.set(key,value);
  return providerJson<T>("tmdb", tmdbMetricEndpoint(path), url, {headers:{Authorization:"Bearer "+process.env.TMDB_ACCESS_TOKEN,Accept:"application/json"},signal:AbortSignal.timeout(options.timeoutMs??8000),next:{revalidate:options.revalidate??900}});
}
function fromTmdb(m:TmdbSummary,detail?:TmdbDetail):Movie{
  const countryCode=detail?.production_countries?.[0]?.iso_3166_1??m.origin_country?.[0];
  const genreIds=m.genre_ids ?? detail?.genres?.map(g=>g.id) ?? [];
  const displayAge=koreanMovieAge(detail?.release_dates);
  // Legacy "극영화" means only that TMDB did not tag Animation (16); it is not a verified film form.
  return {id:"tmdb-"+m.id,title:m.title||m.original_title,originalTitle:m.original_title,year:Number(m.release_date?.slice(0,4))||0,country:countryNames[countryCode||""]||countryCode||"국가 미확인",genres:genreIds.map(id=>genreNames[id]).filter(Boolean),kind:genreIds.includes(16)?"애니메이션":"극영화",age:displayAge,overview:m.overview||"줄거리 정보가 없습니다.",image:m.poster_path?"https://image.tmdb.org/t/p/w500"+m.poster_path:null,source:"tmdb",externalRating:m.vote_average,externalVotes:m.vote_count,externalPopularity:validTmdbPopularity(m.popularity)?m.popularity:null,runtimeMinutes:Number.isInteger(detail?.runtime)&&(detail?.runtime??0)>0?detail!.runtime:null};
}

const cachedWatchServices = unstable_cache(async () => normalizeWatchServices(
  await tmdb<unknown>("/watch/providers/movie", { watch_region: "KR" }, { timeoutMs: 4000, revalidate: 86400 })
), ["watch-services-kr-v1"], { revalidate: 86400 });

export async function getKoreanWatchServices(): Promise<{ services: WatchService[]; unavailable: boolean }> {
  try {
    if (!tmdbReady()) throw new Error("TMDB_NOT_CONFIGURED");
    return { services: await cachedWatchServices(), unavailable: false };
  } catch { return { services: [], unavailable: true }; }
}

const cachedWatchAvailability = unstable_cache(async (movieId: string) => {
  const payload = await tmdb<unknown>(`/movie/${movieId}/watch/providers`, {}, { timeoutMs: 3000, revalidate: 21600 });
  return normalizeWatchAvailability(payload, movieId);
}, ["movie-watch-availability-kr-v2"], { revalidate: 21600 });

const cachedOfficialTrailer = unstable_cache(async (movieId: string) => {
  const korean = selectOfficialTrailer(await tmdb<unknown>(`/movie/${movieId}/videos`, { language: "ko-KR" }, { timeoutMs: 3000, revalidate: 86400 }));
  if (korean) return korean;
  return selectOfficialTrailer(await tmdb<unknown>(`/movie/${movieId}/videos`, { language: "en-US" }, { timeoutMs: 3000, revalidate: 86400 }));
}, ["movie-official-trailer-v1"], { revalidate: 86400 });

export function getMovieWatchAvailability(id: string) {
  return optionalMovieExtra(async () => {
    if (!tmdbReady() || !/^tmdb-[1-9]\d{0,11}$/.test(id)) throw new Error("MOVIE_EXTRA_UNAVAILABLE");
    return cachedWatchAvailability(id.slice(5));
  });
}

export function getMovieOfficialTrailer(id: string) {
  return optionalMovieExtra(async () => {
    if (!tmdbReady() || !/^tmdb-[1-9]\d{0,11}$/.test(id)) throw new Error("MOVIE_EXTRA_UNAVAILABLE");
    return cachedOfficialTrailer(id.slice(5));
  });
}

const cachedRankingAge=unstable_cache(async(id:string):Promise<string|null>=>{
  const data=await tmdb<MovieReleaseDates>(`/movie/${id.slice(5)}/release_dates`,{},
    {timeoutMs:2000,revalidate:86400});
  return koreanMovieAge(data);
},["ranking-korean-age-v1"],{revalidate:86400});

export function getRankingMovieAges(movies:readonly Movie[]):Promise<Map<string,string|null>>{
  return loadVisibleMovieAges(movies,async id=>{
    if(!tmdbReady())return null;
    // Failures are caught outside unstable_cache, so a timeout does not become
    // a day-long cached absence. Missing KR certification is a valid result.
    return cachedRankingAge(id);
  });
}
function fromKobis(m:KobisMovieDetail):Movie{
  const year=Number(m.productionYear.slice(0,4))||Number(m.releaseDate.slice(0,4))||0;
  const kind=m.genres.includes("애니메이션")||m.type.includes("애니메이션")?"애니메이션":"극영화";
  return {
    id:"kobis-"+m.movieCode,title:m.title,originalTitle:m.englishTitle||m.title,year,
    country:m.nations[0]||"국가 미확인",genres:m.genres,kind,age:m.audienceRating,
    overview:"KOBIS에서는 이 영화의 줄거리와 포스터를 제공하지 않습니다.",image:null,source:"kobis",runtimeMinutes:m.runtimeMinutes
  };
}
type SearchScope={from:number;to:number;totalCandidates:number;sourcePages:number;totalSourcePages:number};
type CatalogSearchResult={movies:Movie[];source:"demo"|"tmdb";error?:string;partial?:boolean;unavailable?:boolean;page:number;totalPages:number;searchScope?:SearchScope};
type TmdbSearchPage={results:TmdbSummary[];total_pages:number};

const cachedPopularTitlePool=unstable_cache(async(query:string)=>loadSpacelessTitlePool(query,
  (term,page)=>tmdb<TmdbSearchPage>("/search/movie",{query:term,include_adult:"false",region:"KR",page:String(page)},{timeoutMs:4000,revalidate:0})
),["title-search-spaceless-popularity-pool-v2"],{revalidate:900});

function detailMatchesCountry(detail:TmdbDetail,country:string):boolean{
  const code=countryCodesByName[country];
  return Boolean(code&&detailHasCountry(detail,code));
}

function detailMatchesAge(detail:TmdbDetail,age:string):boolean{
  const expected=certificationByAge[age];
  return Boolean(expected&&detailHasKoreanCertification(detail,expected));
}

export async function searchCatalog(filters:{q?:string;genre?:string;country?:string;kind?:string;age?:string;page?:number} & ViewingFilters):Promise<CatalogSearchResult>{
  const page=Math.max(1,Math.min(SEARCH_MAX_PAGES,filters.page??1));
  const viewing=hasViewingFilters(filters);
  const q=normalizeTitleQuery(filters.q??"");
  const unavailable=(error:string):CatalogSearchResult=>({movies:[],source:"tmdb",unavailable:true,error,page:1,totalPages:1});
  const viewingError="조건에 맞는 영화를 잠시 불러올 수 없습니다. 잠시 후 다시 검색해 주세요.";
  if(!tmdbReady())return viewing?unavailable(viewingError):{movies:filterMovies(demoMovies,filters),source:"demo",page:1,totalPages:1};
  try{
    if(!await withinPublicLimit(viewing?"catalog-viewing-search":q?"catalog-title-search":"catalog-search",viewing||q?30:120,viewing||q?400:1200)){
      if(viewing)return unavailable("검색 요청이 많습니다. 잠시 후 다시 시도해 주세요.");
      const cached=byTmdbPopularity(await cachedMovies(true),movie=>movie.externalPopularity);
      if(cached.length)return {movies:filterMovies(cached,filters),source:"tmdb",error:"검색 요청이 많아 최근 영화 정보를 보여드립니다. 잠시 후 다시 시도해 주세요.",page:1,totalPages:1};
      return {movies:filterMovies(demoMovies,filters),source:"demo",error:"검색 요청이 많아 시연 목록을 보여드립니다. 잠시 후 다시 시도해 주세요.",page:1,totalPages:1};
    }
    const genreId=filters.genre?genreIdsByName[filters.genre]:undefined;
    const hasTitleFilters=Boolean(q&&(filters.genre||filters.country||filters.kind||filters.age||viewing));
    const today=koreaToday();
    let scope:SearchScope|null=null;
    let effectivePage=page;
    let totalPages=1;
    let missingPopularity=0;
    let pages:TmdbSearchPage[];
    if(q){
      const pool=await cachedPopularTitlePool(q);
      const window=popularTitleWindow(page,pool.candidates.length,hasTitleFilters);
      effectivePage=window.page;
      totalPages=window.totalPages;
      missingPopularity=pool.missingPopularity;
      pages=[{results:pool.candidates.slice(window.offset,window.offset+window.size),total_pages:totalPages}];
      scope={from:window.from,to:window.to,totalCandidates:pool.candidates.length,sourcePages:pool.sourcePages,totalSourcePages:pool.totalSourcePages};
    }else{
      const params:Record<string,string>={include_adult:"false",region:"KR",page:String(page),sort_by:"popularity.desc"};
      Object.assign(params,discoverGenreParams(genreId,filters.kind));
      Object.assign(params,viewingDiscoverParams(filters,today));
      if(filters.country&&countryCodesByName[filters.country])params.with_origin_country=countryCodesByName[filters.country];
      if(filters.age&&certificationByAge[filters.age]){params.certification_country="KR";params.certification=certificationByAge[filters.age];}
      let first=await tmdb<TmdbSearchPage>("/discover/movie",params);
      if(!Array.isArray(first.results)||!Number.isInteger(first.total_pages)||first.total_pages<0)throw new Error("INVALID_DISCOVER_PAGE");
      totalPages=Math.max(1,Math.min(SEARCH_MAX_PAGES,first.total_pages||1));
      if(page>totalPages){
        effectivePage=totalPages;
        first=await tmdb<TmdbSearchPage>("/discover/movie",{...params,page:String(effectivePage)});
      }
      missingPopularity=first.results.filter(row=>!validTmdbPopularity(row.popularity)).length;
      if(first.results.length&&missingPopularity===first.results.length)throw new Error("DISCOVER_POPULARITY_UNAVAILABLE");
      pages=[{...first,results:byTmdbPopularity(first.results,row=>row.popularity)}];
    }
    const summaries=matchingSummariesAcrossPages(pages,genreId,filters.kind)
      .filter(summary=>!q||releaseMatchesViewingFilters(summary.release_date,filters,today));
    let failedDetails=0;
    const movies:Movie[]=[];
    if(q&&(filters.country||filters.age||filters.maxRuntime||filters.provider||filters.access)){
      // Genre and animation are known from search summaries, so hydrate only
      // the remaining candidates. Bound concurrency to protect the upstream.
      const concurrency=viewing?6:8;
      for(let start=0;start<summaries.length;start+=concurrency){
        const batch=await Promise.all(summaries.slice(start,start+concurrency).map(async(summary):Promise<Movie|null>=>{
          try{
            const [detail,availability]=await Promise.all([
              filters.country||filters.age||filters.maxRuntime?tmdb<TmdbDetail>("/movie/"+summary.id,{append_to_response:"release_dates"},{timeoutMs:viewing?3000:8000}):Promise.resolve(null),
              filters.provider||filters.access?cachedWatchAvailability(String(summary.id)):Promise.resolve(null),
            ]);
            if(detail&&(detail.adult||filters.country&&!detailMatchesCountry(detail,filters.country)||filters.age&&!detailMatchesAge(detail,filters.age)||!runtimeMatchesViewingFilters(detail.runtime,filters.maxRuntime)))return null;
            if(availability&&!availabilityMatchesViewingFilters(availability,filters))return null;
            const movie=fromTmdb(detail??summary,detail??undefined);
            // Keep the summary pool's popularity snapshot while hydrating other
            // metadata: a newer detail value must not reshuffle later windows.
            return {...movie,externalPopularity:summary.popularity,...(filters.country?{country:filters.country}:{}),...(filters.age?{age:filters.age}:{})};
          }catch{failedDetails++;return null;}
        }));
        movies.push(...batch.filter((movie):movie is Movie=>Boolean(movie)));
      }
    }else movies.push(...summaries.map(summary=>fromTmdb(summary)));
    if(!q){
      // Discover applied these upstream filters; summaries omit the metadata.
      for(const movie of movies){
        if(filters.country)movie.country=filters.country;
        if(filters.age)movie.age=filters.age;
      }
    }
    const warnings=[...(failedDetails?[`${failedDetails}편의 상세 정보를 확인하지 못했습니다.`]:[]),...(missingPopularity?[`${missingPopularity}편의 인기 지수를 확인하지 못해 제외했습니다.`]:[])];
    return {movies:byTmdbPopularity(movies,movie=>movie.externalPopularity),source:"tmdb",page:effectivePage,totalPages,
      ...(scope?{searchScope:scope}:{}),
      ...(warnings.length?{partial:true,error:warnings.join(" ")+" 잠시 후 다시 시도해 주세요."}:{})};
  }catch{
    if(viewing)return unavailable(viewingError);
    try{const cached=byTmdbPopularity(await cachedMovies(true),movie=>movie.externalPopularity);if(cached.length)return {movies:filterMovies(cached,filters),source:"tmdb",error:"영화 정보 제공처가 지연되어 최근에 보관한 인기 지수 순으로 보여드립니다.",page:1,totalPages:1};}catch{}
    return {movies:filterMovies(demoMovies,filters),source:"demo",error:"영화 정보 제공처에 연결할 수 없어 시연 목록을 보여드립니다.",page:1,totalPages:1};
  }
}
export class MovieTemporarilyUnavailableError extends Error {
  constructor(){super("MOVIE_TEMPORARILY_UNAVAILABLE");}
}
export async function getMovie(id:string,options:{throwOnUnavailable?:boolean;timeoutMs?:number}={}):Promise<Movie|null>{
  if(id.startsWith("kobis-")){
    const code=kobisCodeFromId(id);
    if(!code)return null;
    const detail=await getKobisMovieDetail(code,{timeoutMs:options.timeoutMs});
    if(!detail.movie){
      if(options.throwOnUnavailable&&!detail.notFound)throw new MovieTemporarilyUnavailableError();
      return null;
    }
    return fromKobis(detail.movie);
  }
  if(!id.startsWith("tmdb-"))return demoMovie(id);
  const number=Number(id.slice(5));if(!Number.isInteger(number)||number<1||!tmdbReady())return null;
  try{
    if(!await withinPublicLimit("movie-detail",240,2400)){
      const cached=await cachedMovie(id,true);
      if(cached)return cached;
      if(options.throwOnUnavailable)throw new MovieTemporarilyUnavailableError();
      return null;
    }
    const data=await tmdb<TmdbDetail>("/movie/"+number,{append_to_response:"release_dates"},{timeoutMs:options.timeoutMs});
    return data.adult?null:fromTmdb(data,data);
  }catch(error){
    if(error instanceof MovieTemporarilyUnavailableError)throw error;
    if(error instanceof Error&&error.message==="TMDB_HTTP_404")return null;
    try{const cached=await cachedMovie(id,true);if(cached)return cached;}catch{}
    if(options.throwOnUnavailable)throw new MovieTemporarilyUnavailableError();
    return null;
  }
}
export async function fetchTmdbSyncBatch():Promise<Movie[]>{
  if(!tmdbReady())throw new Error("TMDB_NOT_CONFIGURED");
  const pages=await Promise.all([1,2,3].map(page=>tmdb<{results:TmdbSummary[]}>("/discover/movie",{region:"KR",include_adult:"false",sort_by:"popularity.desc",page:String(page)})));
  const nowPlaying=await tmdb<{results:TmdbSummary[]}>("/movie/now_playing",{region:"KR",page:"1"});
  const all=[...nowPlaying.results,...pages.flatMap(page=>page.results)];
  return [...new Map(all.filter(movie=>movie.adult!==true).map(movie=>[movie.id,fromTmdb(movie)])).values()];
}
export type RankingCandidatesResult={movies:Movie[];candidateCount:number;pagesFetched:number;source:"tmdb"|"unavailable";error?:string};
type RankingCandidateKind="popular"|"multi-year";
type TmdbRankingPage={results:TmdbSummary[];total_pages?:number};

// The unfiltered Top 10 preview and Top 100 page share candidate sets. Genre
// pages have their own cached pools, so selecting a genre searches that genre
// instead of filtering the unfiltered Top 100. Every pool is bounded and is
// not a catalog-wide ranking.
async function fetchRankingCandidates(kind:RankingCandidateKind,genreId?:number):Promise<RankingCandidatesResult>{
  const movies=new Map<string,Movie>();
  const genre=genreId===undefined?null:getRankingGenre(genreId);
  if(genreId!==undefined&&!genre)throw new Error("UNSUPPORTED_RANKING_GENRE");
  const currentYear=new Date().getUTCFullYear();
  let pagesFetched=0;
  let pagesFailed=0;
  let lastPage=10;
  for(const [start,end] of [[1,6],[7,8],[9,10]]){
    if(rankExternalMovies([...movies.values()],100).length>=100)break;
    const pageNumbers=Array.from({length:Math.max(0,Math.min(end,lastPage)-start+1)},(_,index)=>start+index);
    if(!pageNumbers.length)break;
    const results=await Promise.allSettled(pageNumbers.map(page=>{
      if(kind==="popular")return tmdb<TmdbRankingPage>("/discover/movie",{
        region:"KR",include_adult:"false",sort_by:"popularity.desc",page:String(page),
        ...(genre?{with_genres:String(genre.id)}:{}),
      });
      if(!genre)return tmdb<TmdbRankingPage>("/movie/top_rated",{page:String(page)});
      // TMDB's top-rated equivalent is Discover by average with >=200 votes.
      // Documentary is an explicit genre choice, so it cannot be excluded there.
      return tmdb<TmdbRankingPage>("/discover/movie",{
        include_adult:"false",include_video:"false",sort_by:"vote_average.desc",
        "vote_count.gte":"200",without_genres:genre.id===99?"10755":"99,10755",
        with_genres:String(genre.id),page:String(page),
      });
    }));
    for(const result of results){
      if(result.status!=="fulfilled"||!Array.isArray(result.value.results)){
        pagesFailed++;
        continue;
      }
      pagesFetched++;
      const totalPages=result.value.total_pages;
      if(Number.isInteger(totalPages)&&totalPages!==undefined&&totalPages>0)lastPage=Math.min(lastPage,totalPages);
      for(const summary of result.value.results){
        if(summary.adult===true||!Number.isInteger(summary.id)||summary.id<=0)continue;
        const movie=fromTmdb(summary);
        if(!movieMatchesRankingGenre(movie,genre))continue;
        if(kind==="multi-year"&&(movie.year<=0||movie.year>currentYear))continue;
        movies.set(movie.id,movie);
      }
    }
  }
  if(!pagesFetched)throw new Error("RANKING_CANDIDATES_UNAVAILABLE");
  return {movies:[...movies.values()],candidateCount:movies.size,pagesFetched,source:"tmdb",
    ...(pagesFailed?{error:"TMDB 순위 후보 일부를 불러오지 못해 조회한 결과만 표시합니다."}:{})};
}

// Cache the assembled pool, not just individual fetch responses: this keeps
// the preview and detailed list identical while avoiding repeated fan-out.
const popularRankingCandidates=unstable_cache(()=>fetchRankingCandidates("popular"),["ranking-popular-candidates-v1"],{revalidate:900});
const multiYearRankingCandidates=unstable_cache(()=>fetchRankingCandidates("multi-year"),["ranking-multi-year-candidates-v2"],{revalidate:900});
const popularGenreRankingCandidates=unstable_cache((genreId:number)=>fetchRankingCandidates("popular",genreId),["ranking-popular-genre-candidates-v1"],{revalidate:900});
const multiYearGenreRankingCandidates=unstable_cache((genreId:number)=>fetchRankingCandidates("multi-year",genreId),["ranking-multi-year-genre-candidates-v1"],{revalidate:900});

export async function getPopularRankingCandidates(genreId?:number):Promise<RankingCandidatesResult>{
  const genre=genreId===undefined?null:getRankingGenre(genreId);
  if(genreId!==undefined&&!genre)return {movies:[],candidateCount:0,pagesFetched:0,source:"unavailable",error:"지원하지 않는 장르입니다."};
  const unavailable:RankingCandidatesResult={movies:[],candidateCount:0,pagesFetched:0,source:"unavailable",error:"TMDB 인기 영화 평가 후보를 지금 불러올 수 없습니다."};
  const fallback=async():Promise<RankingCandidatesResult>=>{
    try{
      const movies=(await cachedMovies(true)).filter(movie=>movie.source==="tmdb"&&movieMatchesRankingGenre(movie,genre));
      if(movies.length)return {movies,candidateCount:movies.length,pagesFetched:0,source:"tmdb",error:"TMDB의 최신 인기 목록을 불러오지 못해 보관된 영화 정보로 계산했습니다."};
    }catch{}
    return unavailable;
  };
  if(!tmdbReady())return fallback();
  try{
    if(!await withinPublicLimit("ranking-popular",60,600))return fallback();
    return genre?await popularGenreRankingCandidates(genre.id):await popularRankingCandidates();
  }catch{return fallback();}
}
export async function getMultiYearRankingCandidates(genreId?:number):Promise<RankingCandidatesResult>{
  const genre=genreId===undefined?null:getRankingGenre(genreId);
  if(genreId!==undefined&&!genre)return {movies:[],candidateCount:0,pagesFetched:0,source:"unavailable",error:"지원하지 않는 장르입니다."};
  const unavailable:RankingCandidatesResult={movies:[],candidateCount:0,pagesFetched:0,source:"unavailable",error:"TMDB의 여러 연도 평가 후보를 지금 불러올 수 없습니다."};
  if(!tmdbReady())return unavailable;
  try{
    if(!await withinPublicLimit("ranking-multi-year",60,600))return unavailable;
    return genre?await multiYearGenreRankingCandidates(genre.id):await multiYearRankingCandidates();
  }catch{return unavailable;}
}
export type BoxOfficeEntry={movieCode:string;rank:number;title:string;date:string;audienceToday:number;audienceTotal:number;releaseDate:string};
export type KobisMovieDetail={
  movieCode:string;title:string;englishTitle:string;productionYear:string;releaseDate:string;
  runtimeMinutes:number|null;type:string;status:string;nations:string[];genres:string[];
  directors:string[];directorEnglishNames?:string[];actors:string[];audienceRating:string|null;distributors:string[];
};

/** KOBIS daily box office is finalized for past calendar days in Korea. */
export function latestBoxOfficeDate(now=new Date()):string{
  const korea=new Date(now.getTime()+9*60*60*1000);
  korea.setUTCDate(korea.getUTCDate()-1);
  return korea.toISOString().slice(0,10).replaceAll("-","");
}

function normalizeBoxOfficeDate(raw:string):string|null{
  if(!/^(?:\d{8}|\d{4}-\d{2}-\d{2})$/.test(raw))return null;
  const date=raw.replaceAll("-","");
  const year=Number(date.slice(0,4));
  if(year<1900||year>9999)return null;
  const parsed=new Date(Date.UTC(year,Number(date.slice(4,6))-1,Number(date.slice(6,8))));
  return parsed.toISOString().slice(0,10).replaceAll("-","")===date?date:null;
}

export async function getBoxOffice(requestedDate?:string):Promise<{entries:BoxOfficeEntry[];date:string;latestDate:string;error?:string}>{
  const latestDate=latestBoxOfficeDate();
  const normalized=requestedDate===undefined?latestDate:normalizeBoxOfficeDate(requestedDate);
  if(!normalized)return {entries:[],date:latestDate,latestDate,error:"날짜 형식이 올바르지 않습니다. 달력에서 날짜를 다시 선택해 주세요."};
  const date=normalized;
  if(date>latestDate)return {entries:[],date,latestDate,error:"아직 집계되지 않은 날짜입니다. 어제 이전 날짜를 선택해 주세요."};
  if(!kobisReady())return {entries:[],date,latestDate,error:"KOBIS API 키가 연결되지 않았습니다."};
  try{
    if(!await withinPublicLimit("box-office",60,600))return {entries:[],date,latestDate,error:"박스오피스 조회 요청이 많습니다. 잠시 후 다시 시도해 주세요."};
    if(!await withinWriteLimit("upstream-global","kobis-outbound",180))return {entries:[],date,latestDate,error:"박스오피스 제공처의 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요."};
    const url=new URL("https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json");
    url.searchParams.set("key",process.env.KOBIS_API_KEY!);url.searchParams.set("targetDt",date);
    const data=await providerJson<{boxOfficeResult?:{dailyBoxOfficeList?:{rank:string;movieCd:string;movieNm:string;audiCnt:string;audiAcc:string;openDt:string}[]};faultInfo?:{errorCode:string;message:string}}>("kobis","box-office",url,{signal:AbortSignal.timeout(8000),cache:"no-store"});
    if(data.faultInfo||!Array.isArray(data.boxOfficeResult?.dailyBoxOfficeList))throw new Error("KOBIS_INVALID_RESPONSE");
    const entries=data.boxOfficeResult.dailyBoxOfficeList.map(row=>({movieCode:row.movieCd,rank:Number(row.rank),title:row.movieNm,date,audienceToday:Number(row.audiCnt),audienceTotal:Number(row.audiAcc),releaseDate:row.openDt}));
    if(entries.some(row=>!/^\d{8}$/.test(row.movieCode)||!Number.isInteger(row.rank)||!row.title||!Number.isFinite(row.audienceToday)||!Number.isFinite(row.audienceTotal)))throw new Error("KOBIS_INVALID_ROW");
    return {date,latestDate,entries};
  }catch{return {entries:[],date,latestDate,error:"공식 박스오피스를 지금 불러올 수 없습니다. 잠시 후 다시 확인해 주세요."};}
}

export async function getKobisMovieDetail(movieCode:string,options:{timeoutMs?:number}={}):Promise<{movie:KobisMovieDetail|null;error?:string;notFound?:boolean}>{
  if(!/^\d{8}$/.test(movieCode))return {movie:null,error:"올바르지 않은 영화 코드입니다."};
  if(!kobisReady())return {movie:null,error:"KOBIS API 키가 연결되지 않았습니다."};
  try{
    if(!await withinPublicLimit("kobis-movie-detail",60,600))return {movie:null,error:"영화 정보 조회 요청이 많습니다. 잠시 후 다시 시도해 주세요."};
    if(!await withinWriteLimit("upstream-global","kobis-outbound",180))return {movie:null,error:"영화 정보 제공처의 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요."};
    const url=new URL("https://www.kobis.or.kr/kobisopenapi/webservice/rest/movie/searchMovieInfo.json");
    url.searchParams.set("key",process.env.KOBIS_API_KEY!);url.searchParams.set("movieCd",movieCode);
    type Person={peopleNm?:string;peopleNmEn?:string};
    type MovieInfo={movieCd?:string;movieNm?:string;movieNmEn?:string;prdtYear?:string;openDt?:string;showTm?:string;typeNm?:string;prdtStatNm?:string;nations?:{nationNm?:string}[];genres?:{genreNm?:string}[];directors?:Person[];actors?:Person[];audits?:{watchGradeNm?:string}[];companys?:{companyNm?:string;companyPartNm?:string}[]};
    const data=await providerJson<{movieInfoResult?:{movieInfo?:MovieInfo};faultInfo?:{errorCode:string;message:string}}>("kobis","movie-detail",url,{signal:AbortSignal.timeout(options.timeoutMs??8000),cache:"no-store"});
    const info=data.movieInfoResult?.movieInfo;
    if(data.faultInfo)throw new Error("KOBIS_FAULT_"+data.faultInfo.errorCode);
    if(!info||info.movieCd!==movieCode||!info.movieNm)return {movie:null,error:"해당 영화의 공식 상세 정보를 찾을 수 없습니다.",notFound:true};
    const names=(items:(string|undefined)[]|undefined)=>[...new Set((items??[]).map(name=>name?.trim()).filter((name):name is string=>Boolean(name)))];
    const runtime=Number(info.showTm);
    return {movie:{
      movieCode,title:info.movieNm,englishTitle:info.movieNmEn??"",productionYear:info.prdtYear??"",releaseDate:info.openDt??"",
      runtimeMinutes:Number.isInteger(runtime)&&runtime>0?runtime:null,type:info.typeNm??"",status:info.prdtStatNm??"",
      nations:names(info.nations?.map(item=>item.nationNm)),genres:names(info.genres?.map(item=>item.genreNm)),
      directors:names(info.directors?.map(item=>item.peopleNm)),actors:names(info.actors?.slice(0,12).map(item=>item.peopleNm)),
      directorEnglishNames:names(info.directors?.map(item=>item.peopleNmEn)),
      audienceRating:names(info.audits?.map(item=>item.watchGradeNm)).join(" · ")||null,
      distributors:names(info.companys?.filter(item=>item.companyPartNm==="배급사").map(item=>item.companyNm))
    }};
  }catch{return {movie:null,error:"공식 영화 정보를 지금 불러올 수 없습니다. 잠시 후 다시 확인해 주세요."};}
}

function tmdbPosterCandidate(movie:TmdbDetail):PosterCandidate{
  const poster=movie.poster_path&&/^\/[a-zA-Z0-9._-]+\.(jpg|png|webp)$/i.test(movie.poster_path)?"https://image.tmdb.org/t/p/w500"+movie.poster_path:null;
  return {id:movie.id,title:movie.title??"",originalTitle:movie.original_title??"",year:Number(movie.release_date?.slice(0,4))||0,
    runtimeMinutes:typeof movie.runtime==="number"&&movie.runtime>0?movie.runtime:null,
    nations:(movie.production_countries??[]).map(country=>countryNames[country.iso_3166_1]??country.iso_3166_1),
    directors:(movie.credits?.crew??[]).filter(person=>person.job==="Director").flatMap(person=>[person.name,person.original_name].filter((name):name is string=>Boolean(name))),image:poster};
}

export async function getBoxOfficeMoviePoster(movie:KobisMovieDetail|null,verifiedTmdbId?:string):Promise<string|null>{
  if(!tmdbReady())return null;
  try{
    if(verifiedTmdbId&&/^tmdb-[1-9]\d*$/.test(verifiedTmdbId)){
      const detail=await tmdb<TmdbDetail>("/movie/"+verifiedTmdbId.slice(5),{},{timeoutMs:2500});
      return "tmdb-"+detail.id===verifiedTmdbId?tmdbPosterCandidate(detail).image:null;
    }
    if(!movie)return null;
    const reference:PosterReference={...movie,directors:[...movie.directors,...(movie.directorEnglishNames??[])]};
    const candidates=(search:TmdbSearchPage)=>[...new Map((search.results??[]).map(candidate=>[candidate.id,candidate])).values()]
      .filter(candidate=>Number.isInteger(candidate.id)&&candidate.id>0&&plausiblePosterCandidate(reference,{title:candidate.title??"",originalTitle:candidate.original_title??"",year:Number(candidate.release_date?.slice(0,4))||0}));
    const search=(query:string)=>tmdb<TmdbSearchPage>("/search/movie",{query,include_adult:"false",region:"KR",page:"1"},{timeoutMs:2500});
    let summaries=candidates(await search(movie.title));
    if(!summaries.length&&movie.englishTitle.trim())summaries=candidates(await search(movie.englishTitle));
    // Never choose the first search result. Bound the detail fan-out and leave
    // an ambiguous result unillustrated instead of guessing at its identity.
    if(!summaries.length||summaries.length>3)return null;
    const details=await Promise.all(summaries.map(candidate=>tmdb<TmdbDetail>("/movie/"+candidate.id,{append_to_response:"credits"},{timeoutMs:2500})));
    if(details.some((detail,index)=>detail.id!==summaries[index].id))return null;
    return selectBoxOfficePoster(reference,details.map(tmdbPosterCandidate));
  }catch{return null;}
}

// KOBIS data is request-only. Poster candidates are display supplements; only
// an administrator-verified link can merge ratings, reviews or saved records.
export async function getBoxOfficeMetadata(entries:readonly BoxOfficeEntry[]):Promise<Map<string,BoxOfficeMetadata>>{
  const links=await verifiedMovieLinksForKobis(entries.map(entry=>entry.movieCode)).catch(()=>[]);
  const verified=new Map(links.map(link=>[link.kobisId,link.tmdbId]));
  return loadVisibleBoxOfficeMetadata(entries,async code=>{
    const {movie}=await getKobisMovieDetail(code,{timeoutMs:3500});
    const image=await getBoxOfficeMoviePoster(movie,verified.get("kobis-"+code));
    return {image,age:movie?.audienceRating??null,genres:movie?.genres??[],nations:movie?.nations??[]};
  });
}

// Used only for a member's title search; do not persist KOBIS response payloads.
export async function findKobisMovieIds(title:string):Promise<{ids:string[];error?:string}>{
  if(!kobisReady())return {ids:[],error:"박스오피스 영화 제목을 검색할 수 없습니다. 영화 코드로도 찾을 수 있습니다."};
  try{
    if(!await withinPublicLimit("library-kobis-search",30,600)||!await withinWriteLimit("upstream-global","kobis-outbound",180))throw new Error("KOBIS_SEARCH_LIMIT");
    const url=new URL("https://www.kobis.or.kr/kobisopenapi/webservice/rest/movie/searchMovieList.json");
    url.searchParams.set("key",process.env.KOBIS_API_KEY!);url.searchParams.set("movieNm",title.slice(0,80));url.searchParams.set("itemPerPage","100");
    const data=await providerJson<{movieListResult?:{totCnt?:number;movieList?:{movieCd?:string}[]};faultInfo?:unknown}>("kobis","movie-search",url,{signal:AbortSignal.timeout(8000),cache:"no-store"});
    if(data.faultInfo||!Array.isArray(data.movieListResult?.movieList))throw new Error("KOBIS_SEARCH_RESPONSE");
    const ids=data.movieListResult.movieList.filter(item=>/^\d{8}$/.test(item.movieCd??"")).map(item=>"kobis-"+item.movieCd);
    return {ids,error:Number(data.movieListResult.totCnt)>100?"박스오피스 제목 검색은 제공처 결과 100편까지 확인했습니다. 더 구체적인 제목을 입력해 주세요.":undefined};
  }catch{return {ids:[],error:"일부 박스오피스 영화의 제목 검색을 완료하지 못했습니다. 잠시 후 다시 검색하거나 영화 코드를 입력해 주세요."};}
}
