import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/app/auth-user";
import { authEmailReady } from "@/lib/auth-email";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const { return_to } = await searchParams;
  return <main className="site-shell"><SiteHeader/>{authEmailReady()
    ? <AuthForm mode="sign-up" returnTo={safeReturnPath(return_to)} signUpAvailable />
    : <div className="auth-wrap"><div className="auth-card"><p className="section-kicker">CINEINDEX ACCOUNT</p><h1>새 계정 가입 준비 중</h1><p>이메일 인증 서비스가 연결되기 전까지 새 계정 가입은 일시적으로 닫혀 있습니다. 기존 관리자 계정은 계속 로그인할 수 있습니다.</p><Link href="/sign-in" className="solid-button">로그인으로</Link></div></div>}
  </main>;
}
