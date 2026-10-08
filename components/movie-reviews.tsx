import Link from "next/link";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Fragment } from "react";
import type { MovieReviewPage } from "@/lib/data";
import { MOVIE_REVIEWS_PAGE_SIZE, reviewPageHref, reviewPageNumbers } from "@/lib/review-pagination";
import { signInPath } from "@/app/auth-user";
import { ReviewBody } from "./review-body";
import { ReportReviewButton } from "./report-review-button";
import styles from "./movie-reviews.module.css";

export function MovieReviews({ data, error, moviePath, userId, title = "관객 리뷰" }: {
  data: MovieReviewPage | null;
  error: boolean;
  moviePath: string;
  userId?: string;
  title?: string;
}) {
  const numbers = data ? reviewPageNumbers(data.page, data.totalPages) : [];
  return <section id="audience-reviews" aria-labelledby="audience-reviews-title" className={styles.section}>
    <div className="section-head"><div><p className="section-kicker">이용자 의견</p><h2 id="audience-reviews-title">{title} <span>{error || !data ? "—" : data.total.toLocaleString("ko-KR")}</span></h2></div></div>
    {error || !data ? <div className="empty-panel" role="status"><p>리뷰를 잠시 불러올 수 없습니다.</p><Link href={reviewPageHref(moviePath, 1)} className="outline-button">다시 시도</Link></div> : data.total ? <>
      <p className={styles.range}>최신순 · {(data.page - 1) * MOVIE_REVIEWS_PAGE_SIZE + 1}–{Math.min(data.page * MOVIE_REVIEWS_PAGE_SIZE, data.total)} / 총 {data.total.toLocaleString("ko-KR")}개</p>
      <div className="review-list">{data.items.map(review => <article className="review-item" key={review.id}>
        <div><strong>{review.displayName}</strong><span><Star size={14} fill="currentColor" /> {(review.rating / 2).toFixed(1)} / 5</span></div>
        <ReviewBody key={`${review.id}:${data.page}`} body={review.body} spoiler={review.spoiler} />
        <div className="flex-wrap"><small>{new Date(review.createdAt * 1000).toLocaleDateString("ko-KR")}</small>{review.userId !== userId ? <ReportReviewButton reviewId={review.id} signedIn={Boolean(userId)} signInPath={signInPath(reviewPageHref(moviePath, data.page))} /> : null}</div>
      </article>)}</div>
      {data.totalPages > 1 ? <nav aria-label="관객 리뷰 페이지" className={styles.pagination}>
        {data.page > 1 ? <Link href={reviewPageHref(moviePath, data.page - 1)} prefetch={false} aria-label="이전 리뷰 페이지"><ChevronLeft size={15} aria-hidden="true" /><span className={styles.direction}>이전</span></Link> : <span className={styles.disabled} role="link" aria-label="이전 리뷰 페이지" aria-disabled="true"><ChevronLeft size={15} aria-hidden="true" /><span className={styles.direction}>이전</span></span>}
        {numbers.map((page, index) => <Fragment key={page}>
          {index > 0 && page - numbers[index - 1] > 1 ? <span className={styles.ellipsis} aria-hidden="true">…</span> : null}
          {page === data.page ? <span className={styles.current} aria-current="page" aria-label={`리뷰 ${page}페이지, 현재 페이지`}>{page}</span> : <Link href={reviewPageHref(moviePath, page)} prefetch={false} aria-label={`리뷰 ${page}페이지`}>{page}</Link>}
        </Fragment>)}
        {data.page < data.totalPages ? <Link href={reviewPageHref(moviePath, data.page + 1)} prefetch={false} aria-label="다음 리뷰 페이지"><span className={styles.direction}>다음</span><ChevronRight size={15} aria-hidden="true" /></Link> : <span className={styles.disabled} role="link" aria-label="다음 리뷰 페이지" aria-disabled="true"><span className={styles.direction}>다음</span><ChevronRight size={15} aria-hidden="true" /></span>}
      </nav> : null}
    </> : <div className="empty-panel"><p>아직 리뷰가 없습니다. 첫 평점과 후기를 남겨 보세요.</p></div>}
  </section>;
}
