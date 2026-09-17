import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home page renders and has no serious/critical axe violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Guiding Your Every Step." })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});

test("header nav links scroll to their sections", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Features" }).click();
  await expect(page.locator("#features")).toBeInViewport();
});

test("FAQ starts with the first row open and only one row open at a time", async ({ page }) => {
  await page.goto("/");
  const firstQuestion = page.getByRole("button", { name: "What is CUE?" });
  const secondQuestion = page.getByRole("button", { name: "How does CUE help users?" });

  await expect(firstQuestion).toHaveAttribute("aria-expanded", "true");

  await secondQuestion.click();
  await expect(secondQuestion).toHaveAttribute("aria-expanded", "true");
  await expect(firstQuestion).toHaveAttribute("aria-expanded", "false");
});

test("download CTA links to a version-named APK", async ({ page }) => {
  await page.goto("/");
  const downloadLink = page.locator("#download").getByRole("link", { name: "Download CUE", exact: true });
  await expect(downloadLink).toHaveAttribute("href", /^\/android\/cue-.*\.apk$/);
});

test("mobile menu opens, traps to Escape, and returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const menuButton = page.getByRole("button", { name: "Menu" });
  await menuButton.click();
  await expect(page.locator("#site-nav")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.locator("#site-nav")).toBeHidden();
  await expect(menuButton).toBeFocused();
});

test("footer legal links resolve to real routes, not 404s", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy Policy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();

  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Terms & Conditions" })).toBeVisible();
});

test("robots.txt disallows the admin portal and download route", async ({ page, request }) => {
  const response = await request.get("/robots.txt");
  const body = await response.text();
  expect(body).toContain("Disallow: /super-admin");
  expect(body).toContain("Disallow: /android/");
});
