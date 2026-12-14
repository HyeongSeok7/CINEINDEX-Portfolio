import { Suspense } from "react";
import Link from "next/link";
import type { Movie } from "@/lib/catalog";
import { isComparableMovie } from "@/lib/compare";
import { movieHref } from "@/lib/movie-links";
import { CompareToggle } from "./movie-comparison";
import { RankingPoster } from "./ranking-poster";
import { MovieAgeBadge } from "./movie-age-badge";
import styles from "./ranking-movie-list.module.css";

type Entry = { movie: Movie; score: number; voteCount: number };
type ListProps = {
  entries: Entry[];
  ages: Promise<Map<string, string | null>>;
  firstRank?: number;
  scale?: "5" | "10";
  voteUnit?: string;
  headingLevel?: 2 | 3;
};

async function ResolvedAge({ movie, ages }: { movie: Movie; ages: ListProps["ages"] }) {
  const age = (await ages).get(movie.id) ?? movie.age;
  return <MovieAgeBadge age={age} />;
}

export function RankingMovieList({ entries, ages, firstRank = 1, scale = "10", voteUnit = "표", headingLevel = 3 }: ListProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return <ol className={styles.list} start={firstRank}>
    {entries.map((item, index) => {
      const rank = firstRank + index;
      const movie = item.movie;
      return <li key={movie.id} className={`${styles.row} ${styles.rankingRow}`} data-top={rank <= 3 ? "true" : undefined}>
        <span className={styles.rank} aria-label={`${rank}위`}>{String(rank).padStart(2, "0")}</span>
        <RankingPoster src={movie.image} />
        <div className={styles.info}>
          <Heading className={styles.title}>
            <Link href={movieHref(movie.id)} className={styles.titleLink}>{movie.title}</Link>
          </Heading>
          <p className={styles.metadata}>{movie.year ? `${movie.year}년` : "연도 미상"}{movie.country && movie.country !== "국가 미확인" ? ` · ${movie.country}` : ""}</p>
          {movie.genres.length ? <p className={styles.genres}>{movie.genres.join(" · ")}</p> : null}
          <Suspense fallback={<MovieAgeBadge age={movie.age} loading={movie.source === "tmdb"} />}>
            <ResolvedAge movie={movie} ages={ages} />
          </Suspense>
        </div>
        <div className={styles.rankingSummary}>
          <div className={styles.score}>
            <span className={styles.scoreLabel}>보정 점수</span>
            <span className={styles.scoreValue}><strong>{item.score.toFixed(2)}</strong><span> / {scale}</span></span>
            <span className={styles.votes}>{item.voteCount.toLocaleString("ko-KR")}{voteUnit}</span>
          </div>
          {isComparableMovie(movie.id) ? <div className={styles.rankingAction}><CompareToggle id={movie.id} title={movie.title} /></div> : null}
        </div>
      </li>;
    })}
  </ol>;
}
