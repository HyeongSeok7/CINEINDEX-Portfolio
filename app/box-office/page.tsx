import { SiteHeader } from "@/components/site-header";
import { BoxOfficeDateFilter } from "@/components/box-office-date-filter";
import { BoxOfficeMovieList } from "@/components/box-office-movie-list";
import { getBoxOffice, getBoxOfficeMetadata } from "@/lib/providers";

export const dynamic="force-dynamic";
export default async function BoxOfficePage({searchParams}:{searchParams:Promise<{date?:string|string[]}>}){
  const params=await searchParams;
  const requestedDate=typeof params.date==="string"?params.date:Array.isArray(params.date)?params.date.join(","):undefined;
  const data=await getBoxOffice(requestedDate);
  const metadata=data.entries.length?getBoxOfficeMetadata(data.entries):Promise.resolve(new Map());
  const formatted=`${data.date.slice(0,4)}.${data.date.slice(4,6)}.${data.date.slice(6,8)}`;
  return <main className="site-shell"><SiteHeader active="box-office"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">KOREAN BOX OFFICE</p><h1>일별 박스오피스 Top 10</h1><p>영화관입장권 통합전산망의 일별 집계입니다. 실시간 상영 현황과는 차이가 있을 수 있습니다.</p></div>
    <BoxOfficeDateFilter key={requestedDate??"latest"} selectedDate={data.date} latestDate={data.latestDate}/>
    {!data.error?<div className="source-bar"><strong>{formatted} 집계</strong><span>출처: 영화진흥위원회 영화관입장권 통합전산망 (KOBIS)</span></div>:null}
    {data.error?<div className="empty-panel" role="alert"><h2>박스오피스를 표시할 수 없습니다</h2><p>{data.error}</p><p>다른 날짜로 다시 조회해 주세요.</p></div>:data.entries.length?<>
      <BoxOfficeMovieList entries={data.entries} date={data.date} metadata={metadata}/>
      <p className="data-attribution">포스터: TMDB · 관람등급·장르·관객 수: KOBIS. 확인할 수 없는 포스터와 등급은 별도로 표시합니다.</p>
    </>:<div className="empty-panel"><h2>선택한 날짜의 집계가 없습니다</h2><p>다른 날짜를 선택해 주세요.</p></div>}
    <div className="method-panel"><h2>집계 정보 안내</h2><p>날짜별 순위와 관객수는 KOBIS에 직접 조회합니다. 영화 행을 누르면 같은 KOBIS 영화 코드의 상세 정보로 이동합니다.</p><p>포스터는 TMDB에서 보완합니다. 관리자가 확인한 영화 연결을 우선하고, 그 외에는 제목·제작 연도·국가·상영 시간과 원제 또는 감독이 일치하는 후보가 한 편일 때만 표시합니다. 포스터 조회 결과로 이용자 평점이나 후기를 합치지 않습니다.</p><p>KOBIS 자료는 사이트 추천 점수에 합산하지 않으며 사이트 DB에 저장하지 않습니다. <a href="https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do" target="_blank" rel="noopener noreferrer">KOBIS 공식 사이트</a>에서 원자료를 확인할 수 있습니다.</p><p>영화 정보 제공: TMDB. 이 서비스는 TMDB의 보증·인증을 받은 서비스가 아닙니다.</p></div>
  </div></main>;
}
