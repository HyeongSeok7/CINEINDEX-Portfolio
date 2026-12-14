import { test, expect } from "@playwright/test";

test("the homepage sends a usable search before the delayed TMDB catalog", async ({ baseURL }) => {
  const response = await fetch(baseURL + "/", { headers: { "Accept-Encoding": "identity" } });
  expect(response.ok).toBeTruthy();
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let html = "";
  let searchWasSentFirst = false;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    html += decoder.decode(chunk.value, { stream: true });
    if (html.includes('id="home-movie-search"') && html.includes("영화 목록을 불러오는 중입니다.")
      && !html.includes("테스트 스릴러")) searchWasSentFirst = true;
  }
  expect(searchWasSentFirst).toBeTruthy();
  expect(html).toContain("테스트 스릴러");
});

test("compare across search, rankings and box office, then share and remove films", async ({ page, browser }) => {
  await page.goto("/search");
  const skip = page.getByRole("link", { name: "본문으로 바로가기" });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#site-content")).toBeFocused();

  const thriller = page.getByRole("button", { name: "비교 담기 · 테스트 스릴러", exact: true });
  await expect(thriller).toBeEnabled();
  await thriller.focus();
  await page.keyboard.press("Space");
  await expect(thriller).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("한 편 더 담아 주세요")).toBeVisible();

  await page.goto("/rankings/tmdb");
  const longFilm = page.getByRole("button", { name: "비교 담기 · 테스트 긴 영화", exact: true });
  const rankedRow = page.getByRole("listitem").filter({ has: longFilm });
  const movieLink = rankedRow.getByRole("link", { name: "테스트 긴 영화", exact: true });
  await expect(movieLink).toBeVisible();
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const votes = await rankedRow.getByText("1,000표", { exact: true }).boundingBox();
    const action = await longFilm.boundingBox();
    const row = await rankedRow.boundingBox();
    expect(action!.y - (votes!.y + votes!.height)).toBeGreaterThanOrEqual(0);
    expect(action!.y - (votes!.y + votes!.height)).toBeLessThanOrEqual(12);
    expect(action!.x + action!.width).toBeLessThan(row!.x + row!.width);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await rankedRow.screenshot({ path: `outputs/ranking-compare-${width}.png` });
  }
  await movieLink.focus();
  await page.keyboard.press("Tab");
  await expect(longFilm).toBeFocused();
  await page.keyboard.press("Space");
  await expect(longFilm).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/rankings\/tmdb$/);
  await movieLink.click();
  await expect(page).toHaveURL(/\/movie\/tmdb-910003$/);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("/box-office?date=20250102");
  const boxOfficeFilm = page.getByRole("button", { name: "비교 담기 · 모바일 레이아웃 검증 영화" });
  await boxOfficeFilm.click();
  await expect(boxOfficeFilm).toHaveAttribute("aria-pressed", "true");
  await page.goto("/search");
  await expect(thriller).toHaveAttribute("aria-pressed", "true");
  const space = page.getByRole("button", { name: "비교 담기 · 테스트 우주 여행", exact: true });
  await space.click();
  await expect(space).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("최대 3편까지 담을 수 있어요.").last()).toBeVisible();

  await page.getByRole("link", { name: "비교하기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "영화 비교", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);
  const tmdb = page.getByRole("article", { name: "테스트 스릴러", exact: true });
  await expect(tmdb.getByText("115분")).toBeVisible();
  await expect(tmdb.getByText("8.5", { exact: true })).toBeVisible();
  await expect(tmdb.getByText("가상 구독 서비스", { exact: false })).toBeVisible();
  await expect(page.getByRole("article", { name: "테스트 긴 영화" }).getByText("시청처 확인 불가")).toBeVisible();
  const kobis = page.getByRole("article", { name: "모바일 레이아웃 검증 영화" });
  await expect(kobis.getByText("100분")).toBeVisible();
  await expect(kobis.getByText("연결된 TMDB 정보 없음")).toHaveCount(2);

  const guest = await browser.newContext();
  try {
    const shared = await guest.newPage();
    await shared.goto(page.url());
    await expect(shared.getByRole("article")).toHaveCount(3);
    await expect(shared.getByRole("link", { name: "로그인", exact: true })).toBeVisible();
  } finally { await guest.close(); }

  await page.getByRole("link", { name: "테스트 긴 영화 비교에서 빼기" }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 780 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.screenshot({ path: "outputs/comparison-mobile.png", fullPage: true });

  await page.goto("/search?advanced=1");
  await expect(page.getByLabel("시청처", { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(longFilm).toHaveAttribute("aria-pressed", "false");
});

test("verified aliases compare as one film and use the correct site rating scale", async ({ page }) => {
  await page.goto("/compare?movies=kobis-20259999,tmdb-910004,tmdb-910002,tmdb-910001");
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByText(/같은 작품으로 확인된 영화/)).toBeVisible();
  const linked = page.getByRole("article", { name: "연결 검증용 드라마" });
  await expect(linked.getByText("6.5", { exact: true })).toBeVisible();
  await expect(linked.getByText("4.5", { exact: true })).toBeVisible();
  await expect(linked.getByText("/ 5", { exact: false })).toBeVisible();
  await page.screenshot({ path: "outputs/cineindex-comparison.jpg", type: "jpeg", quality: 86, fullPage: true, style: "nextjs-portal { display: none; }" });
  await page.getByRole("link", { name: "연결 검증용 드라마 비교에서 빼기" }).click();
  await expect(page).toHaveURL(/movies=tmdb-910002$/);
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("link", { name: "비교할 영화 더 담기" }).click();
  await expect(page.getByRole("button", { name: "비교 담기 · 테스트 스릴러", exact: true })).toHaveAttribute("aria-pressed", "true");
});
