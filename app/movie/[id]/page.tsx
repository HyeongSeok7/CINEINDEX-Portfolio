import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { FavoriteButton, ReviewForm } from "@/components/movie-actions";
import { DeleteOwnReviewButton } from "@/components/delete-own-review-button";
import { getCurrentUser, signInPath } from "@/app/auth-user";
import { getMovie, MovieTemporarilyUnavailableError } from "@/lib/providers";
import { isFavorite, movieReviews, reviewStats, userReview, type Review } from "@/lib/data";

export const dynamic="force-dynamic";
export default async function MoviePage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  let movie:Awaited<ReturnType<typeof getMovie>>;
  try{movie=await getMovie(id,{throwOnUnavailable:true});}
  catch(error){
    if(!(error instanceof MovieTemporarilyUnavailableError))throw error;
    return <main className="site-shell"><SiteHeader active="movie"/><div className="content-wrap inner-content"><div className="empty-panel" role="status"><h1>영화 정보를 잠시 불러올 수 없습니다</h1><p>요청이 많거나 영화 정보 제공처에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.</p><Link href="/search" className="outline-button">영화 찾기로 돌아가기</Link></div></div></main>;
  }
  if(!movie)notFound();
  const user=await getCurrentUser();
  let reviews:Review[]=[];let favorite=false;let own:Review|null=null;let score:null|{count:number;average:number}=null;let dataError=false;
  try{
    const [list,stats,fav,mine]=await Promise.all([movieReviews(id),reviewStats(),user?isFavorite(user.userId,id):false,user?userReview(user.userId,id):null]);
    reviews=list;favorite=fav;own=mine;score=stats.get(id)??null;
  }catch(error){console.error("movie-data",error);dataError=true;}
  return <main className="site-shell"><SiteHeader active="movie"/><div className="content-wrap inner-content">
    <Link href="/search" className="back-link"><ArrowLeft size={16}/> 영화 찾기로</Link>
    {dataError?<div className="inline-alert" role="alert">평점과 보관함 정보를 잠시 불러올 수 없습니다. 다시 시도해 주세요.</div>:null}
    <div className="detail-grid">
      <div className="detail-art">{movie.image?<img src={movie.image} alt={movie.title+" 포스터"}/>:<div className="detail-placeholder"><span>CINEINDEX</span><strong>{movie.originalTitle}</strong></div>}</div>
      <div className="detail-main"><p className="section-kicker">{movie.source==="demo"?"DEMO CATALOG":"TMDB MOVIE"}</p><h1>{movie.title}</h1><p className="original-title">{movie.originalTitle}</p>
        <div className="detail-tags"><span>{movie.year||"연도 미상"}</span><span>{movie.country}</span>{movie.kind==="애니메이션"?<span>애니메이션</span>:null}<span>{movie.age||"관람등급 미확인"}</span></div>
        <p className="detail-genres">{movie.genres.join(" · ")||"장르 정보 없음"}</p>
        <p className="detail-overview">{movie.overview}</p>
        <div className="rating-cards"><div><span>사이트 평점</span><strong>{score?(score.average/2).toFixed(1):"—"} <small>/ 5</small></strong><small>{score?score.count+"명 평가":"첫 평가를 남겨주세요"}</small></div><div><span>외부 평점 {movie.source==="tmdb"?"· TMDB":""}</span><strong>{movie.externalRating?.toFixed(1)??"—"} <small>/ 10</small></strong><small>{movie.externalVotes?movie.externalVotes.toLocaleString("ko-KR")+"명 투표":"제공된 평점 없음"}</small></div></div>
        <div className="detail-actions"><FavoriteButton movieId={id} initial={favorite} signedIn={Boolean(user)} signInPath={signInPath("/movie/"+id)}/></div>
        {movie.source==="demo"?<p className="detail-source">시연용 영화 정보입니다. 외부 평점·관람등급은 임의로 채우지 않았습니다.</p>:<p className="detail-source">영화 정보와 외부 평점: TMDB. TMDB API를 사용하지만 TMDB의 보증·인증을 받은 서비스는 아닙니다.</p>}
      </div>
    </div>
    <div className="review-layout"><section><div className="section-head"><div><p className="section-kicker">YOUR TAKE</p><h2>내 평점 남기기</h2></div>{own?<DeleteOwnReviewButton id={own.id}/>:null}</div><ReviewForm movieId={id} signedIn={Boolean(user)} signInPath={signInPath("/movie/"+id)} initialRating={own?.rating} initialBody={own?.body}/></section>
    <section><div className="section-head"><div><p className="section-kicker">COMMUNITY</p><h2>관객 리뷰 <span>{reviews.length}</span></h2></div></div>{reviews.length?<div className="review-list">{reviews.map(review=><article className="review-item" key={review.id}><div><strong>{review.displayName}</strong><span><Star size={14} fill="currentColor"/> {(review.rating/2).toFixed(1)}</span></div>{review.body?<p>{review.body}</p>:<p className="muted-text">평점만 남겼습니다.</p>}<small>{new Date(review.createdAt*1000).toLocaleDateString("ko-KR")}</small></article>)}</div>:<div className="empty-panel"><p>아직 리뷰가 없습니다. 첫 평점을 남겨 보세요.</p></div>}</section></div>
  </div></main>;
}


