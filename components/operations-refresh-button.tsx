"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";

export function OperationsRefreshButton() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <button type="button" className="outline-button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>{pending ? "불러오는 중…" : "운영 현황 새로고침"}</button>;
}
