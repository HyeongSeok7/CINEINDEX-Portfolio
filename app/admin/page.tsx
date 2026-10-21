import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/app/auth-user";
import { allReviews,activeReviewCount,isAdmin,latestSync,type Review } from "@/lib/data";
import { DeleteReviewButton } from "@/components/delete-review-button";
import { SyncButton } from "@/components/sync-button";
import { demoMovie } from "@/lib/catalog";
import { tmdbReady } from "@/lib/providers";
import { movieHref } from "@/lib/movie-links";
import { Pagination,PaginationContent,PaginationItem,PaginationLink } from "@/components/ui/pagination";

export const dynamic="force-dynamic";
export default async function AdminPage({searchParams}:{searchParams:Promise<{page?:string}>}){
  const user=await requireUser("/admin");
  const raw=await searchParams;const page=Number.isInteger(Number(raw.page))?Math.max(1,Number(raw.page)):1;
  let admin=false;let reviews:Review[]=[];let error=false;let sync:null|Awaited<ReturnType<typeof latestSync>>=null;let total=0;
  try{admin=await isAdmin(user.userId,user.email);if(admin){[reviews,sync,total]=await Promise.all([allReviews(page),latestSync(),activeReviewCount()]);}}
  catch(e){console.error("admin-data",e);error=true;}
  return <main className="site-shell"><SiteHeader active="admin"/><div className="content-wrap inner-content">
    <div className="page-heading"><p className="section-kicker">MODERATION</p><h1>리뷰 관리</h1><p>삭제는 운영 기록에 남으며, 권한은 서버에서 매 요청마다 다시 확인합니다.</p></div>
    {error?<div className="inline-alert" role="alert">관리 정보를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</div>:!admin?<div className="empty-panel"><h2>관리자 권한이 없습니다</h2><p>접근 권한이 필요한 화면입니다.</p><Link href="/me" className="outline-button">마이 리스트로</Link></div>:<>
      <div className="method-panel sync-panel"><div><h2>운영 도구</h2><p>이용자 신고를 검토하고, 작품 연결과 제공처 응답·동기화 현황을 확인합니다.</p></div><div className="flex-wrap"><Link href="/admin/operations" className="outline-button">서비스 운영 현황</Link><Link href="/admin/reports" className="outline-button">리뷰 신고 관리</Link><Link href="/admin/movie-links" className="outline-button">작품 연결 관리</Link></div></div>
      <div className="method-panel sync-panel"><div><h2>영화 정보 갱신</h2><p>{tmdbReady()?(sync?"최근 실행: "+new Date(sync.startedAt*1000).toLocaleString("ko-KR")+" · "+sync.status+" · "+sync.itemCount+"편":"아직 동기화 이력이 없습니다."):"TMDB API 키가 없어 외부 영화 정보 갱신이 비활성화되어 있습니다."}</p></div>{tmdbReady()?<SyncButton/>:null}</div>
      {reviews.length?<div className="admin-review-list">{reviews.map(review=><article className="admin-review" key={review.id}><div><Link href={movieHref(review.movieId)}><strong>{demoMovie(review.movieId)?.title??review.movieId}</strong></Link><span>{review.displayName} · {(review.rating/2).toFixed(1)}점 · {new Date(review.createdAt*1000).toLocaleDateString("ko-KR")}</span></div><p>{review.body||"내용 없는 평점"}</p><DeleteReviewButton id={review.id}/></article>)}</div>:<div className="empty-panel"><h2>검토할 리뷰가 없습니다</h2><p>새 리뷰가 등록되면 이곳에 나타납니다.</p></div>}
      {total>50?<Pagination className="site-pagination"><PaginationContent>{page>1?<PaginationItem><PaginationLink href={"/admin?page="+(page-1)} size="default">이전</PaginationLink></PaginationItem>:null}<PaginationItem><PaginationLink href={"/admin?page="+page} isActive>{page} / {Math.ceil(total/50)}</PaginationLink></PaginationItem>{page<Math.ceil(total/50)?<PaginationItem><PaginationLink href={"/admin?page="+(page+1)} size="default">다음</PaginationLink></PaginationItem>:null}</PaginationContent></Pagination>:null}
    </>}
  </div></main>;
}


