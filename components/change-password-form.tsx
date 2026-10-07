"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function ChangePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSuccess("");

    if (!currentPassword || currentPassword.length > 128 || newPassword.length < 12 || newPassword.length > 128) {
      setError("현재 비밀번호를 입력하고, 새 비밀번호는 12~128자로 설정해 주세요.");
      return;
    }
    if (newPassword !== confirmation) {
      setError("새 비밀번호와 확인 입력이 일치하지 않습니다.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("현재 비밀번호와 다른 새 비밀번호를 입력해 주세요.");
      return;
    }

    setPending(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        setError(result.error.code === "INVALID_PASSWORD"
          ? "현재 비밀번호가 올바르지 않습니다. 다시 확인해 주세요."
          : result.error.status === 401 || result.error.status === 403
            ? "로그인 상태를 확인할 수 없습니다. 다시 로그인한 뒤 시도해 주세요."
            : result.error.status === 429
              ? "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
              : "비밀번호를 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      setSuccess("비밀번호가 변경되었습니다. 다른 기기의 로그인은 해제되었고, 현재 기기에서는 계속 이용할 수 있습니다.");
      router.refresh();
    } catch {
      setError("연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      // Keep passwords out of component state after the request completes.
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setPending(false);
    }
  }

  return <form className="auth-form" onSubmit={submit}>
    <label>현재 비밀번호<input type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required maxLength={128} disabled={pending} /></label>
    <label>새 비밀번호<input type="password" autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} required minLength={12} maxLength={128} disabled={pending} /></label>
    <label>새 비밀번호 확인<input type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={12} maxLength={128} disabled={pending} /></label>
    <small>새 비밀번호는 12~128자로 입력해 주세요.</small>
    {error && <p className="inline-alert" role="alert">{error}</p>}
    {success && <p className="inline-info" role="status">{success}</p>}
    <button className="solid-button" type="submit" disabled={pending}>{pending ? "변경 중…" : "비밀번호 변경"}</button>
  </form>;
}
