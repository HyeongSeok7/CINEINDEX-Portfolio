import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { FilterForm } from "@/components/filter-form";
import { MovieCard } from "@/components/movie-card";
import { searchCatalog } from "@/lib/providers";
import { Pagination,PaginationContent,PaginationItem,PaginationLink } from "@/components/ui/pagination";

export const dynamic="force-dynamic";
type Params={q?:string;genre?:string;country?:string;kind?:string;age?:string;page?:string};
export default async function SearchPage({searchParams}:{searchParams:Promise<Params>}){
  const raw=await searchParams;
  const values=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,value==="all"?"":typeof value==="string"?value.slice(0,100):""])) as Params;
  const page=Number.isInteger(Number(raw.page))?Math.max(1,Math.min(50,Number(raw.page))):1;
  const result=await searchCatalog({...values,page});
  const pageHref=(newPage:number)=>{const query=new URLSearchParams();for(const key of ["q","genre","country","kind","age"] as const)if(values[key])query.set(key,values[key]);query.set("page",String(newPage));return "/search?"+query;};
  return <main className="site-shell"><SiteHeader active="search"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">DISCOVER MOVIES</p><h1>영화 찾기</h1><p>제목, 장르, 제작 국가와 관람등급으로 원하는 영화를 찾아보세요.</p></div>
    <FilterForm values={values}/>
    {result.error?<div className="inline-alert" role="status">{result.error}</div>:null}
    {result.source==="demo"?<div className="inline-info">시연 목록입니다. 현재 개봉작과 공식 관람등급은 영화 데이터 API 연결 후 제공됩니다.</div>:null}
    <div className="results-line"><strong>이 페이지에서 {result.movies.length}편</strong><span>{result.source==="tmdb"?"TMDB 제공 정보 · 검색 시점 기준":"기능 시연용 영화 목록"}</span></div>
    {result.movies.length?<div className="film-grid">{result.movies.map((movie,index)=><MovieCard key={movie.id} movie={movie} index={index}/>)}</div>:<div className="empty-panel"><h2>조건에 맞는 영화가 없습니다</h2><p>검색어를 줄이거나 필터를 다시 선택해 보세요.</p><Link href="/search" className="outline-button">필터 초기화</Link></div>}
    {result.totalPages>1?<Pagination className="site-pagination"><PaginationContent>{result.page>1?<PaginationItem><PaginationLink href={pageHref(result.page-1)} size="default">이전</PaginationLink></PaginationItem>:null}<PaginationItem><PaginationLink href={pageHref(result.page)} isActive>{result.page} / {result.totalPages}</PaginationLink></PaginationItem>{result.page<result.totalPages?<PaginationItem><PaginationLink href={pageHref(result.page+1)} size="default">다음</PaginationLink></PaginationItem>:null}</PaginationContent></Pagination>:null}
  </div></main>;
}

