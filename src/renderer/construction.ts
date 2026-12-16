import * as T from "three";
import outlines from "./fallback.svg?raw";

// Coordinates follow the white reference in plan view, with the scroll
// axis at x = 601. Heights are estimated, in the same drawing units.
export type Vec = [number, number, number];
export const world = (x: number, h: number, z: number): Vec => [
  (x - 601) / 200,
  h / 200,
  (z - 685) / 200,
];
// Stations in the top drawing's coordinates. Side elevations are scaled
// from the cable end to the heel, using the bottom of the feet as zero.
const stations = [
  // z, crown, left/right rail, thumb edge, grip height, palm radius,
  // palm edge height, right outer edge. The grip widths are independent
  // of the rails, particularly where the waist narrows above the heel.
  [35, 132, 179, 178, 179, 115, 210, 128, 178],
  [74, 174, 200, 186, 200, 141, 210, 160, 186],
  [132, 202, 231, 249, 231, 192, 210, 204, 258],
  [143, 207, 236, 250, 236, 200, 210, 210, 267],
  [175, 226, 270, 256, 275, 226, 210, 229, 278],
  [193, 236, 276, 259, 289, 238, 210, 240, 281],
  [255, 260, 286, 268, 300, 260, 210, 268, 293],
  [335, 285, 296, 272, 311, 286, 210, 290, 305],
  [415, 322, 302, 269, 319, 311, 210, 315, 311],
  [455, 340, 303, 265, 322, 322, 210, 328, 313],
  [535, 367, 300, 254, 329, 341, 210, 360, 313],
  [590, 383, 295, 247, 388, 351, 210, 370, 313],
  [625, 393, 290, 243, 420, 356, 215, 375, 314],
  [646, 398, 287, 241, 426, 359, 217, 379, 314],
  [760, 414, 266, 227, 437, 366, 202, 385, 324],
  [825, 418, 250, 220, 440, 364, 198, 384, 329],
  [865, 416, 241, 216, 441, 359, 195, 380, 331],
  [940, 401, 225, 212, 440, 339, 190, 364, 332],
  [965, 394, 222, 212, 436, 327, 190, 354, 331],
  [981, 388, 221, 213, 428, 318, 190, 346, 330],
  [1030, 370, 225, 218, 399, 278, 194, 315, 323],
  [1070, 350, 234, 227, 374, 234, 201, 277, 315],
  [1110, 325, 252, 240, 347, 176, 216, 226, 302],
  [1126, 314, 258, 248, 336, 145, 224, 196, 296],
  [1140, 304, 266, 253, 326, 110, 231, 164, 265],
  [1154, 292, 270, 254, 314, 74, 238, 129, 256],
  [1168, 281, 263, 248, 276, 78, 245, 101, 248],
  [1185, 266, 250, 250, 250, 80, 250, 90, 250],
  [1240, 207, 218, 218, 218, 80, 218, 90, 218],
  [1305, 122, 111, 111, 111, 80, 111, 90, 111],
  [1332, 84, 0, 0, 0, 80, 0, 90, 0],
];

// Top of the thumb pad in the side reference. Its crest sits just
// under the left button and turns down before the palm's rear lip.
const shoulderProfile = [
  [115, 196],
  [175, 248],
  [255, 299],
  [335, 337],
  [455, 372],
  [535, 390],
  [646, 404],
  [760, 412],
  [825, 410],
  [900, 396],
  [975, 350],
  [1030, 292],
  [1070, 228],
  [1110, 163],
  [1135, 112],
  [1147, 86],
  [1154, 74],
  [1185, 80],
];
export const thumbHeight = (z: number) => interpolate(shoulderProfile, z, 1);
export const section = (z: number, col: number) =>
  interpolate(stations, z, col);

function interpolate(samples: number[][], z: number, col: number) {
  let i = 0;
  while (i < samples.length - 2 && z > samples[i + 1][0]) i++;
  const a = samples[Math.max(i - 1, 0)],
    b = samples[i],
    c = samples[i + 1],
    d = samples[Math.min(samples.length - 1, i + 2)];
  const len = c[0] - b[0],
    t = T.MathUtils.clamp((z - b[0]) / len, 0, 1);
  return (
    b[col] +
    (c[col] - b[col]) * t * t * (3 - 2 * t) +
    len *
      t *
      (1 - t) *
      (((1 - t) * (c[col] - a[col])) / (c[0] - a[0]) -
        (t * (d[col] - b[col])) / (d[0] - b[0]))
  );
}
// Project the palm onto a rounded rear arch. The curved edge meets the
// diffuser at a nearly constant elevation across its entire width.
export function palmHeight(x: number, z: number) {
  // A continuous cubic fit to the side elevations avoids horizontal
  // bands from small changes of slope between adjacent measuring points.
  const t = (z - 820) / 500;
  const peak =
    430 -
    t * (2 + t * (204 + 108 * t)) +
    24 * (1 - T.MathUtils.smoothstep(z, 820, 1120));
  // Keep the bottom lip level even where the rear arc turns inward.
  let drop = 74 + 74 * t;
  if (z >= 1185) {
    const f = (z - 1185) / 147;
    const radiusSquared = (1 - f * f) * (1 - 0.16 * f * f) ** 2;
    drop = (peak - 96) / Math.max(0.0001, radiusSquared);
  } else if (z > 1000) {
    const v = (z - 1000) / 185;
    // Match both the value and slope of the rear section at the join.
    drop += v * v * (365.1 - 311.3 * v);
  }
  return peak - drop * ((x - 601) / 250) ** 2;
}
export function crown(x: number, z: number) {
  const u = (x - 601) / 300;
  const ridge = section(z, 1);
  const scallop = 10 * Math.exp(-(((Math.abs(u) - 0.54) / 0.29) ** 2));
  const width = section(z, u < 0 ? 2 : 3);
  const slope = T.MathUtils.smoothstep(z, 140, 360);
  const front =
    ridge -
    (ridge - section(z, 5) - 3) * Math.abs((x - 601) / width) ** 2.2 -
    scallop -
    (u > 0 ? 26 : 12) * u * slope;
  // The left key rolls up from the wheel slot to meet the thumb pad.
  const rise = T.MathUtils.smoothstep(-u, 0.1, 0.86);
  const shoulder =
    thumbHeight(z) +
    3 +
    6 * (1 - u * u) +
    12 * T.MathUtils.smoothstep(z, 435, 670);
  const raised = T.MathUtils.lerp(
    166 + (z - 35) * 0.59,
    T.MathUtils.lerp(front, shoulder, rise),
    T.MathUtils.smoothstep(z, 103, 212),
  );
  return T.MathUtils.lerp(
    raised,
    palmHeight(x, z) - 14,
    T.MathUtils.smoothstep(z, 560 + 145 * rise, 790),
  );
}
const paths = new DOMParser().parseFromString(outlines, "image/svg+xml");
export function outline(id: string) {
  const d = paths.getElementById(id)?.getAttribute("d");
  if (!d) throw Error("Missing outline " + id);
  return d;
}

// Loft a curved cap from its center to the measured outline, then roll the
// perimeter down to meet the frame. All paths have a visible center point.
export function cap(
  id: string,
  cx: number,
  cz: number,
  offset: number,
  depth: number,
  bevel: number,
) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", outline(id));
  const length = path.getTotalLength(),
    n = Math.ceil(length / 5);
  const rim = Array.from({ length: n }, (_, i) =>
    path.getPointAtLength((length * i) / n),
  );
  const rows = Math.ceil(
    Math.max(...rim.map((p) => Math.hypot(p.x - cx, p.y - cz))) / 14,
  );
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const layers = Array.from({ length: rows + 1 }, (_, i) => [
    i / rows,
    bevel,
    0,
  ]);
  if (depth > 0)
    layers.push([1, bevel * 0.28, bevel * 0.28], [1, 0, bevel], [1, 0, depth]);
  layers.forEach(([r, inset, down], j) => {
    for (let i = 0; i < n; i++) {
      const { x, y: z } = rim[i],
        s = r * (1 - inset / Math.hypot(x - cx, z - cz));
      const a = cx + (x - cx) * s,
        b = cz + (z - cz) * s;
      vertices.push(...world(a, crown(a, b) + offset - down, b));
      uv.push(a / 256, b / 256);
      if (!j) continue;
      const k = j * n + i,
        l = j * n + ((i + 1) % n);
      indices.push(k - n, k, l, l, l - n, k - n);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function badgeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.translate(256, 256);
  ctx.scale(2.35, 2.35);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 3.1;
  ctx.strokeStyle = "#fff";
  const motif = new Path2D(outline("serpent"));
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * 2 * Math.PI) / 3);
    ctx.translate(-599, -1106);
    ctx.stroke(motif);
    ctx.restore();
  }
  return new T.CanvasTexture(c);
}
export function gripTexture(white: boolean) {
  const tex = document.createElement("canvas");
  tex.width = tex.height = 128;
  const ctx = tex.getContext("2d")!;
  ctx.fillStyle = white ? "#999" : "#444";
  ctx.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * 16 + 8,
        y = j * 16 + 8;
      const f = ctx.createLinearGradient(x, y - 8, x, y + 8);
      f.addColorStop(0, "#fff");
      f.addColorStop(1, white ? "#aaa" : "#777");
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.moveTo(x, y - 7.7);
      ctx.lineTo(x + 7.7, y);
      ctx.lineTo(x, y + 7.7);
      ctx.lineTo(x - 7.7, y);
      ctx.fill();
    }
  const map = new T.CanvasTexture(tex);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(4.4, 15);
  map.anisotropy = 4;
  return map;
}
