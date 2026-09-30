import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { requireUser } from "@/app/auth-user";
import { LogoutButton } from "@/components/logout-button";
import { userFavorites,userReviews,reviewStats,isAdmin,type Review } from "@/lib/data";
import { rankMovies } from "@/lib/ranking";
import { getMovie,searchCatalog } from "@/lib/providers";
import type { Movie } from "@/lib/catalog";

export const dynamic="force-dynamic";
export default async function MyPage(){
  const user=await requireUser("/me");
  let favoriteIds:string[]=[];let reviews:Review[]=[];let stats=new Map();let error=false;let admin=false;
  try{[favoriteIds,reviews,stats,admin]=await Promise.all([userFavorites(user.userId),userReviews(user.userId),reviewStats(),isAdmin(user.userId,user.email)]);}
  catch(e){console.error("me-data",e);error=true;}
  const relevantIds=[...new Set([...favoriteIds,...reviews.map(review=>review.movieId)])].slice(0,50);
  const relevant=(await Promise.all(relevantIds.map(id=>getMovie(id)))).filter((m):m is Movie=>Boolean(m));
  const catalog=await searchCatalog({});
  const preferredGenres=[...new Set(relevant.flatMap(movie=>movie.genres))].slice(0,2);
  const related=await Promise.all(preferredGenres.map(genre=>searchCatalog({genre})));
  const combined=[...new Map([...relevant,...catalog.movies,...related.flatMap(result=>result.movies)].map(movie=>[movie.id,movie])).values()];
  const seen=new Set([...favoriteIds,...reviews.map(review=>review.movieId)]);
  const personalized=rankMovies(combined,stats,favoriteIds,reviews,true).filter(item=>!seen.has(item.movie.id)).slice(0,6);
  return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content">
    <div className="page-heading account-head"><div><p className="section-kicker">MY CINEINDEX</p><h1>마이 리스트</h1><p>{user.displayName}님의 영화 기록</p></div><LogoutButton/></div>
    {error?<div className="inline-alert" role="alert">내 기록을 불러오지 못했습니다. 새로고침해 주세요.</div>:null}
    <div className="account-stats"><div><strong>{favoriteIds.length}</strong><span>저장한 영화</span></div><div><strong>{reviews.length}</strong><span>남긴 평점</span></div>{admin?<Link href="/admin">관리자 화면</Link>:null}</div>
    <div className="section-head"><div><p className="section-kicker">FOR YOU</p><h2>나를 위한 추천</h2></div></div>
    {favoriteIds.length||reviews.length?<><p className="section-desc">좋아한 영화의 장르, 사이트 평가, TMDB의 보정 평점을 기준으로 정렬합니다. 취향 일치 이유를 각 영화에 표시합니다.</p><div className="recommend-grid">{personalized.map((item,index)=><Link className="recommend-row" key={item.movie.id} href={"/movie/"+item.movie.id}><span>{String(index+1).padStart(2,"0")}</span><div><strong>{item.movie.title}</strong><small>{item.movie.year} · {item.movie.genres.join(" · ")}</small><em>{item.reason}</em></div></Link>)}</div></>:<div className="empty-panel"><h2>취향을 알아가는 중입니다</h2><p>영화를 저장하거나 평점을 남기면 장르 취향을 반영한 순위가 이곳에 나타납니다.</p><Link href="/search" className="solid-button">영화 찾아보기</Link></div>}
    <div className="section-head"><div><p className="section-kicker">SAVED MOVIES</p><h2>보관함 <span>{favoriteIds.length}</span></h2></div></div>
    {relevant.filter(movie=>favoriteIds.includes(movie.id)).length?<div className="film-grid">{relevant.filter(movie=>favoriteIds.includes(movie.id)).map((movie,index)=><MovieCard key={movie.id} movie={movie} index={index}/>)}</div>:<div className="empty-panel"><p>저장한 영화가 없습니다.</p></div>}
    <div className="section-head"><div><p className="section-kicker">MY RATINGS</p><h2>내가 평가한 영화 <span>{reviews.length}</span></h2></div></div>
    {reviews.length?<div className="compact-links">{reviews.map(review=><Link href={"/movie/"+review.movieId} key={review.id}>{relevant.find(movie=>movie.id===review.movieId)?.title??review.movieId}<span>{(review.rating/2).toFixed(1)}점</span></Link>)}</div>:<div className="empty-panel"><p>아직 남긴 평점이 없습니다.</p></div>}
    {catalog.source==="demo"?<p className="demo-note">영화 목록은 시연 데이터입니다. 외부 API 연결 전에는 최신 영화 추천을 제공하지 않습니다.</p>:null}
  </div></main>;
}

