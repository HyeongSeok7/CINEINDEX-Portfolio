import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getBoxOffice, getKobisMovieDetail } from "@/lib/providers";

export const dynamic="force-dynamic";

function displayDate(value:string){
  if(/^\d{8}$/.test(value))return `${value.slice(0,4)}.${value.slice(4,6)}.${value.slice(6,8)}`;
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value.replaceAll("-",".");
  return value||"정보 없음";
}

export default async function BoxOfficeMoviePage({params,searchParams}:{
  params:Promise<{movieCode:string}>;
  searchParams:Promise<{date?:string|string[]}>;
}){
  const [{movieCode},query]=await Promise.all([params,searchParams]);
  const requestedDate=typeof query.date==="string"&&/^(?:\d{8}|\d{4}-\d{2}-\d{2})$/.test(query.date)?query.date:undefined;
  const backHref=requestedDate?`/box-office?date=${encodeURIComponent(requestedDate)}`:"/box-office";
  const [detail,office]=await Promise.all([
    getKobisMovieDetail(movieCode),
    requestedDate?getBoxOffice(requestedDate):Promise.resolve(null)
  ]);
  const movie=detail.movie;
  const entry=office?.entries.find(item=>item.movieCode===movieCode);
  const officialHref="https://www.kobis.or.kr/kobis/business/mast/mvie/searchMovieList.do";
  const stats=entry?<section className="box-movie-stats" aria-label="선택한 날짜의 박스오피스 기록">
    <div><span>집계 날짜</span><strong>{displayDate(entry.date)}</strong></div>
    <div><span>순위</span><strong>{entry.rank}위</strong></div>
    <div><span>당일 관객</span><strong>{entry.audienceToday.toLocaleString("ko-KR")}명</strong></div>
    <div><span>누적 관객</span><strong>{entry.audienceTotal.toLocaleString("ko-KR")}명</strong></div>
  </section>:null;

  return <main className="site-shell"><SiteHeader active="box-office"/><div className="content-wrap inner-content">
    <Link href={backHref} className="back-link"><ArrowLeft size={16}/> {requestedDate?`${displayDate(requestedDate)} 박스오피스로`:`박스오피스로`}</Link>
    {!movie?<><div className="box-movie-heading"><p className="section-kicker">KOBIS MOVIE · {movieCode}</p><h1>{entry?.title??"영화 정보"}</h1></div>{stats}<div className="empty-panel" role="status"><h2>상세 정보를 표시할 수 없습니다</h2><p>{detail.error??"영화 상세 정보가 제공되지 않습니다."}</p>{entry?<p>위 순위와 관객수는 선택한 날짜의 KOBIS 공식 집계입니다.</p>:null}<Link className="outline-button" href={backHref}>박스오피스로 돌아가기</Link></div></>:<>
      <div className="box-movie-heading">
        <p className="section-kicker">KOBIS MOVIE · {movie.movieCode}</p>
        <h1>{movie.title}</h1>
        {movie.englishTitle?<p className="original-title">{movie.englishTitle}</p>:null}
        <div className="detail-tags">
          {movie.productionYear?<span>{movie.productionYear}년 제작</span>:null}
          {movie.nations.length?<span>{movie.nations.join(" · ")}</span>:null}
          {movie.type?<span>{movie.type}</span>:null}
          {movie.audienceRating?<span>{movie.audienceRating}</span>:null}
        </div>
      </div>
      {stats??(requestedDate?<p className="inline-alert">선택한 날짜의 순위 기록은 현재 확인할 수 없습니다. 아래 영화 정보는 KOBIS 영화 코드를 기준으로 조회했습니다.</p>:null)}
      <section className="box-movie-facts" aria-labelledby="box-movie-facts-title">
        <div className="section-head"><div><p className="section-kicker">MOVIE INFORMATION</p><h2 id="box-movie-facts-title">영화 소개</h2></div></div>
        <dl>
          <div><dt>개봉일</dt><dd>{displayDate(movie.releaseDate)}</dd></div>
          <div><dt>장르</dt><dd>{movie.genres.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>감독</dt><dd>{movie.directors.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>출연</dt><dd>{movie.actors.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>상영 시간</dt><dd>{movie.runtimeMinutes?`${movie.runtimeMinutes}분`:"정보 없음"}</dd></div>
          <div><dt>제작 국가</dt><dd>{movie.nations.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>관람 등급</dt><dd>{movie.audienceRating||"정보 없음"}</dd></div>
          {movie.distributors.length?<div><dt>배급</dt><dd>{movie.distributors.join(" · ")}</dd></div>:null}
        </dl>
      </section>
      <div className="method-panel"><h2>정보 출처</h2><p>영화명과 출연진 등은 KOBIS 영화 상세정보 API에서, 순위와 관객수는 선택한 날짜의 KOBIS 일별 박스오피스 API에서 가져왔습니다. KOBIS 상세정보 API는 줄거리와 포스터를 제공하지 않아 임의로 표시하지 않습니다.</p><p>KOBIS 원본에서 확인할 때는 영화 코드 {movie.movieCode}로 검색해 주세요.</p><div className="box-movie-links"><a className="outline-button" href={officialHref} target="_blank" rel="noopener noreferrer">KOBIS 영화 검색 <ArrowUpRight size={16}/></a><Link className="outline-button" href={`/search?q=${encodeURIComponent(movie.title)}`}>같은 제목으로 영화 검색</Link></div></div>
    </>}
  </div></main>;
}
