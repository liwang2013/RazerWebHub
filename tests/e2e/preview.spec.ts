import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

test.beforeEach(async ({ page }) => {
  await page.context().setOffline(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(pathToFileURL(resolve("dist/index.html")).href);
  await page.getByRole("button", { name: "White shell" }).click();
});

test("thumb keys have solid faces, a full shoulder and a curved grip transition", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Side", exact: true }).click();
  const sample = () =>
    page.locator("canvas").evaluate((el: HTMLCanvasElement) => {
      const { width: w, height: h } = el,
        scale = Math.min(w / 1528, h / 1472);
      const copy = document.createElement("canvas");
      copy.width = w;
      copy.height = h;
      const ctx = copy.getContext("2d")!;
      ctx.drawImage(el, 0, 0);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const red = (z: number, y: number) =>
        pixels[
          4 *
            (Math.floor(w / 2 + (z - 685) * scale) +
              w * Math.floor(h / 2 + (210 - y) * scale))
        ];
      const faces = [
        [536, 301],
        [702, 319],
        [865, 321],
        [480, 176],
      ].map(([z, y]) => {
        const values = [];
        for (let a = -21; a <= 21; a += 3)
          for (let b = -9; b <= 9; b += 3) values.push(red(z + a, y + b));
        return [Math.min(...values), Math.max(...values)];
      });
      // Average the rubber diamonds on either side of the curved transition.
      const rubber = (z: number, y: number) => {
        let sum = 0;
        for (let a = -12; a <= 12; a += 3)
          for (let b = -9; b <= 9; b += 3) sum += red(z + a, y + b);
        return Math.round(sum / 63);
      };
      const sweep = [
        [360, 420, 122],
        [400, 465, 92],
        [444, 510, 64],
      ].map(([front, back, y]) => rubber(back, y) - rubber(front, y));
      const flare = [68, 90, 110].map((y) => rubber(582, y) - rubber(740, y));
      // The starting oblique view also covers the shoulder sample.
      // Wait for the background above the hump before judging the keys.
      return {
        faces,
        sweep,
        flare,
        shoulder: red(535, 374),
        above:
          pixels[
            4 * (Math.floor(w / 2) + w * Math.floor(h / 2 - 340 * scale)) + 3
          ],
      };
    });
  await expect
    .poll(async () => {
      const { above, shoulder } = await sample();
      return above < 230 && shoulder > 135;
    })
    .toBe(true);
  const { faces, sweep, flare } = await sample();
  console.log("Grip transition and excess brightness", sweep, flare);
  expect(Math.min(...sweep)).toBeGreaterThan(7);
  expect(Math.max(...flare)).toBeLessThan(6);
  expect(Math.min(...flare)).toBeGreaterThan(-15);
  console.log("White thumb key ranges", faces);
  for (const [min, max] of faces) {
    expect(min).toBeGreaterThan(155);
    expect(max - min).toBeLessThan(22);
  }
});

test("Top rotation keeps the bridge opaque and the material colors stable", async ({
  page,
}) => {
  // Software WebGL on CI can take over 30 seconds for both 25-frame sweeps.
  test.setTimeout(90000);
  const canvas = page.locator("canvas");
  const rect = (await canvas.boundingBox())!;
  for (const finish of ["White", "Black"]) {
    await page.getByRole("button", { name: finish + " shell" }).click();
    await page.getByRole("button", { name: "Top", exact: true }).click();
    const start = Math.round(rect.x + rect.width / 2 - 286);
    const y = Math.round(rect.y + rect.height / 2);
    await page.mouse.move(start, y);
    await page.mouse.down();
    const samples: { rgb: number[]; alpha: number }[][] = [];
    for (let step = 0; step <= 24; step++) {
      const dx = Math.round((2 * Math.PI * step) / 24 / 0.011);
      await page.mouse.move(start + dx, y);
      const colors = await canvas.evaluate(
        async (el: HTMLCanvasElement, angle) => {
          // Wait past the viewer's 32 ms idle-frame limit after each pointer event.
          await new Promise((resolve) => setTimeout(resolve, 40));
          await new Promise(requestAnimationFrame);
          const { width: w, height: h } = el,
            scale = Math.min(w / 1528, h / 1472);
          const copy = document.createElement("canvas");
          copy.width = w;
          copy.height = h;
          const ctx = copy.getContext("2d")!;
          ctx.drawImage(el, 0, 0);
          const c = Math.cos(angle),
            s = Math.sin(angle);
          return [
            [601, 178],
            [455, 414],
            [745, 360],
            [602, 710],
            [520, 930],
          ].map(([x, z]) => {
            const u = Math.round(
              w / 2 + scale * ((x - 601) * c - (z - 685) * s),
            );
            const v = Math.round(
              h / 2 + scale * ((x - 601) * s + (z - 685) * c),
            );
            const data = ctx.getImageData(u - 3, v - 3, 7, 7).data;
            const rgb = [0, 0, 0];
            let alpha = 255;
            for (let i = 0; i < data.length; i += 4) {
              for (let channel = 0; channel < 3; channel++)
                rgb[channel] += data[i + channel];
              alpha = Math.min(alpha, data[i + 3]);
            }
            return { rgb: rgb.map((n) => Math.round(n / 49)), alpha };
          });
        },
        -dx * 0.011,
      );
      samples.push(colors);
    }
    await page.mouse.up();
    const ranges = samples[0].flatMap((point, i) =>
      point.rgb.map((_, channel) => {
        const values = samples.map((row) => row[i].rgb[channel]);
        return [Math.min(...values), Math.max(...values)];
      }),
    );
    const variation = Math.max(...ranges.map(([min, max]) => max - min));
    console.log(
      finish,
      "Top 360° bridge RGB ranges",
      ranges.slice(0, 3),
      "max channel variation",
      variation,
    );
    expect.soft(Math.min(...samples.map((row) => row[0].alpha))).toBe(255);
    expect.soft(ranges[1][0]).toBeGreaterThan(38);
    expect.soft(variation).toBeLessThan(12);
  }
});

test("all five tabs keep the same viewer and canvas dimensions", async ({
  page,
}) => {
  for (const width of [1440, 900, 375]) {
    await page.setViewportSize({ width, height: 950 });
    const sizes = [];
    for (const tab of [
      "Overview",
      "Performance",
      "Lighting",
      "Power",
      "Profiles",
    ]) {
      await page
        .locator("nav")
        .getByRole("button", { name: tab, exact: true })
        .click();
      await page.waitForFunction(
        () =>
          document.querySelector("canvas")!.clientHeight ===
          document.querySelector("#stage")!.clientHeight,
      );
      sizes.push(
        await page
          .locator("#viewer, #stage canvas")
          .evaluateAll((elements) =>
            elements.map((e) => [e.clientWidth, e.clientHeight]),
          ),
      );
    }
    console.log(width, "viewer and canvas", sizes);
    expect(new Set(sizes.map((size) => JSON.stringify(size))).size).toBe(1);
  }
});
test("button numbers track the visible face and leave device settings alone", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const numbers = button("Buttons");
  await expect(numbers).toHaveAttribute("aria-pressed", "false");
  await numbers.click();
  const markers = page.locator(".button-number:visible");
  await expect(markers).toHaveText(
    Array.from({ length: 13 }, (_, i) => String(i + 1)),
  );
  await page.setViewportSize({ width: 375, height: 820 });
  await expect(markers).toHaveCount(13);
  await page.setViewportSize({ width: 1440, height: 950 });
  await button("Top").click();
  await expect(markers).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
  ]);
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/buttons-top.png" });
  await button("Side").click();
  const thumbNumbers = ["10", "11", "12", "13"];
  await expect(markers).toHaveText(thumbNumbers);
  const [middle, rear] = await markers.evaluateAll((labels) =>
    labels.slice(2).map((label) => label.getBoundingClientRect().x),
  );
  expect(rear).toBeGreaterThan(middle);
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/buttons-side.png" });
  await button("Black shell").click();
  await button("Expand preview").click();
  await expect(markers).toHaveText(thumbNumbers);
  await expect(numbers).toHaveAttribute("aria-pressed", "true");
  await numbers.click();
  await expect(markers).toHaveCount(0);
  await button("Close expanded preview").click();
  await expect(button("Apply changes")).toBeDisabled();
});

test("both finishes have separate center keys under markers 8 and 9", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Top").click();
  await button("Buttons").click();
  for (const color of ["Black", "White"]) {
    await button(color + " shell").click();
    const markers = page.locator(".button-number:visible");
    await expect(markers).toHaveCount(9);
    const [front, rear] = await markers.evaluateAll((nodes) =>
      nodes.slice(7).map((n) => n.getBoundingClientRect()),
    );
    expect(rear.top).toBeGreaterThanOrEqual(front.bottom);
    expect(Math.abs(front.x - rear.x)).toBeLessThan(1);
    // Sample the WebGL layer beneath the labels. A single long key has no gap.
    await expect
      .poll(() =>
        page.locator("canvas").evaluate((el: HTMLCanvasElement) => {
          const { width: w, height: h } = el,
            scale = Math.min(w / 1528, h / 1472);
          const ctx = document.createElement("canvas").getContext("2d")!;
          const sample = (z: number) => {
            ctx.drawImage(
              el,
              Math.round(w / 2) - 2,
              Math.round(h / 2 + (z - 685) * scale) - 1,
              5,
              3,
              0,
              0,
              5,
              3,
            );
            const pixels = ctx.getImageData(0, 0, 5, 3).data;
            return (
              pixels.filter((_, i) => i % 4 === 1).reduce((a, b) => a + b, 0) /
              15
            );
          };
          return Math.min(sample(530), sample(606)) - sample(571);
        }),
      )
      .toBeGreaterThan(10);
  }
});

test("Bottom shows the sensor and feet without top or thumb markers", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Buttons").click();
  await expect(button("Bottom")).toBeVisible();
  await button("Bottom").click();
  await expect(button("Bottom")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".button-number:visible")).toHaveCount(0);
  const sample = () =>
    page.locator("canvas").evaluate((el: HTMLCanvasElement) => {
      const { width: w, height: h } = el,
        scale = Math.min(w / 1528, h / 1472);
      const ctx = document.createElement("canvas").getContext("2d")!;
      return [
        [-190, 378],
        [145, 396],
        [290, 821],
        [0, 1202],
        [-66, 734],
        [0, 734],
      ].map(([x, z]) => {
        ctx.drawImage(
          el,
          Math.round(w / 2 + x * scale),
          Math.round(h / 2 + (z - 685) * scale),
          1,
          1,
          0,
          0,
          1,
          1,
        );
        return ctx.getImageData(0, 0, 1, 1).data[1];
      });
    });
  for (const color of ["Black", "White"]) {
    await button(color + " shell").click();
    await expect
      .poll(async () => Math.min(...(await sample()).slice(0, 5)))
      .toBeGreaterThan(105);
    expect((await sample())[5]).toBeLessThan(90);
  }
  if (process.env.CAPTURE)
    await page
      .locator("#viewer")
      .screenshot({ path: "docs/screenshots/bottom.png" });
  for (const width of [768, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const bar = page.locator("#views");
    expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  }
  await button("Top").click();
  await expect(page.locator(".button-number:visible")).toHaveCount(9);
});
