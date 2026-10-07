import { toNextJsHandler } from "better-auth/next-js";
import { auth, authEmailDelivery } from "@/lib/auth";
import { readJsonRequest, sameOrigin } from "@/lib/http";

export const runtime = "nodejs";
const handlers = toNextJsHandler(auth);
export async function GET(request: Request) {
  if (!new URL(request.url).pathname.endsWith("/verify-email")) return handlers.GET(request);
  const state = { failed: false };
  return authEmailDelivery.run(state, async () => {
    try {
      const response = await handlers.GET(request);
      if (!state.failed) return response;
    } catch (error) {
      if (!state.failed) throw error;
    }
    return Response.redirect(new URL("/settings?email_delivery_failed=1", request.url), 303);
  });
}

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  if (path.endsWith("/update-user")) {
    if (!sameOrigin(request)) return Response.json({ code: "INVALID_ORIGIN", message: "요청 출처를 확인할 수 없습니다." }, { status: 403 });
    const parsed = await readJsonRequest(request.clone(), 2048);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value;
    if (input && typeof input === "object" && !Array.isArray(input) && Object.hasOwn(input, "name")) {
      const name = (input as { name?: unknown }).name;
      if (typeof name !== "string" || !name.trim() || name.length > 80 || name !== name.trim() || /[\x00-\x1f\x7f]/.test(name))
        return Response.json({ code: "INVALID_NAME", message: "이름은 줄바꿈 없이 1~80자로 입력해 주세요." }, { status: 400 });
    }
  }
  if (path.endsWith("/change-email")) {
    if (!sameOrigin(request)) return Response.json({ code: "INVALID_ORIGIN", message: "요청 출처를 확인할 수 없습니다." }, { status: 403 });
    const session = await auth.api.getSession({ headers: request.headers });
    // Better Auth's default flow sends directly to the new inbox for an
    // unverified account. Require current-address confirmation for everyone.
    if (!session) return Response.json({ code: "UNAUTHORIZED", message: "로그인이 필요합니다." }, { status: 401 });
    if (!session.user.emailVerified) return Response.json({ code: "CURRENT_EMAIL_UNVERIFIED", message: "현재 이메일 인증을 마친 후 변경해 주세요." }, { status: 403 });
  }
  // Password-reset requests intentionally stay indistinguishable for known
  // and unknown addresses; a delivery-specific result would expose accounts.
  const reportsDelivery = ["/sign-up/email", "/sign-in/email", "/send-verification-email", "/change-email"].some(suffix => path.endsWith(suffix));
  if (!reportsDelivery) return handlers.POST(request);
  const state = { failed: false };
  return authEmailDelivery.run(state, async () => {
    const response = await handlers.POST(request);
    if (!state.failed) return response;
    // A sign-up may have persisted the account before delivery failed. Keep
    // that fact explicit in the client message so the user can retry delivery.
    return Response.json({ code: "EMAIL_DELIVERY_FAILED", message: "메일 발송에 실패했습니다. 잠시 후 다시 요청해 주세요." }, { status: 503 });
  });
}
