"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import styles from "@/app/admin/movie-links/movie-links.module.css";

export function VerifyMovieLinkForm({ kobisId, tmdbId }: { kobisId: string; tmdbId: string }) {
  const router = useRouter();
  const [evidence, setEvidence] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/movie-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kobisId, tmdbId, evidence, confirmed }),
      });
      const result = await response.json() as { error?: string; status?: string };
      if (!response.ok) throw new Error(result.error || "작품을 연결하지 못했습니다.");
      setMessage(result.status === "already" ? "이미 연결된 작품입니다." : "검증된 작품으로 연결했습니다. 두 상세 페이지의 평점과 보관함이 하나로 표시됩니다.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "작품을 연결하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={submit} className={`method-panel ${styles.verifyForm}`}>
    <h2>같은 작품으로 연결</h2>
    <p>두 제공처의 제목, 원제, 제작·개봉 연도와 국가를 비교하세요. 제목이 같다는 이유만으로 연결하지 않습니다. 연결하면 기존 평점과 보관함을 두 페이지에서 함께 보여줍니다.</p>
    <label htmlFor="movie-link-evidence">검증 근거</label>
    <textarea id="movie-link-evidence" value={evidence} onChange={event => setEvidence(event.target.value)}
      maxLength={500} minLength={10} rows={3} required
      placeholder="두 제공처의 원제, 연도, 감독 등 일치한 정보를 기록해 주세요." />
    <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required /> 두 정보가 같은 작품임을 직접 확인했습니다.</label>
    <button className="solid-button" type="submit" disabled={pending || !confirmed || evidence.trim().length < 10}>{pending ? "연결 중…" : "검증 후 연결"}</button>
    {message ? <p role="status">{message}</p> : null}
  </form>;
}

export function UnlinkMovieForm({ kobisId, tmdbId }: { kobisId: string; tmdbId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/movie-links", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kobisId, tmdbId, reason, confirmed }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "연결을 해제하지 못했습니다.");
      setMessage("연결을 해제했습니다. 기존 평점과 보관함 기록은 삭제되지 않지만 두 제공처 페이지에서 다시 별도로 표시됩니다.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "연결을 해제하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={submit} className={`method-panel ${styles.verifyForm}`}>
    <h2>잘못 연결한 작품 해제</h2>
    <p>{kobisId} ↔ {tmdbId} 연결을 해제합니다. 기존 리뷰와 찜은 지워지지 않지만 두 제공처의 기록이 다시 분리됩니다. 사유는 운영 기록에 남습니다.</p>
    <label htmlFor="movie-unlink-reason">해제 이유</label>
    <textarea id="movie-unlink-reason" value={reason} onChange={event => setReason(event.target.value)}
      maxLength={500} minLength={10} rows={3} required placeholder="예: 감독과 원제가 다른 동명이작을 잘못 연결했습니다." />
    <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required /> 이 연결을 해제하고 기록이 분리되는 것을 확인했습니다.</label>
    <button className="danger-button" type="submit" disabled={pending || !confirmed || reason.trim().length < 10}>{pending ? "해제 중…" : "연결 해제"}</button>
    {message ? <p role="status">{message}</p> : null}
  </form>;
}
