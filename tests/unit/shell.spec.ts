import { it, expect } from "vitest";
import { crown, palmHeight } from "../../src/renderer/construction";

it("both primary keys rise continuously without a trough across the finger pads", () => {
  for (const side of [-1, 1]) {
    for (let z = 160; z <= 510; z += 10) {
      const key = (r: number) => crown(601 + side * r, z);
      for (let r = 85; r <= 205; r += 20) {
        const height = key(r);
        expect(height).toBeGreaterThanOrEqual(
          (key(r - 30) + key(r + 30)) / 2 - 0.01,
        );
        const front = crown(601 + side * r, z - 10);
        const back = crown(601 + side * r, z + 10);
        expect(height).toBeGreaterThan(front);
        expect(Math.abs(back - 2 * height + front)).toBeLessThan(0.4);
      }
    }
  }
});

it("the palm falls evenly into the curved heel without a second ridge", () => {
  for (const offset of [-215, -180, -100, 0, 100, 180, 215]) {
    // Follow the shell from its apex to the start of the rear lip.
    const h = (z: number) => palmHeight(601 + offset, z);
    for (let z = 900; z <= 1185; z += 5) {
      expect(h(z + 5)).toBeLessThan(h(z));
      expect(h(z + 5) - 2 * h(z) + h(z - 5)).toBeLessThan(0.03);
    }
  }
});
