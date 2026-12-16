import * as T from "three";
import { mouse } from "./mouse";
import { defaults } from "../settings";
export function scene(host: HTMLElement, navigate: (page: string) => void) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const el = renderer.domElement;
  el.setAttribute("aria-label", "Interactive Basilisk model. Drag to rotate.");
  el.style.touchAction = "none";
  host.append(el);
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.01, 90);
  const { group, base, floorGlow, illuminate, finish, top, side } = mouse();
  world.add(group);
  world.add(new T.HemisphereLight(0xf8faff, 0xa7acb2, 1.42));
  function light(
    x: number,
    y: number,
    z: number,
    power: number,
    color: number,
  ) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    world.add(l);
    return l;
  }
  light(-6, 5, -2, 2.03, 0xfffefd);
  light(4, 3, 2, 1.75, 0xe0e6ef);
  light(1, 1, -5, 1.08, 0xffffff);
  const baseLight = light(-3, -7, -2, 0, 0xf9fbff);
  const plane = new T.PlaneGeometry(7, 10);
  const shadow = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;void main(){vec2 p=(v-0.5)*vec2(3.5,2.96);float k=dot(p,p);gl_FragColor=vec4(0.,0.,0.,.82*exp(-k*k*1.2));}",
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  world.add(shadow);
  const angles: Record<string, number[]> = {
    "3D": [-0.62, 1.01],
    Top: [0, 1.57],
    Side: [-Math.PI / 2, 0],
    Bottom: [Math.PI, -1.57],
  };
  let [theta, phi] = angles["3D"],
    goal = angles["3D"],
    tapped = -20,
    dirty = true,
    settings = defaults;
  let drag: { x: number; y: number; start: number; moved: boolean } | null =
    null;
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const r = el.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - r.left)) / r.width - 1,
        1 - (2 * (e.clientY - r.top)) / r.height,
      ),
      camera,
    );
    return ray.intersectObject(group, true).find((hit) => hit.object.visible)
      ?.object.name;
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, start: theta, moved: false };
    tapped = performance.now() / 1000;
    dirty = true;
  };
  el.onpointermove = (e) => {
    if (!drag) {
      el.style.cursor = hit(e) ? "pointer" : "grab";
      return;
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    theta -= dx * 0.011;
    phi = T.MathUtils.clamp(phi + dy * 0.01, -1.57, 1.57);
    goal = [theta, phi];
    dirty = true;
  };
  el.onpointerup = (e) => {
    if (drag && !drag.moved) {
      const name = hit(e);
      if (name) navigate(name);
    }
    drag = null;
  };
  el.onpointercancel = () => {
    drag = null;
  };
  // Project model coordinates so the numbers stay upright during rotation.
  let numbered = false;
  const markers = [...top, ...side].map((point, i) => {
    const label = document.createElement("span");
    label.className = "button-number";
    label.textContent = String(i + 1);
    label.hidden = true;
    host.append(label);
    return { label, point: new T.Vector3(...point) };
  });
  const projected = new T.Vector3();
  const towardCamera = new T.Vector3();
  const center = new T.Vector3(0, 1.05, 0);
  let size = 0;
  function placeNumbers() {
    towardCamera.subVectors(camera.position, center).normalize();
    const placed: [number, number][] = [];
    const width = el.clientWidth,
      height = el.clientHeight;
    for (const [i, { label, point }] of markers.entries()) {
      label.hidden =
        i < top.length
          ? towardCamera.y < 0.58
          : towardCamera.x > -0.28 || towardCamera.y < -0.1;
      if (label.hidden) continue;
      projected.copy(point).project(camera);
      let x = ((projected.x + 1) * width) / 2;
      let y = ((1 - projected.y) * height) / 2;
      // Spread nearby labels along their projected separation. This keeps
      // the thumb switches distinguishable even in the default view.
      for (const [u, v] of placed) {
        const distance = Math.hypot(x - u, y - v);
        if (distance >= size + 2) continue;
        if (distance < size * 0.35) {
          label.hidden = true;
          break;
        }
        const shift = (size + 2) / distance - 1;
        x += (x - u) * shift;
        y += (y - v) * shift;
      }
      if (label.hidden) continue;
      placed.push([x, y]);
      label.style.transform = `translate(${x - size / 2}px,${y - size / 2}px)`;
    }
  }
  const observer = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const span = Math.max(7.64, (7.36 * w) / h);
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = (span * h) / w / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    size = Math.round(T.MathUtils.clamp((0.32 * w) / span, 13, 32));
    host.style.setProperty("--marker", size + "px");
    dirty = true;
  });
  observer.observe(host);
  let last = 0;
  function frame(ms: number) {
    requestAnimationFrame(frame);
    const moving = Math.abs(theta - goal[0]) + Math.abs(phi - goal[1]) > 0.001;
    if (
      document.hidden ||
      (!moving &&
        !dirty &&
        (["Static", "Off"].includes(settings.effect) ||
          (settings.effect === "Reactive" && ms / 1000 - tapped > 1.2))) ||
      (!moving && ms - last < 32)
    )
      return;
    last = ms;
    dirty = false;
    theta += (goal[0] - theta) * 0.19;
    phi += (goal[1] - phi) * 0.19;

    camera.position
      .setFromSphericalCoords(16, Math.PI / 2 - phi, theta)
      .add(center);
    camera.lookAt(center);
    // The desk and its reflected light should never sit in front of the base.
    // Keep the feet visible at grazing angles. From above the chassis hides them.
    base.visible = phi < 0.35;
    shadow.visible = floorGlow.visible = phi >= 0;
    baseLight.intensity = 2.15 * T.MathUtils.smoothstep(-phi, 0, 1);
    illuminate(settings, ms / 1000, tapped);
    renderer.render(world, camera);
    if (numbered) placeNumbers();
  }
  requestAnimationFrame(frame);
  return {
    showNumbers(value: boolean) {
      numbered = value;
      if (!value) for (const marker of markers) marker.label.hidden = true;
      dirty = true;
    },
    finish(white: boolean) {
      finish(white);
      dirty = true;
    },
    update(s: typeof defaults) {
      settings = s;
      dirty = true;
    },
    view(name: string) {
      goal = angles[name];
      theta =
        goal[0] +
        Math.atan2(Math.sin(theta - goal[0]), Math.cos(theta - goal[0]));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches)
        [theta, phi] = goal;
      dirty = true;
    },
  };
}
