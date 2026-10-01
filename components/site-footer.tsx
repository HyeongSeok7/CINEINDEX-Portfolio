import Link from "next/link";
export function SiteFooter(){return <footer className="site-footer"><div><Link href="/" className="footer-brand">CINEINDEX</Link><span>영화를 고르는 더 나은 기준</span></div><nav aria-label="서비스 정보"><Link href="/project">AI 활용·제작 과정</Link><Link href="/methodology">추천 기준</Link><Link href="/sources">데이터 출처</Link></nav><small>© 2026 CINEINDEX · 포트폴리오 시연 버전</small></footer>;}
