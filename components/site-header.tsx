import Link from "next/link";
import { getCurrentUser, signInPath } from "@/app/auth-user";

export async function SiteHeader({active}:{active?:"home"|"search"|"rankings"|"box-office"|"me"|"admin"|"movie"}){
  const signedIn = Boolean(await getCurrentUser());
  return <header className="topbar">
    <Link href="/" className="brand" aria-label="시네인덱스 홈" aria-current={active==="home"?"page":undefined}><span className="brand-mark">C<span>·</span></span><span>CINEINDEX</span></Link>
    <nav className="main-nav" aria-label="주 메뉴">
      <ul>
        <li><Link className={active==="search"?"nav-active":""} aria-current={active==="search"?"page":undefined} href="/search">영화 찾기</Link></li>
        <li><Link className={active==="rankings"?"nav-active":""} aria-current={active==="rankings"?"page":undefined} href="/rankings">추천 순위</Link></li>
        <li><Link className={active==="box-office"?"nav-active":""} aria-current={active==="box-office"?"page":undefined} href="/box-office">박스오피스</Link></li>
        <li><Link className={active==="me"&&signedIn?"nav-active":""} aria-current={active==="me"&&signedIn?"page":undefined} href={signedIn?"/me":signInPath("/me")}>{signedIn?"내 취향":"로그인"}</Link></li>
      </ul>
    </nav>
  </header>;
}
