import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
test.beforeEach(async ({ page }) => {
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
});
test("standalone viewer and lighting preview", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(750);
  if (process.env.CAPTURE)
    await page.screenshot({ path: "docs/screenshots/overview.png" });
  await button("Top").click();
  await button("Lighting").click();
  await page.getByLabel("Effect", { exact: true }).selectOption("Wave");
  await expect(page.getByLabel("Reverse direction")).toBeVisible();
  if (process.env.CAPTURE) {
    await page.waitForTimeout(750);
    await page.screenshot({ path: "docs/screenshots/lighting.png" });
  }
  await button("Discard").click();
  await expect(page.getByLabel("Effect", { exact: true })).toHaveValue(
    "Static",
  );
});
