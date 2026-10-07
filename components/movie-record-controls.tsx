"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { koreaToday } from "@/lib/library-utils";

type Props = {
  movieId: string;
  initialWatched?: boolean;
  initialWatchedOn?: string | null;
  initialHidden?: boolean;
  signedIn: boolean;
  signInPath: string;
  showWatched?: boolean;
  showHidden?: boolean;
};

export function MovieRecordControls({
  movieId,
  initialWatched = false,
  initialWatchedOn = null,
  initialHidden = false,
  signedIn,
  signInPath,
  showWatched = true,
  showHidden = true,
}: Props) {
  const router = useRouter();
  const [watched, setWatched] = useState(initialWatched);
  const [date, setDate] = useState(initialWatchedOn ?? "");
  const [hidden, setHidden] = useState(initialHidden);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  async function save(
    action: "watched" | "hidden",
    active: boolean,
    watchedOn = date,
  ) {
    if (pending) return;
    setPending(true);
    setError("");
    setMessage("");
    setExpired(false);
    try {
      const response = await fetch("/api/movie-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId,
          action,
          active,
          watchedOn: action === "watched" && active ? watchedOn || null : null,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setExpired(response.status === 401);
        throw new Error(result.error || "기록을 저장하지 못했습니다.");
      }
      setWatched(result.watched);
      setHidden(result.hidden);
      setDate(result.watchedOn ?? "");
      setMessage(
        action === "hidden"
          ? active
            ? "이 영화를 개인 추천에서 숨겼습니다."
            : "관심 없음 표시를 해제했습니다."
          : active
            ? "본 영화에 기록했습니다."
            : "시청 기록을 취소했습니다.",
      );
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "기록을 저장하지 못했습니다.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!signedIn)
    return (
      <p className="record-note">
        <Link href={signInPath}>로그인</Link>하면 시청 기록과 관심 없음 표시를
        관리할 수 있습니다.
      </p>
    );
  return (
    <div className="movie-record-controls">
      <div className="flex-wrap">
        {showWatched ? (
          <button
            type="button"
            className={"outline-button" + (watched ? " button-on" : "")}
            disabled={pending}
            onClick={() => save("watched", !watched)}
            aria-pressed={watched}
          >
            {watched ? "본 영화 기록 취소" : "본 영화로 기록"}
          </button>
        ) : null}
        {showHidden ? (
          <button
            type="button"
            className="text-button"
            disabled={pending}
            onClick={() => save("hidden", !hidden)}
            aria-pressed={hidden}
          >
            {hidden ? "관심 없음 해제" : "관심 없음"}
          </button>
        ) : null}
      </div>
      {showWatched && watched ? (
        <form
          className="watched-date-form"
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("watchedOn");
            void save("watched", true, typeof value === "string" ? value : "");
          }}
        >
          <label>
            관람일 (선택)
            <input
              key={date}
              name="watchedOn"
              type="date"
              defaultValue={date}
              min="1895-01-01"
              max={koreaToday()}
              disabled={pending}
            />
          </label>
          <button className="outline-button" type="submit" disabled={pending}>
            {pending ? "저장 중…" : "관람일 저장"}
          </button>
        </form>
      ) : null}
      {message ? (
        <p className="form-success" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
          {expired ? (
            <>
              {" "}
              <Link href={signInPath}>다시 로그인</Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
