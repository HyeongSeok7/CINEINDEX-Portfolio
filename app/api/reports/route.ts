import { getCurrentUser } from "@/app/auth-user";
import { createReviewReport } from "@/lib/account-data";
import { withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("리뷰를 신고하려면 로그인해 주세요.", 401);
  const parsed = await readJsonRequest(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value as Record<string, unknown> | null;
  const reviewId = typeof body?.reviewId === "string" ? body.reviewId : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!reviewId || reviewId.length > 80 || reason.length < 10 || reason.length > 500)
    return jsonError("신고 사유를 10~500자로 입력해 주세요.", 400);
  try {
    if (!await withinWriteLimit(user.userId, "review-report", 5, 3600))
      return jsonError("신고 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    const result = await createReviewReport(reviewId, user.userId, reason);
    if (result === "missing") return jsonError("리뷰를 찾을 수 없습니다.", 404);
    if (result === "own") return jsonError("내 리뷰는 신고할 수 없습니다.", 400);
    if (result === "duplicate") return jsonError("이미 신고한 리뷰입니다. 관리자 검토를 기다려 주세요.", 409);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("review-report-create", error);
    return jsonError("신고를 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
