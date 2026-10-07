"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./ranking-movie-list.module.css";

export function RankingPoster({ src }: { src: string | null }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const available = Boolean(src && src !== failedSource);
  const thumbnail = src?.startsWith("https://image.tmdb.org/t/p/w500/")
    ? src.replace("/t/p/w500/", "/t/p/w185/") : src;
  return <span className={styles.poster} aria-hidden="true">
    {available ? <Image src={thumbnail!} alt="" width={88} height={132} unoptimized loading="lazy"
      className={styles.posterImage} onError={() => setFailedSource(src)} /> : <span className={styles.posterFallback}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4" />
      </svg>
      <span>포스터<br />준비 중</span>
    </span>}
  </span>;
}
