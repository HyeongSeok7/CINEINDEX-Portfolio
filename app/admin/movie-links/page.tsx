import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { UnlinkMovieForm, VerifyMovieLinkForm } from "@/components/verify-movie-link-form";
import { requireUser } from "@/app/auth-user";
import { isAdmin, listMovieLinkAudit, listVerifiedMovieLinks, verifiedMovieLink } from "@/lib/data";
import { getMovie } from "@/lib/providers";
import type { Movie } from "@/lib/catalog";
import styles from "./movie-links.module.css";

export const dynamic = "force-dynamic";

function MovieComparison({ heading, movie, href }: { heading: string; movie: Movie; href: string }) {
  return <div className="method-panel">
    <h2>{heading}</h2>
    <p><strong>{movie.title}</strong>{movie.originalTitle !== movie.title ? ` · ${movie.originalTitle}` : ""}</p>
    <p>{movie.year ? `${movie.year}년` : "연도 미상"} · {movie.country} · {movie.genres.join(" · ") || "장르 미확인"}</p>
    <Link href={href} className="outline-button" target="_blank" rel="noopener noreferrer">상세 페이지 열기 ↗</Link>
  </div>;
}

export default async function MovieLinksAdminPage({ searchParams }: {
  searchParams: Promise<{ kobisCode?: string; tmdbNumber?: string }>;
}) {
  const user = await requireUser("/admin/movie-links");
  let admin = false;
  let authError = false;
  try { admin = await isAdmin(user.userId, user.email); }
  catch (error) { console.error("movie-link-admin-auth", error); authError = true; }
  const query = await searchParams;
  const kobisCode = typeof query.kobisCode === "string" ? query.kobisCode.trim() : "";
  const tmdbNumber = typeof query.tmdbNumber === "string" ? query.tmdbNumber.trim() : "";
  const validKobis = /^\d{8}$/.test(kobisCode);
  const validTmdb = /^[1-9]\d*$/.test(tmdbNumber);
  const kobisId = `kobis-${kobisCode}`;
  const tmdbId = `tmdb-${tmdbNumber}`;
  let kobis: Movie | null = null;
  let tmdb: Movie | null = null;
  let existing: Awaited<ReturnType<typeof verifiedMovieLink>> = null;
  let links: Awaited<ReturnType<typeof listVerifiedMovieLinks>> = [];
  let audit: Awaited<ReturnType<typeof listMovieLinkAudit>> = [];
  let dataError = false;
  if (admin) {
    try {
      const [saved, actions, first, second, mapping] = await Promise.all([
        listVerifiedMovieLinks(),
        listMovieLinkAudit(),
        validKobis && validTmdb ? getMovie(kobisId) : Promise.resolve(null),
        validKobis && validTmdb ? getMovie(tmdbId) : Promise.resolve(null),
        validKobis && validTmdb ? verifiedMovieLink(kobisId) : Promise.resolve(null),
      ]);
      links = saved; audit = actions; kobis = first; tmdb = second; existing = mapping;
    } catch (error) {
      console.error("movie-link-admin", error);
      dataError = true;
    }
  }
  return <main className="site-shell"><SiteHeader active="admin" /><div className="content-wrap inner-content">
    <Link href="/admin" className="back-link">← 관리자 화면으로</Link>
    <div className="page-heading"><p className="section-kicker">VERIFIED FILM IDENTITY</p><h1>작품 연결 관리</h1>
      <p>KOBIS와 TMDB의 같은 작품을 확인한 뒤에만 연결합니다. 동명이작은 연결하지 마세요.</p></div>
    {authError ? <div className="inline-alert" role="alert">관리자 권한을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.</div>
    : !admin ? <div className="empty-panel"><h2>관리자 권한이 없습니다</h2></div> : <>
      {dataError ? <div className="inline-alert" role="alert">연결 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div> : null}
      <form action="/admin/movie-links" method="get" className="method-panel">
        <h2>두 작품 정보 비교</h2>
        <p>KOBIS 영화 주소의 8자리 코드와 TMDB 영화 주소의 숫자 ID를 입력하세요.</p>
        <div className={styles.lookupFields}>
          <label>KOBIS 코드 <input name="kobisCode" type="text" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} defaultValue={kobisCode} required /></label>
          <label>TMDB ID <input name="tmdbNumber" type="text" inputMode="numeric" pattern="[1-9][0-9]*" defaultValue={tmdbNumber} required /></label>
          <button type="submit" className="outline-button">정보 비교</button>
        </div>
      </form>
      {kobisCode || tmdbNumber ? !validKobis || !validTmdb
        ? <div className="inline-alert" role="alert">KOBIS 코드는 8자리, TMDB ID는 양의 정수로 입력해 주세요.</div>
        : <>{kobis && tmdb ? <div className={styles.comparison} aria-label="연결할 두 제공처의 작품 정보">
            <MovieComparison heading={`KOBIS · ${kobisCode}`} movie={kobis} href={`/box-office/movie/${kobisCode}`} />
            <MovieComparison heading={`TMDB · ${tmdbNumber}`} movie={tmdb} href={`/movie/${tmdbId}`} />
          </div> : <div className="inline-alert" role="alert">두 제공처의 정보를 모두 확인할 수 있을 때 새로 연결할 수 있습니다.</div>}
          {existing ? <><div className="inline-info" role="status">KOBIS 영화가 이미 TMDB {existing.tmdbId.slice(5)}번과 연결되어 있습니다.</div>
              <UnlinkMovieForm kobisId={existing.kobisId} tmdbId={existing.tmdbId} /></>
            : kobis && tmdb ? <VerifyMovieLinkForm kobisId={kobisId} tmdbId={tmdbId} /> : null}</> : null}
      <section><div className="section-head"><div><p className="section-kicker">AUDIT</p><h2>검증된 작품 연결</h2></div></div>
        {links.length ? <div className={styles.linkList}>{links.map(link => <div key={link.kobisId}>
          <Link href={`/box-office/movie/${link.kobisId.slice(6)}`}>{link.kobisId} ↔ {link.tmdbId}</Link>
          <small>검증일 {new Date(link.verifiedAt * 1000).toLocaleDateString("ko-KR")} · {link.evidence}</small>
        </div>)}</div> : <div className="empty-panel"><p>아직 검증된 연결이 없습니다.</p></div>}
      </section>
      <section><div className="section-head"><div><p className="section-kicker">HISTORY</p><h2>연결·해제 기록</h2></div></div>
        {audit.length ? <div className={styles.linkList}>{audit.map(entry => <div key={entry.id}>
          <strong>{entry.action === "link" ? "연결" : "해제"} · {entry.kobisId} ↔ {entry.tmdbId}</strong>
          <small>{new Date(entry.createdAt * 1000).toLocaleDateString("ko-KR")} · {entry.reason}</small>
        </div>)}</div> : <div className="empty-panel"><p>아직 연결 변경 기록이 없습니다.</p></div>}
      </section>
    </>}
  </div></main>;
}
