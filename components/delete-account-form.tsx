"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function DeleteAccountForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirmation !== "계정 삭제" || !password) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "계정을 삭제하지 못했습니다.");
      // Deleting the user invalidates every session in the database. This
      // clears the signed cookie in the current browser as well.
      await authClient.signOut().catch(() => {});
      window.location.replace("/sign-in?deleted=1");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "계정을 삭제하지 못했습니다.");
      setPending(false);
    }
  }

  return <form className="auth-form" onSubmit={submit}>
    <label>현재 비밀번호<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required maxLength={128} /></label>
    <label>확인 문구: 계정 삭제<input value={confirmation} onChange={event => setConfirmation(event.target.value)} required autoComplete="off" /></label>
    {error ? <p className="inline-alert" role="alert">{error}</p> : null}
    <button className="danger-button" type="submit" disabled={pending || confirmation !== "계정 삭제" || !password}>{pending ? "삭제 중…" : "계정과 내 데이터 삭제"}</button>
  </form>;
}
