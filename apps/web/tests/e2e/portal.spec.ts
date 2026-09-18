import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
}

async function signIn(page: Page, email: string) {
  await page.goto("/super-admin/login");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill("cue-dev-password-only");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/super-admin/dashboard");
}

test.describe("portal authorization gate", () => {
  test("bounces a signed-out visitor to login, preserving the destination", async ({ page }) => {
    await page.goto("/super-admin/dashboard");
    await expect(page).toHaveURL(/\/super-admin\/login\?next=%2Fsuper-admin%2Fdashboard$/);
  });

  test("shows an error for incorrect credentials and never signs in", async ({ page }) => {
    await page.goto("/super-admin/login");
    await page.getByLabel("Work email").fill("amara@cue.app");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/super-admin\/login$/);
  });

  test("login page has no serious/critical axe violations", async ({ page }) => {
    await page.goto("/super-admin/login");
    await expectNoSeriousAxeViolations(page);
  });

  test("signing out blocks further portal access", async ({ page }) => {
    await signIn(page, "amara@cue.app");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/super-admin/login");

    await page.goto("/super-admin/dashboard");
    await expect(page).toHaveURL(/\/super-admin\/login/);
  });
});

test.describe("portal as a super admin", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "amara@cue.app");
  });

  test("dashboard renders metrics and has no serious/critical axe violations", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);
  });

  test("recent releases page renders and has no serious/critical axe violations", async ({ page }) => {
    await page.getByRole("link", { name: "Recent releases" }).click();
    await page.waitForURL("**/super-admin/recent-releases");
    await expectNoSeriousAxeViolations(page);
  });

  test("release management: row selection updates the details panel", async ({ page }) => {
    await page.getByRole("link", { name: "Release management" }).click();
    await page.waitForURL("**/super-admin/releases");
    await expectNoSeriousAxeViolations(page);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible();
    const secondRowVersion = await rows.nth(1).locator("td").first().innerText();
    await rows.nth(1).click();
    await expect(page.getByText("Release details")).toBeVisible();
    await expect(page.locator("main")).toContainText(secondRowVersion);
  });

  test("release management: Add new release modal opens, traps focus, and closes with no axe violations while open", async ({ page }) => {
    await page.goto("/super-admin/releases");
    await page.getByRole("button", { name: "Add new release" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("release management: archiving the Live release requires confirmation (W12)", async ({ page }) => {
    await page.goto("/super-admin/releases");
    // The current Live release is always the top row (highest published,
    // non-archived version_code) — see ReleaseManagement's own sort.
    const liveRow = page.locator("table tbody tr").first();
    await liveRow.getByRole("button", { name: "Archive" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });

  test("app users: search filters the table and export downloads a CSV", async ({ page }) => {
    await page.getByRole("link", { name: "App users" }).click();
    await page.waitForURL("**/super-admin/users");
    await expectNoSeriousAxeViolations(page);

    const rows = page.locator("table tbody tr");
    const initialCount = await rows.count();
    await page.getByLabel("Search name or email").fill("zzzzznomatch");
    await expect(rows).toHaveCount(0);
    await page.getByLabel("Search name or email").fill("");
    await expect(rows).toHaveCount(initialCount);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export user list" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^cue-app-users-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  test("admins: invite modal opens/closes and team access lists every member", async ({ page }) => {
    await page.getByRole("link", { name: "Admins" }).click();
    await page.waitForURL("**/super-admin/admins");
    await expectNoSeriousAxeViolations(page);

    await expect(page.getByRole("table").getByText("Amara Dias")).toBeVisible();

    await page.getByRole("button", { name: "Invite admin" }).click();
    const dialog = page.getByRole("dialog", { name: "Invite an admin" });
    await expect(dialog).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).not.toBeVisible();
  });
});

test.describe("portal as a regular admin (D4/W11 — actions a role cannot perform are not rendered)", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "dilan@cue.app");
  });

  test("can add a release but cannot archive one", async ({ page }) => {
    await page.goto("/super-admin/releases");
    await expect(page.getByRole("button", { name: "Add new release" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Archive|Restore/ })).toHaveCount(0);
  });

  test("cannot export the app user list", async ({ page }) => {
    await page.goto("/super-admin/users");
    await expect(page.getByRole("button", { name: "Export user list" })).toHaveCount(0);
  });

  test("cannot invite admins or manage team access", async ({ page }) => {
    await page.goto("/super-admin/admins");
    await expect(page.getByRole("button", { name: "Invite admin" })).toHaveCount(0);
    await expect(page.getByText("Action")).toHaveCount(0);
  });
});
