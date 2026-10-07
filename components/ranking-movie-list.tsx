import { Suspense } from "react";
import Link from "next/link";
import type { Movie } from "@/lib/catalog";
import { movieHref } from "@/lib/movie-links";
import { RankingPoster } from "./ranking-poster";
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

function AgeBadge({ age, loading }: { age: string | null; loading: boolean }) {
  const compactAge = age?.replace(/\s+/g, "") ?? "";
  const grade = compactAge === "전체관람가" ? "all" : /^12세이상(관람가)?$/.test(compactAge) ? "12"
    : /^15세이상(관람가)?$/.test(compactAge) ? "15"
      : /^(19세이상(관람가)?|18세이상(관람가)?|청소년관람불가)$/.test(compactAge) ? "19" : "unknown";
  const label = grade === "all" ? "전체 관람가" : grade === "19" ? "청소년 관람불가"
    : grade !== "unknown" ? `${grade}세 이상 관람가` : age || (loading ? "등급 확인 중" : "등급 미확인");
  return <span className={styles.ageBadge} data-grade={grade} title="제공처의 한국 관람등급">
    {grade !== "unknown" ? <span className={styles.ageIcon} aria-hidden="true">{grade === "all" ? "ALL" : grade}</span> : null}
    {label}
  </span>;
}

function Rows({ entries, firstRank = 1, scale = "10", voteUnit = "표", headingLevel = 3, resolvedAges }: Omit<ListProps, "ages"> & { resolvedAges?: Map<string, string | null> }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return <ol className={styles.list} start={firstRank}>
    {entries.map((item, index) => {
      const rank = firstRank + index;
      const movie = item.movie;
      const age = resolvedAges?.get(movie.id) ?? movie.age;
      return <li key={movie.id}>
        <Link href={movieHref(movie.id)} className={styles.row} data-top={rank <= 3 ? "true" : undefined}>
          <span className={styles.rank} aria-label={`${rank}위`}>{String(rank).padStart(2, "0")}</span>
          <RankingPoster src={movie.image} />
          <div className={styles.info}>
            <Heading className={styles.title}>{movie.title}</Heading>
            <p className={styles.metadata}>{movie.year ? `${movie.year}년` : "연도 미상"}{movie.country && movie.country !== "국가 미확인" ? ` · ${movie.country}` : ""}</p>
            {movie.genres.length ? <p className={styles.genres}>{movie.genres.join(" · ")}</p> : null}
            <AgeBadge age={age} loading={!resolvedAges && movie.source === "tmdb"} />
          </div>
          <div className={styles.score}>
            <span className={styles.scoreLabel}>보정 점수</span>
            <span className={styles.scoreValue}><strong>{item.score.toFixed(2)}</strong><span> / {scale}</span></span>
            <span className={styles.votes}>{item.voteCount.toLocaleString("ko-KR")}{voteUnit}</span>
          </div>
        </Link>
      </li>;
    })}
  </ol>;
}

async function ResolvedRows({ ages, ...props }: ListProps) {
  return <Rows {...props} resolvedAges={await ages} />;
}

export function RankingMovieList(props: ListProps) {
  // Posters, titles, links and scores appear immediately. Certification lookup
  // streams separately so optional metadata cannot hold up the usable list.
  return <Suspense fallback={<Rows {...props} />}><ResolvedRows {...props} /></Suspense>;
}
