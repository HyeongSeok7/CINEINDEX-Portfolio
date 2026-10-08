import { ArrowUpRight } from "lucide-react";
import { naverMovieSearchHref } from "@/lib/external-movie-links";
import styles from "./naver-movie-search-button.module.css";

export function NaverMovieSearchButton({ title, year }: { title: string; year?: string | number }) {
  return <a className={`outline-button ${styles.button}`} href={naverMovieSearchHref(title, year)}
    target="_blank" rel="noopener noreferrer" aria-label="네이버로 검색하기 (새 창)">
    <span className={styles.mark} aria-hidden="true">N</span>
    네이버로 검색하기 <ArrowUpRight size={15} aria-hidden="true" />
  </a>;
}
