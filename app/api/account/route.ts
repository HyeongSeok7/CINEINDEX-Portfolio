import { headers } from "next/headers";
import { getCurrentUser } from "@/app/auth-user";
import { auth } from "@/lib/auth";
import { deleteMemberData } from "@/lib/account-data";
import { isAdmin, withinWriteLimit } from "@/lib/data";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("로그인이 필요합니다.", 401);
  const parsed = await readJsonRequest(request);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value as Record<string, unknown> | null;
  const password = typeof input?.password === "string" ? input.password : "";
  if (!password || password.length > 128 || input?.confirmation !== "계정 삭제")
    return jsonError("비밀번호와 확인 문구를 입력해 주세요.", 400);
  try {
    if (await isAdmin(user.userId, user.email)) return jsonError("관리자 계정은 이 화면에서 삭제할 수 없습니다.", 403);
    if (!await withinWriteLimit(user.userId, "account-delete", 5, 3600))
      return jsonError("확인 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    // Better Auth verifies the credential with the same hasher used for login.
    // The account and all dependent records are deleted only after it succeeds.
    try {
      const verified = await auth.api.verifyPassword({ body: { password }, headers: await headers() });
      if (!verified.status) return jsonError("현재 비밀번호를 확인해 주세요.", 400);
    } catch { return jsonError("현재 비밀번호를 확인해 주세요.", 400); }
    const result = await deleteMemberData(user.userId);
    if (result === "admin") return jsonError("관리자 계정은 이 화면에서 삭제할 수 없습니다.", 403);
    if (result === "missing") return jsonError("계정을 찾을 수 없습니다. 다시 로그인해 주세요.", 401);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("account-delete", error);
    return jsonError("계정을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
