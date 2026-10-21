"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { rankingGenres } from "@/lib/ranking-genres";
import { TASTE_MAX_SELECTIONS } from "@/lib/taste";
import styles from "./taste-settings.module.css";

export type TasteMovie = { id: string; title: string; year: number; image: string | null };
export function TasteSettingsForm({ initialGenres, initialMovies, configured }: {
  initialGenres: string[]; initialMovies: TasteMovie[]; configured: boolean;
}) {
  const router = useRouter();
  const [genres, setGenres] = useState(initialGenres);
  const [movies, setMovies] = useState(initialMovies);
  const [results, setResults] = useState<TasteMovie[]>([]);
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(initialMovies.length > 0);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const searchSequence = useRef(0);
  async function search() {
    const sequence = ++searchSequence.current;
    setSearching(true); setNotice("");
    try {
      const response = await fetch("/api/taste/movies?q=" + encodeURIComponent(query.trim()));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "영화를 검색하지 못했습니다.");
      if (sequence !== searchSequence.current) return;
      setResults(data.movies); setNotice(data.notice || (data.movies.length ? "" : "검색 결과가 없습니다."));
    } catch (cause) { if (sequence === searchSequence.current) setNotice(cause instanceof Error ? cause.message : "영화를 검색하지 못했습니다."); }
    finally { if (sequence === searchSequence.current) setSearching(false); }
  }
  async function save(action: "save" | "skip" | "reset") {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/taste", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, genres, seedMovieIds: movies.map(movie => movie.id) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "저장하지 못했습니다.");
      router.push("/me"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "저장하지 못했습니다."); setSaving(false); }
  }
  return <form className={styles.form} onSubmit={event => { event.preventDefault(); void save("save"); }}>
    <fieldset disabled={saving}>
      <legend>좋아하는 장르 <small>{genres.length} / {TASTE_MAX_SELECTIONS}</small></legend>
      <p>지금 끌리는 장르를 골라 주세요. 나중에 언제든 바꿀 수 있습니다.</p>
      <div className={styles.chips}>{rankingGenres.map(genre => <label key={genre.id} className={genres.includes(genre.name) ? styles.selected : ""}>
        <input type="checkbox" value={genre.name} checked={genres.includes(genre.name)} disabled={!genres.includes(genre.name) && genres.length >= TASTE_MAX_SELECTIONS}
          onChange={event => setGenres(current => event.target.checked ? [...current, genre.name] : current.filter(name => name !== genre.name))} />{genre.name}
      </label>)}</div>
    </fieldset>
    <div className={styles.movies}>
      <button type="button" className="outline-button" aria-expanded={showSearch} aria-controls="taste-movie-picker" onClick={() => { setShowSearch(!showSearch); if (!showSearch && !results.length) void search(); }}>좋아하는 영화도 고르기 <small>선택 · 최대 5편</small></button>
      {movies.length ? <div className={styles.selectedMovies}>{movies.map(movie => <button type="button" disabled={saving} key={movie.id} onClick={() => setMovies(current => current.filter(item => item.id !== movie.id))} aria-label={`${movie.title} 선택 해제`}>{movie.title}<span aria-hidden="true">×</span></button>)}</div> : null}
      {showSearch ? <div id="taste-movie-picker" className={styles.picker}>
        <label htmlFor="taste-query">영화 제목</label>
        <div className={styles.search}><input id="taste-query" value={query} maxLength={100} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void search(); } }} placeholder="좋아하는 영화를 검색해 보세요" /><button className="solid-button" type="button" disabled={searching} onClick={() => void search()}>{searching ? "검색 중…" : "검색"}</button></div>
        {notice ? <p role="status">{notice}</p> : null}
        <div className={styles.results}>{results.map(movie => { const active = movies.some(item => item.id === movie.id); return <button type="button" key={movie.id} className={active ? styles.activeMovie : ""} aria-pressed={active} disabled={saving || (!active && movies.length >= TASTE_MAX_SELECTIONS)} onClick={() => setMovies(current => active ? current.filter(item => item.id !== movie.id) : [...current, movie])}>
          <strong>{movie.title}</strong><span>{movie.year || "연도 미상"} · {active ? "선택됨" : "선택"}</span>
        </button>; })}</div>
      </div> : null}
    </div>
    <p className={styles.help}>선택한 영화는 추천에만 사용합니다. 평점·보고 싶은 영화·시청 기록은 자동으로 등록하지 않습니다.</p>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    <div className={styles.actions}><button className="solid-button" disabled={saving || (!genres.length && !movies.length)}>{saving ? "저장 중…" : "이 취향으로 추천받기"}</button>
      <button type="button" className="outline-button" disabled={saving} onClick={() => void save(configured ? "reset" : "skip")}>{configured ? "설정한 취향 초기화" : "지금은 건너뛰기"}</button>
    </div>
    {configured ? <p className={styles.help}>초기화하면 직접 설정한 취향만 비워집니다. 기존 저장·평가 기록을 바탕으로 한 추천은 유지됩니다.</p> : null}
  </form>;
}
