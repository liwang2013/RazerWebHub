export const rates = [125, 250, 500, 1000, 2000, 4000, 8000];
export const effects = [
  "Static",
  "Breathing",
  "Spectrum",
  "Wave",
  "Reactive",
  "Off",
] as const;
export type Stage = { x: number; y: number };
export type Settings = {
  stages: Stage[];
  active: number;
  rate: number;
  brightness: number;
  color: string;
  effect: (typeof effects)[number];
  zone: string;
  sleep: number;
  low: number;
  wheel: string;
  smart: boolean;
  speed: number;
  reverse: boolean;
};
export const defaults: Settings = {
  stages: [400, 800, 1600, 3200, 6400].map((x) => ({ x, y: x })),
  active: 2,
  rate: 1000,
  brightness: 80,
  color: "#50f579",
  effect: "Static",
  zone: "All",
  sleep: 5,
  low: 15,
  wheel: "Tactile",
  smart: true,
  speed: 2,
  reverse: false,
};
export const presets: Record<string, Settings> = {
  Default: defaults,
  Gaming: { ...defaults, active: 1, rate: 2000, effect: "Wave" },
  Productivity: {
    ...defaults,
    active: 2,
    rate: 500,
    color: "#7abaff",
    brightness: 35,
    sleep: 3,
  },
};
export function within(n: unknown, a: number, b: number): n is number {
  return Number.isInteger(n) && Number(n) >= a && Number(n) <= b;
}
export const zones = ["All", "Wheel", "Logo", "Underglow"];
export function validate(input: unknown): Settings {
  const p = input as Settings;
  if (
    !p ||
    !Array.isArray(p.stages) ||
    !within(p.stages.length, 1, 5) ||
    !within(p.active, 0, p.stages.length - 1) ||
    !p.stages.every(
      (s) => within(s?.x, 100, 35000) && within(s?.y, 100, 35000),
    ) ||
    !rates.includes(p.rate) ||
    !within(p.brightness, 0, 100) ||
    typeof p.color !== "string" ||
    !/^#[\da-f]{6}$/i.test(p.color) ||
    !effects.includes(p.effect) ||
    !zones.includes(p.zone) ||
    !within(p.sleep, 1, 15) ||
    !within(p.low, 5, 100) ||
    !["Tactile", "Free-spin"].includes(p.wheel) ||
    typeof p.smart !== "boolean" ||
    typeof p.reverse !== "boolean" ||
    !within(p.speed, 1, 4)
  )
    throw Error("Invalid profile. Check the file format and setting ranges.");
  return {
    ...Object.fromEntries(
      Object.keys(defaults).map((k) => [k, p[k as keyof Settings]]),
    ),
    stages: p.stages.map(({ x, y }) => ({ x, y })),
  } as Settings;
}
export function different(a: unknown, b: unknown) {
  return JSON.stringify(a) !== JSON.stringify(b);
}
