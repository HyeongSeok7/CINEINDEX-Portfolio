import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { demoMovies } from "@/lib/catalog";
import { cachedMovies, reviewStats } from "@/lib/data";
import { rankExternalMovies, rankMovies } from "@/lib/ranking";
import { getMovie, searchCatalog } from "@/lib/providers";
import type { Movie } from "@/lib/catalog";

export const dynamic="force-dynamic";
export default async function RankingsPage(){
  const result=await searchCatalog({});
  const external=rankExternalMovies(result.source==="tmdb"?result.movies:[]);
  let ranked:ReturnType<typeof rankMovies>=[];let error=false;
  try{
    const [stats,cached]=await Promise.all([reviewStats(),cachedMovies()]);
    const cache=new Map(cached.map(movie=>[movie.id,movie]));
    const candidateIds=[...stats.values()].sort((a,b)=>b.score-a.score||b.count-a.count).slice(0,20).map(stat=>stat.movieId);
    const movies=(await Promise.all(candidateIds.map(id=>cache.get(id)??getMovie(id)))).filter((movie):movie is Movie=>Boolean(movie));
    ranked=rankMovies(movies,stats).slice(0,10);
  }
  catch(e){console.error("rankings",e);error=true;}
  return <main className="site-shell"><SiteHeader active="rankings"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">MOVIE RANKINGS</p><h1>영화 순위</h1><p>TMDB 평가와 사이트 이용자 평점을 각각의 기준으로 살펴보세요. 한국 박스오피스는 별도 페이지에서 확인할 수 있습니다.</p></div>
    <div className="section-head"><div><p className="section-kicker">TMDB RATING</p><h2>외부 평가 Top 10</h2></div></div>
    <p className="section-desc">TMDB 인기순 상위 20편 중 20표 이상 받은 작품을 대상으로 평점과 투표 수를 보정해 정렬합니다. 전체 영화 순위는 아닙니다.</p>
    {external.length?<div className="rank-list">{external.map((item,index)=><Link href={"/movie/"+item.movie.id} className="rank-row" key={item.movie.id}><span className="rank-number">{String(index+1).padStart(2,"0")}</span><div><h2>{item.movie.title}</h2><p>{item.movie.year}{item.movie.country!=="국가 미확인"?" · "+item.movie.country:""} · {item.movie.genres.join(" · ")}</p></div><div className="rank-score"><strong>{item.score.toFixed(2)}</strong><span>보정 점수 / 10 · {item.votes.toLocaleString("ko-KR")}표</span></div></Link>)}</div>:<div className="empty-panel"><h2>외부 평가 순위를 표시할 수 없습니다</h2><p>TMDB 평가 정보가 제공되면 이곳에 나타납니다.</p></div>}
    <div className="method-panel"><h2>외부 평가는 어떻게 보정하나요?</h2><p>투표가 적은 작품이 과도하게 상위에 오르지 않도록, TMDB 평점에 기준 점수 6.5점과 200표의 가중치를 적용합니다. 표시 점수는 이 사이트에서 계산한 값입니다.</p></div>
    <div className="section-head"><div><p className="section-kicker">COMMUNITY RANKING</p><h2>사이트 이용자 순위</h2></div></div>
    <p className="section-desc">이곳에 남긴 평점을 표본 수에 따라 보정합니다. TMDB 평점과 박스오피스 관객수는 합산하지 않습니다.</p>
    {error?<div className="inline-alert">평점 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</div>:ranked.length?<div className="rank-list">{ranked.map((item,index)=><Link href={"/movie/"+item.movie.id} className="rank-row" key={item.movie.id}><span className="rank-number">{String(index+1).padStart(2,"0")}</span><div><h2>{item.movie.title}</h2><p>{item.movie.year} · {item.movie.country} · {item.movie.genres.join(" · ")}</p></div><div className="rank-score"><strong>{item.stats!.score.toFixed(2)}</strong><span>보정 점수 · {item.stats!.count}명 평가</span></div></Link>)}</div>:<div className="empty-panel"><h2>아직 순위를 만들 평점이 없습니다</h2><p>첫 평점이 등록되면 추천 순위가 자동으로 계산됩니다.</p><Link href="/search" className="solid-button">영화 평가하기</Link></div>}
    <div className="method-panel"><h2>이용자 순위는 어떻게 계산하나요?</h2><p>이용자 평점 평균을 그대로 쓰면 한 명의 5점이 과대평가될 수 있습니다. 전체 기준 3.5점과 최소 5명분의 가중치를 둔 베이지안 보정으로 점수를 계산합니다. 리뷰가 늘면 실제 평균이 더 크게 반영됩니다.</p><p>사이트에서 평점이 등록된 영화를 대상으로 합니다. 평가가 없는 영화에는 점수를 부여하지 않습니다.</p></div>
    <div className="section-head"><div><p className="section-kicker">EXPLORE</p><h2>평가할 영화 찾기</h2></div><Link className="section-link" href="/search">전체 보기</Link></div>
    <div className="compact-links">{(result.movies.length?result.movies:demoMovies).slice(0,6).map(movie=><Link key={movie.id} href={"/movie/"+movie.id}>{movie.title}<span>{movie.year}</span></Link>)}</div>
  </div></main>;
}
