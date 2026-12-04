import { expect, test } from "@playwright/test";

// Build with test-only NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_ADS_ID; Google requests are intercepted below.
for (const width of [390, 1440]) {
  test(`clinic consent at ${width}px loads Google only after acceptance`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const requests: string[] = [];
    await page.route(/https:\/\/.*(googletagmanager\.com|google-analytics\.com|googleadservices\.com|doubleclick\.net).*/, async route => {
      requests.push(route.request().url());
      await route.fulfill({ status: 200, body: "" });
    });
    await page.goto("/clinicas?gclid=consent-audit-test");
    const banner = page.locator("[data-consent-banner]");
    await expect(banner).toBeVisible();
    expect(requests).toHaveLength(0);
    await page.screenshot({ path: `/tmp/clinics-consent-${width}.png`, fullPage: false });
    const contact = page.locator('[data-track-place="clinicas-topo"]');
    await contact.scrollIntoViewIfNeeded();
    const a = await banner.boundingBox(), b = await contact.boundingBox();
    expect(a && b && (a.y + a.height <= b.y || b.y + b.height <= a.y || a.x + a.width <= b.x || b.x + b.width <= a.x)).toBeTruthy();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-consent="reject"]').click();
    await page.reload();
    await expect(banner).toHaveCount(0);
    expect(requests).toHaveLength(0);
    await page.getByRole("button", { name: /cookies/i }).click();
    await page.locator('[data-consent="accept"]').click();
    await expect.poll(() => requests.filter(u => u.includes("/gtag/js")).length).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem("gb-consent"))).toBe("granted");
    expect(await page.evaluate(() => location.search)).toContain("gclid=consent-audit-test");
    await page.reload();
    await expect(banner).toHaveCount(0);
    await expect.poll(() => requests.filter(u => u.includes("/gtag/js")).length).toBe(2);
  });
}
