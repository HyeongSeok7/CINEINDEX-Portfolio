import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Input } from "@/components/ui/input";
import { getBoxOffice } from "@/lib/providers";

export const dynamic="force-dynamic";
export default async function BoxOfficePage({searchParams}:{searchParams:Promise<{date?:string}>}){
  const params=await searchParams;const data=await getBoxOffice(params.date);
  const formatted=data.date.slice(0,4)+"."+data.date.slice(4,6)+"."+data.date.slice(6,8);
  return <main className="site-shell"><SiteHeader active="box-office"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">KOREAN BOX OFFICE</p><h1>일별 박스오피스 Top 10</h1><p>영화관입장권 통합전산망의 일별 집계입니다. 실시간 상영 현황과는 차이가 있을 수 있습니다.</p></div>
    <form action="/box-office" className="date-filter"><label htmlFor="box-date">집계 날짜</label><Input id="box-date" type="date" name="date" defaultValue={data.date.slice(0,4)+"-"+data.date.slice(4,6)+"-"+data.date.slice(6,8)}/><button className="solid-button" type="submit">조회</button></form>
    <div className="source-bar"><strong>{formatted} 기준</strong><span>출처: 영화진흥위원회 영화관입장권 통합전산망 (KOBIS)</span></div>
    {data.error?<div className="empty-panel" role="status"><h2>박스오피스를 표시할 수 없습니다</h2><p>{data.error}</p><p>이 목록은 다른 영화 정보나 사이트 추천 점수와 합산하지 않습니다.</p><Link href="/search" className="outline-button">영화 둘러보기</Link></div>:data.entries.length?<div className="rank-list box-list">{data.entries.map(entry=><div className="rank-row" key={entry.rank}><span className="rank-number">{String(entry.rank).padStart(2,"0")}</span><div><h2>{entry.title}</h2><p>개봉일 {entry.releaseDate||"정보 없음"}</p></div><div className="rank-score"><strong>{entry.audienceToday.toLocaleString("ko-KR")}명</strong><span>당일 관객 · 누적 {entry.audienceTotal.toLocaleString("ko-KR")}명</span></div></div>)}</div>:<div className="empty-panel"><h2>선택한 날짜의 집계가 없습니다</h2><p>다른 날짜를 선택해 주세요.</p></div>}
    <div className="method-panel"><h2>집계 정보 안내</h2><p>KOBIS 자료는 요청한 날짜에 직접 조회해 별도 영역에 표시합니다. 추천 순위의 평가 점수에는 반영하지 않으며 사이트 DB에 저장하지 않습니다.</p><p><a href="https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do" target="_blank" rel="noopener noreferrer">KOBIS 공식 사이트</a>에서 원자료를 확인할 수 있습니다.</p></div>
  </div></main>;
}
