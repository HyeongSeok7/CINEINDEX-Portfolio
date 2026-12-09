import { Suspense } from "react";
import Link from "next/link";
import type { BoxOfficeEntry } from "@/lib/providers";
import type { BoxOfficeMetadata } from "@/lib/box-office-presentation";
import { MovieAgeBadge } from "./movie-age-badge";
import { CompareToggle } from "./movie-comparison";
import { RankingPoster } from "./ranking-poster";
import shared from "./ranking-movie-list.module.css";
import styles from "./box-office-movie-list.module.css";

type ListProps = {
  entries: BoxOfficeEntry[];
  date: string;
  metadata: Promise<Map<string, BoxOfficeMetadata>>;
};

function RowDetails({ entry, movie, loading = false }: { entry: BoxOfficeEntry; movie?: BoxOfficeMetadata; loading?: boolean }) {
  return <>
    <RankingPoster src={movie?.image ?? null} />
    <div className={shared.info}>
      <h2 className={shared.title}>{entry.title}</h2>
      <p className={shared.metadata}>개봉 {entry.releaseDate || "일자 미확인"}{movie?.nations.length ? ` · ${movie.nations.join(" · ")}` : ""}</p>
      {movie?.genres.length ? <p className={shared.genres}>{movie.genres.join(" · ")}</p> : null}
      <MovieAgeBadge age={movie?.age ?? null} loading={loading} />
    </div>
  </>;
}

async function ResolvedDetails({ entry, metadata }: { entry: BoxOfficeEntry; metadata: ListProps["metadata"] }) {
  return <RowDetails entry={entry} movie={(await metadata).get(entry.movieCode)} />;
}

export function BoxOfficeMovieList({ entries, date, metadata }: ListProps) {
  const safeMetadata = metadata.catch(() => new Map<string, BoxOfficeMetadata>());
  return <ol className={shared.list}>
    {entries.map(entry => <li key={entry.movieCode}>
      <Link className={`${shared.row} ${styles.row}`} data-top={entry.rank <= 3 ? "true" : undefined}
        href={`/box-office/movie/${entry.movieCode}?date=${date}`}>
        <span className={shared.rank} aria-label={`${entry.rank}위`}>{String(entry.rank).padStart(2, "0")}</span>
        <Suspense fallback={<RowDetails entry={entry} loading />}>
          <ResolvedDetails entry={entry} metadata={safeMetadata} />
        </Suspense>
        <div className={styles.audience}>
          <span className={styles.label}>당일 관객</span>
          <span className={styles.value}><strong>{entry.audienceToday.toLocaleString("ko-KR")}</strong><span>명</span></span>
          <span className={styles.total}>누적 {entry.audienceTotal.toLocaleString("ko-KR")}명</span>
          <span className={styles.detail}>영화 정보 보기 <span aria-hidden="true">→</span></span>
        </div>
      </Link>
      <div className={shared.actions}><CompareToggle id={"kobis-" + entry.movieCode} title={entry.title} /></div>
    </li>)}
  </ol>;
}
