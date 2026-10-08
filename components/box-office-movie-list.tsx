import { Suspense } from "react";
import Link from "next/link";
import type { BoxOfficeEntry } from "@/lib/providers";
import type { BoxOfficeMetadata } from "@/lib/box-office-presentation";
import { MovieAgeBadge } from "./movie-age-badge";
import { RankingPoster } from "./ranking-poster";
import shared from "./ranking-movie-list.module.css";
import styles from "./box-office-movie-list.module.css";

type ListProps = {
  entries: BoxOfficeEntry[];
  date: string;
  metadata: Promise<Map<string, BoxOfficeMetadata>>;
};

function Rows({ entries, date, resolved }: Omit<ListProps, "metadata"> & { resolved?: Map<string, BoxOfficeMetadata> }) {
  return <ol className={shared.list}>
    {entries.map(entry => {
      const movie = resolved?.get(entry.movieCode);
      return <li key={entry.movieCode}>
        <Link className={`${shared.row} ${styles.row}`} data-top={entry.rank <= 3 ? "true" : undefined}
          href={`/box-office/movie/${entry.movieCode}?date=${date}`}>
          <span className={shared.rank} aria-label={`${entry.rank}위`}>{String(entry.rank).padStart(2, "0")}</span>
          <RankingPoster src={movie?.image ?? null} />
          <div className={shared.info}>
            <h2 className={shared.title}>{entry.title}</h2>
            <p className={shared.metadata}>개봉 {entry.releaseDate || "일자 미확인"}{movie?.nations.length ? ` · ${movie.nations.join(" · ")}` : ""}</p>
            {movie?.genres.length ? <p className={shared.genres}>{movie.genres.join(" · ")}</p> : null}
            <MovieAgeBadge age={movie?.age ?? null} loading={!resolved} />
          </div>
          <div className={styles.audience}>
            <span className={styles.label}>당일 관객</span>
            <span className={styles.value}><strong>{entry.audienceToday.toLocaleString("ko-KR")}</strong><span>명</span></span>
            <span className={styles.total}>누적 {entry.audienceTotal.toLocaleString("ko-KR")}명</span>
            <span className={styles.detail}>영화 정보 보기 <span aria-hidden="true">→</span></span>
          </div>
        </Link>
      </li>;
    })}
  </ol>;
}

async function ResolvedRows({ metadata, ...props }: ListProps) {
  // Keep the official list usable even if all supplementary providers fail.
  const resolved = await metadata.catch(() => new Map<string, BoxOfficeMetadata>());
  return <Rows {...props} resolved={resolved} />;
}

export function BoxOfficeMovieList(props: ListProps) {
  return <Suspense fallback={<Rows {...props} />}><ResolvedRows {...props} /></Suspense>;
}
