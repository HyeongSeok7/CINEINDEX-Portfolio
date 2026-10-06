import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import type { Movie } from "@/lib/catalog";
import { movieHref } from "@/lib/movie-links";
import { loadAllTimeRanking, loadCommunityRanking, loadPopularRanking } from "../ranking-data";
import styles from "../rankings.module.css";

export const dynamic = "force-dynamic";

const categories = {
  tmdb: { title: "TMDB 평가 순위", kicker: "TMDB RATING", hint: "TMDB 인기 영화 후보를 평점과 투표 수로 비교합니다." },
  "all-time": { title: "역대 영화 추천", kicker: "ALL-TIME PICKS", hint: "개봉 연도 제한 없이 TMDB 평점 상위 영화를 비교합니다." },
  community: { title: "사이트 이용자 순위", kicker: "COMMUNITY RANKING", hint: "이 사이트 이용자가 남긴 평점으로 순위를 계산합니다." },
} as const;
type RankingKind = keyof typeof categories;
type PageProps = { params: Promise<{ kind: string }>; searchParams: Promise<{ page?: string | string[] }> };
type ListingRow = { movie: Movie; score: number; voteCount: number };

function isRankingKind(value: string): value is RankingKind {
  return Object.prototype.hasOwnProperty.call(categories, value);
}

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { kind } = await params;
  if (!isRankingKind(kind)) return { title: "영화 순위 | CINEINDEX" };
  return {
    title: `${categories[kind].title} 최대 100위 | CINEINDEX`,
    description: `${categories[kind].hint} 현재 확인할 수 있는 순위를 최대 100위까지 살펴보세요.`,
  };
}

export default async function RankingDetailPage({ params, searchParams }: PageProps) {
  const [{ kind }, query] = await Promise.all([params, searchParams]);
  if (!isRankingKind(kind)) notFound();

  let rows: ListingRow[] = [];
  let source = "";
  let scope = "";
  let method = "";
  let warning: string | undefined;
  let failed = false;
  let unavailableCount = 0;
  let scoreScale = "10";
  let voteUnit = "표";

  if (kind === "community") {
    const result = await loadCommunityRanking();
    rows = result.ranked.map(item => ({
      movie: item.movie,
      score: item.stats?.score ?? item.personalScore,
      voteCount: item.stats?.count ?? 0,
    }));
    source = "CINEINDEX 이용자 평점";
    scope = `평가가 등록된 영화 ${result.ratedMovieCount}편 중 상위 ${result.candidateCount}편을 확인했습니다.`;
    method = "사이트 평점은 5점 만점입니다. 평가 인원이 적은 작품이 과대평가되지 않도록 기준 점수 3.5점과 5명분의 가중치를 적용합니다. 영화 정보를 확인할 수 있는 작품만 표시하며, TMDB 평점과 관객수는 합산하지 않습니다.";
    failed = result.error;
    unavailableCount = result.unavailableCount;
    scoreScale = "5";
    voteUnit = "명 평가";
  } else {
    const { result, ranked } = kind === "tmdb" ? await loadPopularRanking() : await loadAllTimeRanking();
    rows = ranked.map(item => ({ movie: item.movie, score: item.score, voteCount: item.votes }));
    source = kind === "tmdb"
      ? result.pagesFetched ? "TMDB 인기 영화 목록" : "최근 보관한 TMDB 영화 정보"
      : "TMDB 평점 상위 영화 목록";
    scope = result.pagesFetched
      ? `TMDB 목록 ${result.pagesFetched}개 페이지에서 가져온 ${result.candidateCount}편을 후보로 확인했습니다.`
      : result.candidateCount && kind === "tmdb"
        ? `최근 보관한 TMDB 영화 ${result.candidateCount}편을 후보로 확인했습니다.`
        : "현재 확인할 수 있는 TMDB 평가 후보가 없습니다.";
    method = kind === "tmdb"
      ? "TMDB 인기 목록의 영화 중 20표 이상 받은 작품을 비교합니다. 10점 만점 평점에 기준 점수 6.5점과 200표의 가중치를 적용한 보정 점수로 정렬합니다. TMDB의 전체 영화 순위는 아닙니다."
      : "TMDB 평점 상위 목록의 여러 시대 작품을 개봉 연도 제한 없이 비교합니다. 10점 만점 평점에 기준 점수 6.5점과 200표의 가중치를 적용합니다. 조회한 후보의 순위이며 TMDB의 모든 영화를 전수 계산한 결과는 아닙니다.";
    warning = result.error;
  }

  const rawPage = typeof query.page === "string" && /^\d{1,3}$/.test(query.page) ? Number(query.page) : 1;
  const totalPages = Math.max(1, Math.ceil(rows.length / 20));
  const page = Math.max(1, Math.min(totalPages, rawPage));
  const firstIndex = (page - 1) * 20;
  const visible = rows.slice(firstIndex, firstIndex + 20);
  const pageHref = (number: number) => `/rankings/${kind}?page=${number}`;

  return <main className="site-shell">
    <SiteHeader active="rankings" />
    <div className="content-wrap inner-content">
      <Link href="/rankings" className={styles.detailBack}>← 추천 순위 Top 10으로</Link>
      <div className="page-heading">
        <p className="section-kicker">{categories[kind].kicker}</p>
        <h1>{categories[kind].title}</h1>
        <p>{categories[kind].hint} 최대 100위까지 확인할 수 있습니다.</p>
      </div>

      <nav className={`compact-links ${styles.rankingNav} ${styles.detailTabs}`} aria-label="상세 순위 종류">
        {(Object.keys(categories) as RankingKind[]).map(category => <Link key={category} href={`/rankings/${category}`} aria-current={category === kind ? "page" : undefined}>
          {categories[category].title}<span>{category === kind ? "현재 보고 있는 순위" : "순위 보기 →"}</span>
        </Link>)}
      </nav>

      <div className={styles.detailSummary}>
        <strong>{rows.length ? `총 ${rows.length}편 · ${firstIndex + 1}–${firstIndex + visible.length}위` : "표시할 순위 없음"}</strong>
        <span>{source} · 조회 시점 기준</span>
      </div>
      <p className="section-desc">{scope}</p>
      {warning ? <div className="inline-info" role="status">{warning}</div> : null}
      {unavailableCount > 0 ? <div className="inline-info" role="status">평가된 영화 {unavailableCount}편의 상세 정보를 지금 불러오지 못해 순위에서 제외했습니다.</div> : null}
      {failed ? <div className="inline-alert" role="alert">평점 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</div> : null}

      {visible.length ? <div className="rank-list">{visible.map((item, index) => <Link href={movieHref(item.movie.id)} className="rank-row" key={item.movie.id}>
        <span className="rank-number">{String(firstIndex + index + 1).padStart(2, "0")}</span>
        <div><h2>{item.movie.title}</h2><p>{item.movie.year || "연도 미상"}{item.movie.country !== "국가 미확인" ? " · " + item.movie.country : ""}{item.movie.genres.length ? " · " + item.movie.genres.join(" · ") : ""}</p></div>
        <div className="rank-score"><strong>{item.score.toFixed(2)}</strong><span>보정 점수 / {scoreScale} · {item.voteCount.toLocaleString("ko-KR")}{voteUnit}</span></div>
      </Link>)}</div> : <div className="empty-panel" role="status"><h2>지금 표시할 순위가 없습니다</h2><p>{failed || warning ? "순위 데이터를 다시 불러올 수 있을 때 확인해 주세요." : kind === "community" ? "영화에 첫 평점이 등록되면 이곳에 순위가 나타납니다." : "현재 확인한 후보 중 순위 기준을 충족한 영화가 없습니다."}</p><Link href="/search" className="outline-button">영화 둘러보기</Link></div>}

      {totalPages > 1 ? <nav className={styles.detailPagination} aria-label="순위 페이지">
        {page > 1 ? <Link href={pageHref(page - 1)}>이전</Link> : <span className={styles.disabledPage}>이전</span>}
        {Array.from({ length: totalPages }, (_, index) => index + 1).map(number => number === page
          ? <span key={number} className={styles.currentPage} aria-current="page">{number}</span>
          : <Link key={number} href={pageHref(number)} aria-label={`${number}페이지 보기`}>{number}</Link>)}
        {page < totalPages ? <Link href={pageHref(page + 1)}>다음</Link> : <span className={styles.disabledPage}>다음</span>}
      </nav> : null}

      <div className="method-panel"><h2>순위 기준</h2><p>{method}</p><p>순위는 원본 데이터가 갱신되거나 새로운 평가가 등록되면 달라질 수 있습니다. <Link href="/methodology">점수 계산 방법 자세히 보기 →</Link></p></div>
    </div>
  </main>;
}
