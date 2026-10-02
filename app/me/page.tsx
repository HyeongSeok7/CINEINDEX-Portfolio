import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { requireUser } from "@/app/auth-user";
import { LogoutButton } from "@/components/logout-button";
import { userFavorites,userReviews,reviewStats,isAdmin,type Review } from "@/lib/data";
import { rankMovies } from "@/lib/ranking";
import { getMovie,searchCatalog } from "@/lib/providers";
import type { Movie } from "@/lib/catalog";
import { movieHref } from "@/lib/movie-links";

export const dynamic="force-dynamic";
export default async function MyPage(){
  const user=await requireUser("/me");
  let favoriteIds:string[]=[];let reviews:Review[]=[];let stats=new Map();let error=false;let admin=false;
  try{[favoriteIds,reviews,stats,admin]=await Promise.all([userFavorites(user.userId),userReviews(user.userId),reviewStats(),isAdmin(user.userId,user.email)]);}
  catch(e){console.error("me-data",e);error=true;}
  const relevantIds=[...new Set([...favoriteIds,...reviews.map(review=>review.movieId)])].slice(0,50);
  const relevant=(await Promise.all(relevantIds.map(id=>getMovie(id)))).filter((m):m is Movie=>Boolean(m));
  const catalog=await searchCatalog({});
  const likedIds=new Set([...favoriteIds,...reviews.filter(review=>review.rating>=7).map(review=>review.movieId)]);
  const genreCounts=new Map<string,number>();
  for(const movie of relevant.filter(item=>likedIds.has(item.id)))for(const genre of movie.genres)genreCounts.set(genre,(genreCounts.get(genre)??0)+1);
  const preferredGenres=[...genreCounts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ko")).slice(0,2).map(([genre])=>genre);
  const related=await Promise.all(preferredGenres.map(genre=>searchCatalog({genre})));
  const combined=[...new Map([...relevant,...catalog.movies,...related.flatMap(result=>result.movies)].map(movie=>[movie.id,movie])).values()];
  const seen=new Set([...favoriteIds,...reviews.map(review=>review.movieId)]);
  const personalized=preferredGenres.length?rankMovies(combined,stats,favoriteIds,reviews,true).filter(item=>!seen.has(item.movie.id)&&item.movie.genres.some(genre=>preferredGenres.includes(genre))).slice(0,6):[];
  return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content">
    <div className="page-heading account-head"><div><p className="section-kicker">MY CINEINDEX</p><h1>내 취향</h1><p>{user.displayName}님이 저장하고 평가한 영화를 바탕으로 추천을 보여드립니다.</p></div><LogoutButton/></div>
    {error?<div className="inline-alert" role="alert">내 기록을 불러오지 못했습니다. 새로고침해 주세요.</div>:null}
    <div className="account-stats"><div><strong>{favoriteIds.length}</strong><span>저장한 영화</span></div><div><strong>{reviews.length}</strong><span>남긴 평점</span></div>{admin?<Link href="/admin">관리자 화면</Link>:null}</div>
    <div className="section-head"><div><p className="section-kicker">FOR YOU</p><h2>나를 위한 추천</h2></div></div>
    {personalized.length?<><p className="section-desc">좋아한 영화의 주요 장르({preferredGenres.join(" · ")})와 사이트 평가, TMDB 보정 평점을 반영했습니다. 각 영화에 추천 이유를 표시합니다.</p><div className="recommend-grid">{personalized.map((item,index)=><Link className="recommend-row" key={item.movie.id} href={movieHref(item.movie.id)}><span>{String(index+1).padStart(2,"0")}</span><div><strong>{item.movie.title}</strong><small>{item.movie.year} · {item.movie.genres.join(" · ")}</small><em>{item.reason}</em></div></Link>)}</div></>:<div className="empty-panel"><h2>{preferredGenres.length?"추천할 영화를 찾지 못했습니다":likedIds.size?"저장한 영화 정보를 불러올 수 없습니다":"좋아하는 영화를 알려주세요"}</h2><p>{preferredGenres.length?"현재 목록에 조건에 맞는 다른 영화가 없습니다. 영화 찾기에서 더 많은 작품을 살펴보세요.":likedIds.size?"영화 정보 제공처가 회복되면 내 취향 추천을 다시 확인해 주세요.":"영화를 찜하거나 3.5점 이상으로 평가하면 선호 장르를 바탕으로 추천합니다."}</p><Link href="/search" className="solid-button">영화 찾아보기</Link></div>}
    <div className="section-head"><div><p className="section-kicker">SAVED MOVIES</p><h2>보관함 <span>{favoriteIds.length}</span></h2></div></div>
    {relevant.filter(movie=>favoriteIds.includes(movie.id)).length?<div className="film-grid">{relevant.filter(movie=>favoriteIds.includes(movie.id)).map((movie,index)=><MovieCard key={movie.id} movie={movie} index={index}/>)}</div>:<div className="empty-panel"><p>저장한 영화가 없습니다.</p></div>}
    <div className="section-head"><div><p className="section-kicker">MY RATINGS</p><h2>내가 평가한 영화 <span>{reviews.length}</span></h2></div></div>
    {reviews.length?<div className="compact-links">{reviews.map(review=><Link href={movieHref(review.movieId)} key={review.id}>{relevant.find(movie=>movie.id===review.movieId)?.title??review.movieId}<span>{(review.rating/2).toFixed(1)}점</span></Link>)}</div>:<div className="empty-panel"><p>아직 남긴 평점이 없습니다.</p></div>}
    {catalog.source==="demo"?<p className="demo-note">영화 목록은 시연 데이터입니다. 외부 API 연결 전에는 최신 영화 추천을 제공하지 않습니다.</p>:null}
  </div></main>;
}

