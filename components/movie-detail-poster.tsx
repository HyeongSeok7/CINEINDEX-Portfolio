"use client";

import { useState } from "react";
import Image from "next/image";
import { Film } from "lucide-react";
import styles from "./movie-detail-poster.module.css";

export function MovieDetailPoster({ src, title, pending = false, showSource = false }: {
  src: string | null; title: string; pending?: boolean; showSource?: boolean;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const available = Boolean(src && src !== failedSource);
  return <figure className={styles.poster}>
    <div className={styles.frame}>
      {available ? <Image src={src!} alt={`${title} 포스터`} width={500} height={750}
        unoptimized loading="eager" className={styles.image} onError={() => setFailedSource(src)} />
        : <div className={styles.fallback} role="status">
          <Film size={36} strokeWidth={1.2} aria-hidden="true" />
          <strong>{pending ? "포스터 확인 중" : "포스터 준비 중"}</strong>
          <span>{pending ? "영화 정보를 먼저 살펴보세요." : "확인 가능한 이미지가 없습니다."}</span>
        </div>}
    </div>
    {available && showSource ? <figcaption className={styles.source}>포스터 제공: TMDB</figcaption> : null}
  </figure>;
}
