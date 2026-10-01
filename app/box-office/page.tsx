import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { BoxOfficeDateFilter } from "@/components/box-office-date-filter";
import { getBoxOffice } from "@/lib/providers";

export const dynamic="force-dynamic";
export default async function BoxOfficePage({searchParams}:{searchParams:Promise<{date?:string|string[]}>}){
  const params=await searchParams;
  const requestedDate=typeof params.date==="string"?params.date:Array.isArray(params.date)?params.date.join(","):undefined;
  const data=await getBoxOffice(requestedDate);
  const formatted=`${data.date.slice(0,4)}.${data.date.slice(4,6)}.${data.date.slice(6,8)}`;
  return <main className="site-shell"><SiteHeader active="box-office"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">KOREAN BOX OFFICE</p><h1>일별 박스오피스 Top 10</h1><p>영화관입장권 통합전산망의 일별 집계입니다. 실시간 상영 현황과는 차이가 있을 수 있습니다.</p></div>
    <BoxOfficeDateFilter key={requestedDate??"latest"} selectedDate={data.date} latestDate={data.latestDate}/>
    {!data.error?<div className="source-bar"><strong>{formatted} 집계</strong><span>출처: 영화진흥위원회 영화관입장권 통합전산망 (KOBIS)</span></div>:null}
    {data.error?<div className="empty-panel" role="alert"><h2>박스오피스를 표시할 수 없습니다</h2><p>{data.error}</p><p>다른 날짜로 다시 조회해 주세요.</p></div>:data.entries.length?<div className="rank-list box-list">{data.entries.map(entry=><Link className="rank-row" key={entry.movieCode} href={`/box-office/movie/${entry.movieCode}?date=${data.date}`}><span className="rank-number">{String(entry.rank).padStart(2,"0")}</span><div><h2>{entry.title}</h2><p>개봉일 {entry.releaseDate||"정보 없음"} · 영화 정보 보기 →</p></div><div className="rank-score"><strong>{entry.audienceToday.toLocaleString("ko-KR")}명</strong><span>당일 관객 · 누적 {entry.audienceTotal.toLocaleString("ko-KR")}명</span></div></Link>)}</div>:<div className="empty-panel"><h2>선택한 날짜의 집계가 없습니다</h2><p>다른 날짜를 선택해 주세요.</p></div>}
    <div className="method-panel"><h2>집계 정보 안내</h2><p>날짜별 순위와 관객수는 KOBIS에 직접 조회합니다. 영화 행을 누르면 같은 KOBIS 영화 코드의 상세 정보로 이동합니다.</p><p>KOBIS 자료는 사이트 추천 점수에 합산하지 않으며 사이트 DB에 저장하지 않습니다. <a href="https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do" target="_blank" rel="noopener noreferrer">KOBIS 공식 사이트</a>에서 원자료를 확인할 수 있습니다.</p></div>
  </div></main>;
}
