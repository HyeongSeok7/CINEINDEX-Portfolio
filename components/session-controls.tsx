"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SessionControls() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function revokeOtherDevices() {
    if (pending) return;
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const result = await authClient.revokeOtherSessions();
      if (result.error || !result.data?.status) {
        setError(result.error?.status === 401 || result.error?.status === 403
          ? "로그인 상태를 확인할 수 없습니다. 다시 로그인한 뒤 시도해 주세요."
          : result.error?.status === 429
            ? "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
            : "다른 기기의 로그인을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      setSuccess("다른 기기의 로그인을 해제했습니다. 현재 기기는 계속 이용할 수 있습니다.");
    } catch {
      setError("연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return <div>
    {error && <p className="inline-alert" role="alert">{error}</p>}
    {success && <p className="inline-info" role="status">{success}</p>}
    <button className="outline-button" type="button" disabled={pending} onClick={revokeOtherDevices}>{pending ? "처리 중…" : "다른 기기에서 로그아웃"}</button>
  </div>;
}
