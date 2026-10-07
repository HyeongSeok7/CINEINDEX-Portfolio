import { auth } from "@/lib/auth";
import { jsonError, readJsonRequest, sameOrigin } from "@/lib/http";

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return jsonError("요청 출처를 확인할 수 없습니다.", 403);
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return jsonError("로그인이 필요합니다.", 401);

  const parsed = await readJsonRequest(request, 1024);
  if (!parsed.ok) return parsed.response;
  const input = parsed.value;
  if (!input || typeof input !== "object" || Array.isArray(input) || typeof (input as { name?: unknown }).name !== "string")
    return jsonError("표시할 이름을 입력해 주세요.", 400);
  const name = (input as { name: string }).name.trim();
  if (!name || name.length > 80 || /[\x00-\x1f\x7f]/.test(name))
    return jsonError("이름은 줄바꿈 없이 1~80자로 입력해 주세요.", 400);
  if (session.user.name === name) return Response.json({ ok: true, name });

  try {
    const response = await auth.api.updateUser({
      body: { name },
      headers: request.headers,
      asResponse: true,
    });
    if (!response.ok) return jsonError("이름을 변경하지 못했습니다. 다시 시도해 주세요.", response.status >= 500 ? 503 : 400);
    // Preserve Better Auth's Set-Cookie header when it refreshes the session.
    return response;
  } catch (error) {
    console.error("account-profile-update", error instanceof Error ? error.message : "unknown");
    return jsonError("이름을 변경하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
