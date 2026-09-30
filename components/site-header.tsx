import Link from "next/link";
import { Heart } from "lucide-react";

export function SiteHeader({active}:{active?:"home"|"search"|"rankings"|"box-office"|"me"|"admin"|"movie"}){
  return <header className="topbar">
    <Link href="/" className="brand" aria-label="시네인덱스 홈"><span className="brand-mark">C<span>·</span></span><span>CINEINDEX</span></Link>
    <nav className="main-nav" aria-label="주 메뉴">
      <Link className={active==="home"?"nav-active":""} href="/">발견</Link>
      <Link className={active==="rankings"?"nav-active":""} href="/rankings">순위</Link>
      <Link className={active==="box-office"?"nav-active":""} href="/box-office">박스오피스</Link>
      <Link className={active==="me"?"nav-active":""} href="/me">마이 리스트</Link>
    </nav>
    <Link href="/me" className="profile-link"><span className="profile-circle"><Heart size={16} /></span><span>내 취향</span></Link>
  </header>;
}
