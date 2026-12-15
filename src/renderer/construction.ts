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
const stations = [
  // length, crown height, left and right shoulders, thumb shelf extension
  [35, 112, 174, 158, 0],
  [143, 158, 261, 257, 0],
  [205, 176, 282, 278, 0],
  [335, 219, 302, 290, 0],
  [455, 263, 306, 291, 0],
  [535, 301, 303, 287, 6],
  [590, 325, 299, 284, 76],
  [646, 346, 293, 281, 131],
  [760, 383, 272, 271, 166],
  [865, 408, 253, 263, 187],
  [940, 412, 245, 260, 193],
  [981, 409, 244, 260, 187],
  [1070, 383, 249, 265, 123],
  [1145, 339, 259, 269, 53],
  [1185, 304, 255, 255, 0],
  [1240, 236, 218, 218, 0],
  [1305, 136, 111, 111, 0],
  [1325, 97, 58, 58, 0],
  [1332, 70, 0, 0, 0],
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
export function crown(x: number, z: number) {
  const u = (x - 601) / 300;
  const ridge = section(z, 1);
  const rear = T.MathUtils.smoothstep(z, 490, 1090);
  const drop = (91 + rear * 63) * Math.abs(u) ** 2.55;
  const scallop =
    15 * Math.exp(-(((Math.abs(u) - 0.54) / 0.29) ** 2)) * (1 - rear);
  return ridge - drop - scallop - 26 * u * Math.sin(z / 435);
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
