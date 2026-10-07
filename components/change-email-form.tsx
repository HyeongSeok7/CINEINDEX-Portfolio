"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export function ChangeEmailForm({ currentEmail, available }: { currentEmail: string; available: boolean }) {
  const [newEmail, setNewEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !available) return;
    setError("");
    setSuccess("");
    const normalized = newEmail.trim().toLowerCase();
    if (!normalized || normalized.length > 254 || normalized === currentEmail.toLowerCase()) {
      setError("현재 주소와 다른 새 이메일을 입력해 주세요.");
      return;
    }
    setPending(true);
    try {
      const result = await authClient.changeEmail({ newEmail: normalized, callbackURL: "/settings?email_verification=1" });
      if (result.error) {
        setError(result.error.code === "CURRENT_EMAIL_UNVERIFIED"
          ? "현재 이메일 인증을 마친 후 변경해 주세요. 인증 메일이 필요하면 로그인 화면에서 다시 요청할 수 있습니다."
          : result.error.code === "EMAIL_DELIVERY_FAILED"
            ? "확인 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요."
            : result.error.status === 429
              ? "요청이 많습니다. 잠시 후 다시 시도해 주세요."
              : "이메일 변경 요청을 처리하지 못했습니다. 주소를 확인하거나 잠시 후 다시 시도해 주세요.");
        return;
      }
      setNewEmail("");
      setSuccess("요청을 받았습니다. 새 주소를 사용할 수 있다면 현재 이메일로 확인 링크가 전송됩니다. 기존 주소에서 확인한 다음 새 주소로 도착하는 인증 링크도 열어 주세요. 두 단계를 마쳐야 이메일이 변경됩니다.");
    } catch {
      setError("이메일 변경 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  if (!available) return <p className="inline-info" role="status">이메일 발송 설정이 완료되면 이메일 주소를 변경할 수 있습니다.</p>;
  return <form className="auth-form" onSubmit={submit}>
    <label htmlFor="account-new-email">새 이메일</label>
    <input id="account-new-email" name="newEmail" type="email" autoComplete="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} required maxLength={254} />
    <small>현재 이메일과 새 이메일의 확인 링크를 순서대로 열어야 변경됩니다.</small>
    {error && <p role="alert" className="inline-alert">{error}</p>}
    {success && <p role="status" className="inline-info">{success}</p>}
    <button className="solid-button" type="submit" disabled={pending || !newEmail.trim()}>{pending ? "요청 중…" : "변경 확인 메일 보내기"}</button>
  </form>;
}
