import { getCurrentUser } from "@/app/auth-user";
import { resolveReviewReport } from "@/lib/account-data";
import { isAdmin, withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);
  try {
    if (!await isAdmin(user.userId, user.email)) return jsonError("관리자 권한이 없습니다.", 403);
    const { id } = await params;
    if (!id || id.length > 80) return jsonError("신고 ID가 올바르지 않습니다.", 400);
    const parsed = await readJsonRequest(request);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value as Record<string, unknown> | null;
    const action = input?.action;
    if (action !== "dismiss" && action !== "delete") return jsonError("처리 방식을 선택해 주세요.", 400);
    if (!await withinWriteLimit(user.userId, "admin-report-resolve", 30, 3600))
      return jsonError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    const result = await resolveReviewReport(id, user.userId, action);
    if (result === "missing") return jsonError("신고를 찾을 수 없습니다.", 404);
    if (result === "already") return jsonError("이미 처리한 신고입니다.", 409);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("admin-report-resolve", error);
    return jsonError("신고를 처리하지 못했습니다.", 503);
  }
}
