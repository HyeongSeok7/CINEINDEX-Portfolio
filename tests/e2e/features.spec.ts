import { test, expect, type BrowserContext } from "@playwright/test";

async function signIn(context: BrowserContext, account = "member") {
  const response = await context.request.post("/api/auth/sign-in/email", { data: { email: `${account}@example.invalid`, password: "E2E-Only-Password-2026!" }, headers: { Origin: "http://localhost:3017" } });
  expect(response.ok()).toBeTruthy();
}

test("taste settings save, edit, skip and reset without changing the user's library", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/me/taste");
  await page.getByRole("checkbox", { name: "SF", exact: true }).check();
  await page.getByRole("button", { name: /좋아하는 영화도 고르기/ }).click();
  await page.getByLabel("영화 제목", { exact: true }).fill("테스트 드라마");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  await page.getByRole("button", { name: /테스트 드라마.*선택/ }).click();
  await page.getByRole("button", { name: "이 취향으로 추천받기", exact: true }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByRole("heading", { name: "나를 위한 추천" })).toBeVisible();
  await expect(page.getByText("설정한 SF 선호 반영", { exact: true })).toBeVisible();
  await page.goto("/me/taste");
  await expect(page.getByRole("checkbox", { name: "SF", exact: true })).toBeChecked();
  await expect(page.getByRole("button", { name: "테스트 드라마 선택 해제", exact: true })).toBeVisible();
  await page.screenshot({ path: "outputs/taste-settings-desktop.png", fullPage: true });
  await page.getByRole("button", { name: "설정한 취향 초기화" }).click();
  await expect(page).toHaveURL(/\/me$/);
  await page.goto("/me/taste");
  await expect(page.getByRole("checkbox", { name: "SF", exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "지금은 건너뛰기" }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByText("아직 보고 싶은 영화 기록이 없습니다.", { exact: true })).toBeVisible();
});

test("tonight combines filters, preserves selections and handles provider outages without fallback movies", async ({ page }) => {
  await page.goto("/tonight");
  await page.getByLabel("장르", { exact: true }).selectOption("53");
  await page.getByLabel("시청처", { exact: true }).selectOption("8");
  await page.getByLabel("이용 방식", { exact: true }).selectOption("flatrate");
  await page.getByRole("button", { name: "조건에 맞는 영화 찾기" }).click();
  await expect(page.getByRole("heading", { name: "테스트 스릴러", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "테스트 긴 영화", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("시청처", { exact: true })).toHaveValue("8");
  await page.screenshot({ path: "outputs/tonight-desktop-check.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: "outputs/tonight-mobile-check.png", fullPage: true });
  await page.getByLabel("시청처", { exact: true }).selectOption("97");
  await page.getByRole("button", { name: "조건에 맞는 영화 찾기" }).click();
  await expect(page.getByText(/조건에 맞는 영화를 잠시 불러올 수 없습니다/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "테스트 스릴러", exact: true })).toHaveCount(0);
});

test("operational dashboard is administrator-only and shows observed upstream failures", async ({ page, context, browser }) => {
  await signIn(context);
  await page.goto("/admin/operations");
  await expect(page.getByRole("heading", { name: "관리자 권한이 필요합니다" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "제공처 응답과 오류" })).toHaveCount(0);
  const admin = await browser.newContext();
  await signIn(admin, "admin");
  const adminPage = await admin.newPage();
  await adminPage.goto("/admin/operations");
  await expect(adminPage.getByRole("heading", { name: "서비스 운영 현황" })).toBeVisible();
  await expect(adminPage.getByText("TMDB · 조건 검색", { exact: true })).toBeVisible();
  await adminPage.screenshot({ path: "outputs/operations-desktop-check.png", fullPage: true });
  await admin.close();
});

test("existing movie review and favorite writes continue working after the new integrations", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/movie/tmdb-910002");
  const review = await context.request.post("/api/reviews", { data: { movieId: "tmdb-910002", rating: 8, body: "기존 평점 기능 회귀 검증", spoiler: false }, headers: { Origin: "http://localhost:3017" } });
  expect(review.ok()).toBeTruthy();
  await page.reload();
  await expect(page.locator(".review-item").getByText("기존 평점 기능 회귀 검증", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "보고 싶은 영화에 저장", exact: true }).click();
  await expect(page.getByRole("button", { name: "보고 싶은 영화에 저장됨", exact: true })).toBeVisible();
  const wrongOrigin = await context.request.post("/api/taste", { data: { action: "reset" }, headers: { Origin: "https://untrusted.example" } });
  expect(wrongOrigin.status()).toBe(403);
});
