import { getCurrentUser } from "@/app/auth-user";
import { cacheReviewedMovie, cachedMoviesByIds, withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";
import { getMovie } from "@/lib/providers";
import { parseTasteInput } from "@/lib/taste";
import { saveUserTaste, userTaste } from "@/lib/taste-data";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("취향을 저장하려면 로그인해 주세요.", 401);
    const body = await readJsonRequest(request, 4096);
    if (!body.ok) return body.response;
    const input = parseTasteInput(body.value);
    if (!input) return jsonError("장르 또는 좋아하는 영화를 선택해 주세요. 각각 최대 5개까지 선택할 수 있습니다.", 400);
    if (!await withinWriteLimit(user.userId, "taste-settings", 10)) return jsonError("잠시 후 다시 저장해 주세요.", 429);
    if (input.action === "save" && input.seedMovieIds.length) {
      const existing = await userTaste(user.userId);
      const known = new Set(existing?.seedMovieIds ?? []);
      const cached = await cachedMoviesByIds(input.seedMovieIds);
      for (const movie of cached) if (movie.source === "tmdb") known.add(movie.id);
      const missing = input.seedMovieIds.filter(id => !known.has(id));
      for (let offset = 0; offset < missing.length; offset += 3) {
        const movies = await Promise.all(missing.slice(offset, offset + 3).map(id => getMovie(id, { throwOnUnavailable: true })));
        for (const movie of movies) {
          if (!movie || movie.source !== "tmdb") return jsonError("선택한 영화를 확인할 수 없습니다. 다시 검색해 주세요.", 422);
          try { await cacheReviewedMovie(movie); } catch { /* Preference can still be saved when an optional cache write fails. */ }
        }
      }
    }
    await saveUserTaste(user.userId, input);
    return Response.json({ ok: true });
  } catch {
    return jsonError("취향을 저장하지 못했습니다. 기존 설정은 유지됩니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
