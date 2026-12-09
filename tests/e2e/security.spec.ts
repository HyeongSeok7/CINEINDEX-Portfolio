import { expect, test, type APIRequestContext } from "@playwright/test";

const origin = "http://localhost:3017";
const headers = { Origin: origin };
const password = "E2E-Only-Password-2026!";

async function signIn(request: APIRequestContext, account: string) {
  const response = await request.post("/api/auth/sign-in/email", {
    data: { email: account + "@example.invalid", password },
    headers,
  });
  expect(response.ok()).toBe(true);
}

test("public pages send browser security headers and the sign-in form still works", async ({ page }) => {
  const response = await page.goto("/sign-in");
  expect(response?.ok()).toBe(true);
  expect(await response?.headerValue("content-security-policy")).toContain("frame-ancestors 'none'");
  expect(await response?.headerValue("x-frame-options")).toBe("DENY");
  expect(await response?.headerValue("x-content-type-options")).toBe("nosniff");
  expect(await response?.headerValue("referrer-policy")).toBe("same-origin");

  await page.getByRole("textbox", { name: "이메일" }).fill("member@example.invalid");
  await page.getByLabel("비밀번호", { exact: true }).fill(password);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("link", { name: "내 취향", exact: true })).toBeVisible();
});

test("review ownership and account deletion are enforced by the server", async ({ browser, context }) => {
  const owner = context.request;
  await signIn(owner, "security-member");
  const peerContext = await browser.newContext();
  try {
    const peer = peerContext.request;
    await signIn(peer, "member");
    const created = await owner.post("/api/reviews", {
      data: { movieId: "tmdb-910001", rating: 8, body: "계정 권한 검증용 리뷰", spoiler: false },
      headers,
    });
    expect(created.ok()).toBe(true);
    const review = await created.json() as { id: string };

    const nonOwnerDeletion = await peer.delete("/api/reviews/" + review.id, { headers });
    expect(nonOwnerDeletion.status()).toBe(403);
    const nonAdminDeletion = await peer.delete("/api/admin/reviews/" + review.id, {
      data: { reason: "테스트용 요청" },
      headers,
    });
    expect(nonAdminDeletion.status()).toBe(403);

    const invalidDeletion = await owner.delete("/api/account", {
      data: { password: "Invalid-Test-Password", confirmation: "계정 삭제" },
      headers,
    });
    expect(invalidDeletion.status()).toBe(400);
    const ownReview = await owner.delete("/api/reviews/" + review.id, { headers });
    expect(ownReview.ok()).toBe(true);
    const ownAccount = await owner.delete("/api/account", {
      data: { password, confirmation: "계정 삭제" },
      headers,
    });
    expect(ownAccount.ok()).toBe(true);

    const previousSession = await owner.post("/api/taste", {
      data: { action: "reset" },
      headers,
    });
    expect(previousSession.status()).toBe(401);
  } finally {
    await peerContext.close();
  }
});
