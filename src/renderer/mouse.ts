import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { underside } from "./underside";
import type { Settings } from "../settings";
import {
  cap,
  crown,
  palmHeight,
  world,
  section,
  thumbHeight,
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
    const v = 215 + (seed % 15);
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
  const shell = material(0x27292d, 0.1, 0.71, true),
    keys = material(0x2a2c30, 0.09, 0.69, true),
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
  const spine = material(0x15171d, 0.22, 0.56);
  const controls = material(0x3b3c42, 0.25, 0.56);
  const treadRubber = material(0x242528, 0.2, 0.56);
  const arrows = material(0x09090b, 0, 0.91);
  const shoulder = material(0x212327, 0.04, 0.85);
  const diamond = gripTexture(false),
    pearl = gripTexture(true);
  grip.map = diamond;
  grip.bumpMap = diamond;
  grip.vertexColors = true;
  const switchFace = material(0x28292d, 0.1, 0.46);
  const switchSocket = material(0x0b0c0f, 0.24, 0.52);
  const variants: { part: T.Mesh; white: boolean }[] = [];
  function variant(part: T.Mesh, white: boolean) {
    variants.push({ part, white });
  }
  function finish(white: boolean) {
    switchFace.color.set(white ? 0xebebea : 0x292b30);
    switchSocket.color.set(white ? 0x74767b : 0x0b0c0f);
    shell.color.set(white ? 0xdfe0dd : 0x27292d);
    keys.color.set(white ? 0xe3e4e0 : 0x2a2c30);
    grip.map = white ? pearl : diamond;
    grip.bumpScale = white ? 0.045 : 0.105;
    grip.color.set(white ? 0xf2f2f0 : 0x44474d);
    shoulder.color.set(white ? 0xc7c9cb : 0x25272d);
    for (const item of variants) item.part.visible = item.white === white;
  }

  add(cap("rightKey", 745, 335, 14, 18, 5), keys);
  variant(add(cap("leftKey", 455, 407, 14, 18, 5), keys), false);
  variant(add(cap("splitKey", 455, 407, 14, 18, 5), keys), true);
  variant(add(cap("cornerKey", 372, 197, 17, 21, 4), keys), true);
  for (const [id, x] of [
    ["arrowL", 525],
    ["arrowR", 677],
  ] as const) {
    add(cap(id, x, 336, 15, 0, 0), arrows, "Performance");
  }
  const centerKeys = [
    ["modeKey", 530],
    ["dpiKey", 606],
  ] as const;
  for (const [id, z] of centerKeys) {
    const socket = add(cap(id, 601, z, 9, 14, 4), black, "Performance");
    socket.scale.set(1.19, 1, 1.1);
    socket.position.z = ((685 - z) * 0.1) / 200;
    add(cap(id, 601, z, 23, 28, 5), controls, "Performance");
  }
  // The plan outline and the elevation share a station at the start of
  // the tail. Both halves of the frame terminate on this same arc.
  const heel = 1185;

  const span = (v: number, start: number, end: number) =>
    start + (end - start) * v;
  function palm(u: number, t: number): Vec {
    const across = 2 * u - 1;
    const corner = Math.abs(across);
    const start =
      730 -
      102 * across +
      (across < 0 ? 20 : 38) * (1 - Math.sqrt(1 - corner ** 14));
    const z = span(t, start, heel);
    const width =
      section(z, 6) +
      (across < 0
        ? 13 *
          T.MathUtils.smoothstep(z, 750, 840) *
          (1 - T.MathUtils.smoothstep(z, 840, 952))
        : 0);
    const x = 601 + across * width;
    const bevel =
      3 * (Math.pow(Math.abs(across), 80) + Math.exp(-(z - start) / 3));
    return world(x, palmHeight(x, z) - bevel, z);
  }
  // Both panels share an analytic normal field across the transverse join.
  function shellSurface(
    point: (u: number, t: number) => Vec,
    cols: number,
    rows: number,
  ) {
    const mesh = patch(shell, point, cols, rows);
    const { position, normal } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) * 200 + 601,
        z = position.getZ(i) * 200 + 685;
      if (Math.abs(z - heel) > 14 || Math.abs(x - 601) > 240) continue;
      const slopeX = palmHeight(x - 0.5, z) - palmHeight(x + 0.5, z);
      const slopeZ = (palmHeight(x, z - 12) - palmHeight(x, z + 12)) / 24;
      const sign = Math.sign(normal.getY(i)) || 1;
      const scale = sign / Math.hypot(slopeX, 1, slopeZ);
      normal.setXYZ(i, scale * slopeX, scale, scale * slopeZ);
    }
  }
  shellSurface(palm, 100, 108);
  // Pinch the rear arc slightly just behind the palm, sharing the
  // profile with the base and diffuser so the side seam stays closed.
  function heelRadius(a: number) {
    return Math.sin(a) * (1 - 0.16 * Math.cos(a) ** 2);
  }
  function capEnd(u: number, v: number): Vec {
    const a = (u - 0.5) * pi;
    const z = heel + 147 * v * Math.cos(a);
    const x = 601 + 250 * v * heelRadius(a);
    return world(x, palmHeight(x, z) - 3 * v ** 80, z);
  }
  shellSurface(capEnd, 120, 65);
  patch(
    shell,
    (u, v) => {
      const [x, y, z] = capEnd(u, 1);
      return [x * (1 - v * 0.01), y * (1 - v) + 0.418 * v, z - 0.026 * v];
    },
    120,
    2,
  );
  for (const end of [0, 1]) {
    patch(
      shell,
      (t, v) => {
        const [x, y, z] = palm(end, t);
        return [x, y - v * 0.078, z];
      },
      108,
      2,
    );
  }
  patch(
    shell,
    (u, v) => {
      const [x, y, z] = palm(u, 0);
      return [x, y - v * 0.109, z + v * 0.012];
    },
    80,
    2,
  );
  const nose = 143;
  // Signed distance to the swept fold in the thumb pad. Its lower end
  // meets the foot at z=575 and it fades into the rubber ahead of key 9.
  function thumbFold(z: number, h: number) {
    const forward = Math.max(0, 575 - z);
    return 284 - Math.hypot(forward * (284 / 250), 316 - h);
  }
  // Local occlusion at the fold follows the rubber when the mouse turns.
  function thumbShade(z: number, h: number) {
    const fold = thumbFold(z, h);
    const front =
      (1 - T.MathUtils.smoothstep(fold, -3, 3)) *
      Math.exp(-Math.abs(fold) / 70) *
      (1 - T.MathUtils.smoothstep(h, 72, 198));
    // The underslope receives less light where the ledge folds out.
    const shelf =
      T.MathUtils.smoothstep(z, 525, 580) *
      (1 - T.MathUtils.smoothstep(h, 48, 97));
    return 1 - 0.31 * front - 0.115 * shelf;
  }
  // Use the same surface for the sockets and the textured skin.
  function thumbRadius(z: number, v: number) {
    const width = section(z, 2);
    const reach = Math.max(0, section(z, 4) - width - 8);
    const h = span(v, thumbHeight(z), 32);
    const fold = thumbFold(z, h);
    const bow = 9 * (1 - Math.exp(-reach / 12));
    // Ease the flare in over the entire flank. Only the last part of the
    // roll follows the abrupt change of width in the plan silhouette.
    const roll = span(
      T.MathUtils.smoothstep(z, 765, 955),
      Math.min(reach, 9 + 158 * T.MathUtils.smoothstep(z, 458, 844)),
      reach,
    );
    const ledge = roll * v ** 5 + (reach - roll) * v ** 23;
    const crease =
      4.5 *
      Math.exp(-Math.abs(fold) / 50) *
      (1 - T.MathUtils.smoothstep(h, 90, 215)) *
      T.MathUtils.smoothstep(h, 32, 120);
    return width + bow * Math.sin(pi * v) + ledge + crease;
  }
  // Bring both front panels in to the same footprint as the bottom rim.
  const toe = (v: number) => 1 - 0.12 * T.MathUtils.smoothstep(v, 0.68, 1);
  // Recess the center for the connector and sweep each side of the nose
  // back to the first foot. Both cheeks tuck under the leading key edges.
  for (const side of [-1, 1]) {
    const outer = section(nose, side < 0 ? 2 : 3);
    function cheek(u: number, v: number): Vec {
      const r = span(u, 83, outer);
      const tip = side < 0 ? 92 : 56;
      const start = span(u, tip, 143);
      const x = 601 + side * r;
      const height = crown(x, start) - 9;
      return world(
        601 + side * span(u, 83, outer * toe(v)),
        span(v, height, 5),
        span(v, start, 227),
      );
    }
    patch(black, cheek, 42, 4);
    patch(
      black,
      (u, v) => {
        const [x, y, z] = cheek(1, v);
        const join = 143 + 70 * v;
        return [x + side * 0.003, y, span(u, z, (join - 685) / 200 + 0.04)];
      },
      2,
      18,
    );
    patch(
      rim,
      (u, v) => {
        const [x, h, z] = cheek(u, 0);
        return [
          x,
          h + v * (crown(x * 200 + 601, 143) / 200 - h - 0.042),
          span(v, z, (143 - 685) / 200),
        ];
      },
      42,
      12,
    );
    patch(
      black,
      (u, v) => {
        const [x, h, z] = cheek(0, v);
        return [x, h, span(u, z, (143 + 84 * v - 685) / 200)];
      },
      4,
      8,
    );
  }
  // Close the underside of the two overhanging front keys.
  for (const [id, x, z] of [
    ["leftKey", 455, 407],
    ["rightKey", 745, 335],
  ] as const) {
    add(cap(id, x, z, -4, 0, 5), black);
  }
  // The solid bridge overlaps the front apron and both key undersides.
  // Its rolled edge stays visible from the front and at grazing angles.
  const bridge = box(
    world(601, 225, 186),
    [0.59, 0.2, 0.43],
    material(0x292c32, 0.32, 0.43),
    0.042,
  );
  bridge.rotation.x = -0.29;
  // Taper the black apron toward the feet on the front and rear faces.
  function fascia(u: number, v: number): Vec {
    const x = 601 + (2 * u - 1) * section(nose, u < 0.5 ? 2 : 3);
    const h = crown(x, nose);
    return world(601 + (x - 601) * toe(v), span(v, h, 5), nose + 84 * v);
  }
  patch(black, fascia, 64, 5);
  for (const [height, width, thickness, offset, material] of [
    [83, 0.54, 0.24, 0, rim],
    [83, 0.49, 0.19, -5, black],
    [83, 0.32, 0.038, -10, edge],
  ] as const) {
    const plug = box(
      world(601, height, 192 + offset),
      [width, thickness, 0.055],
      material,
      0.025,
    );
    plug.rotation.x = -0.38;
  }
  for (const side of [-1, 1]) {
    const col = side < 0 ? 2 : 3;
    const gripHeight = (z: number) =>
      side < 0
        ? thumbHeight(z)
        : T.MathUtils.lerp(
            crown(601 + section(z, 3), z) - 1,
            section(z, 5),
            T.MathUtils.smoothstep(z, 510, 795),
          );
    const gripStart = side < 0 ? 150 : 130;
    const gripEnd = side < 0 ? 1154 : 1127;
    // The narrow rail is a loft between the rubber and palm edges.
    // A constant-width strip in plan would expand at the back in side view.
    patch(
      spine,
      (u, t) => {
        const z = span(t, nose, heel);
        const radius = section(z, col);
        const inside = Math.min(radius, section(z, 6));
        const r =
          u < 0.85
            ? (inside * u) / 0.85
            : span((u - 0.85) / 0.15, inside, radius);
        const x = 601 + side * r;
        const recess =
          (1 - T.MathUtils.smoothstep(r, 42, 53)) *
          T.MathUtils.smoothstep(z, 202, 230) *
          (1 - T.MathUtils.smoothstep(z, 470, 491));
        const top = crown(x, z) - 54 * recess;
        const edge = span(
          (u - 0.85) / 0.15,
          palmHeight(601 + side * inside, z) - 12,
          gripHeight(z) + 2,
        );
        const h =
          u < 0.85
            ? top
            : T.MathUtils.lerp(top, edge, T.MathUtils.smoothstep(z, 520, 790));
        return world(x, h, z);
      },
      60,
      174,
    );
    const belly = (z: number) =>
      side < 0
        ? 32 + 40 * T.MathUtils.smoothstep(z, 926, 1150)
        : 50 + 19 * T.MathUtils.smoothstep(z, 915, 1150);
    function wall(z: number, v: number): Vec {
      const width = section(z, col);
      // Roll the right grip under its widest point, allowing for the skin.
      const reach = Math.max(0, section(z, 8) - width - 11);
      const radius =
        side < 0 ? thumbRadius(z, v) : width + reach * Math.sin(v * 2.06);
      return [601 + side * radius, span(v, gripHeight(z), belly(z)), z];
    }
    patch(
      black,
      (v, t) => {
        const z = span(t, nose, heel);
        const [x, y] = wall(z, v);
        const offset =
          (crown(601 + side * section(z, col), z) - gripHeight(z)) *
          (1 - T.MathUtils.smoothstep(z, 520, 790));
        return world(
          x,
          y + (1 - v) * (Math.max(0, offset) + 1),
          z + v * 70 * (1 - T.MathUtils.smoothstep(z, 143, 295)),
        );
      },
      34,
      168,
    );
    // Both ends of the side panel follow the compound slope of the shell.
    function panel(v: number, t: number): Vec {
      const start = gripStart + (side < 0 ? 121 * v ** 1.35 : 92 * v ** 1.65);
      const z = span(
        t,
        start,
        gripEnd -
          (side < 0 ? 6 * (1 - v) ** 2 + 3 * v ** 30 : 9 * (2 * v - 1) ** 6),
      );
      const [x, y] = wall(z, v);
      const lip = 1 - Math.exp(-Math.min(t, 1 - t) * 78);
      return world(x + side * (3 + lip * (5 + 4 * Math.sin(pi * v))), y, z);
    }
    const crossSteps = side < 0 ? 88 : 48;
    const skin = patch(grip, panel, crossSteps, 156).geometry;
    const positions = skin.getAttribute("position");
    const uv = skin.getAttribute("uv");
    const tint = [];
    for (let i = 0; i < positions.count; i++) {
      const z = 685 + 200 * positions.getZ(i);
      const h = 200 * positions.getY(i);
      if (side < 0) {
        // Wrap the diamond tread around the bend in drawing units.
        // A uniform grid in v stretches dramatically on the flat shelf.
        const r = -200 * positions.getX(i);
        const lateral = r - 251;
        const rise = h - 32;
        const wrap =
          lateral -
          rise +
          0.62 * (lateral + rise - Math.hypot(lateral, rise, 45));
        const pitch = 7.4;
        uv.setXY(
          i,
          wrap / (diamond.repeat.x * 8 * pitch),
          z / (diamond.repeat.y * 8 * pitch),
        );
      }
      const value = side < 0 ? thumbShade(z, h) : 1;
      tint.push(value, value, value);
    }
    skin.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
    for (const e of [0, 1]) {
      patch(
        shoulder,
        (u, t) => {
          const [x, y, z] = panel(e, t);
          if (e === 0) {
            const radius = section(z * 200 + 685, col) / 200;
            return [span(u, x, side * radius), y + u * 0.01, z];
          }
          return [x - side * u * 0.051, y - u * 0.027, z];
        },
        3,
        156,
      );
      patch(
        shoulder,
        (v, t) => {
          const [x, y, z] = panel(v, e);
          if (side < 0 && e === 1) {
            return [x + t * 0.015, y - t * 0.016, z + 0.008 * t * v];
          }
          return [
            x - side * t * 0.075,
            y - t * 0.018,
            z + (e - 0.5) * t * 0.024,
          ];
        },
        crossSteps,
        3,
      );
    }
    // The bottom and rim share the same swept edge, including the nose.
    function baseEdge(v: number, t: number): Vec {
      const z = span(t, nose, heel);
      const [x, h] = wall(z, 1);
      const advance =
        (70 + 14 * v) * (1 - T.MathUtils.smoothstep(z, nose, 316));
      // Blend the lower rim into the heel independently of the grip lip.
      const radius = T.MathUtils.lerp(
        Math.abs(x - 601),
        250,
        v * T.MathUtils.smoothstep(z, 1080, heel),
      );
      return world(
        601 + side * radius * (1 - v * 0.12),
        span(v, h + (side < 0 ? -1 : 1), 5),
        z + advance,
      );
    }
    patch(rim, baseEdge, 6, 160);
    patch(
      black,
      (u, t) => {
        const [x, y, z] = baseEdge(1, t);
        return [x * u, y, z];
      },
      5,
      160,
    );
  }

  // Rounded rear base with a recessed, sloped light window.
  function rear(a: number, v: number, offset = 0): Vec {
    const x = (250 - 30 * v + offset) * heelRadius(a);
    const z = heel + (144 - 74 * v + offset) * Math.cos(a);
    return world(601 + x, span(v, 87, 5), z);
  }
  patch(rim, (u, v) => rear(pi * (u - 0.5), v), 100, 6);
  patch(
    black,
    (u, t) => {
      const a = pi * (u - 0.5);
      return world(
        601 + 220 * t * heelRadius(a),
        5,
        heel + 70 * t * Math.cos(a),
      );
    },
    80,
    4,
  );
  const base = underside();
  group.add(base);
  const floorGlow = new T.Group();
  group.add(floorGlow);
  for (let i = 0; i < 30; i++) {
    const phase = (i + 0.5) / 30;
    const glow = led("Underglow", phase);
    glow.transparent = true;
    glow.opacity = 0.3;
    glow.vertexColors = true;
    glow.blending = T.AdditiveBlending;
    glow.depthWrite = false;
    const pool = patch(
      glow,
      (v, q) => {
        const a = ((i + q) / 30 - 0.5) * pi;
        const spread = 0.82 + v * 0.6 * Math.cos(a);
        return world(
          601 + 250 * Math.sin(a) * spread,
          3,
          heel + Math.cos(a) * (49 + v * 202),
        );
      },
      16,
      5,
    );
    // Draw the pooled light over the floor shadow in every orientation.
    // Match alpha at the edges of neighboring LED sectors.
    floorGlow.add(pool);
    pool.renderOrder = 1;
    const uv = pool.geometry.getAttribute("uv");
    const colors = [];
    for (let j = 0; j < uv.count; j++) {
      const v = uv.getX(j);
      const sector = (i + uv.getY(j)) / 30;
      const fade =
        T.MathUtils.smoothstep(v, 0, 0.12) *
        (1 - T.MathUtils.smoothstep(v, 0.12, 1));
      const end = T.MathUtils.smoothstep(Math.min(sector, 1 - sector), 0, 0.23);
      colors.push(1, 1, 1, end * fade * fade);
    }
    pool.geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(colors, 4),
    );
    patch(
      led("Underglow", phase),
      (v, q) => {
        const angle = ((i + q) / 30 - 0.5) * (2.68 - 0.12 * (2 * v - 1) ** 8);
        return rear(angle, 0.113 + 0.742 * v, 2.2);
      },
      12,
      4,
      "Lighting",
    );
  }

  // Separate black wheel and illuminated side rings sit in a recessed channel.
  const wheelY = (crown(601, 336) - 45) / 200,
    wheelZ = (346 - 685) / 200;
  const well = box(
    [0, wheelY + 0.063, wheelZ],
    [0.52, 0.16, 1.3],
    black,
    0.055,
    "Performance",
  );
  well.rotation.x = -0.327;
  function ring(x: number, r: number, w: number, m: T.Material) {
    const o = add(new T.CylinderGeometry(r, r, w, 72), m, "Performance");
    o.rotation.z = pi / 2;
    o.scale.z = 1.09;
    o.position.set(x, wheelY, wheelZ);
  }
  ring(0, 0.557, 0.321, black);
  const wheelLight = led("Wheel");
  for (const sign of [-1, 1]) {
    ring(sign * 0.18, 0.557, 0.035, wheelLight);
    ring(sign * 0.211, 0.534, 0.018, rim);
    ring(sign * 0.226, 0.425, 0.014, edge);
  }
  for (let i = 0; i < 50; i++) {
    const a = (2 * pi * i) / 50;
    const tread = box(
      [0, wheelY + 0.561 * Math.cos(a), wheelZ + 0.611 * Math.sin(a)],
      [0.319, 0.036, 0.049],
      treadRubber,
      0.011,
      "Performance",
    );
    tread.rotation.x = a;
  }
  // Outlines in the thumb-side elevation. Project each switch onto the
  // sloped grip so its bevel and socket follow the curve of the sidewall.
  const switches = [
    [
      [438, 315],
      [589, 350],
      [633, 275],
      [487, 263],
    ],
    [
      [603, 353],
      [754, 362],
      [801, 286],
      [652, 275],
    ],
    [
      [779, 360],
      [943, 345],
      [915, 292],
      [824, 282],
    ],
    [
      [393, 220],
      [520, 224],
      [566, 147],
      [438, 141],
    ],
  ];
  const sideCenters: Vec[] = [];
  for (const points of switches) {
    for (const socket of [true, false]) {
      const shape = new T.Shape();
      const cz = points.reduce((n, p) => n + p[0], 0) / 4;
      const cy = points.reduce((n, p) => n + p[1], 0) / 4;
      const corners = points.map(
        ([z, h]) =>
          new T.Vector2(
            (z - cz) * (socket ? 1.07 : 0.92),
            (h - cy) * (socket ? 1.18 : 0.87),
          ),
      );
      const mid = corners[3].clone().lerp(corners[0], 0.5);
      shape.moveTo(mid.x, mid.y);
      corners.forEach((corner, i) => {
        const a = corner.clone().lerp(corners[(i + 3) % 4], 0.14);
        const b = corner.clone().lerp(corners[(i + 1) % 4], 0.14);
        shape.lineTo(a.x, a.y);
        shape.quadraticCurveTo(corner.x, corner.y, b.x, b.y);
      });
      shape.closePath();
      // Sample the entire face in rings. Bending a single triangulated
      // polygon along the sidewall leaves a diagonal crease on each cap.
      const count = 64;
      const contour = shape.getSpacedPoints(count);
      const vertices: number[] = [],
        indices: number[] = [];
      // The lower switch needs more clearance above the thumb rest.
      const depth = (socket ? 17 : 27) + (cy < 220 ? 6 : 0);
      // Keep the cap tangent to the supporting wall. Only the skirt
      // follows the ledge, so the thumb flare cannot bend the key face.
      const support = (z: number, h: number) =>
        thumbRadius(z, (thumbHeight(z) - h) / (thumbHeight(z) - 32));
      const base = support(cz, cy);
      const slope = (support(cz + 50, cy) - support(cz - 50, cy)) / 100;
      const tilt = (support(cz, cy + 24) - support(cz, cy - 24)) / 48;
      if (!socket) sideCenters.push(world(601 - base - depth - 2, cy, cz));
      const layers = Array.from({ length: 11 }, (_, i) => [
        (0.9 * i) / 10,
        depth,
      ]);
      layers.push([0.967, depth - 1], [1, depth - 4], [1, 0]);
      layers.forEach(([r, d], j) => {
        for (let i = 0; i < count; i++) {
          const z = cz + contour[i].x * r,
            h = cy + contour[i].y * r;
          const tangent =
            base +
            slope * (z - cz) +
            tilt * (h - cy) -
            ((z - cz) ** 2 + (h - cy) ** 2) / 2150;
          const x = 601 - (d === 0 ? support(z, h) : tangent + d);
          vertices.push(...world(x, h, z));
          if (!j) continue;
          const k = j * count + i,
            l = j * count + ((i + 1) % count);
          indices.push(k - count, k, l, l, l - count, k - count);
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      add(g, socket ? switchSocket : switchFace);
    }
  }

  // The emblem follows the back's compound curvature.
  const logo = led("Logo");
  logo.map = badgeTexture();
  logo.transparent = true;
  logo.depthWrite = false;
  patch(
    logo,
    (u, v) => {
      const x = 479 + 232 * u,
        z = 1209 - 211 * v;
      return world(x, palmHeight(x, z) + 1.5, z);
    },
    36,
    42,
    "Lighting",
  );

  finish(false);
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
      mat.color
        .multiplyScalar(intensity * (zone === "Underglow" ? 1.35 : 0.86))
        .addScalar(0.006);
    }
  }
  const keyCenter = (x: number, z: number) => world(x, crown(x, z) + 14, z);
  const wheelPoint = (offset: number): Vec => [
    0,
    wheelY + Math.sqrt(0.56 ** 2 - (offset / 1.09) ** 2),
    wheelZ + offset,
  ];
  const top = [
    keyCenter(445, 212),
    keyCenter(750, 212),
    wheelPoint(0),
    wheelPoint(-0.51),
    wheelPoint(0.48),
    keyCenter(491, 336),
    keyCenter(711, 336),
    ...centerKeys.map(([, z]) => world(601, crown(601, z) + 23, z)),
  ];
  const side = [sideCenters[3], sideCenters[0], sideCenters[1], sideCenters[2]];
  return { group, base, floorGlow, illuminate, finish, top, side };
}
