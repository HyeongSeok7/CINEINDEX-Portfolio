import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { demoMovies, type Movie } from "@/lib/catalog";
import { cachedMovies, reviewStats } from "@/lib/data";
import { rankExternalMovies, rankMovies } from "@/lib/ranking";
import { getMovie, getMultiYearRankingCandidates, searchCatalog } from "@/lib/providers";
import { movieHref } from "@/lib/movie-links";
import styles from "./rankings.module.css";

export const dynamic = "force-dynamic";

export default async function RankingsPage() {
  const [result, multiYearResult] = await Promise.all([searchCatalog({}), getMultiYearRankingCandidates()]);
  const tmdbMovies = result.source === "tmdb" ? result.movies : [];
  const external = rankExternalMovies(tmdbMovies);
  const multiYear = rankExternalMovies(multiYearResult.movies);
  const multiYearYears = multiYearResult.movies.map(movie => movie.year);
  const multiYearSpan = multiYearYears.length
    ? `${Math.min(...multiYearYears)}~${Math.max(...multiYearYears)}년 작품`
    : "여러 해의 작품";
  const usingCachedMovies = result.source === "tmdb" && Boolean(result.error);

  let ranked: ReturnType<typeof rankMovies> = [];
  let reviewError = false;
  let hasRatings = false;
  try {
    const [stats, cached] = await Promise.all([reviewStats(), cachedMovies()]);
    hasRatings = stats.size > 0;
    const cache = new Map(cached.map(movie => [movie.id, movie]));
    const candidateIds = [...stats.values()]
      .sort((a, b) => b.score - a.score || b.count - a.count)
      .slice(0, 20)
      .map(stat => stat.movieId);
    const movies = (await Promise.all(candidateIds.map(id => cache.get(id) ?? getMovie(id))))
      .filter((movie): movie is Movie => Boolean(movie));
    ranked = rankMovies(movies, stats).slice(0, 10);
  } catch (error) {
    console.error("rankings", error);
    reviewError = true;
  }

  return <main className="site-shell"><SiteHeader active="rankings"/><div className="content-wrap inner-content">
    <div className="page-heading">
      <p className="section-kicker">MOVIE RANKINGS</p>
      <h1>영화 순위</h1>
      <p>지금 인기 있는 영화, 여러 해의 높은 평가 영화, 이 사이트 이용자 평가를 각각 살펴보세요.</p>
    </div>

    <nav className={`compact-links ${styles.rankingNav}`} aria-label="순위 종류 바로가기">
      <a href="#tmdb-ranking">TMDB 평가 순위 <span>10점 만점 · {result.source === "demo" ? "연결 후 표시" : usingCachedMovies ? "보관된 영화에서 선정" : "인기 영화에서 선정"}</span></a>
      <a href="#multi-year-ranking">역대 영화 추천 <span>{multiYearSpan} · TMDB 평가</span></a>
      <a href="#community-ranking">사이트 이용자 순위 <span>5점 만점 · 이곳에 남긴 평가</span></a>
    </nav>
    <div className="source-bar">
      <strong>관객수 기준 순위</strong>
      <Link href="/box-office" className="section-link">KOBIS 일별 박스오피스 보기 →</Link>
    </div>

    <section aria-labelledby="tmdb-ranking">
      <div className="section-head"><div><p className="section-kicker">TMDB RATING</p><h2 id="tmdb-ranking">TMDB 평가 순위</h2></div></div>
      <p className="section-desc">{result.source === "demo"
        ? "TMDB 영화 정보가 연결되면 평가가 충분한 인기 영화에서 최대 10편을 보여드립니다."
        : usingCachedMovies
          ? "최근 보관한 TMDB 영화 " + tmdbMovies.length + "편 중 20표 이상 받은 작품을 보정 점수로 정렬해 최대 10편을 보여드립니다. 현재 인기순이나 전체 영화 순위는 아닙니다."
          : "조회 시점의 TMDB 인기 영화 " + tmdbMovies.length + "편 중 20표 이상 받은 작품을 보정 점수로 정렬해 최대 10편을 보여드립니다. 전체 영화 순위는 아닙니다."}</p>
      {usingCachedMovies ? <div className="inline-info" role="status">TMDB의 최신 목록을 불러오지 못해 보관된 영화 정보로 계산했습니다.</div> : null}
      {external.length ? <div className="rank-list">{external.map((item, index) => <Link href={"/movie/" + item.movie.id} className="rank-row" key={item.movie.id}>
        <span className="rank-number">{String(index + 1).padStart(2, "0")}</span>
        <div><h2>{item.movie.title}</h2><p>{item.movie.year || "연도 미상"}{item.movie.country !== "국가 미확인" ? " · " + item.movie.country : ""}{item.movie.genres.length ? " · " + item.movie.genres.join(" · ") : ""}</p></div>
        <div className="rank-score"><strong>{item.score.toFixed(2)}</strong><span>보정 점수 / 10 · {item.votes.toLocaleString("ko-KR")}표</span></div>
      </Link>)}</div> : <div className="empty-panel" role="status"><h2>TMDB 평가 순위를 표시할 수 없습니다</h2><p>{result.source === "demo" ? "TMDB 영화 정보가 제공되면 이곳에 평가 순위가 나타납니다." : usingCachedMovies ? "보관된 목록에는 20표 이상 평가된 영화가 없습니다." : "현재 인기 영화 목록에는 20표 이상 평가된 영화가 없습니다."}</p><Link href="/search" className="outline-button">영화 둘러보기</Link></div>}
      <div className="method-panel"><h2>이 점수는 어떻게 계산하나요?</h2><p>TMDB 평점은 10점 만점입니다. 투표가 적은 영화가 과도하게 상위에 오르지 않도록 기준 점수 6.5점과 200표의 가중치를 적용합니다. 위 숫자는 TMDB 원평점이 아니라 이 사이트에서 계산한 보정 점수입니다.</p></div>
    </section>

    <section aria-labelledby="multi-year-ranking">
      <div className="section-head"><div><p className="section-kicker">ALL-TIME PICKS</p><h2 id="multi-year-ranking">역대 영화 추천 Top 10</h2></div></div>
      <p className="section-desc">개봉 연도 제한 없이 여러 시대의 영화를 같은 기준으로 비교합니다. {multiYearResult.candidateCount ? `TMDB 평점 상위 목록의 ${multiYearResult.pagesFetched}개 페이지에서 가져온 ${multiYearResult.candidateCount}편을 후보로 ` : "TMDB 평점 상위 목록을 후보로 "}평점과 투표 수를 보정해 최대 10편을 보여드립니다.</p>
      {multiYearResult.error ? <div className="inline-info" role="status">{multiYearResult.error}</div> : null}
      {multiYear.length ? <div className="rank-list">{multiYear.map((item, index) => <Link href={movieHref(item.movie.id)} className="rank-row" key={item.movie.id}>
        <span className="rank-number">{String(index + 1).padStart(2, "0")}</span>
        <div><h2>{item.movie.title}</h2><p>{item.movie.year || "연도 미상"}{item.movie.country !== "국가 미확인" ? " · " + item.movie.country : ""}{item.movie.genres.length ? " · " + item.movie.genres.join(" · ") : ""}</p></div>
        <div className="rank-score"><strong>{item.score.toFixed(2)}</strong><span>보정 점수 / 10 · {item.votes.toLocaleString("ko-KR")}표</span></div>
      </Link>)}</div> : <div className="empty-panel" role="status"><h2>역대 추천 순위를 표시할 수 없습니다</h2><p>TMDB의 평점 상위 영화 정보를 불러올 수 있을 때 순위를 보여드립니다.</p><Link href="/search" className="outline-button">영화 둘러보기</Link></div>}
      <div className="method-panel"><h2>이 순위는 어떻게 고르나요?</h2><p>TMDB의 평점 상위 목록에서 개봉 연도 제한 없이 후보를 가져온 뒤, 평점과 투표 수에 기존 보정 점수(기준 6.5점·200표)를 적용합니다. TMDB 목록은 200표 이상 받은 영화 중 다큐멘터리와 TV 영화를 제외합니다.</p><p>조회한 후보를 비교한 추천 순위이며, TMDB의 모든 영화를 전수 계산한 결과는 아닙니다. 이 사이트 평점과 박스오피스 관객수는 합산하지 않습니다.</p></div>
    </section>

    <section aria-labelledby="community-ranking">
      <div className="section-head"><div><p className="section-kicker">COMMUNITY RANKING</p><h2 id="community-ranking">사이트 이용자 순위</h2></div></div>
      <p className="section-desc">이 사이트에 남긴 평점을 표본 수에 따라 보정해 최대 10편을 보여드립니다. TMDB 평점과 박스오피스 관객수는 합산하지 않습니다.</p>
      {reviewError ? <div className="inline-alert" role="alert">평점 데이터를 불러올 수 없습니다. 잠시 후 다시 시도해 주세요.</div> : ranked.length ? <div className="rank-list">{ranked.map((item, index) => <Link href={movieHref(item.movie.id)} className="rank-row" key={item.movie.id}>
        <span className="rank-number">{String(index + 1).padStart(2, "0")}</span>
        <div><h2>{item.movie.title}</h2><p>{item.movie.year || "연도 미상"}{item.movie.country !== "국가 미확인" ? " · " + item.movie.country : ""}{item.movie.genres.length ? " · " + item.movie.genres.join(" · ") : ""}</p></div>
        <div className="rank-score"><strong>{item.stats!.score.toFixed(2)}</strong><span>보정 점수 / 5 · {item.stats!.count}명 평가</span></div>
      </Link>)}</div> : <div className="empty-panel" role="status"><h2>{hasRatings ? "평가한 영화 정보를 불러올 수 없습니다" : "아직 이용자 순위가 없습니다"}</h2><p>{hasRatings ? "영화 정보를 다시 불러올 수 있을 때 등록된 평점으로 순위를 표시합니다." : "첫 평점이 등록되면 이곳에 순위가 나타납니다."}</p><Link href="/search" className="solid-button">영화 찾아보기</Link></div>}
      <div className="method-panel"><h2>이 점수는 어떻게 계산하나요?</h2><p>사이트 평점은 5점 만점입니다. 한 명의 높은 점수가 과대평가되지 않도록 기준 점수 3.5점과 5명분의 가중치를 둡니다. 평가가 늘수록 실제 평균이 더 크게 반영됩니다.</p><p>이 사이트에서 평가가 등록되고 영화 정보를 불러올 수 있는 작품만 표시합니다.</p></div>
    </section>

    <div className="section-head"><div><p className="section-kicker">EXPLORE</p><h2>평가할 영화 찾기</h2></div><Link className="section-link" href="/search">전체 보기 →</Link></div>
    <div className="compact-links">{(result.movies.length ? result.movies : demoMovies).slice(0, 6).map(movie => <Link key={movie.id} href={"/movie/" + movie.id}>{movie.title}<span>{movie.year || "연도 미상"}</span></Link>)}</div>
  </div></main>;
}
