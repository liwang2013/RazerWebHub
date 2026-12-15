import { it, expect, vi } from "vitest";
import { VirtualMouse } from "../../src/device/mock";
import { Link, discover, candidates } from "../../src/device/link";
import {
  parse,
  packet,
  decodeTable,
  table,
  effect,
} from "../../src/device/protocol";
import { apply, read } from "../../src/device/controller";
import { defaults, validate } from "../../src/settings";
function setup() {
  const m = new VirtualMouse();
  const link = new Link(m, 31, 40);
  return { m, link };
}
it("encodes a DPI query using the XOR of bytes 2–87", () => {
  const p = packet(4, 133, [1], 7);
  expect(p[88]).toBe(135);
  expect(p.length).toBe(90);
  expect(() => packet(1, 1, [], 81)).toThrow();
});
it("accepts a zero report prefix but rejects truncated and surplus data", () => {
  const p = packet(4, 133, [1], 7);
  p[0] = 2;
  expect(parse(p, new Uint8Array([0, ...p]))).toHaveLength(7);
  for (const v of [p.slice(1), new Uint8Array([1, ...p])])
    expect(() => parse(p, v)).toThrow();
});
it.each(["bad crc", "wrong command", "timeout", "disconnect"] as const)(
  "terminates the session on %s",
  async (f) => {
    const { link, m } = setup();
    m.faults = [f];
    await expect(read(link)).rejects.toThrow();
    expect(link.closed).toBe(true);
    await expect(link.send(0, 129)).rejects.toThrow();
    expect(m.calls).toHaveLength(1);
  },
);
it("recovers from busy in FIFO order", async () => {
  const { link, m } = setup();
  m.faults = ["busy", "busy"];
  await Promise.all([link.send(0, 129), link.send(7, 128)]);
  expect(m.calls.map((p) => p[7])).toEqual([129, 129, 129, 128]);
});
it("bounds busy retries", async () => {
  const { link, m } = setup();
  m.faults = Array(5).fill("busy");
  await expect(link.send(0, 129)).rejects.toThrow(/Busy/);
  expect(m.calls).toHaveLength(4);
});
it("disables unsupported capabilities", async () => {
  const { m, link } = setup();
  m.faults = ["busy", "busy"];
  const original = m.exchange.bind(m);
  m.exchange = (p) => {
    if (p[7] === 192) m.faults.push("unsupported");
    return original(p);
  };
  expect((await read(link)).caps.has("rate")).toBe(false);
});
it("preserves zero-based and nonsequential IDs", () => {
  for (const ids of [
    [0, 1, 2, 3, 4],
    [3, 5, 8, 10, 12],
  ]) {
    const a = table(defaults, ids);
    expect(a[1]).toBe(ids[2]);
    expect(a[3]).toBe(ids[0]);
    expect(decodeTable(a)).toEqual({ ids, active: 2, stages: defaults.stages });
  }
  expect(() => decodeTable([1, 0, 6])).toThrow();
});
it("uses extended matrix codes", () => {
  expect(
    ["Breathing", "Spectrum", "Wave"].map(
      (e) => effect({ ...defaults, effect: e as "Wave" })[2],
    ),
  ).toEqual([2, 3, 4]);
});
it("writes both polling selectors and reads back only changed settings", async () => {
  const { m, link } = setup();
  const snap = await read(link);
  m.calls = [];
  await apply(link, snap, snap.settings);
  expect(m.calls).toHaveLength(0);
  await apply(link, snap, { ...snap.settings, rate: 4000 });
  expect(m.calls.map((p) => [p[7], p[8], p[9], p[5]])).toEqual([
    [64, 0, 2, 2],
    [64, 1, 2, 2],
    [192, 0, 0, 1],
  ]);
});
it("rejects acknowledged writes when values do not match", async () => {
  const { link, m } = setup();
  const snap = await read(link);
  m.faults = ["mismatch"];
  await expect(apply(link, snap, { ...defaults, sleep: 9 })).rejects.toThrow(
    /mismatch/,
  );
});
it("round trips every readable setting", async () => {
  const { link } = setup();
  const snap = await read(link);
  const changed = {
    ...defaults,
    active: 1,
    sleep: 7,
    brightness: 23,
    smart: false,
    low: 35,
    rate: 8000,
    wheel: "Free-spin",
  };
  await apply(link, snap, changed);
  expect((await read(link)).settings).toEqual(changed);
});
it("skips unrelated devices and falls through on failed probes", async () => {
  const fake = {
    vendorId: 0x1532,
    productId: 226,
    collections: [
      {
        featureReports: [
          { reportId: 0, items: [{ reportSize: 8, reportCount: 90 }] },
        ],
      },
    ],
    opened: true,
    close: vi.fn(async () => {}),
  } as unknown as HIDDevice;
  const second = { ...fake } as HIDDevice;
  expect(
    candidates([
      { ...fake, productId: 100 } as HIDDevice,
      { ...fake, collections: [] } as unknown as HIDDevice,
    ]),
  ).toHaveLength(0);
  const probe = vi
    .fn()
    .mockRejectedValueOnce(Error("bad response"))
    .mockResolvedValueOnce(null);
  expect((await discover([fake, second], probe)).d).toBe(second);
  await expect(
    discover([fake], async () => {
      throw Error("no DPI");
    }),
  ).rejects.toThrow(/no DPI/);
});
it.each([
  { active: -1 },
  { stages: [] },
  { rate: 777 },
  { effect: "unknown" },
  { color: "<script>" },
  { sleep: 999 },
  { smart: 1 },
])("rejects malformed profile %o", (bad) => {
  expect(() => validate({ ...defaults, ...bad })).toThrow();
});
it("keeps a temporary DPI override out of the stored table", async () => {
  const { link } = setup();
  await link.send(4, 5, [1, 3, 32, 3, 32, 0, 0]);
  const snap = await read(link);
  expect(snap.ids).toEqual([]);
  expect(snap.settings.stages).toEqual([{ x: 800, y: 800 }]);
});
