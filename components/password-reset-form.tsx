"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

export function PasswordResetForm({ mode, token }: { mode: "request" | "reset"; token?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      if (mode === "request") {
        const email = String(form.get("email") ?? "").trim();
        const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        if (result.error?.status === 429) {
          setError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
          return;
        }
        if (result.error) {
          setError("요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
          return;
        }
        // Keep the result identical for registered and unknown email addresses.
        setDone(true);
        return;
      }
      if (!token) {
        setError("재설정 링크가 유효하지 않습니다.");
        return;
      }
      const newPassword = String(form.get("password") ?? "");
      if (newPassword !== String(form.get("confirm") ?? "")) {
        setError("비밀번호가 서로 다릅니다.");
        return;
      }
      const result = await authClient.resetPassword({ newPassword, token });
      if (result.error) {
        setError("링크가 만료되었거나 사용할 수 없습니다. 재설정 메일을 다시 요청해 주세요.");
        return;
      }
      setDone(true);
    } catch {
      setError("연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return <div className="auth-wrap"><div className="auth-card">
    <p className="section-kicker">CINEINDEX ACCOUNT</p>
    <h1>{mode === "request" ? "비밀번호 재설정" : "새 비밀번호 설정"}</h1>
    {done ? <>
      <p role="status" className="inline-info">{mode === "request"
        ? "요청을 접수했습니다. 등록된 이메일이라면 재설정 메일 발송을 시도합니다. 메일을 받지 못하면 잠시 후 다시 요청해 주세요."
        : "비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요."}</p>
      <p className="auth-switch"><Link href="/sign-in">로그인으로</Link></p>
    </> : <>
      <p>{mode === "request" ? "가입한 이메일 주소를 입력하면 재설정 링크를 보내드립니다." : "새 비밀번호를 입력해 주세요. 비밀번호를 바꾸면 기존 로그인도 해제됩니다."}</p>
      <form onSubmit={submit} className="auth-form">
        {mode === "request" ? <label>이메일<input name="email" type="email" autoComplete="email" required maxLength={254}/></label> : <>
          <label>새 비밀번호<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
          <label>새 비밀번호 확인<input name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
        </>}
        {error && <p role="alert" className="inline-alert">{error}</p>}
        <button type="submit" className="solid-button" disabled={pending}>{pending ? "처리 중…" : mode === "request" ? "재설정 메일 보내기" : "비밀번호 변경"}</button>
      </form>
      <p className="auth-switch"><Link href="/sign-in">로그인으로</Link></p>
    </>}
  </div></div>;
}
