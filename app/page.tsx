import { Suspense } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, Sparkles, Ticket, Heart, ArrowUpRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { HomeHero, type FeaturedMovie } from "@/components/home-hero";
import { searchCatalog } from "@/lib/providers";

export const dynamic = "force-dynamic";

type HomeCatalog = ReturnType<typeof searchCatalog>;

export default function Home() {
  const catalog = searchCatalog({});
  return (
    <main className="site-shell">
      <SiteHeader active="home"/>

      <div className="content-wrap">
        <section className="intro-grid" aria-label="영화 탐색">
          <div className="intro-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> YOUR NEXT MOVIE</div>
            <h1>오늘 볼 영화,<br /><em>근거 있게</em> 고르세요.</h1>
            <p>제목으로 바로 찾거나, 장르와 순위를 둘러보세요. 마음에 드는 영화는 저장하고 평가할 수 있습니다.</p>
            <label className="hero-search-label" htmlFor="home-movie-search">영화 제목으로 찾기</label>
            <form action="/search" className="hero-search">
              <Search size={20} aria-hidden="true" />
              <Input id="home-movie-search" name="q" type="search" maxLength={100} placeholder="영화 제목을 검색해 보세요" />
              <button type="submit">검색</button>
            </form>
            <Link href="/search?advanced=1" className="hero-filter-link"><SlidersHorizontal size={19} aria-hidden="true" /><span><strong>조건으로 영화 찾기</strong><small>시청처 · 상영시간 · 장르 · 개봉 시기</small></span><ArrowUpRight size={19} aria-hidden="true" /></Link>
            <div className="quick-tags"><span>바로 둘러보기</span><a href="/search?genre=드라마">드라마</a><a href="/search?genre=스릴러">스릴러</a><a href="/search?country=한국">한국 영화</a></div>
            <p className="first-visit-note">검색과 순위는 로그인 없이 볼 수 있어요. 찜과 평점은 로그인 후 이용할 수 있습니다.</p>
          </div>
          <Suspense fallback={<div className="intro-visual home-loading" aria-hidden="true" />}>
            <FeaturedCatalog catalog={catalog} />
          </Suspense>
        </section>

        <section className="start-section" aria-labelledby="start-title">
          <div className="section-head"><div><p className="section-kicker">START HERE</p><h2 id="start-title">무엇부터 볼까요?</h2></div></div>
          <div className="feature-grid">
            <Link className="feature-box" href="/rankings"><span className="feature-icon"><Sparkles size={20} aria-hidden="true"/></span><div><span className="feature-eyebrow">평점으로 고르기</span><h3>추천 순위 보기</h3><p>TMDB 평점과 사이트 이용자 평가를 구분해서 살펴보세요.</p></div><ArrowUpRight size={19} aria-hidden="true"/></Link>
            <Link className="feature-box" href="/box-office"><span className="feature-icon"><Ticket size={20} aria-hidden="true"/></span><div><span className="feature-eyebrow">극장 관객 순위</span><h3>박스오피스 Top 10</h3><p>선택한 날짜에 관객이 많이 찾은 영화를 확인하세요.</p></div><ArrowUpRight size={19} aria-hidden="true"/></Link>
            <Link className="feature-box" href="/me"><span className="feature-icon"><Heart size={20} aria-hidden="true"/></span><div><span className="feature-eyebrow">내 기록으로 고르기</span><h3>내 취향 만들기</h3><p>로그인 후 찜과 평점을 남기면 취향에 맞는 영화를 찾을 수 있어요.</p></div><ArrowUpRight size={19} aria-hidden="true"/></Link>
          </div>
        </section>

        <section aria-labelledby="home-catalog-title">
          <div className="section-head"><div><p className="section-kicker">EXPLORE THE CATALOG</p><h2 id="home-catalog-title">영화 둘러보기</h2></div><Link href="/search" className="section-link">영화 더 보기 <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
          <Suspense fallback={<CatalogPlaceholder />}>
            <CatalogPreview catalog={catalog} />
          </Suspense>
        </section>
      </div>
    </main>
  );
}


async function FeaturedCatalog({ catalog }: { catalog: HomeCatalog }) {
  const result = await catalog;
  const label = result.source === "demo" ? "시연 영화" : result.error ? "저장된 영화" : "TMDB 인기 영화";
  const movies = result.movies.filter((movie): movie is FeaturedMovie => Boolean(movie.image)).slice(0, 4);
  return <HomeHero movies={movies} label={label} />;
}

function CatalogPlaceholder() {
  return <>
    <p className="catalog-description" role="status">영화 목록을 불러오는 중입니다.</p>
    <div className="film-grid" aria-hidden="true">
      {[0, 1, 2, 3].map(index => <div className="film-art home-loading" key={index} />)}
    </div>
  </>;
}

async function CatalogPreview({ catalog }: { catalog: HomeCatalog }) {
  const result = await catalog;
  const description = result.source === "demo" ? "기능을 살펴볼 수 있는 시연용 영화입니다."
    : result.error ? "최근에 보관한 영화 정보 중 일부입니다." : "TMDB에서 인기순으로 조회한 영화 중 4편입니다.";
  return <>
    {result.error ? <p className="inline-info" role="status">{result.error}</p> : null}
    <p className="catalog-description">{description}</p>
    <div className="film-grid">
      {result.movies.slice(0, 4).map((movie, index) => <MovieCard movie={movie} index={index} key={movie.id} />)}
    </div>
    {result.source === "tmdb" ? <p className="demo-note">영화 정보 제공: TMDB. 이 서비스는 TMDB의 보증·인증을 받은 서비스가 아닙니다.</p> : null}
  </>;
}
