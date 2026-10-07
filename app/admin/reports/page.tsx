import Link from "next/link";
import { requireUser } from "@/app/auth-user";
import { SiteHeader } from "@/components/site-header";
import { ResolveReportButtons } from "@/components/resolve-report-buttons";
import { reviewReportCount, reviewReports } from "@/lib/account-data";
import { isAdmin } from "@/lib/data";
import { movieHref } from "@/lib/movie-links";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser("/admin/reports");
  const raw = await searchParams;
  const requestedPage = Number(raw.page);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100000) : 1;
  let admin = false;
  let reports: Awaited<ReturnType<typeof reviewReports>> = [];
  let total = 0;
  let error = false;
  try {
    admin = await isAdmin(user.userId, user.email);
    if (admin) [reports, total] = await Promise.all([reviewReports(page), reviewReportCount()]);
  } catch (cause) { console.error("admin-reports", cause); error = true; }
  return <main className="site-shell"><SiteHeader active="admin"/><div className="content-wrap inner-content">
    <Link className="back-link" href="/admin">← 관리자 화면</Link>
    <div className="page-heading"><p className="section-kicker">MODERATION</p><h1>리뷰 신고</h1><p>신고 내용을 확인하고 기각하거나 리뷰를 삭제할 수 있습니다.</p></div>
    {error ? <div className="inline-alert" role="alert">신고 내역을 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</div>
      : !admin ? <div className="empty-panel">관리자 권한이 없습니다.</div>
      : reports.length ? <><div className="admin-review-list">{reports.map(report => <article className="admin-review" key={report.id}>
        <div><Link href={movieHref(report.movieId)}><strong>{report.movieTitle}의 리뷰</strong></Link><span>{report.displayName} · {(report.rating / 2).toFixed(1)}점 · {new Date(report.createdAt * 1000).toLocaleDateString("ko-KR")}</span></div>
        <p>{report.body || "내용 없는 평점"}</p>
        <p><strong>신고 사유:</strong> {report.reason}</p>
        <p>{report.status === "open" ? report.deletedAt ? "이미 삭제된 리뷰" : "검토 대기" : report.status === "actioned" ? "리뷰 삭제 처리" : "신고 기각"}</p>
        {report.status === "open" ? <ResolveReportButtons id={report.id} /> : null}
      </article>)}</div>{total > 50 ? <nav className="site-pagination flex-wrap" aria-label="신고 페이지"><Link href={`/admin/reports?page=${page - 1}`} aria-disabled={page <= 1} style={page <= 1 ? { pointerEvents: "none", opacity: 0.5 } : undefined}>이전</Link><span>{page} / {Math.ceil(total / 50)}</span><Link href={`/admin/reports?page=${page + 1}`} aria-disabled={page * 50 >= total} style={page * 50 >= total ? { pointerEvents: "none", opacity: 0.5 } : undefined}>다음</Link></nav> : null}</>
      : <div className="empty-panel"><h2>신고 내역이 없습니다</h2><p>신고가 접수되면 이곳에 나타납니다.</p></div>}
  </div></main>;
}
