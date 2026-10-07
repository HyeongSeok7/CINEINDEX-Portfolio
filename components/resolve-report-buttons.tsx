"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ResolveReportButtons({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function resolve(action: "dismiss" | "delete") {
    if (pending) return;
    const question = action === "delete" ? "신고된 리뷰를 삭제하고 관련 신고를 처리할까요?" : "이 신고를 기각할까요?";
    if (!window.confirm(question)) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "신고 처리에 실패했습니다.");
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "신고 처리에 실패했습니다."); }
    finally { setPending(false); }
  }
  return <div className="flex-wrap">
    <button type="button" className="outline-button" disabled={pending} onClick={() => void resolve("dismiss")}>신고 기각</button>
    <button type="button" className="danger-button" disabled={pending} onClick={() => void resolve("delete")}>리뷰 삭제</button>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
  </div>;
}
