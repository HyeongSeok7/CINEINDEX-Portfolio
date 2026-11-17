import { test, expect, webkit, type Browser, type Page } from "@playwright/test";

const title = "모바일 레이아웃 검증 영화";
const posterSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750"><rect width="500" height="750" fill="#233947"/><circle cx="250" cy="280" r="120" fill="#e8ac63"/><text x="250" y="570" text-anchor="middle" fill="#f3f1eb" font-size="42" font-family="sans-serif">TEST MOVIE</text></svg>';

async function expectNoHorizontalScroll(page: Page) {
  await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= window.innerWidth)).toBeTruthy();
}

async function verifyBoxOfficeLayout(browser: Browser, engine: string) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "ko-KR" });
  try {
    const page = await context.newPage();
    await page.route("**/e2e-mobile-poster.jpg", route => route.fulfill({ contentType: "image/svg+xml", body: posterSvg }));
    await page.goto("/box-office?date=20250102");
    const entry = page.getByRole("link", { name: new RegExp(title) });
    await expect(entry).toBeVisible();
    const date = page.getByLabel("집계 날짜", { exact: true });
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expectNoHorizontalScroll(page);
      const bounds = await date.evaluate(input => {
        const field = input.getBoundingClientRect();
        const content = input.closest(".content-wrap")!.getBoundingClientRect();
        return { left: field.left, right: field.right, contentLeft: content.left, contentRight: content.right, width: field.width };
      });
      expect(bounds.left).toBeGreaterThanOrEqual(bounds.contentLeft);
      expect(bounds.right).toBeLessThanOrEqual(bounds.contentRight);
      expect(bounds.width).toBeLessThanOrEqual(360);
      await expect(page.getByRole("button", { name: "달력에서 날짜 선택", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "조회", exact: true })).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `outputs/box-office-mobile-${engine}.png`, fullPage: true });
    await date.fill("2025-01-03");
    await page.getByRole("button", { name: "조회", exact: true }).click();
    await expect(page).toHaveURL(/date=2025-01-03/);
    await expect(date).toHaveValue("2025-01-03");
    await expect(entry).toHaveAttribute("href", "/box-office/movie/20250002?date=20250103");
    await entry.click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    const poster = page.getByRole("img", { name: `${title} 포스터`, exact: true });
    await expect(poster).toBeVisible();
    await expect.poll(() => poster.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    for (const width of [320, 375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expectNoHorizontalScroll(page);
      const bounds = await poster.boundingBox();
      expect(bounds).not.toBeNull();
      expect(Math.abs(bounds!.x + bounds!.width / 2 - width / 2)).toBeLessThanOrEqual(1);
      await expect(page.locator("figure figcaption")).toHaveCSS("text-align", "center");
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `outputs/box-office-poster-mobile-${engine}.png`, fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expectNoHorizontalScroll(page);
    const posterBox = await poster.boundingBox();
    const headingBox = await page.getByRole("heading", { name: title, exact: true }).boundingBox();
    expect(posterBox!.x + posterBox!.width).toBeLessThan(headingBox!.x);
  } finally { await context.close(); }
}

test("mobile box office bounds its date field, submits dates and centers the poster in Chromium", async ({ browser }) => {
  await verifyBoxOfficeLayout(browser, "chromium");
});

test("mobile box office date field and poster stay inside the viewport in WebKit", async () => {
  const browser = await webkit.launch();
  try { await verifyBoxOfficeLayout(browser, "webkit"); }
  finally { await browser.close(); }
});
