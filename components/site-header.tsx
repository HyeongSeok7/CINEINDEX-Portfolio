import { Suspense } from "react";
import Link from "next/link";
import { getCurrentUser, signInPath } from "@/app/auth-user";
import { CompareTray } from "./movie-comparison";

type ActivePage = "home" | "search" | "rankings" | "box-office" | "me" | "admin" | "movie" | "compare";

function AccountLink({ signedIn = false, active = false }: { signedIn?: boolean; active?: boolean }) {
  return <li><Link className={active ? "nav-active" : ""} aria-current={active ? "page" : undefined}
    href={signedIn ? "/me" : signInPath("/me")}>{signedIn ? "내 취향" : "로그인"}</Link></li>;
}

async function AccountNav({ active }: { active: boolean }) {
  const signedIn = Boolean(await getCurrentUser());
  return <AccountLink signedIn={signedIn} active={active && signedIn} />;
}

export function SiteHeader({ active }: { active?: ActivePage }) {
  return <>
    <a className="skip-link" href="#site-content">본문으로 바로가기</a>
    <header className="topbar">
      <Link href="/" className="brand" aria-label="시네인덱스 홈" aria-current={active === "home" ? "page" : undefined}><span className="brand-mark">C</span><span>CINEINDEX</span></Link>
      <nav className="main-nav" aria-label="주 메뉴">
        <ul>
          <li><Link className={active === "search" ? "nav-active" : ""} aria-current={active === "search" ? "page" : undefined} href="/search">영화 찾기</Link></li>
          <li><Link className={active === "rankings" ? "nav-active" : ""} aria-current={active === "rankings" ? "page" : undefined} href="/rankings">추천 순위</Link></li>
          <li><Link className={active === "box-office" ? "nav-active" : ""} aria-current={active === "box-office" ? "page" : undefined} href="/box-office">박스오피스</Link></li>
          <Suspense fallback={<AccountLink />}><AccountNav active={active === "me"} /></Suspense>
        </ul>
      </nav>
    </header>
    <div id="site-content" tabIndex={-1} />
    {active !== "compare" ? <CompareTray /> : null}
  </>;
}
