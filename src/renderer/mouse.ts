import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Settings } from "../settings";
const V = T.Vector3,
  pi = Math.PI;
type Vec = [number, number, number];
// Sections run from the split nose to the heel. Width, crown and shoulder follow independent curves.
const sections = [
  [0, 0.96, 0.64, 0.37],
  [0.018, 1.28, 0.75, 0.46],
  [0.07, 1.46, 0.86, 0.54],
  [0.18, 1.51, 1.09, 0.67],
  [0.34, 1.45, 1.51, 0.88],
  [0.48, 1.43, 1.84, 1.04],
  [0.6, 1.5, 2.04, 1.06],
  [0.7, 1.56, 2.08, 0.96],
  [0.8, 1.57, 1.95, 0.78],
  [0.89, 1.421, 1.6, 0.61],
  [0.95, 1.11, 1.16, 0.43],
  [0.985, 0.69, 0.71, 0.32],
  [1, 0.025, 0.27, 0.24],
];
function curve(t: number, k: number) {
  let i = 0;
  while (i < sections.length - 2 && t > sections[i + 1][0]) i++;
  const a = sections[Math.max(0, i - 1)],
    b = sections[i],
    c = sections[i + 1],
    d = sections[Math.min(sections.length - 1, i + 2)];
  const len = c[0] - b[0],
    s = (t - b[0]) / len;
  return (
    b[k] +
    (c[k] - b[k]) * s * s * (3 - 2 * s) +
    len *
      s *
      (1 - s) *
      (((1 - s) * (c[k] - a[k])) / (c[0] - a[0]) -
        (s * (d[k] - b[k])) / (d[0] - b[0]))
  );
}
function point(t: number, u: number, offset = 0): Vec {
  const w = curve(t, 1),
    h = curve(t, 2),
    edge = curve(t, 3);
  const arch = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.6), 0.55);
  const y =
    edge +
    (h - edge) * arch -
    0.125 * u * Math.sin(t * pi) -
    0.065 *
      Math.exp(-(((Math.abs(u) - 0.51) / 0.29) ** 2)) *
      Math.max(0, 1 - 2 * t);
  return [w * u + 0.07 * Math.sin(2 * t * pi), y + offset, (t - 0.5) * 6.5];
}
function noise() {
  const bytes = new Uint8Array(256 * 256 * 4);
  let seed = 349;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 155 + (seed % 100);
    bytes.set([v, v, v, 255], i);
  }
  const tex = new T.DataTexture(bytes, 256, 256);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.needsUpdate = true;
  return tex;
}
export function mouse() {
  const group = new T.Group(),
    rubber = noise();
  const material = (
    color: number,
    metalness = 0.19,
    roughness = 0.62,
    grain = false,
  ) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      map: grain ? rubber : null,
      side: T.DoubleSide,
    });
  const shell = material(0x373b40, 0.22, 0.61, true),
    keys = material(0x404449, 0.25, 0.57, true),
    black = material(0x0b0d10),
    rim = material(0x25292d, 0.52, 0.37),
    grip = material(0x1b1e21, 0.1, 0.76, true),
    edge = material(0x65696f, 0.77, 0.29);
  const lights: { zone: string; mat: T.MeshBasicMaterial; phase: number }[] =
    [];
  function led(zone: string, phase = 0) {
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
    lights.push({ zone, mat, phase });
    return mat;
  }
  function add(g: T.BufferGeometry, m: T.Material, name = "") {
    const obj = new T.Mesh(g, m);
    obj.name = name;
    group.add(obj);
    return obj;
  }
  function patch(
    m: T.Material,
    f: (u: number, t: number) => Vec,
    n = 36,
    h = 60,
    name = "",
  ) {
    const p = [],
      uv = [],
      indices = [];
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= n; i++) {
        const k = j * (n + 1) + i;
        p.push(...f(i / n, j / h));
        uv.push(i / n, j / h);
        if (i < n && j < h)
          indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return add(g, m, name);
  }
  function box(pos: Vec, size: Vec, m: T.Material, r = 0.04, name = "") {
    const o = add(new RoundedBoxGeometry(...size, 3, r), m, name);
    o.position.set(...pos);
    return o;
  }
  function tube(path: Vec[], r: number, m: T.Material, name = "") {
    return add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((p) => new V(...p))),
        Math.max(12, path.length * 2),
        r,
        7,
        false,
      ),
      m,
      name,
    );
  }
  function trace(f: (t: number) => Vec, n = 50) {
    return Array.from({ length: n + 1 }, (_, i) => f(i / n));
  }
  const seam = (u: number) => 0.47 - 0.105 * Math.abs(u) ** 1.7;
  patch(black, (x, t) => point(t, x * 2 - 1, -0.042), 72, 100);
  patch(
    shell,
    (x, v) => {
      const u = x * 2 - 1,
        t = seam(u) + 0.005;
      return point(t + (1 - t) * v, u);
    },
    96,
    72,
  );
  for (const side of [-1, 1]) {
    const inset = (t: number) =>
      0.045 +
      0.137 * Math.exp(-(((t - 0.201) / 0.16) ** 4)) +
      0.045 * Math.sin((pi * t) / 0.48);
    function button(x: number, v: number): Vec {
      const end = seam(x) - 0.008;
      const start = 0.007 + 0.026 * (1 - x) ** 2;
      const t = start + (end - start) * v;
      const u = side * (inset(t) + (1 - inset(t)) * x);
      return point(
        t,
        u,
        0.014 + 0.025 * Math.sin(pi * x) - 0.016 * Math.exp(-v * 80),
      );
    }
    patch(keys, button, 48, 60);
    patch(
      rim,
      (x, v) => {
        const [a, b, c] = button(x, 0);
        return [a, b - 0.16 * v, c + 0.016 * v];
      },
      36,
      4,
    );
    patch(
      black,
      (v, t) => {
        const [a, b, c] = button(0, t);
        return [a, b - 0.12 * v, c];
      },
      4,
      45,
    );
    // Recessed grip with thumb wing and continuous underbody diffuser.
    function wall(t: number, v: number): Vec {
      const [x, y, z] = point(t, side);
      const amount = side < 0 ? Math.exp(-(((t - 0.49) / 0.248) ** 4)) : 0;
      const curve = Math.sin(pi * v);
      return [
        x +
          side *
            (amount * (0.61 * v ** 6 - 0.22 * curve) -
              0.045 * curve -
              0.025 * v),
        y * (1 - v) + 0.19 * v,
        z,
      ];
    }
    patch(black, (v, t) => wall(t, v), 35, 100);
    patch(
      grip,
      (v, t) => {
        const [x, y, z] = wall(0.08 + t * 0.808, 0.14 + 0.795 * v);
        return [x + side * 0.012, y, z];
      },
      35,
      88,
    );
    tube(
      trace((t) => wall(t, 0.065), 96),
      0.027,
      rim,
    );
    // Small raised diamonds follow the changing sidewall angle.
    const dots = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      material(0x303338, 0.24, 0.56),
      1300,
    );
    const dummy = new T.Object3D();
    let count = 0;
    for (let row = 0; row < 13; row++)
      for (let i = 0; i < 72; i++) {
        const t = 0.132 + (i + (row % 2) * 0.5) * 0.0098,
          v = 0.21 + row * 0.05;
        const p = wall(t, v);
        dummy.position.set(p[0] + side * 0.026, p[1], p[2]);
        dummy.scale.set(0.013, 0.019, 0.026);
        dummy.updateMatrix();
        dots.setMatrixAt(count++, dummy.matrix);
      }
    dots.count = count;
    group.add(dots);
    patch(
      rim,
      (v, t) => {
        const [x, , z] = wall(t, 1);
        return [x * (1 - 0.061 * v), 0.2 - 0.18 * v, z * (1 - 0.016 * v)];
      },
      8,
      96,
    );
    for (let i = 0; i < 22; i++) {
      const phase = (side * (i + 0.5)) / 44;
      const glow = led("Underglow", phase);
      glow.transparent = true;
      glow.opacity = 0.175;
      glow.blending = T.AdditiveBlending;
      glow.depthWrite = false;
      patch(
        glow,
        (v, q) => {
          const [x, , z] = wall((i + q) / 22, 1);
          const p = 1 + v * 0.23;
          return [x * p, 0.045, z * p];
        },
        4,
        5,
      );
      patch(
        led("Underglow", phase),
        (v, q) => {
          const [x, , z] = wall((i + q) / 22, 1);
          return [
            x * (1.004 - 0.002 * v),
            0.19 - v * 0.079,
            z * (1 - 0.003 * v),
          ];
        },
        2,
        5,
        "Lighting",
      );
    }
  }
  patch(
    black,
    (u, t) => [point(t, u * 2 - 1)[0], 0.024, (t - 0.5) * 6.4],
    28,
    60,
  );
  patch(
    black,
    (u, v) => {
      const [x, y, z] = point(0, 2 * u - 1);
      return [x, y * (1 - v) + v * 0.04, z];
    },
    36,
    4,
  );
  // Wheel, metallic flanges and rubber tread.
  const wheelY = point(0.204, 0)[1] - 0.008;
  function ring(x: number, r: number, w: number, m: T.Material) {
    const o = add(new T.CylinderGeometry(r, r, w, 64), m, "Performance");
    o.rotation.z = pi / 2;
    o.position.set(x, wheelY, -1.92);
  }
  ring(0, 0.508, 0.271, black);
  const wheelLight = led("Wheel");
  for (const side of [-1, 1]) {
    ring(side * 0.158, 0.509, 0.045, wheelLight);
    ring(side * 0.193, 0.473, 0.022, rim);
    ring(side * 0.21, 0.387, 0.018, edge);
  }
  for (let i = 0; i < 40; i++) {
    const a = (2 * pi * i) / 40;
    const tread = box(
      [0, wheelY + 0.5 * Math.cos(a), -1.92 + 0.5 * Math.sin(a)],
      [0.267, 0.034, 0.046],
      rim,
      0.01,
      "Performance",
    );
    tread.rotation.x = a;
  }
  for (const t of [0.331, 0.396]) {
    const [x, y, z] = point(t, 0);
    for (const [k, m] of [black, rim].entries()) {
      const o = box(
        [x, y + 0.018 + k * 0.045, z],
        [0.339 - k * 0.05, 0.115, 0.37 - k * 0.058],
        m,
        0.05,
        "Performance",
      );
      o.rotation.x = -0.317;
    }
    for (let j = -1; j <= 1; j++)
      box(
        [x, y + 0.122 + j * 0.016, z + j * 0.05],
        [0.13, 0.009, 0.014],
        black,
        0.002,
      );
  }
  for (const [x, y, z, len] of [
    [-1.43, 0.668, -0.788, 0.85],
    [-1.435, 0.794, 0.066, 0.77],
    [-1.54, 0.46, -1.48, 0.45],
  ]) {
    const o = box([x, y, z], [0.18, 0.213, len], rim, 0.05);
    o.rotation.x = -0.154;
    o.rotation.y = 0.07;
    const line = box(
      [x - 0.091, y + 0.04, z],
      [0.012, 0.019, len * 0.79],
      edge,
      0.004,
    );
    line.rotation.x = -0.154;
  }
  // Three interlocked arcs form an original palm emblem, projected onto the housing.
  const logo = led("Logo");
  for (let j = 0; j < 3; j++) {
    const a = (j * 2 * pi) / 3;
    const path = trace((t) => {
      const s = t * 1.63 * pi - 0.28,
        r = 0.18 - 0.056 * t;
      const x = 0.181 + r * Math.cos(s),
        z = 0.07 + r * Math.sin(s);
      return point(
        0.777 + (z * Math.cos(a) + x * Math.sin(a)) / 6.5,
        (x * Math.cos(a) - z * Math.sin(a)) / 1.54,
        0.012,
      );
    }, 32);
    tube(path, 0.021, logo, "Lighting");
  }
  for (const { mat } of lights)
    if (mat.transparent) {
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying float fade;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nfade=1.0-uv.x;",
          );
        shader.fragmentShader =
          "varying float fade;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "diffuseColor.a *= fade*fade;\n#include <opaque_fragment>",
          );
      };
    }
  function illuminate(s: Settings, time: number, tap: number) {
    for (const { mat, zone, phase } of lights) {
      const on = s.zone === "All" || zone === s.zone;
      let intensity = on ? s.brightness / 100 : 0;
      mat.color.set(s.color);
      switch (s.effect) {
        case "Off":
          intensity = 0;
          break;
        case "Breathing":
          intensity *= 0.54 + 0.46 * Math.sin(time * 2);
          break;
        case "Spectrum":
          mat.color.setHSL((time * 0.12) % 1, 0.92, 0.58);
          break;
        case "Wave":
          mat.color.setHSL(
            (time * s.speed * 0.075 + phase * (s.reverse ? -1 : 1) + 1) % 1,
            1,
            0.56,
          );
          break;
        case "Reactive":
          intensity *= Math.max(0, 1 - (time - tap) * s.speed);
          break;
      }
      mat.color.multiplyScalar(intensity * 1.35).addScalar(0.009);
    }
  }
  return { group, illuminate };
}
