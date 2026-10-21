import { getCurrentUser } from "@/app/auth-user";
import { withinWriteLimit } from "@/lib/data";
import { jsonError } from "@/lib/http";
import { searchCatalog } from "@/lib/providers";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("영화를 선택하려면 로그인해 주세요.", 401);
    const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    if (q.length > 100) return jsonError("검색어는 100자 이내로 입력해 주세요.", 400);
    if (!await withinWriteLimit(user.userId, "taste-movie-search", 20)) return jsonError("검색 요청이 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    const result = await searchCatalog({ q });
    if (result.source !== "tmdb") return jsonError("영화 목록을 잠시 불러올 수 없습니다. 장르만 선택해도 취향을 저장할 수 있습니다.", 503);
    return Response.json({ movies: result.movies.slice(0, 12).map(({ id, title, year, image }) => ({ id, title, year, image })), notice: result.error ?? null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return jsonError("영화를 검색하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503); }
}
