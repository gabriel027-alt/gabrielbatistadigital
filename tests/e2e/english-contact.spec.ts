import { expect, test } from "@playwright/test";

test("English inquiries open an email brief while the Portuguese route retains WhatsApp", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  const inquiry = page.locator('[data-hero-pitch] a[data-track-place="topo"]');
  const href = (await inquiry.getAttribute("href"))!;
  expect(href).toMatch(/^mailto:gabrielbatista\.digital@gmail\.com\?/);
  const query = new URLSearchParams(href.split("?")[1]);
  expect(query.get("subject")).toBe("Website project inquiry");
  expect(query.get("body")).toContain("Business name:");
  await expect(page.locator('[data-contact-panel]')).toHaveAttribute("href", href);
  await page.getByText("Can we work together without meetings?", { exact: true }).click();
  await expect(page.locator("main")).toContainText("I work remotely from Brazil");
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.goto("/");
  await expect(page.locator('[data-hero-pitch] a[data-track-place="topo"]')).toHaveAttribute("href", /wa\.me\/5538998267717/);
});
