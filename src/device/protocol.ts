import { type Settings, type Stage, within, rates } from "../settings";
export const ids = [0xe2, 0xe3];
export const vendorId = 0x1532;
export const u16 = (n: number) => [n >> 8, n & 255];
export const word = (a: number[], i: number) => a[i] * 256 + a[i + 1];
export const raw = (n: number) => Math.round((n * 255) / 100);
export const percent = (n: number) => Math.round((n * 100) / 255);
export const crc = (p: Uint8Array) =>
  p.subarray(2, 88).reduce((x, y) => x ^ y, 0);
export function packet(
  cls: number,
  cmd: number,
  args: number[] = [],
  size = args.length,
  tx = 0x1f,
) {
  if (size > 80 || size < args.length) throw Error("Invalid payload size");
  const b = new Uint8Array(90);
  b.set([0, tx, 0, 0, 0, size, cls, cmd, ...args]);
  b[88] = crc(b);
  return b;
}
export class Rejected extends Error {}
export function parse(request: Uint8Array, bytes: Uint8Array) {
  const p = bytes.length === 91 && bytes[0] === 0 ? bytes.slice(1) : bytes;
  if (p.length !== 90 || p[5] > 80) throw Error("Invalid response length");
  if (p[88] !== crc(p)) throw Error("CRC mismatch");
  if ([1, 6, 7].some((i) => p[i] !== request[i]))
    throw Error("Unexpected response");
  if (p[0] === 1) return null;
  if (p[0] !== 2)
    throw new Rejected(
      [
        "No response",
        "Busy",
        "",
        "Command failed",
        "Device timeout",
        "Unsupported command",
      ][p[0]] || "Invalid status",
    );
  // Polling rate v2 returns the code in byte 1 even on a size-1 request.
  return Array.from(
    p.slice(8, 8 + Math.max(p[5], p[6] === 0 && p[7] === 0xc0 ? 2 : 0)),
  );
}
export function decodeTable(a: number[]) {
  const count = a[2],
    ids: number[] = [],
    stages: Stage[] = [];
  if (!within(count, 1, 5) || a.length < 3 + 7 * count)
    throw Error("Invalid stage table");
  for (let i = 3; i < 3 + 7 * count; i += 7) {
    const x = word(a, i + 1),
      y = word(a, i + 3);
    if (!within(x, 100, 35000) || !within(y, 100, 35000) || ids.includes(a[i]))
      throw Error("Invalid stage");
    ids.push(a[i]);
    stages.push({ x, y });
  }
  const active = ids.indexOf(a[1]);
  if (active < 0) throw Error("Unknown active stage");
  return { stages, ids, active };
}
export function table(s: Settings, ids: number[]) {
  if (ids.length !== s.stages.length)
    throw Error("Stage count must match the device");
  return [
    1,
    ids[s.active],
    ids.length,
    ...s.stages.flatMap(({ x, y }, i) => [ids[i], ...u16(x), ...u16(y), 0, 0]),
  ];
}
export const rateCode = (hz: number) => 64 >> rates.indexOf(hz);
export const led: Record<string, number> = {
  All: 0,
  Wheel: 1,
  Logo: 4,
  Underglow: 10,
};
export function effect(s: Settings) {
  const rgb = s.color
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16));
  const args = {
    Off: [0, 0, 0, 0],
    Static: [1, 0, 0, 1, ...rgb],
    Breathing: [2, 1, 0, 1, ...rgb],
    Spectrum: [3, 0, 0, 0],
    Wave: [4, s.reverse ? 2 : 1, s.speed * 10, 0],
    Reactive: [5, 0, 0, s.speed, ...rgb],
  };
  return [1, led[s.zone], ...args[s.effect]];
}
