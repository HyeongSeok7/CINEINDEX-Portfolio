import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { AddMoreToComparison, CompareTray, RemoveComparison } from "@/components/movie-comparison";
import { MovieAgeBadge } from "@/components/movie-age-badge";
import { RankingPoster } from "@/components/ranking-poster";
import { parseComparison } from "@/lib/compare";
import { databaseReady, reviewStats, verifiedMovieLinksForKobis } from "@/lib/data";
import type { ReviewStat } from "@/lib/ranking";
import { getMovie, getMovieWatchAvailability } from "@/lib/providers";
import { kobisCodeFromId, movieHref } from "@/lib/movie-links";
import { optionalMovieExtra, type MovieExtraResult } from "@/lib/movie-extras";
import styles from "./compare.module.css";

export const metadata: Metadata = {
  title: "영화 비교 | CINEINDEX",
  description: "영화의 상영시간, 국내 관람등급, 평점과 시청처를 한 화면에서 확인하세요.",
  robots: { index: false, follow: true },
};

type Selection = { id: string; canonicalId: string };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ movies?: string | string[] }> }) {
  const requested = parseComparison((await searchParams).movies);
  return <main className="site-shell">
    <SiteHeader active="compare" />
    <div className="content-wrap inner-content">
      <div className="page-heading">
        <h1>영화 비교</h1>
        <p>영화 찾기·추천 순위·박스오피스에서 최대 3편을 담아 상영시간, 한국 관람등급, 평점과 시청처를 함께 확인하세요.</p>
      </div>
      {requested.length ? <Suspense fallback={<p className="inline-info" role="status">비교에 담긴 작품을 확인하고 있습니다.</p>}>
        <Comparison requested={requested} />
      </Suspense> : <div className="empty-panel">
        <h2>비교할 영화를 담아 주세요</h2>
        <p>영화를 두 편 이상 담으면 비교 화면을 열 수 있습니다.</p>
        <CompareTray inPage />
        <Link href="/search" className="solid-button">영화 찾기로 이동</Link>
      </div>}
    </div>
  </main>;
}

async function Comparison({ requested }: { requested: string[] }) {
  const codes = requested.map(kobisCodeFromId).filter(code => code !== null);
  const links = codes.length ? await verifiedMovieLinksForKobis(codes).catch(() => []) : [];
  const mapped = new Map(links.map(link => [link.kobisId, link.tmdbId]));
  const selections = requested.map(id => ({ id, canonicalId: mapped.get(id) ?? id }));
  const seen = new Set<string>();
  const unique = selections.filter(({ canonicalId }) => {
    if (seen.has(canonicalId)) return false;
    seen.add(canonicalId);
    return true;
  });
  const stats = databaseReady() ? optionalMovieExtra(() => reviewStats(unique.map(movie => movie.canonicalId))) : null;

  return <>
    <div className={styles.actions}>
      {unique.length < 3 ? <AddMoreToComparison ids={unique.map(({ id }) => id)} /> : <Link href="/search" className="outline-button">영화 더 찾기</Link>}
      <Link href="/rankings" className="outline-button">추천 순위 보기</Link>
      <Link href="/box-office" className="outline-button">박스오피스 보기</Link>
    </div>
    {unique.length < requested.length ? <p className="inline-info" role="status">두 제공처에서 같은 작품으로 확인된 영화는 한 번만 표시합니다.</p> : null}
    {unique.length === 1 ? <p className="inline-info">다른 영화 한 편을 더 담으면 함께 비교할 수 있습니다.</p> : null}
    <div className={styles.grid} data-count={unique.length}>
      {unique.map(selection => <Suspense key={selection.id} fallback={<div className={styles.placeholder} role="status">영화 정보를 불러오는 중입니다.</div>}>
        <ComparisonFilm selection={selection} requested={requested} stats={stats}
          relatedIds={selections.filter(item => item.canonicalId === selection.canonicalId).map(item => item.id)} />
      </Suspense>)}
    </div>
    <p className={styles.source}>한국 시청처 정보는 <a href="https://www.justwatch.com/kr" target="_blank" rel="noopener noreferrer">JustWatch</a> 데이터를 TMDB를 통해 제공합니다. 실제 제공 여부와 가격은 각 서비스에서 확인해 주세요.</p>
    <p className={styles.source}>영화 정보 제공 TMDB · KOBIS. 이 서비스는 TMDB의 보증·인증을 받은 서비스가 아닙니다.</p>
  </>;
}

async function ComparisonFilm({ selection, requested, relatedIds, stats }: {
  selection: Selection;
  requested: string[];
  relatedIds: string[];
  stats: Promise<MovieExtraResult<Map<string, ReviewStat>>> | null;
}) {
  const { id, canonicalId } = selection;
  const lookup = (movieId: string) => optionalMovieExtra(() => getMovie(movieId, { throwOnUnavailable: true, timeoutMs: 3500 }));
  const primary = lookup(id);
  const tmdbId = canonicalId.startsWith("tmdb-") ? canonicalId : null;
  const [main, tmdb, availability, siteRatings] = await Promise.all([
    primary,
    tmdbId === id ? primary : tmdbId ? lookup(tmdbId) : null,
    tmdbId ? getMovieWatchAvailability(tmdbId) : null,
    stats,
  ]);
  const movie = main.state === "ready" ? main.data : null;
  const metadata = tmdb?.state === "ready" ? tmdb.data : null;
  const title = movie?.title ?? metadata?.title ?? "영화 정보 확인 불가";
  const year = movie?.year || metadata?.year;
  const source = id.startsWith("kobis-") ? "KOBIS" : "TMDB";
  const runtime = movie?.runtimeMinutes;
  const score = metadata?.externalRating;
  const votes = metadata?.externalVotes;
  const hasRating = typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 10 && (votes ?? 0) > 0;
  const siteRating = siteRatings?.state === "ready" ? siteRatings.data.get(canonicalId) : null;

  return <article className={styles.film} aria-label={title}>
    <div className={styles.filmHeading}>
      <RankingPoster src={metadata?.image ?? movie?.image ?? null} />
      <div>
        <h2><Link href={movieHref(id)}>{title}</Link></h2>
        <p>{[year || null, ...(movie?.genres ?? metadata?.genres ?? [])].filter(Boolean).join(" · ")}</p>
        <RemoveComparison removeIds={relatedIds} ids={requested} title={title} />
      </div>
    </div>
    <dl className={styles.details}>
      <div><dt>상영시간 <small>{source}</small></dt><dd>{runtime ? `${runtime}분` : movie ? "정보 없음" : "확인 불가"}</dd></div>
      <div><dt>한국 관람등급 <small>{source}</small></dt><dd>{movie ? <MovieAgeBadge age={movie.age} /> : "확인 불가"}</dd></div>
      <div><dt>TMDB 평점</dt><dd>{hasRating ? <><strong>{score.toFixed(1)}</strong> / 10 <small>· {votes!.toLocaleString("ko-KR")}표</small></>
        : !tmdbId ? "연결된 TMDB 정보 없음" : metadata ? "등록된 평점 없음" : "확인 불가"}</dd></div>
      <div><dt>CINEINDEX 이용자 평점</dt><dd>{siteRating ? <><strong>{(siteRating.average / 2).toFixed(1)}</strong> / 5 <small>· {siteRating.count.toLocaleString("ko-KR")}명</small></>
        : siteRatings?.state === "ready" ? "아직 평가 없음" : "확인 불가"}</dd></div>
      <div>
        <dt>한국 시청처</dt>
        <dd>{availability?.state === "ready"
          ? availability.data.groups.length
            ? <ul className={styles.providers}>{availability.data.groups.map(group => <li key={group.kind}><strong>{group.label}</strong> {group.providers.map(provider => provider.name).join(", ")}</li>)}</ul>
            : "등록된 시청처 없음"
          : tmdbId ? "시청처 확인 불가" : "연결된 TMDB 정보 없음"}</dd>
        {availability?.state === "ready" && availability.data.href ? <dd><a className={styles.watchLink} href={availability.data.href} target="_blank" rel="noopener noreferrer">시청처 상세 보기 ↗</a></dd> : null}
      </div>
    </dl>
  </article>;
}
