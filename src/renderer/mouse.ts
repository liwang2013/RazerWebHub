import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Settings } from "../settings";
import {
  cap,
  crown,
  world,
  section,
  badgeTexture,
  gripTexture,
  type Vec,
} from "./construction";
const pi = Math.PI;
function noise() {
  const bytes = new Uint8Array(256 * 256 * 4);
  let seed = 349;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 212 + (seed % 21);
    bytes.set([v, v, v, 255], i);
  }
  const tex = new T.DataTexture(bytes, 256, 256);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(1, 1);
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
  const shell = material(0x27292d, 0.17, 0.58, true),
    keys = material(0x2a2c30, 0.18, 0.53, true),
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
  const spine = material(0x0d0e11, 0.46, 0.325);
  const controls = material(0x303135, 0.46, 0.41);
  const arrows = material(0x09090b, 0, 0.91);
  const shoulder = material(0x212327, 0.18, 0.54);
  const diamond = gripTexture();
  grip.map = diamond;
  grip.bumpMap = diamond;
  grip.bumpScale = 0.14;
  const variants: { part: T.Mesh; white: boolean }[] = [];
  function variant(part: T.Mesh, white: boolean) {
    variants.push({ part, white });
  }
  function finish(white: boolean) {
    shell.color.set(white ? 0xdfe0dd : 0x27292d);
    keys.color.set(white ? 0xe3e4e0 : 0x2a2c30);
    grip.color.set(white ? 0xdadbd8 : 0x2a2c30);
    shoulder.color.set(white ? 0xc7c9cb : 0x232529);
    for (const item of variants) item.part.visible = item.white === white;
  }
  add(cap("palm", 598, 961, 14, 26, 6), shell);
  add(cap("rightKey", 745, 335, 14, 36, 6), keys);
  variant(add(cap("leftKey", 455, 407, 14, 36, 6), keys), false);
  variant(add(cap("splitKey", 455, 407, 14, 36, 6), keys), true);
  variant(add(cap("cornerKey", 372, 197, 17, 31, 4), keys), true);
  for (const [id, x] of [
    ["arrowL", 525],
    ["arrowR", 677],
  ] as const) {
    add(cap(id, x, 336, 15, 0, 0), arrows, "Performance");
  }
  for (const [id, z] of [
    ["rocker", 571],
    ["modeKey", 530],
    ["dpiKey", 606],
  ] as const) {
    variant(
      add(cap(id, 601, z, 10, 16, 5), controls, "Performance"),
      id !== "rocker",
    );
  }
  const zAt = (v: number) => 143 + 1189 * v;
  // Sloping piano-black backbone, visible between the three major panels.
  patch(
    spine,
    (u, v) => {
      const z = zAt(v),
        x = 601 + (2 * u - 1) * section(z, u < 0.5 ? 2 : 3);
      return world(x, crown(x, z), z);
    },
    90,
    135,
  );
  patch(
    black,
    (u, v) => {
      const x = 601 + (2 * u - 1) * section(143, u < 0.5 ? 2 : 3);
      return world(x, 22 + (crown(x, 143) - 22) * v, 143);
    },
    64,
    2,
  );
  // Recessed plug opening on the front fascia.
  box(world(601, 82, 142), [0.52, 0.197, 0.056], rim, 0.028);
  box(world(601, 82, 136), [0.474, 0.161, 0.04], black, 0.019);
  box(world(601, 82, 133), [0.31, 0.03, 0.04], edge, 0.01);
  patch(
    black,
    (u, v) => {
      const z = zAt(v);
      return world(
        601 + (2 * u - 1) * section(z, u < 0.5 ? 2 : 3) * 0.96,
        12,
        z,
      );
    },
    10,
    140,
  );
  for (const side of [-1, 1]) {
    // Grip descends into a scalloped valley, then flares out into the thumb shelf.
    function wall(z: number, v: number): Vec {
      const width = section(z, side < 0 ? 2 : 3);
      const shelf = side < 0 ? section(z, 4) : 0;
      const swell =
        T.MathUtils.smoothstep(z, 143, 225) *
        (1 - T.MathUtils.smoothstep(z, 1060, 1220));
      const top = crown(601 + side * width, z);
      const radius =
        width +
        swell * ((side < 0 ? 11 : 48) * Math.sin(v * pi * 0.86) + 12 * v) +
        shelf * (v ** 4 - 0.09 * Math.sin(v * pi));
      return [601 + side * radius, top * (1 - v) + 38 * v, z];
    }
    patch(black, (v, t) => world(...wall(zAt(t), v)), 32, 150);
    // Wrap the molded rubber over the upper shoulder and across the shelf.
    function panel(v: number, t: number): Vec {
      const z =
        (side < 0 ? 174 : 145) +
        (side < 0 ? 982 : 980) * t +
        (1 - v) * t ** 12 * 30;
      const [x, y] = wall(z, 0.98 * v);
      const lip = 1 - Math.exp(-Math.min(t, 1 - t) * 90);
      return world(
        x + side * (1 + lip * (5 + 9 * Math.sin(pi * v))),
        y + lip * 8 * (1 - v),
        z,
      );
    }
    patch(grip, panel, 52, 150);
    for (const e of [0, 1]) {
      patch(
        shoulder,
        (u, t) => {
          const [x, y, z] = panel(e, t);
          return [x - side * u * 0.09, y - u * 0.07, z];
        },
        3,
        128,
      );
      patch(
        shoulder,
        (v, t) => {
          const [x, y, z] = panel(v, e);
          return [x - side * t * 0.095, y - t * 0.05, z + (e - 0.5) * t * 0.04];
        },
        32,
        3,
      );
    }
    patch(
      rim,
      (v, t) => {
        const [x, , z] = wall(zAt(t), 1);
        return world(
          601 + (x - 601) * (1 - v * 0.042),
          39 - v * 32,
          685 + (z - 685) * (1 - v * 0.014),
        );
      },
      5,
      150,
    );
    // Brighter rear diffuser, with spill falling off across the desk.
    for (let i = 0; i < 24; i++) {
      const phase = (side * (i + 0.5)) / 48;
      const glow = led("Underglow", phase);
      glow.transparent = true;
      glow.opacity = 0.28;
      glow.blending = T.AdditiveBlending;
      glow.depthWrite = false;
      patch(
        glow,
        (v, q) => {
          const [x, , z] = wall(zAt((i + q) / 24), 1);
          const p =
            1 +
            v *
              (0.17 + 0.075 * T.MathUtils.smoothstep(z, 850, 1200)) *
              T.MathUtils.smoothstep(z, 143, 360);
          return world(601 + (x - 601) * p, 5, 775 + (z - 775) * p);
        },
        4,
        12,
      );
      patch(
        led("Underglow", phase),
        (v, q) => {
          const [x, , z] = wall(zAt((i + q) / 24), 1);
          return world(
            x + side * (0.7 + 1.5 * v) * Math.min(1, (1332 - z) / 10),
            35 - 16 * v,
            z,
          );
        },
        2,
        12,
        "Lighting",
      );
    }
  }
  // Separate black wheel and illuminated side rings sit in a recessed channel.
  const wheelY = (crown(601, 336) - 14) / 200,
    wheelZ = (346 - 685) / 200;
  const well = box(
    [0, wheelY + 0.051, wheelZ],
    [0.523, 0.116, 1.34],
    black,
    0.055,
    "Performance",
  );
  well.rotation.x = -0.327;
  function ring(x: number, r: number, w: number, m: T.Material) {
    const o = add(new T.CylinderGeometry(r, r, w, 72), m, "Performance");
    o.rotation.z = pi / 2;
    o.position.set(x, wheelY, wheelZ);
  }
  ring(0, 0.557, 0.321, black);
  const wheelLight = led("Wheel");
  for (const sign of [-1, 1]) {
    ring(sign * 0.182, 0.561, 0.039, wheelLight);
    ring(sign * 0.211, 0.534, 0.018, rim);
    ring(sign * 0.226, 0.425, 0.014, edge);
  }
  for (let i = 0; i < 50; i++) {
    const a = (2 * pi * i) / 50;
    const tread = box(
      [0, wheelY + 0.561 * Math.cos(a), wheelZ + 0.561 * Math.sin(a)],
      [0.319, 0.036, 0.049],
      controls,
      0.011,
      "Performance",
    );
    tread.rotation.x = a;
  }
  // Three independent side switches sit just proud of the grip.
  for (const [x, z, len] of [
    [278, 529, 138],
    [283, 679, 139],
    [302, 827, 144],
  ]) {
    const h = crown(601 - section(z, 2), z) - 42;
    const key = box(world(x, h, z), [0.151, 0.172, len / 200], shoulder, 0.041);
    key.rotation.order = "YXZ";
    key.rotation.x = -0.27;
    key.rotation.y = z > 580 ? 0.133 : 0.018;
    const base = box(
      world(x + 9, h - 6, z),
      [0.15, 0.187, len / 200 + 0.046],
      black,
      0.033,
    );
    base.rotation.copy(key.rotation);
  }
  // The emblem follows the back's compound curvature.
  const logo = led("Logo");
  logo.map = badgeTexture();
  logo.transparent = true;
  logo.depthWrite = false;
  patch(
    logo,
    (u, v) => {
      const x = 486 + 218 * u,
        z = 1216 - 218 * v;
      return world(x, crown(x, z) + 15, z);
    },
    36,
    42,
    "Lighting",
  );

  finish(false);
  for (const { mat } of lights)
    if (mat.blending === T.AdditiveBlending) {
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
  return { group, illuminate, finish };
}
