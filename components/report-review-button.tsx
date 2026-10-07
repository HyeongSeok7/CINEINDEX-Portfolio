"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

export function ReportReviewButton({ reviewId, signedIn, signInPath }: { reviewId: string; signedIn: boolean; signInPath: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  if (!signedIn) return <Link className="text-button" href={signInPath}>로그인하고 신고</Link>;

  async function submit() {
    if (reason.trim().length < 10 || pending) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, reason: reason.trim() }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || "신고를 접수하지 못했습니다.");
      setSubmitted(true);
      setOpen(false);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "신고를 접수하지 못했습니다."); }
    finally { setPending(false); }
  }

  if (submitted) return <span className="muted-text">신고 접수됨</span>;
  return <AlertDialog open={open} onOpenChange={setOpen}>
    <AlertDialogTrigger asChild><button type="button" className="text-button">신고</button></AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>리뷰 신고</AlertDialogTitle><AlertDialogDescription>스팸, 욕설, 개인정보 노출 등 문제가 되는 이유를 적어 주세요. 관리자가 내용을 검토합니다.</AlertDialogDescription></AlertDialogHeader>
      <label htmlFor={`report-${reviewId}`}>신고 사유 (10~500자)</label>
      <Textarea id={`report-${reviewId}`} value={reason} onChange={event => setReason(event.target.value)} maxLength={500} placeholder="검토가 필요한 부분을 구체적으로 적어 주세요." />
      {message ? <p className="form-error" role="alert">{message}</p> : null}
      <AlertDialogFooter><AlertDialogCancel>취소</AlertDialogCancel><AlertDialogAction onClick={event => { event.preventDefault(); void submit(); }} disabled={pending || reason.trim().length < 10}>{pending ? "접수 중…" : "신고 접수"}</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
