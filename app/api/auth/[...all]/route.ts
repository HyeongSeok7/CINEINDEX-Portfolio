import { toNextJsHandler } from "better-auth/next-js";
import { auth, authEmailDelivery } from "@/lib/auth";

export const runtime = "nodejs";
const handlers = toNextJsHandler(auth);
export const GET = handlers.GET;

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  // Password-reset requests intentionally stay indistinguishable for known
  // and unknown addresses; a delivery-specific result would expose accounts.
  const reportsDelivery = ["/sign-up/email", "/sign-in/email", "/send-verification-email"].some(suffix => path.endsWith(suffix));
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
