import { Link } from "./link";
import {
  decodeTable,
  table,
  u16,
  word,
  percent,
  raw,
  rateCode,
  effect,
  Rejected,
  led,
} from "./protocol";
import {
  type Settings,
  defaults,
  within,
  rates,
  different,
  validate,
} from "../settings";
export type Snapshot = {
  settings: Settings;
  ids: number[];
  battery?: number;
  charging?: boolean;
  firmware?: string;
  caps: Set<keyof Settings>;
  zones: string[];
};
export async function read(link: Link): Promise<Snapshot> {
  const s = structuredClone(defaults);
  const caps = new Set<keyof Settings>();
  const snap: Snapshot = { settings: s, ids: [], caps, zones: [] };
  const xy = await link.send(4, 0x85, [1], 7);
  const x = word(xy, 1),
    y = word(xy, 3);
  if (!within(x, 100, 35000) || !within(y, 100, 35000))
    throw Error("No valid DPI response");
  s.stages = [{ x, y }];
  s.active = 0;
  caps.add("stages");
  async function optional(
    c: number,
    id: number,
    a: number[],
    size: number,
    update: (a: number[]) => void,
  ) {
    try {
      update(await link.send(c, id, a, size));
    } catch (e) {
      if (!(e instanceof Rejected)) throw e;
    }
  }
  await optional(4, 0x86, [1], 38, (a) => {
    const t = decodeTable(a);
    // A temporary sensitivity override must not silently rewrite the stage table.
    if (t.stages[t.active].x !== x || t.stages[t.active].y !== y) return;
    snap.ids = t.ids;
    s.stages = t.stages;
    s.active = t.active;
    caps.add("active");
  });
  await optional(0, 0xc0, [], 1, (a) => {
    const rate = rates.find((v) => rateCode(v) === a[1]);
    if (rate) {
      s.rate = rate;
      caps.add("rate");
    }
  });
  await optional(0, 0x81, [], 2, (a) => {
    if (a.length >= 2) snap.firmware = a[0] + "." + a[1];
  });
  await optional(7, 0x80, [], 2, (a) => {
    if (a.length >= 2) snap.battery = percent(a[1]);
  });
  await optional(7, 0x84, [], 2, (a) => {
    if (a.length >= 2) snap.charging = a[1] === 1;
  });
  for (const zone of ["Logo", "Wheel", "Underglow"]) {
    await optional(15, 0x84, [1, led[zone]], 3, (a) => {
      if (a.length === 3 && a[1] === led[zone]) {
        if (!snap.zones.length) s.brightness = percent(a[2]);
        snap.zones.push(zone);
        caps.add("brightness");
        caps.add("effect");
      }
    });
  }
  if (snap.zones.length === 1) s.zone = snap.zones[0];
  await optional(7, 0x83, [], 2, (a) => {
    const n = word(a, 0) / 60;
    if (within(n, 1, 15)) {
      s.sleep = n;
      caps.add("sleep");
    }
  });
  await optional(7, 0x81, [], 1, (a) => {
    const n = percent(a[0]);
    if (within(n, 5, 100)) {
      s.low = n;
      caps.add("low");
    }
  });
  await optional(2, 0x94, [1], 2, (a) => {
    if (within(a[1], 0, 1)) {
      s.wheel = a[1] ? "Free-spin" : "Tactile";
      caps.add("wheel");
    }
  });
  await optional(2, 0x97, [1], 2, (a) => {
    if (within(a[1], 0, 1)) {
      s.smart = !!a[1];
      caps.add("smart");
    }
  });
  return snap;
}
export async function apply(link: Link, snap: Snapshot, input: Settings) {
  const s = validate(input),
    old = snap.settings;
  const changed = (k: keyof Settings) => different(s[k], old[k]);
  const check = (ok: boolean, key: string) => {
    if (!ok)
      throw Error(
        key + " read-back mismatch. Reconnect or refresh before retrying.",
      );
  };
  const fxChanged = (
    ["effect", "color", "zone", "speed", "reverse"] as const
  ).some(changed);
  for (const k of [
    "stages",
    "active",
    "rate",
    "brightness",
    "sleep",
    "low",
    "smart",
    "wheel",
  ] as const)
    if (changed(k) && !snap.caps.has(k))
      throw Error(k + " unavailable on this device");
  const targets = s.zone === "All" ? snap.zones : [s.zone];
  if (
    (fxChanged || changed("brightness")) &&
    (!targets.length || targets.some((z) => !snap.zones.includes(z)))
  )
    throw Error("Unavailable lighting zone");
  if (changed("stages") || changed("active")) {
    if (snap.ids.length) {
      const a = table(s, snap.ids);
      await link.send(4, 6, a, 38);
      const back = decodeTable(await link.send(4, 0x86, [1], 38));
      check(
        !different(back.stages, s.stages) &&
          back.active === s.active &&
          !different(back.ids, snap.ids),
        "DPI stages",
      );
    }
    const { x, y } = s.stages[s.active];
    await link.send(4, 5, [1, ...u16(x), ...u16(y), 0, 0]);
    const a = await link.send(4, 0x85, [1], 7);
    check(word(a, 1) === x && word(a, 3) === y, "DPI");
  }
  if (changed("rate")) {
    for (const i of [0, 1]) await link.send(0, 0x40, [i, rateCode(s.rate)]);
    check(
      (await link.send(0, 0xc0, [], 1))[1] === rateCode(s.rate),
      "Polling rate",
    );
  }
  for (const [key, c, id, data, query] of [
    ["sleep", 7, 3, u16(s.sleep * 60), []],
    ["low", 7, 1, [raw(s.low)], []],
    ["wheel", 2, 20, [1, Number(s.wheel === "Free-spin")], [1]],
    ["smart", 2, 23, [1, Number(s.smart)], [1]],
  ] as const) {
    if (!changed(key)) continue;
    await link.send(c, id, [...data]);
    const back = await link.send(c, id | 128, [...query], data.length);
    check(!different(back, [...data]), key);
  }
  if (changed("brightness"))
    for (const z of targets) {
      await link.send(15, 4, [1, led[z], raw(s.brightness)]);
      const a = await link.send(15, 0x84, [1, led[z]], 3);
      check(
        a[1] === led[z] && percent(a[2]) === s.brightness,
        z + " brightness",
      );
    }
  if (fxChanged) await link.send(15, 2, effect(s));
  return fxChanged;
}
