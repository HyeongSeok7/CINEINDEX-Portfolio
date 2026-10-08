import { Suspense } from "react";
import { ArrowUpRight, Play, Tv } from "lucide-react";
import { getMovieOfficialTrailer, getMovieWatchAvailability } from "@/lib/providers";
import type { MovieExtraResult, MovieTrailer, WatchAvailability } from "@/lib/movie-extras";
import { WatchProviderBadge } from "./watch-provider-badge";
import styles from "./movie-extras.module.css";

async function WatchAvailability({ movieId }: { movieId: string }) {
  return <WatchAvailabilityCard result={await getMovieWatchAvailability(movieId)} />;
}

export function WatchAvailabilityCard({ result }: { result: MovieExtraResult<WatchAvailability> }) {
  return <div className={styles.card}>
    <h3><Tv size={18} aria-hidden="true" />어디서 볼 수 있나요? <span>한국</span></h3>
    {result.state === "unavailable" ? <p className={styles.message} role="status">시청처 정보를 잠시 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.</p>
      : result.data.groups.length ? <>
        <dl className={styles.providers}>{result.data.groups.map(group => <div key={group.kind}>
          <dt>{group.label}</dt><dd>{group.providers.map(provider => <WatchProviderBadge key={provider.id} provider={provider} />)}</dd>
        </div>)}</dl>
        {result.data.href ? <a className="outline-button" href={result.data.href} target="_blank" rel="noopener noreferrer" aria-label="시청처 확인하기 (새 창)">시청처 확인하기 <ArrowUpRight size={15} aria-hidden="true" /></a> : null}
        <p className={styles.note}>이용 가능 여부와 가격은 각 서비스에서 확인해 주세요.</p>
      </> : <p className={styles.message}>한국 시청처 정보가 아직 없습니다. 극장 상영 여부는 이 정보에 포함되지 않습니다.</p>}
    <p className={styles.source}>시청처 정보: <a href="https://www.justwatch.com/kr" target="_blank" rel="noopener noreferrer">JustWatch</a> · TMDB 제공</p>
  </div>;
}

async function OfficialTrailer({ movieId, title }: { movieId: string; title: string }) {
  return <OfficialTrailerCard result={await getMovieOfficialTrailer(movieId)} title={title} />;
}

export function OfficialTrailerCard({ result, title }: { result: MovieExtraResult<MovieTrailer | null>; title: string }) {
  const trailer = result.state === "ready" ? result.data : null;
  return <div className={`${styles.card} ${styles.trailer}`}>
    <h3><Play size={18} aria-hidden="true" />공식 예고편</h3>
    {trailer ? <>
      <p className={styles.videoName}>{trailer.name || "공식 예고편"}</p>
      <span className={styles.language}>{trailer.language === "ko" ? "한국어 영상" : "영어 영상"}</span>
      <a className="outline-button" href={trailer.href} target="_blank" rel="noopener noreferrer" aria-label={`${title} 공식 예고편 보기 (YouTube 새 창)`}><Play size={15} aria-hidden="true" />예고편 보기 <ArrowUpRight size={15} aria-hidden="true" /></a>
      <p className={styles.note}>YouTube에서 재생합니다.</p>
    </> : <p className={styles.message} role={result.state === "unavailable" ? "status" : undefined}>{result.state === "unavailable" ? "예고편 정보를 잠시 불러올 수 없습니다. 잠시 후 다시 확인해 주세요." : "등록된 한국어·영어 공식 예고편이 없습니다."}</p>}
    <p className={styles.source}>영상 정보: TMDB · 한국어 공식 예고편 우선</p>
  </div>;
}

function LoadingCard({ trailer = false }: { trailer?: boolean }) {
  return <div className={styles.card} aria-busy="true"><h3>{trailer ? <Play size={18} aria-hidden="true" /> : <Tv size={18} aria-hidden="true" />}{trailer ? "공식 예고편" : "어디서 볼 수 있나요?"}</h3><p className={styles.message} role="status">{trailer ? "예고편" : "한국 시청처"} 정보를 확인하고 있습니다.</p></div>;
}

export function MovieExtras({ movieId, title }: { movieId: string | null; title: string }) {
  return <section className={styles.section} aria-labelledby="movie-extras-title">
    <div className="section-head"><div><p className="section-kicker">WATCH THIS MOVIE</p><h2 id="movie-extras-title">시청 전 확인하기</h2></div></div>
    {movieId ? <div className={styles.grid}>
      <Suspense fallback={<LoadingCard />}><WatchAvailability movieId={movieId} /></Suspense>
      <Suspense fallback={<LoadingCard trailer />}><OfficialTrailer movieId={movieId} title={title} /></Suspense>
    </div> : <div className={styles.card}><p className={styles.message}>이 영화의 시청처와 공식 예고편은 아직 확인되지 않았습니다. 위의 검색 버튼으로 더 알아볼 수 있습니다.</p></div>}
  </section>;
}
