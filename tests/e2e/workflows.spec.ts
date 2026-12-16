import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const url = pathToFileURL(resolve("dist/index.html")).href;
test.beforeEach(async ({ page }) => {
  await page.context().setOffline(true);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().startsWith("http")) errors.push(r.url());
  });
  await page.goto(url);
  await expect(page.getByText("Demo mode", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("edits, verifies, and discards settings", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("800").click();
  await button("4000").click();
  await expect(page.locator("#actions")).toContainText("Unsaved changes");
  await button("Apply changes").click();
  await expect(page.locator("#actions")).not.toContainText("Unsaved changes");
  await expect(page.locator("#message")).toContainText("No hardware");
  await button("Performance").click();
  await page.getByLabel("Link X and Y axes").uncheck();
  await page.getByLabel("DPI y").fill("1250");
  await page.getByLabel("DPI y").press("Enter");
  await expect(page.locator(".value strong").first()).toContainText("1250");
  await button("Discard").click();
  await expect(button("800")).toHaveAttribute("aria-pressed", "true");
  await expect(button("4000")).toHaveAttribute("aria-pressed", "true");
  if (process.env.CAPTURE)
    await page.screenshot({
      path: "docs/screenshots/performance.png",
      fullPage: true,
    });
  await button("Power").click();
  await page.getByLabel("Sleep after").press("ArrowRight");
  await button("Apply changes").click();
  await button("Diagnostics").click();
  await expect(page.locator("pre")).toContainText("RX");
  if (process.env.CAPTURE)
    await page.screenshot({ path: "docs/screenshots/diagnostics.png" });
  await button("Refresh readings").click();
  await expect(page.locator("#out-sleep")).toHaveText("6 min");
});
test("stores, exports, removes and reimports a profile", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByLabel("Load profile").selectOption("Gaming");
  await button("Profiles").click();
  await page.getByLabel("Profile name").fill("Test <desk>");
  await button("Save").click();
  await expect(button("Export Test <desk>")).toBeVisible();
  await page.reload();
  await button("Profiles").click();
  const download = page.waitForEvent("download");
  await button("Export Test <desk>").click();
  const saved = await (await download).path();
  page.once("dialog", (d) => d.accept());
  await button("Delete Test <desk>").click();
  await expect(button("Delete Test <desk>")).toHaveCount(0);
  await page.locator("#upload").setInputFiles(saved);
  await expect(button("Delete Test <desk>")).toBeVisible();
  await page.locator("#upload").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.locator("#message")).toContainText("Import failed");
});
test("fits small screens across all pages", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const name of [
    "Overview",
    "Performance",
    "Lighting",
    "Power",
    "Profiles",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(375);
    if (process.env.CAPTURE && name === "Overview") {
      await page.waitForTimeout(550);
      await page.screenshot({
        path: "docs/screenshots/mobile.png",
        fullPage: true,
      });
    }
  }
});
test("keeps settings usable without WebGL or WebHID", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hid", { value: undefined });
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.reload();
  await expect(page.locator(".mouse-svg")).toBeVisible();
  await expect(page.locator("#leftKey")).toBeVisible();
  await expect(page.locator("#modeKey")).toBeVisible();
  await expect(page.locator("#dpiKey")).toBeVisible();
  await expect(page.locator("#splitKey")).toBeHidden();
  await page.getByRole("button", { name: "White shell" }).click();
  await page.getByRole("button", { name: "Buttons", exact: true }).click();
  await expect(page.locator(".static-numbers text:visible")).toHaveCount(9);
  await page.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Basilisk V4 Pro bottom view" }),
  ).toBeVisible();
  await expect(page.locator(".static-numbers text:visible")).toHaveCount(0);
  await page.getByRole("button", { name: "Top", exact: true }).click();
  await expect(page.locator("#leftKey")).toBeHidden();
  await expect(page.locator("#splitKey")).toBeVisible();
  await expect(page.locator("#cornerKey")).toBeVisible();
  await expect(page.getByText("Apply changes")).toBeDisabled();
  await page.getByText("Connect mouse").click();
  await expect(page.locator("#message")).toContainText("Chrome");
  await page.getByText("3200", { exact: true }).click();
  await expect(page.getByText("Apply changes")).toBeEnabled();
});
test("does not claim a connection for an opened interface with bad replies", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const d = {
      vendorId: 0x1532,
      productId: 226,
      collections: [
        {
          featureReports: [
            { reportId: 0, items: [{ reportSize: 8, reportCount: 90 }] },
          ],
        },
      ],
      opened: false,
      async open() {
        this.opened = true;
      },
      async close() {
        this.opened = false;
      },
      async sendFeatureReport() {},
      async receiveFeatureReport() {
        return new DataView(new ArrayBuffer(90));
      },
    };
    Object.defineProperty(navigator, "hid", {
      value: Object.assign(new EventTarget(), {
        requestDevice: async () => [d],
      }),
    });
  });
  await page.reload();
  await page.getByText("Connect mouse").click();
  await expect(page.locator("#message")).toContainText("retry");
  await expect(page.locator(".badge")).toHaveText("Demo mode");
});
for (const wireless of [true, false])
  test(`shows ${wireless ? "wireless" : "wired"} status only after valid DPI and clears it on unplug`, async ({
    page,
  }) => {
    await page.addInitScript((wireless: boolean) => {
      let last = new Uint8Array();
      const d = {
        vendorId: 0x1532,
        productId: wireless ? 227 : 226,
        collections: [
          {
            featureReports: [
              { reportId: 0, items: [{ reportSize: 8, reportCount: 90 }] },
            ],
          },
        ],
        opened: false,
        async open() {
          this.opened = true;
        },
        async close() {
          this.opened = false;
        },
        async sendFeatureReport(_: number, p: Uint8Array<ArrayBuffer>) {
          last = p.slice();
        },
        async receiveFeatureReport() {
          const a = last;
          if (a[6] === 4 && a[7] === 133) {
            a[0] = 2;
            a.set([1, 3, 32, 3, 32], 8);
            a[88] = a.slice(2, 88).reduce((n, v) => n ^ v, 0);
          } else if (a[6] === 7 && a[7] === 128) {
            a[0] = 2;
            a[9] = wireless ? 204 : 51;
            a[88] = a.slice(2, 88).reduce((n, v) => n ^ v, 0);
          } else if (a[6] === 7 && a[7] === 132) {
            a[0] = 2;
            a[9] = wireless ? 0 : 1;
            a[88] = a.slice(2, 88).reduce((n, v) => n ^ v, 0);
          } else a[0] = 5;
          return new DataView(a.buffer);
        },
      };
      Object.defineProperty(navigator, "hid", {
        value: Object.assign(new EventTarget(), {
          requestDevice: () =>
            new Promise((resolve) => {
              Object.assign(navigator.hid, { choose: () => resolve([d]) });
            }),
          unplug() {
            navigator.hid.dispatchEvent(
              Object.assign(new Event("disconnect"), { device: d }),
            );
          },
        }),
      });
    }, wireless);
    await page.reload();
    await page.getByText("Connect mouse").click();
    await expect(page.locator("#intro .badge.pending")).toHaveText(
      "Connecting…",
    );
    await page.evaluate(() => (navigator.hid as any).choose());
    await expect(page.locator("#intro .badge.connected")).toHaveText(
      "Connected",
    );
    await expect(page.locator("#intro")).toContainText(
      wireless ? "Wireless" : "USB wired",
    );
    await expect(page.locator("#actions")).not.toContainText("Connected");
    await expect(page.locator("#intro .charge")).toHaveText(
      wireless ? "80%" : "20%",
    );
    if (!wireless) await expect(page.locator(".charge.charging")).toBeVisible();
    if (wireless && process.env.CAPTURE)
      await page
        .locator("#intro")
        .screenshot({ path: "docs/screenshots/connected.png" });
    await page.setViewportSize({ width: 375, height: 820 });
    await expect(page.locator("#intro")).toBeInViewport();
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await expect(page.locator(".value strong")).toHaveText("800");
    await expect(page.getByText("Polling rate")).toHaveCount(0);
    await expect(page.locator("#profile")).toHaveValue("Device");
    await page.evaluate(() => (navigator.hid as any).unplug());
    await expect(page.locator("#intro .badge.disconnected")).toContainText(
      "Disconnected",
    );
    await expect(page.locator("#intro .charge")).toHaveCount(0);
    await expect(page.getByText("Connect mouse")).toBeVisible();
  });
