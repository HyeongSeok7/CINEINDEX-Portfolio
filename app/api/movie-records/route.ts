import { getCurrentUser } from "@/app/auth-user";
import { cacheReviewedMovie, withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";
import { knownUserMovie, setMovieRecord } from "@/lib/library-data";
import { validWatchedDate } from "@/lib/library-utils";
import { demoMovie } from "@/lib/catalog";
import { isKobisMovieId, isTmdbMovieId } from "@/lib/movie-identity";
import { getMovie, MovieTemporarilyUnavailableError } from "@/lib/providers";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("영화 기록을 관리하려면 로그인해 주세요.", 401);
  const parsed = await readJsonRequest(request, 2048);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value;
  if (!input || typeof input !== "object" || Array.isArray(input))
    return jsonError("요청 내용을 확인해 주세요.", 400);
  const { movieId, action, active } = input as Record<string, unknown>;
  const watchedOn = (input as Record<string, unknown>).watchedOn ?? null;
  if (
    typeof movieId !== "string" ||
    movieId.length > 80 ||
    !(
      isTmdbMovieId(movieId) ||
      isKobisMovieId(movieId) ||
      demoMovie(movieId)
    ) ||
    (action !== "watched" && action !== "hidden") ||
    typeof active !== "boolean"
  )
    return jsonError("영화 기록 요청이 올바르지 않습니다.", 400);
  if (action === "watched" && !validWatchedDate(watchedOn))
    return jsonError("관람일은 오늘까지의 실제 날짜로 입력해 주세요.", 400);
  try {
    if (!(await withinWriteLimit(user.userId, "movie-record", 40)))
      return jsonError(
        "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
        429,
      );
    if (active && !(await knownUserMovie(user.userId, movieId))) {
      const movie = await getMovie(movieId, { throwOnUnavailable: true });
      if (!movie) return jsonError("해당 영화를 찾을 수 없습니다.", 404);
      // Cache failures must not turn a completed personal write into an error.
      try {
        await cacheReviewedMovie(movie);
      } catch (error) {
        console.error("record-movie-cache", error);
      }
    }
    const record = await setMovieRecord(
      user.userId,
      movieId,
      action,
      active,
      typeof watchedOn === "string" && watchedOn ? watchedOn : null,
    );
    return Response.json({ ok: true, ...record });
  } catch (error) {
    if (error instanceof MovieTemporarilyUnavailableError)
      return jsonError(
        "영화 정보를 잠시 확인할 수 없습니다. 다시 시도해 주세요.",
        503,
      );
    console.error("movie-record-save", error);
    return jsonError(
      "영화 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      503,
    );
  }
}
