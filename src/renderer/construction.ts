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
  // z, center height below shell, L/R grip radii, shelf, grip height, palm radius, palm edge
  [35, 132, 179, 178, 0, 115, 210, 128],
  [74, 174, 224, 220, 0, 141, 210, 160],
  [143, 207, 258, 254, 0, 200, 210, 210],
  [193, 236, 276, 270, 0, 238, 210, 240],
  [335, 285, 298, 283, 0, 286, 210, 290],
  [455, 340, 302, 282, 0, 322, 210, 328],
  [535, 367, 298, 280, 6, 341, 210, 360],
  [590, 383, 292, 276, 75, 351, 210, 370],
  [646, 398, 284, 272, 131, 359, 218, 379],
  [760, 414, 255, 256, 166, 366, 211, 385],
  [825, 418, 240, 246, 184, 364, 207, 384],
  [865, 416, 229, 240, 187, 359, 201, 380],
  [940, 401, 215, 229, 193, 339, 188, 364],
  [981, 388, 215, 225, 190, 318, 187, 346],
  [1030, 370, 218, 230, 155, 278, 192, 315],
  [1070, 350, 229, 240, 123, 234, 201, 277],
  [1110, 325, 248, 253, 91, 176, 216, 226],
  [1140, 304, 266, 267, 65, 110, 231, 164],
  [1150, 296, 271, 269, 55, 75, 236, 139],
  [1168, 281, 263, 261, 19, 78, 245, 101],
  [1185, 266, 250, 250, 0, 80, 250, 90],
  [1240, 207, 218, 218, 0, 80, 218, 90],
  [1305, 122, 111, 111, 0, 80, 111, 90],
  [1332, 84, 0, 0, 0, 80, 0, 90],
];

export function section(z: number, col: number) {
  let i = 0;
  while (i < stations.length - 2 && z > stations[i + 1][0]) i++;
  const a = stations[Math.max(i - 1, 0)],
    b = stations[i],
    c = stations[i + 1],
    d = stations[Math.min(stations.length - 1, i + 2)];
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
  const peak = section(z, 1) + 14;
  const normalizedX = (x - 601) / 250;
  if (z < 1030) {
    const drop = peak - section(z, 7);
    return peak - drop * ((x - 601) / section(z, 6)) ** 2;
  }
  if (z < 1185) {
    // Hermite interpolation keeps the slope continuous where the side
    // swings outward and the rear lip begins its elliptical return.
    const t = (z - 1030) / 155;
    const drop =
      117 +
      (184 - 117) * t * t * (3 - 2 * t) +
      155 * t * (1 - t) * (0.68 * (1 - t) + t);
    return peak - drop * normalizedX ** 2;
  }
  const fraction = (z - 1185) / 147;
  const lip = 96 + 2 * fraction;
  const ellipse = (peak - lip) / Math.max(1e-6, 1 - fraction ** 2);
  return peak - ellipse * normalizedX ** 2;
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
  return T.MathUtils.lerp(
    front,
    palmHeight(x, z) - 14,
    T.MathUtils.smoothstep(z, 560, 790),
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
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#fff";
  const motif = new Path2D(outline("serpent"));
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * 2 * Math.PI) / 3);
    ctx.translate(-595, -1107);
    ctx.stroke(motif);
    ctx.restore();
  }
  return new T.CanvasTexture(c);
}
export function gripTexture() {
  const tex = document.createElement("canvas");
  tex.width = tex.height = 128;
  const ctx = tex.getContext("2d")!;
  ctx.fillStyle = "#888";
  ctx.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * 16 + 8,
        y = j * 16 + 8;
      const f = ctx.createLinearGradient(x, y - 8, x, y + 8);
      f.addColorStop(0, "#fff");
      f.addColorStop(1, "#858585");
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
  map.repeat.set(3, 12);
  map.anisotropy = 4;
  return map;
}
