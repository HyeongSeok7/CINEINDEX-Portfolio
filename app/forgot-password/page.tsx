import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { PasswordResetForm } from "@/components/password-reset-form";
import { authEmailReady } from "@/lib/auth-email";

export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <main className="site-shell"><SiteHeader/>{authEmailReady()
    ? <PasswordResetForm mode="request"/>
    : <div className="auth-wrap"><div className="auth-card"><p className="section-kicker">CINEINDEX ACCOUNT</p><h1>비밀번호 재설정 준비 중</h1><p>이메일 서비스가 연결되기 전에는 비밀번호를 온라인으로 재설정할 수 없습니다.</p><Link href="/sign-in" className="solid-button">로그인으로</Link></div></div>}
  </main>;
}
