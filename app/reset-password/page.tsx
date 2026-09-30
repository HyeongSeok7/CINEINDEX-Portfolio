import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { PasswordResetForm } from "@/components/password-reset-form";
import { authEmailReady } from "@/lib/auth-email";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  const usable = authEmailReady() && typeof token === "string" && token.length > 0 && token.length <= 2048 && !error;
  return <main className="site-shell"><SiteHeader/>{usable
    ? <PasswordResetForm mode="reset" token={token}/>
    : <div className="auth-wrap"><div className="auth-card"><p className="section-kicker">CINEINDEX ACCOUNT</p><h1>재설정 링크를 사용할 수 없습니다</h1><p>링크가 만료되었거나 이메일 서비스가 아직 연결되지 않았습니다.</p><Link href={authEmailReady() ? "/forgot-password" : "/sign-in"} className="solid-button">{authEmailReady() ? "새 링크 요청" : "로그인으로"}</Link></div></div>}
  </main>;
}
