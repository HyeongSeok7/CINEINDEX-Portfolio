"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode, returnTo, signUpAvailable, notice }: { mode: "sign-in" | "sign-up"; returnTo: string; signUpAvailable: boolean; notice?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const other = mode === "sign-in" ? "sign-up" : "sign-in";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setSuccess("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (mode === "sign-up" && password !== String(form.get("passwordConfirm") ?? "")) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      setPending(false);
      return;
    }
    try {
      const result = mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({
            email,
            password,
            name: String(form.get("name") ?? "").trim(),
            callbackURL: `/sign-in?verified=1&return_to=${encodeURIComponent(returnTo)}`,
          });
      if (result.error) {
        if (result.error.code === "EMAIL_DELIVERY_FAILED" || (mode === "sign-in" && result.error.code === "EMAIL_NOT_VERIFIED")) {
          setVerificationEmail(email);
        }
        setError(result.error.code === "EMAIL_DELIVERY_FAILED"
          ? "인증 메일 발송에 실패했습니다. 계정이 이미 생성되었을 수 있습니다. 잠시 후 아래에서 인증 메일을 다시 요청해 주세요."
          : mode === "sign-in"
          ? result.error.code === "EMAIL_NOT_VERIFIED"
            ? "이메일 인증이 필요합니다. 받은 편지함을 확인해 주세요."
            : "이메일이나 비밀번호를 확인해 주세요."
          : "가입 요청을 처리하지 못했습니다. 입력 내용을 확인해 주세요.");
        return;
      }
      if (mode === "sign-up") {
        setVerificationEmail(email);
        setSuccess("가입 요청을 받았습니다. 메일이 도착하면 링크를 열어 인증해 주세요. 메일이 오지 않으면 아래에서 다시 요청할 수 있습니다.");
        return;
      }
      router.push(returnTo);
      router.refresh();
    } catch {
      setError("요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  async function resendVerification() {
    if (!verificationEmail || resending) return;
    setResending(true);
    setResendMessage("");
    try {
      const result = await authClient.sendVerificationEmail({
        email: verificationEmail,
        callbackURL: `/sign-in?verified=1&return_to=${encodeURIComponent(returnTo)}`,
      });
      if (result.error) {
        setResendMessage(result.error.status === 429
          ? "요청이 많습니다. 잠시 후 다시 시도해 주세요."
          : result.error.code === "EMAIL_DELIVERY_FAILED"
            ? "메일 제공처에 연결할 수 없습니다. 잠시 후 다시 요청해 주세요."
            : "메일 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      setResendMessage("요청을 받았습니다. 해당 이메일로 가입했다면 인증 메일을 확인해 주세요.");
    } catch {
      setResendMessage("지금은 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setResending(false);
    }
  }

  return <div className="auth-wrap">
    <div className="auth-card">
      <p className="section-kicker">CINEINDEX ACCOUNT</p>
      <h1>{mode === "sign-in" ? "로그인" : "계정 만들기"}</h1>
      <p>영화를 저장하고, 평점을 남기고, 내 취향에 맞는 추천을 받아보세요.</p>
      {notice && <p role="status" className="inline-info">{notice}</p>}
      {success && <p role="status" className="inline-info">{success}</p>}
      <form onSubmit={submit} className="auth-form">
        {mode === "sign-up" && <label>이름<input name="name" autoComplete="name" required maxLength={80} /></label>}
        <label>이메일<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>비밀번호<input name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={mode === "sign-up" ? 12 : undefined} maxLength={128} /></label>
        {mode === "sign-up" && <label>비밀번호 확인<input name="passwordConfirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>}
        {mode === "sign-up" && <small>비밀번호는 12자 이상으로 입력해 주세요.</small>}
        {error && <p role="alert" className="inline-alert">{error}</p>}
        <button type="submit" className="solid-button" disabled={pending}>{pending ? "처리 중…" : mode === "sign-in" ? "로그인" : "가입하기"}</button>
      </form>
      {verificationEmail && <div className="auth-switch"><button type="button" className="outline-button" onClick={resendVerification} disabled={resending}>{resending ? "요청 중…" : "인증 메일 다시 보내기"}</button>{resendMessage && <p role="status" className="inline-info">{resendMessage}</p>}</div>}
      {(mode === "sign-up" || signUpAvailable) && <p className="auth-switch">{mode === "sign-in" ? "계정이 없으신가요?" : "이미 계정이 있으신가요?"} <Link href={`/${other}?return_to=${encodeURIComponent(returnTo)}`}>{mode === "sign-in" ? "가입하기" : "로그인"}</Link></p>}
      {mode === "sign-in" && signUpAvailable && <p className="auth-switch"><Link href="/forgot-password">비밀번호를 잊으셨나요?</Link></p>}
      {mode === "sign-in" && !signUpAvailable && <p className="auth-note">현재 새 계정 가입은 준비 중입니다. 기존 관리자 계정은 로그인할 수 있습니다.</p>}
      {mode === "sign-up" && <p className="auth-note">가입 후 이메일 인증이 필요합니다. 인증 링크는 1시간 동안 유효합니다.</p>}
    </div>
  </div>;
}
