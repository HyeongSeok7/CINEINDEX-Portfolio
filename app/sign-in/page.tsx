import { SiteHeader } from "@/components/site-header";
import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/app/auth-user";
import { authEmailReady } from "@/lib/auth-email";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ return_to?: string; verified?: string; error?: string; deleted?: string }> }) {
  const { return_to, verified, error, deleted } = await searchParams;
  const notice = error ? "인증 링크가 유효하지 않거나 만료되었습니다. 다시 로그인하면 새 인증 메일을 받을 수 있습니다."
    : deleted === "1" ? "계정과 내 기록이 삭제되었습니다." : verified === "1" ? "이메일 인증을 완료했습니다. 로그인해 주세요." : undefined;
  return <main className="site-shell"><SiteHeader/><AuthForm mode="sign-in" returnTo={safeReturnPath(return_to)} signUpAvailable={authEmailReady()} notice={notice} /></main>;
}
