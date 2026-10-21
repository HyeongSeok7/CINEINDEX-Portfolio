import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { findTonightMovies, getKoreanWatchServices } from "@/lib/providers";
import { rankingGenres } from "@/lib/ranking-genres";
import { parseTonightFilters, tonightAccess, tonightHref, tonightPeriods } from "@/lib/tonight";
import styles from "./tonight.module.css";

export const dynamic = "force-dynamic";
export default async function TonightPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const parsed = parseTonightFilters(query);
  const { filters } = parsed;
  const { services, unavailable } = await getKoreanWatchServices();
  const submitted = query.find === "1";
  const providerError = filters.provider && !services.some(service => service.id === filters.provider) ?
    (unavailable ? "선택한 시청처를 확인할 수 없습니다. 잠시 후 다시 조회해 주세요." : "한국 시청처 목록에서 해당 서비스를 확인할 수 없습니다. 다시 선택해 주세요.") : null;
  const error = parsed.error || providerError;
  const result = submitted && !error ? await findTonightMovies(filters) : null;
  const provider = services.find(service => service.id === filters.provider);
  return <main className="site-shell"><SiteHeader active="search" /><div className="content-wrap inner-content">
    <Link className="back-link" href="/search">← 영화 찾기로</Link>
    <div className="page-heading"><p className="section-kicker">MAKE IT A MOVIE NIGHT</p><h1>오늘 볼 영화 고르기</h1><p>볼 수 있는 곳과 여유 시간에 맞춰 골라 보세요. 로그인 없이 이용할 수 있습니다.</p></div>
    <form action="/tonight#tonight-results" className={styles.filters}>
      <input type="hidden" name="find" value="1" />
      {unavailable && filters.provider ? <input type="hidden" name="provider" value={filters.provider} /> : null}
      <div><label htmlFor="tonight-genre">장르</label><select id="tonight-genre" name="genre" defaultValue={filters.genre}><option value="">전체 장르</option>{rankingGenres.map(genre => <option value={genre.id} key={genre.id}>{genre.name}</option>)}</select></div>
      <div><label htmlFor="tonight-provider">시청처</label><select id="tonight-provider" name="provider" defaultValue={filters.provider} disabled={unavailable}><option value="">전체 시청처</option>{services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select></div>
      <div><label htmlFor="tonight-runtime">상영시간</label><select id="tonight-runtime" name="maxRuntime" defaultValue={filters.maxRuntime}><option value="">시간 제한 없음</option>{[90,120,150,180].map(minutes => <option value={minutes} key={minutes}>{minutes}분 이하</option>)}</select></div>
      <div><label htmlFor="tonight-period">개봉 연도</label><select id="tonight-period" name="period" defaultValue={filters.period}>{tonightPeriods.map(period => <option value={period.value} key={period.value}>{period.label}</option>)}</select></div>
      <div><label htmlFor="tonight-access">이용 방식</label><select id="tonight-access" name="access" defaultValue={filters.access}>{tonightAccess.map(access => <option value={access.value} key={access.value}>{access.label}</option>)}</select></div>
      <button className="solid-button">조건에 맞는 영화 찾기</button>
    </form>
    {unavailable ? <p className={styles.note}>시청처 목록을 잠시 불러올 수 없습니다. 다른 조건으로는 검색할 수 있습니다.</p> : null}
    <section id="tonight-results" className={styles.results} aria-labelledby="tonight-title">
      <div className="section-head"><div><p className="section-kicker">YOUR PICKS</p><h2 id="tonight-title">{submitted ? "이 조건에 맞는 영화" : "지금 보고 싶은 영화는?"}</h2></div>{submitted ? <Link href="/tonight" className="section-link">조건 초기화</Link> : null}</div>
      {error || result?.error ? <div className="empty-panel" role="status"><p>{error || result?.error}</p><Link className="outline-button" href={tonightHref(filters)}>다시 조회</Link></div> : !submitted ? <div className="empty-panel"><p>장르·시청처·상영시간 중 원하는 조건만 골라 주세요.</p><p>예: 구독 중인 서비스에서 볼 수 있는 120분 이하 스릴러</p></div> : result?.movies.length ? <>
        <p className={styles.note}>{[provider?.name, filters.maxRuntime ? `${filters.maxRuntime}분 이하` : "", rankingGenres.find(genre => String(genre.id) === filters.genre)?.name, tonightAccess.find(access => access.value && access.value === filters.access)?.label].filter(Boolean).join(" · ") || "전체 조건"} · TMDB 인기순 · 이 페이지 {result.movies.length}편</p>
        <div className="film-grid">{result.movies.map((movie, index) => <MovieCard key={movie.id} movie={movie} index={(result.page - 1) * 20 + index} />)}</div>
        {result.totalPages > 1 ? <nav className={styles.pagination} aria-label="오늘 볼 영화 페이지">{result.page > 1 ? <Link prefetch={false} href={tonightHref(filters, result.page - 1)}>← 이전</Link> : <span aria-disabled="true">이전</span>}<span>{result.page} / {result.totalPages}</span>{result.page < result.totalPages ? <Link prefetch={false} href={tonightHref(filters, result.page + 1)}>다음 →</Link> : <span aria-disabled="true">다음</span>}</nav> : null}
      </> : <div className="empty-panel"><p>현재 조건으로 확인되는 영화가 없습니다. 시간 제한이나 시청처 조건을 조금 넓혀 보세요.</p></div>}
      <p className={styles.note}>한국 시청처와 상영시간 조건은 TMDB 검색에 적용합니다. 20표 이상 평가받은 개봉 영화를 대상으로 하며, 시청처 선택만으로 구독 포함이 보장되지는 않으므로 이용 방식도 함께 골라 주세요.</p>
      <p className={styles.note}>시청처 정보: <a href="https://www.justwatch.com/kr" target="_blank" rel="noopener noreferrer">JustWatch</a> · TMDB. 실제 제공 여부와 가격은 영화 상세의 시청처 안내와 해당 서비스에서 확인해 주세요.</p>
    </section>
  </div></main>;
}
