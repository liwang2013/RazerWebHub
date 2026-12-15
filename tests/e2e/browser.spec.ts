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
  await button("White shell").click();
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

test("shell finishes persist locally without staging a device change", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const black = page.getByRole("button", { name: "Black shell" });
  const white = page.getByRole("button", { name: "White shell" });
  await expect(black).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Top", exact: true }).click();
  await page.waitForTimeout(950);
  const before = await page.locator("canvas").screenshot();
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/black.png" });
  await white.click();
  await expect(white).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Apply changes")).toBeDisabled();
  await page.waitForTimeout(400);
  const after = await page.locator("canvas").screenshot();
  expect(after.equals(before)).toBeFalsy();
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/white.png" });
  await page.reload();
  await expect(white).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Expand preview" }).click();
  await black.click();
  await expect(black).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Apply changes")).toBeDisabled();
});
