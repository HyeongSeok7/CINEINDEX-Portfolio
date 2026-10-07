import { getCurrentUser } from "@/app/auth-user";
import { createVerifiedMovieLink, isAdmin, removeVerifiedMovieLink, withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";
import { isKobisMovieId, isTmdbMovieId } from "@/lib/movie-identity";
import { getMovie, MovieTemporarilyUnavailableError } from "@/lib/providers";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user || !await isAdmin(user.userId, user.email)) return jsonError("관리자 권한이 필요합니다.", 403);
  const parsed = await readJsonRequest(request);
  if (!parsed.ok) return parsed.response;
  if (!parsed.value || typeof parsed.value !== "object") return jsonError("요청 내용을 확인해 주세요.", 400);
  const input = parsed.value as Record<string, unknown>;
  const kobisId = input.kobisId;
  const tmdbId = input.tmdbId;
  const evidence = input.evidence;
  if (typeof kobisId !== "string" || !isKobisMovieId(kobisId) ||
      typeof tmdbId !== "string" || !isTmdbMovieId(tmdbId) ||
      typeof evidence !== "string" || evidence.trim().length < 10 || evidence.length > 500 ||
      input.confirmed !== true) {
    return jsonError("두 영화 ID를 확인하고 검증 근거를 10~500자로 작성해 주세요.", 400);
  }
  try {
    if (!await withinWriteLimit(user.userId, "movie-link", 10, 3600)) {
      return jsonError("작품 연결 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    }
    // Recheck both provider records at the moment of linking. Matching titles
    // alone never create a link; an administrator must compare and confirm them.
    const [kobis, tmdb] = await Promise.all([
      getMovie(kobisId, { throwOnUnavailable: true }),
      getMovie(tmdbId, { throwOnUnavailable: true }),
    ]);
    if (!kobis || !tmdb || kobis.source !== "kobis" || tmdb.source !== "tmdb") {
      return jsonError("두 제공처에서 영화 정보를 확인할 수 없습니다.", 404);
    }
    if (kobis.year && tmdb.year && Math.abs(kobis.year - tmdb.year) > 5) {
      return jsonError("제작·개봉 연도가 5년 넘게 달라 연결할 수 없습니다. 다른 작품인지 확인해 주세요.", 422);
    }
    const result = await createVerifiedMovieLink(kobisId, tmdbId, user.userId, evidence);
    if (result === "conflict") return jsonError("한 영화 ID가 이미 다른 작품과 연결되어 있습니다.", 409);
    return Response.json({ ok: true, status: result });
  } catch (error) {
    if (error instanceof MovieTemporarilyUnavailableError) return jsonError("영화 제공처에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.", 503);
    console.error("movie-link-create", error);
    return jsonError("영화 연결을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user || !await isAdmin(user.userId, user.email)) return jsonError("관리자 권한이 필요합니다.", 403);
  const parsed = await readJsonRequest(request);
  if (!parsed.ok) return parsed.response;
  if (!parsed.value || typeof parsed.value !== "object") return jsonError("요청 내용을 확인해 주세요.", 400);
  const input = parsed.value as Record<string, unknown>;
  const { kobisId, tmdbId, reason } = input;
  if (typeof kobisId !== "string" || !isKobisMovieId(kobisId) ||
      typeof tmdbId !== "string" || !isTmdbMovieId(tmdbId) ||
      typeof reason !== "string" || reason.trim().length < 10 || reason.length > 500 ||
      input.confirmed !== true) {
    return jsonError("연결할 때 기록한 두 ID를 확인하고 해제 이유를 10~500자로 작성해 주세요.", 400);
  }
  try {
    if (!await withinWriteLimit(user.userId, "movie-unlink", 10, 3600)) {
      return jsonError("연결 해제 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    }
    const result = await removeVerifiedMovieLink(kobisId, tmdbId, user.userId, reason);
    if (result === "missing") return jsonError("이미 해제되었거나 없는 연결입니다.", 404);
    if (result === "conflict") return jsonError("연결된 TMDB ID가 다릅니다. 화면을 새로고침해 주세요.", 409);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("movie-link-remove", error);
    return jsonError("연결을 해제하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
