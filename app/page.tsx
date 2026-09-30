import Link from "next/link";
import { Search, Sparkles, Ticket, ArrowUpRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { searchCatalog } from "@/lib/providers";

export const dynamic="force-dynamic";
export default async function Home() {
  const result=await searchCatalog({});
  return (
    <main className="site-shell">
      <SiteHeader active="home"/>

      <div className="content-wrap">
        <section className="intro-grid" aria-label="영화 탐색">
          <div className="intro-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> YOUR NEXT MOVIE</div>
            <h1>오늘 볼 영화,<br /><em>근거 있게</em> 고르세요.</h1>
            <p>장르와 국가를 넘나들며 찾고, 직접 남긴 평점으로 나에게 맞는 영화를 발견하세요.</p>
            <form action="/search" className="hero-search">
              <Search size={20} aria-hidden="true" />
              <Input name="q" aria-label="영화 검색" placeholder="영화 제목을 검색해 보세요" />
              <button type="submit">검색</button>
            </form>
            <div className="quick-tags"><span>빠른 탐색</span><Link href="/search?genre=드라마">드라마</Link><Link href="/search?genre=스릴러">스릴러</Link><Link href="/search?country=한국">한국 영화</Link></div>
          </div>
          <div className="intro-visual"><div className="visual-gradient" /><div className="visual-label"><span>THE CINEMA EDITION</span><strong>영화의 다음 장면을<br />찾는 시간</strong></div><div className="visual-index">01 / 04</div></div>
        </section>

        <section className="section-head"><div><p className="section-kicker">EXPLORE THE CATALOG</p><h2>영화 둘러보기 <span>{result.source==="demo"?"시연 목록":"TMDB 제공"}</span></h2></div><Link href="/search" className="section-link">전체 보기 <ArrowUpRight size={17}/></Link></section>
        <div className="film-grid">
          {result.movies.slice(0,4).map((movie,index)=><MovieCard movie={movie} index={index} key={movie.id}/>)}
        </div>

        <div className="feature-grid">
          <Link className="feature-box" href="/rankings"><span className="feature-icon"><Sparkles size={20}/></span><div><span className="feature-eyebrow">RECOMMENDATION</span><h3>추천 순위</h3><p>사이트 이용자의 평가를 바탕으로 영화의 순위를 살펴보세요.</p></div><ArrowUpRight size={19}/></Link>
          <Link className="feature-box" href="/box-office"><span className="feature-icon"><Ticket size={20}/></span><div><span className="feature-eyebrow">KOREAN BOX OFFICE</span><h3>박스오피스 Top 10</h3><p>공식 일별 집계 기준일과 출처를 함께 확인하세요.</p></div><ArrowUpRight size={19}/></Link>
        </div>
        <p className="demo-note">{result.source==="demo"?"현재 영화 목록은 기능 시연용입니다. 실제 최신 순위는 데이터 제공 API 연결 후 표시됩니다.":"영화 정보 제공: TMDB. 이 서비스는 TMDB의 보증·인증을 받은 서비스가 아닙니다."}</p>
      </div>
    </main>
  );
}

