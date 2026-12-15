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

test.describe("high resolution shell previews", () => {
  test.use({ deviceScaleFactor: 2 });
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
});

test("top view follows the thumb rest and right grip outlines", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Top", exact: true }).click();
  // Distances from the wheel axis in the 1297-unit drawing. Ignore the
  // translucent floor shadow and LED halo. Derive scale from the body itself.
  const sample = () =>
    page.locator("canvas").evaluate((el: HTMLCanvasElement) => {
      const { width, height } = el;
      const copy = document.createElement("canvas");
      copy.width = width;
      copy.height = height;
      const ctx = copy.getContext("2d")!;
      ctx.drawImage(el, 0, 0);
      const data = ctx.getImageData(0, 0, width, height).data;
      const solid = (x: number, y: number) =>
        data[(width * y + x) * 4 + 3] > 238;
      const spans: number[][] = [];
      for (let y = 0; y < height; y++) {
        let left = 0,
          right = width - 1;
        while (left < width && !solid(left, y)) left++;
        if (left === width) continue;
        while (right > left && !solid(right, y)) right--;
        spans.push([width / 2 - left, right + 1 - width / 2]);
      }
      const scale = spans.length / 1297;
      return [335, 535, 700, 825, 940, 1030, 1110].map(
        (z) =>
          spans[Math.floor((z - 35) * scale)]?.map((r) =>
            Math.round(r / scale),
          ) ?? [0, 0],
      );
    });
  const expected = [
    [311, 305],
    [340, 313],
    [431, 318],
    [440, 329],
    [440, 332],
    [399, 323],
    [347, 302],
  ];
  await expect
    .poll(async () => {
      const measured = await sample();
      return Math.max(
        ...measured.flatMap((pair, i) =>
          pair.map((radius, side) => Math.abs(radius - expected[i][side])),
        ),
      );
    })
    .toBeLessThan(10);
  console.log("Top-view radii", await sample());
});

test("side view keeps the rear seam narrow and the LEDs at the heel", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "White shell" }).click();
  await page.getByRole("button", { name: "Side", exact: true }).click();
  const canvas = page.locator("canvas");
  // The lower third of the white shell crosses the grip, dark join and palm.
  // Sample the actual rendered frame, including any exposed black backing.
  const inspect = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const { width, height } = el;
      const copy = document.createElement("canvas");
      copy.width = width;
      copy.height = height;
      const context = copy.getContext("2d")!;
      context.drawImage(el, 0, 0);
      const row = context.getImageData(
        0,
        Math.round(0.545 * height),
        width,
        1,
      ).data;
      const start = Math.round(width * 0.68);
      let x = start;
      while (x < width && row[x * 4] > 92 && row[x * 4 + 3] > 200) x++;
      const edge = x;
      while (x < width && (row[x * 4] < 93 || row[x * 4 + 3] < 200)) x++;
      const data = context.getImageData(0, 0, width, height).data;
      let tailPixels = 0,
        basePixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 225 || data[i + 1] - data[i] < 90) continue;
        const y = Math.floor(i / 4 / width) / height;
        if (y < 0.57) continue;
        if ((i / 4) % width > width * 0.73) tailPixels++;
        else basePixels++;
      }
      return {
        gripVisible: edge > start,
        seam: x - edge,
        tailPixels,
        basePixels,
      };
    });
  await expect
    .poll(async () => (await inspect()).tailPixels)
    .toBeGreaterThan(30);
  const result = await inspect();
  console.log("Side-view sample", result);
  expect(result.gripVisible).toBe(true);
  expect(result.seam).toBeGreaterThan(0);
  expect(result.seam).toBeLessThan(15);
  expect(result.basePixels).toBe(0);
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/side.png" });
});
