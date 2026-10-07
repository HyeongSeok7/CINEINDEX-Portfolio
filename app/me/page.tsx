import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { requireUser } from "@/app/auth-user";
import { LogoutButton } from "@/components/logout-button";
import { cachedMoviesByIds,userFavorites,userReviews,reviewStats,isAdmin,type Review } from "@/lib/data";
import { selectPersonalRecommendations } from "@/lib/ranking";
import { getMovie,getMultiYearRankingCandidates,getPopularRankingCandidates,searchCatalog } from "@/lib/providers";
import { rankingGenreNames,rankingGenres } from "@/lib/ranking-genres";
import type { Movie } from "@/lib/catalog";
import { kobisCodeFromId,movieHref } from "@/lib/movie-links";

export const dynamic="force-dynamic";
export default async function MyPage(){
  const user=await requireUser("/me");
  let favoriteIds:string[]=[];let reviews:Review[]=[];let stats=new Map();let error=false;let admin=false;
  try{[favoriteIds,reviews,stats,admin]=await Promise.all([userFavorites(user.userId),userReviews(user.userId),reviewStats(),isAdmin(user.userId,user.email)]);}
  catch(e){console.error("me-data",e);error=true;}
  const relevantIds=[...new Set([...favoriteIds,...reviews.map(review=>review.movieId)])];
  const relevantById=new Map<string,Movie>();
  // Keep every available saved title in the profile. Only missing metadata
  // requires provider calls; bound that recovery so a large account remains fast.
  const cached=await Promise.allSettled(Array.from({length:Math.ceil(relevantIds.length/100)},(_,index)=>cachedMoviesByIds(relevantIds.slice(index*100,(index+1)*100),true)));
  for(const outcome of cached)if(outcome.status==="fulfilled")for(const movie of outcome.value)relevantById.set(movie.id,movie);
  const missingIds=relevantIds.filter(id=>!relevantById.has(id)).slice(0,50);
  for(let index=0;index<missingIds.length;index+=8){
    const recovered=await Promise.allSettled(missingIds.slice(index,index+8).map(id=>getMovie(id)));
    for(const outcome of recovered)if(outcome.status==="fulfilled"&&outcome.value)relevantById.set(outcome.value.id,outcome.value);
  }
  const relevant=[...relevantById.values()];
  const movieTitles=new Map(relevant.map(movie=>[movie.id,movie.title]));
  const movieTitle=(id:string)=>{
    const title=movieTitles.get(id);
    if(title)return title;
    const kobisCode=kobisCodeFromId(id);
    return kobisCode?`KOBIS 영화 ${kobisCode}`:id.startsWith("tmdb-")?`TMDB 영화 ${id.slice(5)}`:"영화 상세 보기";
  };
  const writtenReviews=reviews.filter(review=>review.body.trim().length>0);
  const likedIds=new Set([...favoriteIds,...reviews.filter(review=>review.rating>=7).map(review=>review.movieId)]);
  const genreCounts=new Map<string,number>();
  for(const movie of relevant.filter(item=>likedIds.has(item.id)))for(const genre of movie.genres)genreCounts.set(genre,(genreCounts.get(genre)??0)+1);
  const preferredGenres=[...genreCounts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ko")).slice(0,3).map(([genre])=>genre);
  const canonicalGenre=(name:string)=>rankingGenres.find(genre=>rankingGenreNames(genre.name).includes(name))?.name??name;
  const candidateRequests=preferredGenres.length?await Promise.allSettled([
    getPopularRankingCandidates(),
    getMultiYearRankingCandidates(),
    ...preferredGenres.slice(0,2).map(genre=>searchCatalog({genre:canonicalGenre(genre)})),
  ]):[];
  const candidateMovies:Movie[]=candidateRequests.flatMap(outcome=>outcome.status==="fulfilled"?outcome.value.movies:[]);
  const combined=[...new Map([...relevant,...candidateMovies].filter(movie=>movie.source!=="demo").map(movie=>[movie.id,movie])).values()];
  const genreSet=new Set(preferredGenres.flatMap(name=>rankingGenreNames(canonicalGenre(name))));
  const eligible=combined.filter(movie=>movie.genres.some(genre=>genreSet.has(genre)));
  const personalPool=[...new Map([...relevant,...eligible].map(movie=>[movie.id,movie])).values()];
  const personalized=preferredGenres.length?selectPersonalRecommendations(personalPool,stats,favoriteIds,reviews,6):[];
  const savedMovies=favoriteIds.map(id=>relevantById.get(id)).filter((movie):movie is Movie=>Boolean(movie));
  const missingFavorites=favoriteIds.filter(id=>!relevantById.has(id));
  return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content">
    <div className="page-heading account-head"><div><p className="section-kicker">MY CINEINDEX</p><h1>내 취향</h1><p>{user.displayName}님이 저장하고 평가한 영화를 바탕으로 추천을 보여드립니다.</p></div><div className="flex-wrap"><Link href="/settings" className="outline-button">계정 관리</Link><LogoutButton/></div></div>
    {error?<div className="inline-alert" role="alert">내 기록을 불러오지 못했습니다. 새로고침해 주세요.</div>:null}
    <div className="account-stats"><div><strong>{favoriteIds.length}</strong><span>저장한 영화</span></div><div><strong>{reviews.length}</strong><span>남긴 평점</span></div><div><strong>{writtenReviews.length}</strong><span><Link href="#my-reviews">작성한 리뷰 ↓</Link></span></div>{admin?<Link href="/admin">관리자 화면</Link>:null}</div>
    <div className="section-head"><div><p className="section-kicker">FOR YOU</p><h2>나를 위한 추천</h2></div></div>
    {personalized.length?<><p className="section-desc">좋아한 영화의 주요 장르({preferredGenres.join(" · ")})와 사이트 평가, TMDB 보정 평점을 반영했습니다. 인기·역대 평가 후보와 장르 후보에서 중복 작품을 제외하고 다양한 장르 조합을 골랐습니다. 각 영화에 추천 이유를 표시합니다.</p><div className="recommend-grid">{personalized.map((item,index)=><Link className="recommend-row" key={item.movie.id} href={movieHref(item.movie.id)}><span>{String(index+1).padStart(2,"0")}</span><div><strong>{item.movie.title}</strong><small>{item.movie.year} · {item.movie.genres.join(" · ")}</small><em>{item.reason}</em></div></Link>)}</div></>:<div className="empty-panel"><h2>{preferredGenres.length?"추천할 영화를 찾지 못했습니다":likedIds.size?"저장한 영화 정보를 불러올 수 없습니다":"좋아하는 영화를 알려주세요"}</h2><p>{preferredGenres.length?"현재 확인한 후보에 조건에 맞는 다른 영화가 없습니다. 영화 찾기에서 더 많은 작품을 살펴보세요.":likedIds.size?"영화 정보 제공처가 회복되면 내 취향 추천을 다시 확인해 주세요.":"영화를 찜하거나 3.5점 이상으로 평가하면 선호 장르를 바탕으로 추천합니다."}</p><Link href="/search" className="solid-button">영화 찾아보기</Link></div>}
    <div className="section-head"><div><p className="section-kicker">SAVED MOVIES</p><h2>보관함 <span>{favoriteIds.length}</span></h2></div></div>
    {savedMovies.length?<div className="film-grid">{savedMovies.map((movie,index)=><MovieCard key={movie.id} movie={movie} index={index}/>)}</div>:!missingFavorites.length?<div className="empty-panel"><p>저장한 영화가 없습니다.</p></div>:null}
    {missingFavorites.length?<div className="compact-links">{missingFavorites.map(id=><Link href={movieHref(id)} key={id}>{movieTitle(id)}<span>영화 정보 다시 보기 →</span></Link>)}</div>:null}
    <div className="section-head"><div><p className="section-kicker">MY RATINGS</p><h2>내가 평가한 영화 <span>{reviews.length}</span></h2></div></div>
    {reviews.length?<div className="compact-links">{reviews.map(review=><Link href={movieHref(review.movieId)} key={review.id}>{movieTitle(review.movieId)}<span>{(review.rating/2).toFixed(1)}점</span></Link>)}</div>:<div className="empty-panel"><p>아직 남긴 평점이 없습니다.</p></div>}
    <section id="my-reviews" aria-labelledby="my-reviews-title">
      <div className="section-head"><div><p className="section-kicker">MY REVIEWS</p><h2 id="my-reviews-title">내가 쓴 리뷰 <span>{writtenReviews.length}</span></h2></div></div>
      {writtenReviews.length?<div className="review-list">{writtenReviews.map(review=><article className="review-item" key={review.id}>
        <div><strong><Link href={movieHref(review.movieId)}>{movieTitle(review.movieId)}</Link></strong><span>{(review.rating/2).toFixed(1)} / 5</span></div>
        <p>{review.body}</p>
        <div className="flex-wrap"><small>작성일 {new Date(review.createdAt*1000).toLocaleDateString("ko-KR")}{review.updatedAt>review.createdAt?` · 수정일 ${new Date(review.updatedAt*1000).toLocaleDateString("ko-KR")}`:""}</small><Link className="text-button" href={`${movieHref(review.movieId)}#my-rating`}>영화에서 수정·삭제하기 →</Link></div>
      </article>)}</div>:error?<div className="empty-panel"><p>작성한 리뷰를 불러올 수 없습니다. 새로고침해 주세요.</p></div>:<div className="empty-panel"><h2>아직 작성한 리뷰가 없습니다</h2><p>{reviews.length?"평점만 남긴 영화가 있습니다. 영화 페이지에서 짧은 리뷰를 덧붙여 보세요.":"영화에 평점과 짧은 리뷰를 남기면 이곳에 모아 볼 수 있습니다."}</p><Link href="/search" className="solid-button">영화 찾아보기</Link></div>}
    </section>
  </div></main>;
}

