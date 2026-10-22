import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BarChart3, ChevronDown, ArrowUpRight } from "lucide-react";
import { userLibraryStatistics } from "@/lib/library-data";
import { hasRecordMovieTitle, recordMovieTitle, resolveStatisticsMovieTitles, type LibraryStatistics as Statistics } from "@/lib/library-statistics";
import { movieHref } from "@/lib/movie-links";
import { getMovie } from "@/lib/providers";
import styles from "./library-statistics.module.css";

const number = (value: number) => value.toLocaleString("ko-KR");

type KnownMovies = ReadonlyMap<string, { id: string; title: string }>;

function TopRatedList({ items, loading = false }: { items: Statistics["topRated"]; loading?: boolean }) {
  return <ol aria-busy={loading || undefined}>{items.map(item => <li key={item.movieId}>
    <Link href={movieHref(item.movieId)}>
      <span>{loading && !hasRecordMovieTitle(item.movieId, item.title) ? "영화 제목을 불러오는 중…" : recordMovieTitle(item.movieId, item.title)}</span>
      <strong>{(item.rating / 2).toFixed(1)} <small>/ 5</small></strong><ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  </li>)}</ol>;
}

async function ResolvedTopRatedList({ items, knownMovies }: { items: Statistics["topRated"]; knownMovies?: KnownMovies }) {
  const resolved = await resolveStatisticsMovieTitles(items, id => getMovie(id, { timeoutMs: 2500 }), knownMovies);
  return <TopRatedList items={resolved} />;
}

export function LibraryStatisticsPanel({ stats, topRatedContent }: { stats: Statistics; topRatedContent?: ReactNode }) {
  const maxMonths = Math.max(1, ...stats.months.map(item => item.count));
  const maxRatings = Math.max(1, ...stats.ratings.map(item => item.count));
  const maxGenres = Math.max(1, ...stats.genres.map(item => item.count));
  return <details className={styles.section}>
    <summary className={styles.summary}>
      <span className={styles.heading}><BarChart3 size={20} aria-hidden="true" /><span><strong>내 영화 통계</strong><small>시청 기록과 내가 남긴 평점을 한눈에</small></span></span>
      <span className={styles.summaryStats}><span>본 영화 <b>{number(stats.watchedCount)}</b>편</span><span>내 평점 <b>{number(stats.ratedCount)}</b>편</span><span>이번 달 <b>{number(stats.watchedThisMonth)}</b>편</span></span>
      <span className={styles.expand}><span className={styles.whenClosed}>자세히 보기</span><span className={styles.whenOpen}>접기</span><ChevronDown size={17} aria-hidden="true" /></span>
    </summary>
    <div className={styles.body}>
      {!stats.watchedCount && !stats.ratedCount ? <p className={styles.empty}>아직 기록이 없습니다. 영화 상세페이지에서 본 영화로 기록하거나 평점을 남기면 통계가 채워집니다.</p> : null}
      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="stats-month-title">
          <h3 id="stats-month-title">월별로 본 영화</h3><p className={styles.caption}>최근 6개월 · 기록한 관람일 기준</p>
          <ul className={styles.barChart}>{stats.months.map(item => <li key={item.month}>
            <span className={styles.value}>{number(item.count)}</span><span className={styles.barTrack} aria-hidden="true"><span style={{ height: `${item.count / maxMonths * 100}%` }} /></span><span className={styles.barLabel}>{Number(item.month.slice(5))}월</span><span className="sr-only">{item.month.slice(0, 4)}년 {item.count}편</span>
          </li>)}</ul>
          <p className={styles.note}>날짜 미기록 {number(stats.undatedCount)}편은 월별 통계에 포함되지 않습니다.</p>
        </section>
        <section className={styles.card} aria-labelledby="stats-genre-title">
          <h3 id="stats-genre-title">많이 본 장르</h3><p className={styles.caption}>본 영화 전체 · 상위 5개 장르</p>
          {stats.genres.length ? <ul className={styles.genreList}>{stats.genres.map(item => <li key={item.name}>
            <span>{item.name}</span><strong>{number(item.count)}편</strong><span className={styles.genreTrack} aria-hidden="true"><span style={{ width: `${item.count / maxGenres * 100}%` }} /></span>
          </li>)}</ul> : <p className={styles.empty}>장르를 확인할 수 있는 시청 기록이 아직 없습니다.</p>}
          <p className={styles.note}>한 영화가 여러 장르에 포함될 수 있습니다. 장르 미확인 {number(stats.unknownGenreCount)}편은 제외합니다.</p>
        </section>
        <section className={styles.card} aria-labelledby="stats-rating-title">
          <h3 id="stats-rating-title">내 평점 분포</h3><p className={styles.caption}>평가한 영화 전체 · 5점 만점</p>
          <ul className={`${styles.barChart} ${styles.ratingChart}`}>{stats.ratings.map(item => <li key={item.rating}>
            <span className={styles.value}>{number(item.count)}</span><span className={styles.barTrack} aria-hidden="true"><span style={{ height: `${item.count / maxRatings * 100}%` }} /></span><span className={styles.barLabel}>{item.rating / 2}</span><span className="sr-only">점 {item.count}편</span>
          </li>)}</ul>
          <p className={styles.note}>평점만 남긴 영화도 포함됩니다. 시청 완료는 별도로 기록합니다.</p>
        </section>
      </div>
      {stats.topRated.length ? <section className={styles.topRated} aria-labelledby="stats-top-title">
        <h3 id="stats-top-title">내가 높게 평가한 영화</h3>
        {topRatedContent ?? <TopRatedList items={stats.topRated} />}
      </section> : null}
    </div>
  </details>;
}

export function LibraryStatisticsLoading() {
  return <div className={styles.loading} aria-busy="true"><BarChart3 size={20} aria-hidden="true" /><strong>내 영화 통계</strong><span role="status">기록을 집계하고 있습니다.</span></div>;
}

export async function LibraryStatistics({ userId, knownMovies }: { userId: string; knownMovies?: KnownMovies }) {
  let stats: Statistics | null = null;
  try { stats = await userLibraryStatistics(userId); }
  catch (error) {
    console.error("my-library-statistics", error);
  }
  if (!stats) return <div className={styles.loading} role="status"><BarChart3 size={20} aria-hidden="true" /><strong>내 영화 통계</strong><span>통계를 잠시 불러올 수 없습니다.</span><Link href="/me">다시 확인</Link></div>;
  return <LibraryStatisticsPanel stats={stats} topRatedContent={
    <Suspense fallback={<TopRatedList items={stats.topRated} loading />}>
      <ResolvedTopRatedList items={stats.topRated} knownMovies={knownMovies} />
    </Suspense>
  } />;
}
