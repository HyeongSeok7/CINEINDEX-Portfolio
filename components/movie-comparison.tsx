"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Columns2, Plus, X } from "lucide-react";
import { COMPARE_LIMIT, comparisonHref, parseComparison } from "@/lib/compare";
import styles from "./movie-comparison.module.css";

const storageKey = "cineindex-compare";
const subscribers = new Set<() => void>();
let inMemory: string | undefined;

function notifySelection() {
  subscribers.forEach(notify => notify());
}

function onStorage(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) notifySelection();
}

function subscribe(callback: () => void) {
  if (subscribers.size === 0) window.addEventListener("storage", onStorage);
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function readSelection() {
  if (inMemory !== undefined) return inMemory;
  try { return window.localStorage.getItem(storageKey) ?? ""; }
  catch { return ""; }
}

function writeSelection(ids: string[]) {
  const value = ids.join(",");
  try {
    window.localStorage.setItem(storageKey, value);
    inMemory = undefined;
  } catch { inMemory = value; }
  notifySelection();
}

function useSelection() {
  const snapshot = useSyncExternalStore(subscribe, readSelection, () => null);
  const selected = useMemo(() => parseComparison(snapshot ?? undefined), [snapshot]);
  return { selected, ready: snapshot !== null };
}

export function CompareToggle({ id, title }: { id: string; title: string }) {
  const { selected, ready } = useSelection();
  const [limitMessage, setLimitMessage] = useState(false);
  const added = selected.includes(id);
  const Icon = added ? Check : Plus;
  const showLimit = limitMessage && selected.length === COMPARE_LIMIT && !added;

  function toggle() {
    const current = parseComparison(readSelection());
    if (current.includes(id)) {
      writeSelection(current.filter(movieId => movieId !== id));
    } else if (current.length < COMPARE_LIMIT) {
      writeSelection([...current, id]);
    } else {
      setLimitMessage(true);
    }
  }

  return <div className={styles.toggleArea}>
    <button type="button" className={styles.toggle} aria-pressed={added} aria-label={`비교 담기 · ${title}`} disabled={!ready} onClick={toggle}>
      <Icon size={15} aria-hidden="true" /> 비교 담기
    </button>
    <span className="sr-only" role="status">{showLimit ? "최대 3편까지 담을 수 있어요." : ""}</span>
    {showLimit ? <p className={styles.limit} aria-hidden="true">최대 3편까지 담을 수 있어요.</p> : null}
  </div>;
}

export function CompareTray({ inPage = false }: { inPage?: boolean }) {
  const { selected } = useSelection();
  const count = selected.length;
  return <>
    <span className="sr-only" role="status" aria-atomic="true">{count ? `비교 목록에 ${count}편, 최대 ${COMPARE_LIMIT}편` : "비교 목록이 비어 있습니다."}</span>
    {count > 0 ? <section className={`${styles.tray} ${inPage ? styles.trayInline : ""}`} aria-label="영화 비교 목록">
      <div className={styles.trayInner}>
        <span className={styles.trayCount}><Columns2 size={17} aria-hidden="true" /><span>영화 비교 <strong>{count}/{COMPARE_LIMIT}</strong></span></span>
        {count >= 2
          ? <Link href={comparisonHref(selected)} prefetch={false} className="solid-button">비교하기</Link>
          : <span className={styles.trayHint}>한 편 더 담아 주세요</span>}
        <button type="button" className={styles.clear} aria-label="비교 목록 비우기" onClick={() => writeSelection([])}><X size={17} aria-hidden="true" /></button>
      </div>
    </section> : null}
  </>;
}

export function AddMoreToComparison({ ids }: { ids: string[] }) {
  return <Link href="/search" className="solid-button" onNavigate={() => writeSelection(ids)}>비교할 영화 더 담기</Link>;
}

export function RemoveComparison({ ids, removeIds, title }: { ids: string[]; removeIds: string[]; title: string }) {
  const remaining = (movieIds: string[]) => movieIds.filter(movieId => !removeIds.includes(movieId));
  return <Link className={styles.remove} href={comparisonHref(remaining(ids))}
    prefetch={false} aria-label={`${title} 비교에서 빼기`}
    onNavigate={() => {
      const current = parseComparison(readSelection());
      const next = remaining(current);
      if (next.length !== current.length) writeSelection(next);
    }}><X size={15} aria-hidden="true" /> 빼기</Link>;
}
