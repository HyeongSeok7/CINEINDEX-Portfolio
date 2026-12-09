"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Movie } from "@/lib/catalog";

export type FeaturedMovie = Movie & { image: string };

export function HomeHero({ movies, label }: { movies: FeaturedMovie[]; label: string }) {
  const [index, setIndex] = useState(0);
  const currentIndex = Math.min(index, movies.length - 1);
  const slide = movies[currentIndex];
  const hasSlides = movies.length > 1;

  if (!slide) {
    return (
      <div className="intro-visual">
        <div className="visual-gradient" />
        <div className="visual-label">
          <span>THE CINEMA EDITION</span>
          <strong>영화의 다음 장면을<br />찾는 시간</strong>
        </div>
      </div>
    );
  }

  return (
    <div className="intro-visual" aria-label="영화 미리보기 슬라이드">
      <img className="visual-poster" src={slide.image} alt="" fetchPriority={currentIndex === 0 ? "high" : "auto"} key={slide.id} />
      <div className="visual-gradient" />
      <div className="visual-label" aria-live="polite" aria-atomic="true">
        <span>{label} · {slide.year || "연도 미상"}</span>
        <strong>{slide.title}</strong>
        <p>{slide.genres.slice(0, 2).join(" · ")}{slide.country && slide.country !== "국가 미확인" ? ` · ${slide.country}` : ""}</p>
        <Link href={`/movie/${slide.id}`} className="visual-detail-link">
          영화 소개 보기 <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {hasSlides && (
        <div className="visual-controls" aria-label="영화 미리보기 탐색">
          <span className="visual-index" aria-label={`${currentIndex + 1}번째, 전체 ${movies.length}편`}>
            {String(currentIndex + 1).padStart(2, "0")} / {String(movies.length).padStart(2, "0")}
          </span>
          <button type="button" onClick={() => setIndex((currentIndex - 1 + movies.length) % movies.length)} aria-label="이전 영화">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setIndex((currentIndex + 1) % movies.length)} aria-label="다음 영화">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
