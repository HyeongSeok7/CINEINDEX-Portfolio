import { test, expect, type BrowserContext } from "@playwright/test";

async function signIn(context: BrowserContext, account = "member") {
  const response = await context.request.post("/api/auth/sign-in/email", { data: { email: `${account}@example.invalid`, password: "E2E-Only-Password-2026!" }, headers: { Origin: "http://localhost:3017" } });
  expect(response.ok()).toBeTruthy();
}

test("taste settings save, edit, skip and reset without changing the user's library", async ({ page, context }) => {
  await signIn(context);
  await page.goto("/me");
  await page.getByRole("link", { name: "취향 고르기", exact: true }).waitFor();
  await page.screenshot({ path: "outputs/taste-prompt-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "outputs/taste-prompt-mobile.png", fullPage: true });
  await page.getByRole("link", { name: "취향 고르기", exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("checkbox", { name: "SF", exact: true }).check();
  await page.getByRole("button", { name: /좋아하는 영화도 고르기/ }).click();
  await page.getByLabel("영화 제목", { exact: true }).fill("테스트드라마");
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

test("unified search combines viewing filters and preserves them through pagination and chip removal", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /조건으로 영화 찾기/ }).click();
  await expect(page).toHaveURL(/\/search\?advanced=1/);
  await expect(page.getByRole("combobox", { name: "시청처", exact: true })).toBeVisible();
  const choose = async (label: string, option: string) => {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  await choose("장르", "스릴러");
  await choose("시청처", "Netflix");
  await choose("상영시간", "120분 이하");
  await choose("개봉 시기", "최근 5년");
  await page.getByRole("button", { name: "조건 적용하기" }).click();
  await expect(page.getByRole("heading", { name: "테스트 스릴러", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "테스트 긴 영화", exact: true })).toHaveCount(0);
  await expect(page.locator(".film-popularity").first()).toHaveAttribute("data-popularity", "300");
  await page.getByRole("link", { name: "다음", exact: true }).click();
  await expect(page.getByRole("heading", { name: "테스트 대여 스릴러", exact: true })).toBeVisible();
  await expect(page.locator(".film-popularity").first()).toHaveAttribute("data-popularity", "150");
  expect(new URL(page.url()).searchParams.get("maxRuntime")).toBe("120");
  expect(new URL(page.url()).searchParams.get("period")).toBe("recent");
  await expect(page.getByRole("combobox", { name: "시청처", exact: true })).toHaveText("Netflix");
  await page.getByRole("link", { name: "시청처 Netflix 조건 지우기", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "시청처", exact: true })).toHaveText("전체 시청처");
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  expect(new URL(page.url()).searchParams.get("maxRuntime")).toBe("120");
  await page.screenshot({ path: "outputs/search-filters-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: "outputs/search-filters-mobile.png", fullPage: true });
  await choose("시청처", "조회 실패 테스트");
  await page.getByRole("button", { name: "조건 적용하기" }).click();
  await expect(page.getByText(/조건에 맞는 영화를 잠시 불러올 수 없습니다/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "테스트 스릴러", exact: true })).toHaveCount(0);
});

test("TMDB popularity order survives title paging and combined filters despite different detail scores", async ({ page }) => {
  await page.goto("/search?q="+encodeURIComponent("인기정렬검증"));
  await expect(page.locator(".film-card h3").first()).toHaveText("인기 정렬 검증 45");
  const firstScores=await page.locator(".film-popularity").evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute("data-popularity"))));
  expect(firstScores).toEqual(Array.from({length:20},(_,index)=>45-index));
  await page.getByRole("link",{name:"다음",exact:true}).click();
  await expect(page.locator(".film-popularity").first()).toHaveAttribute("data-popularity","25");
  const secondScores=await page.locator(".film-popularity").evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute("data-popularity"))));
  expect(secondScores).toEqual(Array.from({length:20},(_,index)=>25-index));
  expect(Math.min(...firstScores)).toBeGreaterThan(Math.max(...secondScores));
  await page.goto("/search?q="+encodeURIComponent("인기정렬검증")+"&provider=8&maxRuntime=120&access=flatrate");
  await expect(page.locator(".film-card h3").first()).toHaveText("인기 정렬 검증 45");
  await expect(page.locator(".film-popularity").first()).toHaveAttribute("data-popularity","45");
  const filtered=await page.locator(".film-popularity").evaluateAll(nodes=>nodes.map(node=>Number(node.getAttribute("data-popularity"))));
  expect(filtered).toEqual(Array.from({length:45},(_,index)=>45-index));
});

test("title search applies every selected condition and old movie-night links reach the unified form", async ({ page }) => {
  await page.goto("/tonight?find=1&genre=53&provider=8&period=recent&access=flatrate");
  await expect(page).toHaveURL(/\/search\?/);
  expect(new URL(page.url()).searchParams.get("genre")).toBe("스릴러");
  expect(new URL(page.url()).searchParams.get("maxRuntime")).toBe("120");
  await page.getByLabel("영화 제목", { exact: true }).fill("테스트");
  for (const [label, option] of [["제작 국가", "한국"], ["관람등급", "15세 이상"]]) {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
  await page.getByRole("button", { name: "영화 찾기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "테스트 스릴러", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "테스트 긴 영화", exact: true })).toHaveCount(0);
  // Netflix rental + another service's subscription is NOT a Netflix subscription.
  await expect(page.getByRole("heading", { name: "테스트 대여 스릴러", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("영화 제목", { exact: true })).toHaveValue("테스트");
  await page.getByRole("combobox", { name: "상영시간", exact: true }).click();
  await page.getByRole("option", { name: "90분 이하", exact: true }).click();
  await page.getByRole("button", { name: "조건 적용하기" }).click();
  await expect(page.getByRole("heading", { name: "이 검색 범위에서 영화를 찾지 못했어요", exact: true })).toBeVisible();
  await expect(page.getByLabel("영화 제목", { exact: true })).toHaveValue("테스트");
  await page.getByRole("link", { name: "모든 검색 조건 지우기", exact: true }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole("heading", { name: "테스트 긴 영화", exact: true })).toBeVisible();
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

test("top-rated statistics show exact KOBIS movie titles even when that movie is outside the current library filter", async ({ page, context }) => {
  await signIn(context);
  const review = await context.request.post("/api/reviews", { data: { movieId: "kobis-20250001", rating: 10, body: "KOBIS 통계 제목 검증", spoiler: false }, headers: { Origin: "http://localhost:3017" } });
  expect(review.ok()).toBeTruthy();
  await page.goto("/me?view=reviews&q=" + encodeURIComponent("기존 평점 기능"));
  await expect(page.locator("#my-library .review-item")).toHaveCount(1);
  await page.locator("summary").filter({ hasText: "내 영화 통계" }).click();
  const topRated = page.locator('section[aria-labelledby="stats-top-title"]');
  const koreanMovie = topRated.getByRole("link", { name: /통계 검증용 한국 영화/ });
  await expect(koreanMovie).toBeVisible();
  await expect(koreanMovie).toHaveAttribute("href", "/box-office/movie/20250001");
  await expect(topRated.getByRole("link", { name: /테스트 스릴러/ })).toBeVisible();
  await expect(topRated.locator("ol li")).toHaveCount(2);
  await page.screenshot({ path: "outputs/statistics-kobis-title.png", fullPage: true });
  await koreanMovie.click();
  await expect(page.getByRole("heading", { name: "통계 검증용 한국 영화", exact: true })).toBeVisible();
});

test("home and catalog title search ignore spacing without losing sequels, popularity order or advanced filters", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("영화 제목으로 찾기", { exact: true }).fill("더퍼지");
  await page.getByRole("button", { name: "검색", exact: true }).click();
  const expected = ["더 퍼지: 거리의 반란", "더 퍼지: 심판의 날", "더퍼지"];
  await expect(page.locator(".film-card h3")).toHaveText(expected);
  await expect(page.locator(".film-popularity")).toHaveCount(3);
  expect(await page.locator(".film-popularity").evaluateAll(nodes => nodes.map(node => Number(node.getAttribute("data-popularity"))))).toEqual([200, 100, 50]);
  await page.getByLabel("영화 제목", { exact: true }).fill("더 퍼지");
  await page.getByRole("button", { name: "영화 찾기", exact: true }).click();
  await expect(page.locator(".film-card h3")).toHaveText(expected);
  await page.getByLabel("영화 제목", { exact: true }).fill("더 퍼 지");
  await page.getByRole("button", { name: "영화 찾기", exact: true }).click();
  await expect(page.locator(".film-card h3")).toHaveText(expected);
  await page.goto("/search?q=" + encodeURIComponent("더퍼지") + "&genre=" + encodeURIComponent("스릴러") + "&provider=8&access=flatrate&maxRuntime=120");
  await expect(page.getByRole("heading", { name: "영화 찾기", exact: true })).toBeVisible();
  await expect(page.locator(".film-card").first()).toBeVisible();
  await expect(page.locator(".film-card h3")).toHaveText([expected[0], expected[2]]);
  await expect(page.getByLabel("영화 제목", { exact: true })).toHaveValue("더퍼지");
  await page.screenshot({ path: "outputs/search-without-spaces.png", fullPage: true });
});
