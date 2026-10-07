"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function ProfileSettingsForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const trimmed = name.trim();
    setError("");
    setSuccess("");
    if (!trimmed || trimmed.length > 80 || /[\x00-\x1f\x7f]/.test(trimmed)) {
      setError("이름은 줄바꿈 없이 1~80자로 입력해 주세요.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "이름을 변경하지 못했습니다.");
      setName(trimmed);
      setSavedName(trimmed);
      setSuccess("표시 이름을 변경했습니다.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "이름을 변경하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return <form className="auth-form" onSubmit={submit}>
    <label htmlFor="account-display-name">표시 이름</label>
    <input id="account-display-name" name="name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required maxLength={80} aria-describedby="account-name-help" />
    <small id="account-name-help">리뷰와 내 취향 화면에 표시됩니다. 최대 80자입니다.</small>
    {error && <p role="alert" className="inline-alert">{error}</p>}
    {success && <p role="status" className="inline-info">{success}</p>}
    <button className="solid-button" type="submit" disabled={pending || name.trim() === savedName.trim()}>{pending ? "저장 중…" : "이름 저장"}</button>
  </form>;
}
