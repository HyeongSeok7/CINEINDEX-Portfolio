"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import styles from "./movie-actions.module.css";

export function FavoriteButton({ movieId, initial, signedIn, signInPath, detailPage = true }: { movieId: string; initial: boolean; signedIn: boolean; signInPath: string; detailPage?: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState(initial);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [authExpired, setAuthExpired] = useState(false);

  useEffect(() => {
    if (!signedIn || !detailPage) return;
    type Context = { registerTool: (tool: { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean; untrustedContentHint: boolean }; execute: (input: unknown) => Promise<object> }, options: { signal: AbortSignal }) => void | Promise<void> };
    const context = (document as Document & { modelContext?: Context }).modelContext;
    if (!context?.registerTool) return;
    const controller = new AbortController();
    void Promise.resolve(context.registerTool({ name: "set_current_movie_favorite", title: "현재 영화 보관함 설정", description: "현재 상세 화면의 영화를 내 보관함에 저장하거나 제거합니다.", inputSchema: { type: "object", properties: { active: { type: "boolean" } }, required: ["active"], additionalProperties: false }, annotations: { readOnlyHint: false, untrustedContentHint: false }, async execute(input) {
      const desired = typeof input === "object" && input !== null && "active" in input ? (input as { active: unknown }).active : null;
      if (typeof desired !== "boolean") throw new Error("active는 true 또는 false여야 합니다.");
      const response = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, active: desired }) });
      const data = await response.json() as { error?: string; active?: boolean };
      if (!response.ok) throw new Error(data.error || "보관함을 저장하지 못했습니다.");
      setActive(Boolean(data.active));
      router.refresh();
      return { movieId, active: Boolean(data.active) };
    } }, { signal: controller.signal })).catch(() => {});
    return () => controller.abort();
  }, [movieId, signedIn, detailPage, router]);

  if (!signedIn) return <Link href={signInPath} className="outline-button"><Heart size={17} /> 로그인하고 보고 싶은 영화에 저장</Link>;

  async function toggle() {
    if (pending) return;
    setPending(true);
    setMessage("");
    setAuthExpired(false);
    try {
      const response = await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, active: !active }) });
      const data = await response.json() as { error?: string; active?: boolean };
      if (!response.ok) {
        if (response.status === 401) setAuthExpired(true);
        throw new Error(data.error || "저장에 실패했습니다.");
      }
      setActive(Boolean(data.active));
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "저장에 실패했습니다.");
    } finally {
      setPending(false);
    }
  }

  return <div className={styles.favoriteControl}>
    <button type="button" className={"outline-button " + (active ? "button-on" : "")} onClick={toggle} disabled={pending} aria-pressed={active}><Heart size={17} fill={active ? "currentColor" : "none"} />{pending ? "저장 중…" : active ? "보고 싶은 영화에 저장됨" : "보고 싶은 영화에 저장"}</button>
    {active && detailPage ? <Link href="/me" className={styles.myListLink}>내 취향 보기</Link> : null}
    {message ? <p className="form-error" role="alert">{message}{authExpired ? <> <Link href={signInPath}>다시 로그인</Link></> : null}</p> : null}
  </div>;
}

export function ReviewForm({ movieId, signedIn, signInPath, initialRating, initialBody, initialSpoiler=false }: { movieId: string; signedIn: boolean; signInPath: string; initialRating?: number; initialBody?: string; initialSpoiler?: boolean }) {
  const router = useRouter();
  const [rating, setRating] = useState(initialRating ? String(initialRating) : "");
  const [body, setBody] = useState(initialBody ?? "");
  const [spoiler, setSpoiler] = useState(initialSpoiler);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [authExpired, setAuthExpired] = useState(false);

  if (!signedIn) return <div className="empty-panel"><p>로그인하면 평점과 짧은 리뷰를 남길 수 있습니다. 평점만 남겨도 괜찮아요.</p><Link href={signInPath} className="solid-button">로그인하고 평가하기</Link></div>;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!rating) {
      setStatus({ kind: "error", text: "평점을 먼저 선택해 주세요." });
      return;
    }
    setPending(true);
    setStatus(null);
    setAuthExpired(false);
    try {
      const response = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, rating: Number(rating), body, spoiler }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) {
        if (response.status === 401) setAuthExpired(true);
        throw new Error(data.error || "저장에 실패했습니다.");
      }
      setStatus({ kind: "success", text: initialRating ? "평점을 수정했습니다." : "평점을 저장했습니다." });
      router.refresh();
    } catch (error) {
      setStatus({ kind: "error", text: error instanceof Error ? error.message : "저장에 실패했습니다." });
    } finally {
      setPending(false);
    }
  }

  return <form onSubmit={submit} className="review-form">
    <p className={styles.formIntro}>0.5점부터 5점까지 선택하세요. 리뷰는 선택 사항이며, 나중에 수정할 수 있습니다.</p>
    <div><label htmlFor="rating-select">내 평점</label><Select value={rating} onValueChange={setRating}><SelectTrigger id="rating-select" className="filter-select" aria-required="true"><SelectValue placeholder="평점을 선택해 주세요" /></SelectTrigger><SelectContent>{Array.from({ length: 10 }, (_, index) => 10 - index).map(value => <SelectItem value={String(value)} key={value}>{(value / 2).toFixed(1)}점</SelectItem>)}</SelectContent></Select></div>
    <div><label htmlFor="review-body">짧은 리뷰 (선택)</label><Textarea id="review-body" maxLength={1000} value={body} onChange={event => setBody(event.target.value)} placeholder="어떤 점이 기억에 남았나요?" /></div>
    <label className="spoiler-checkbox"><input type="checkbox" checked={spoiler} onChange={event => setSpoiler(event.target.checked)} disabled={pending} />스포일러가 포함된 리뷰입니다</label>
    <div className="review-form-bottom"><span>{body.length}/1000자</span><button className="solid-button" type="submit" disabled={pending || !rating}>{pending ? "저장 중…" : initialRating ? "평점 수정" : "평점 저장"}</button></div>
    {status ? <p role={status.kind === "error" ? "alert" : "status"} className={status.kind === "success" ? "form-success" : "form-error"}>{status.text}{authExpired ? <> <Link href={signInPath}>다시 로그인</Link></> : null}</p> : null}
  </form>;
}
