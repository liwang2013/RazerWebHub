import "./style.css";
import bottom from "./renderer/bottom.svg?raw";
import fallback from "./renderer/fallback.svg?raw";
import {
  createElement,
  LayoutDashboard,
  Gauge,
  Palette,
  Battery,
  BatteryCharging,
  BatteryLow,
  CircleCheck,
  FlaskConical,
  LoaderCircle,
  Layers,
  Github,
  Activity,
  Cable,
  Box,
  Maximize,
  Minimize,
  Rotate3d,
  ListOrdered,
  Crosshair,
  Radio,
  Sun,
  Mouse,
  ChevronRight,
  Check,
  RefreshCw,
  X,
  Plus,
  Download,
  Upload,
  Trash2,
  Unplug,
  Save,
  ChevronDown,
  Bolt,
  MousePointer2,
} from "lucide";
import { scene } from "./renderer/scene";
import {
  defaults,
  presets,
  type Settings,
  rates,
  effects,
  validate,
  different,
  zones,
} from "./settings";
import { read, apply, type Snapshot } from "./device/controller";
import { Link, discover, candidates, hex } from "./device/link";
import { VirtualMouse } from "./device/mock";
import { ids, vendorId } from "./device/protocol";
const $ = (id: string) => document.getElementById(id)!;
const icon = (i: typeof Box) =>
  createElement(i, { "aria-hidden": "true" }).outerHTML;
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pages = {
  Overview: LayoutDashboard,
  Performance: Gauge,
  Lighting: Palette,
  Power: Battery,
  Profiles: Layers,
};
let page = "Overview",
  view = "3D",
  busy = "",
  linked = true,
  tx = 31,
  numbered = false,
  expanded = false;
let device: HIDDevice | undefined, lastDevice: HIDDevice | undefined;
let virtual = new VirtualMouse(),
  link = new Link(virtual);
let snap: Snapshot = {
  settings: defaults,
  ids: [0, 1, 2, 3, 4],
  caps: new Set(),
  zones: zones.slice(1),
};
let draft = structuredClone(defaults);
let profile = "Default",
  savedProfile = "Default";
const finishKey = "razerwebhub.finish";
let whiteShell = false;
try {
  whiteShell = localStorage.getItem(finishKey) === "white";
} catch {
  /* File origins can deny storage. */
}
let display: ReturnType<typeof scene> | undefined;
const key = "razerwebhub.profiles.v1";
const profiles = new Map<string, Settings>(Object.entries(presets));
try {
  for (const [name, p] of JSON.parse(localStorage.getItem(key) || "[]")) {
    if (
      name !== "Device" &&
      typeof name === "string" &&
      name.length <= 36 &&
      !profiles.has(name)
    )
      profiles.set(name, validate(p));
  }
} catch {
  notice("Some saved profiles could not be read.");
}
function notice(message = "") {
  $("message").textContent = message;
  $("message").hidden = !message;
}
function saveLocal() {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([...profiles].slice(Object.keys(presets).length)),
    );
  } catch {
    notice("Storage unavailable. Export a JSON copy before leaving.");
  }
}
const option = (s: string, active: boolean) =>
  `<option ${active ? "selected" : ""}>${esc(s)}</option>`;
const select = (id: string, label: string, values: string[], value: string) =>
  `<span class="select"><select id="${id}" aria-label="${label}">${values.map((v) => option(v, v === value)).join("")}</select>${icon(ChevronDown)}</span>`;
const btn = (action: string, title: string, svg: typeof Box) =>
  `<button data-act="${action}" class="square" title="${title}" aria-label="${title}">${icon(svg)}</button>`;
const available = (k: keyof Settings) => !device || snap.caps.has(k);
function title(i: typeof Box, text: string, go?: string) {
  return `<div class="title">${icon(i)}<h2>${text}</h2>${go ? btn(go, "Open " + go, ChevronRight) : ""}</div>`;
}
function row(label: string, contents: string) {
  return `<div class="row"><span>${label}</span>${contents}</div>`;
}
function range(
  k: string,
  label: string,
  value: number,
  min: number,
  max: number,
  unit: string,
  step = 1,
) {
  return `<div class="range">${row(label, `<output id="out-${k}">${value}${unit}</output>`)}<input type="range" aria-label="${label}" data-key="${k}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${value}" style="--pct:${((value - min) * 100) / (max - min)}%"></div>`;
}
const check = (id: string, label: string, on: boolean) =>
  row(
    label,
    `<input type="checkbox" id="${id}" aria-label="${label}" ${on ? "checked" : ""}>`,
  );
function dpi(detail = false) {
  const d = draft.stages[draft.active];
  return `<section>${title(Crosshair, "Sensitivity", detail ? "" : "Performance")}
 <div class="value"><strong>${d.x.toLocaleString("en-US")}${d.x === d.y ? "" : " × " + d.y}</strong> DPI <span>Stage ${draft.active + 1} of ${draft.stages.length}</span></div>
 <div class="segments">${draft.stages.map((s, i) => `<button data-act="stage-${i}" aria-pressed="${i === draft.active}">${s.x}</button>`).join("")}</div>
 ${
   detail
     ? `<div class="edit">${check("linked", "Link X and Y axes", linked)}
 ${(["x", "y"] as const)
   .slice(0, linked ? 1 : 2)
   .map(
     (k) =>
       row(
         linked ? "Active DPI" : k.toUpperCase() + " axis",
         `<input type="number" aria-label="DPI ${k}" min="100" max="35000" id="${k}" value="${d[k]}">`,
       ) + range(k, "Adjust " + k.toUpperCase(), d[k], 100, 35000, "", 50),
   )
   .join("")}</div>`
     : ""
 }</section>`;
}
function polling() {
  return available("rate")
    ? `<section>${title(Radio, "Polling rate")}
 <div class="value"><strong>${draft.rate.toLocaleString("en-US")}</strong> Hz <span>${1000 / draft.rate} ms interval</span></div>
 <div class="segments rates">${rates.map((r) => `<button data-act="rate-${r}" aria-pressed="${r === draft.rate}">${r}</button>`).join("")}</div></section>`
    : "";
}
function lighting(detail = false) {
  const s = draft;
  if (!available("brightness")) return "";
  const color = ["Static", "Breathing", "Reactive"].includes(s.effect);
  const palette = [
    "#50f579",
    "#03e4ff",
    "#4d80ff",
    "#ae62ff",
    "#ff588d",
    "#ff4d43",
    "#ffb13b",
    "#ffffff",
  ];
  return `<section>${title(Palette, "Lighting", detail ? "" : "Lighting")}
 <div class="edit">${detail ? row("Lighting zone", select("zone", "Lighting zone", ["All", ...snap.zones], s.zone)) : ""}
 ${row("Effect", `<div class="inline">${color ? `<input type="color" id="color" aria-label="Light color" value="${s.color}">` : ""}${select("effect", "Effect", [...effects], s.effect)}</div>`)}
 ${detail && color ? `<div class="palette">${palette.map((c) => `<button data-act="swatch-${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${s.color === c}"></button>`).join("")}</div>` : ""}
 ${detail && ["Wave", "Reactive"].includes(s.effect) ? range("speed", "Effect speed", s.speed, 1, 4, "") : ""}
 ${detail && s.effect === "Wave" ? check("reverse", "Reverse direction", s.reverse) : ""}
 ${range("brightness", "Brightness", s.brightness, 0, 100, "%")}
 </div>${device ? "<p>Effect preview only until applied. Check the result on your mouse.</p>" : ""}
 </section>`;
}
function wheel() {
  return !available("wheel") && !available("smart")
    ? ""
    : `<section>${title(Mouse, "Scroll wheel")}<div class="edit">
 ${available("wheel") ? row("Mode", select("wheel", "Wheel mode", ["Tactile", "Free-spin"], draft.wheel)) : ""}
 ${available("smart") ? check("smart", "Smart-Reel", draft.smart) : ""}</div></section>`;
}
function power() {
  return `<section>${title(Battery, "Battery")}<div class="value"><strong>${snap.battery ?? "—"}</strong> % <span>${device ? (snap.charging ? "Charging" : "Device reading") : "Simulated battery"}</span></div></section>
 <section>${title(Bolt, "Power management")}<div class="edit">
 ${available("sleep") ? range("sleep", "Sleep after", draft.sleep, 1, 15, " min") : ""}
 ${available("low") ? range("low", "Low power threshold", draft.low, 5, 100, "%") : ""}
 ${!available("sleep") && !available("low") ? "Power settings unavailable." : ""}</div></section>`;
}
function profileList() {
  return `<section>${title(Layers, "Profiles")}<p>Load settings into the preview. Apply changes separately.</p>
 ${[...profiles]
   .map(
     (
       [name, p],
       i,
     ) => `<div class="profile"><button data-act="load-${i}"><i style="background:${p.color}"></i><span>${esc(name)}<small>${p.stages[p.active].x} DPI · ${p.rate} Hz · ${p.effect}</small></span></button>
 ${btn("export-" + i, "Export " + esc(name), Download)}${i >= 3 ? btn("remove-" + i, "Delete " + esc(name), Trash2) : ""}</div>`,
   )
   .join("")}
 <div class="edit"><div class="inline"><input id="newName" placeholder="New profile name" maxlength="36" aria-label="Profile name"><button data-act="save">${icon(Save)} Save</button></div>
 <button data-act="import">${icon(Upload)} Import JSON</button></div></section>`;
}
function load(name: string, p: Settings) {
  const s = validate(p);
  if (device) {
    for (const k of [
      "wheel",
      "smart",
      "low",
      "sleep",
      "rate",
      "brightness",
    ] as const)
      if (!available(k)) Object.assign(s, { [k]: snap.settings[k] });
    if (
      !available("effect") ||
      (s.zone !== "All" && !snap.zones.includes(s.zone))
    ) {
      for (const k of ["zone", "effect", "color", "speed", "reverse"] as const)
        Object.assign(s, { [k]: snap.settings[k] });
    }
    if (s.stages.length !== snap.settings.stages.length) {
      const d = s.stages[s.active];
      s.stages = structuredClone(snap.settings.stages);
      s.active = snap.settings.active;
      s.stages[s.active] = d;
      notice("Stage counts differ. Only the active DPI was loaded.");
    }
  }
  draft = s;
  profile = name;
  syncAxes();
  render();
}
function syncAxes() {
  const d = draft.stages[draft.active];
  linked = d.x === d.y;
}
function actions() {
  const changed = different(draft, snap.settings);
  $("actions").innerHTML =
    `<div class="inline">${icon(Layers)}<span>Profile</span>${select("profile", "Load profile", device ? ["Device", ...profiles.keys()] : [...profiles.keys()], profile)}${btn("Profiles", "Manage profiles", Plus)}</div>
 <div class="inline">${changed ? "<small>Unsaved changes</small>" : ""}<button data-act="discard" ${changed ? "" : "disabled"}>Discard</button>
 <button data-act="apply" class="primary" ${changed && !busy ? "" : "disabled"}>${icon(Check)} Apply changes</button></div>`;
  display?.update(draft);
  if (!display)
    $("stage").style.color = draft.effect === "Off" ? "#333" : draft.color;
}
function connectionBadge() {
  const [state, symbol, label] = busy
    ? (["pending", LoaderCircle, busy] as const)
    : device
      ? (["connected", CircleCheck, "Connected"] as const)
      : lastDevice
        ? (["disconnected", Unplug, "Disconnected · Demo"] as const)
        : (["demo", FlaskConical, "Demo mode"] as const);
  return `<span class="badge ${state}" role="status">${icon(symbol)}${label}</span>`;
}
function connectionDetails() {
  if (!device) return "";
  const wired = device.productId === 226;
  const { battery, charging } = snap;
  const low = battery !== undefined && battery <= 20 && !charging;
  const meter = charging ? BatteryCharging : low ? BatteryLow : Battery;
  return `<div class="connection-info"><span>${icon(wired ? Cable : Radio)}${wired ? "USB wired" : "Wireless"}</span>
    ${battery === undefined ? "" : `<span class="charge ${low ? "low" : charging ? "charging" : ""}" title="${charging ? "Charging" : low ? "Low battery" : "Battery"}">${icon(meter)}${battery}%</span>`}</div>`;
}
function render() {
  document.querySelector("nav")!.innerHTML = Object.entries(pages)
    .map(
      ([p, i]) =>
        `<button data-act="${p}" aria-current="${p === page ? "page" : "false"}">${icon(i)}${p}</button>`,
    )
    .join("");
  $("intro").innerHTML =
    `<div><div class="eyebrow">${icon(MousePointer2)} ${page === "Overview" ? "Device overview" : page}</div>
 <div class="device-heading"><h1>Basilisk V4 Pro</h1>${connectionBadge()}</div></div>
 <div class="inline status">${connectionDetails()}
 <button data-act="connect" class="primary" ${busy ? "disabled" : ""}>${device ? icon(Unplug) + " Disconnect" : icon(Cable) + " Connect mouse"}</button></div>`;
  $("controls").innerHTML = (
    {
      Overview: () => dpi() + polling() + lighting(),
      Performance: () => dpi(true) + polling() + wheel(),
      Lighting: () =>
        lighting(true) ||
        "<section>Lighting unavailable on this interface.</section>",
      Power: power,
      Profiles: profileList,
    } as Record<string, () => string>
  )[page]();
  $("controls").inert = Boolean(busy);
  $("actions").inert = Boolean(busy);
  actions();
}
function views() {
  $("viewer").dataset.finish = whiteShell ? "white" : "black";
  const chooser = `<div class="finishes" role="group" aria-label="Preview finish">
  ${["Black", "White"].map((v, i) => `<button data-act="finish-${v}" aria-label="${v} shell" aria-pressed="${whiteShell === Boolean(i)}" title="${v} shell · preview only"></button>`).join("")}</div>`;
  const numbers = `<button class="numbers" data-act="numbers" aria-pressed="${numbered}" title="Toggle button numbers">${icon(ListOrdered)} Buttons</button>`;
  const angles = display ? ["3D", "Top", "Side", "Bottom"] : ["Top", "Bottom"];
  const viewButtons = `<div class="segments">${angles.map((v) => `<button data-act="view-${v}" aria-pressed="${v === view}">${v}</button>`).join("")}</div>`;
  if (!display) {
    $("views").innerHTML = (view === "Bottom" ? "" : numbers) + viewButtons;
    $("viewBar").innerHTML = `<span>Static preview</span>${chooser}`;
    return;
  }
  $("viewer").classList.toggle("expanded", expanded);
  $("viewBar").innerHTML =
    `<span>${icon(Box)} Device preview</span>${chooser}${btn("expand", expanded ? "Close expanded preview" : "Expand preview", expanded ? Minimize : Maximize)}`;
  $("views").innerHTML =
    `<span>${icon(Rotate3d)} Drag to rotate</span>${numbers}${viewButtons}`;
}
const dialog = document.querySelector("dialog")!;
let priorLog: string[] = [];
function diagnostics() {
  $("diagnostics").innerHTML =
    `<div class="title">${icon(Activity)}<h2>Diagnostics</h2>${btn("close", "Close diagnostics", X)}</div>
 <p>${device ? "USB product 0x" + device.productId.toString(16).padStart(4, "0") : "Demo mode · No physical writes"} · Firmware ${snap.firmware || "unknown"}</p>
 <p>${navigator.hid ? "WebHID available. Use USB or the 2.4 GHz receiver." : "WebHID unavailable. Try Chrome or Edge on HTTPS or localhost."}</p>
 ${device ? "" : row("Transaction ID", select("tx", "Transaction ID", ["0x1f", "0x3f", "0xff"], "0x" + hex(tx)))}
 <p>Recent report headers and timing. No serial number is requested.</p>
 <pre>${esc([...priorLog, ...link.log].join("\n"))}</pre>
 <button data-act="probe">${icon(RefreshCw)} Refresh readings</button>`;
  if (!dialog.open) dialog.showModal();
  const pre = dialog.querySelector("pre")!;
  pre.scrollTop = pre.scrollHeight;
}
async function demo() {
  priorLog = link.log;
  link.close();
  device = undefined;
  virtual = new VirtualMouse();
  link = new Link(virtual);
  snap = await read(link);
  draft = structuredClone(snap.settings);
  profile = savedProfile = "Default";
  syncAxes();
}
async function connect(devices?: HIDDevice[]) {
  if (!navigator.hid)
    throw Error(
      "Use Chrome or Edge on HTTPS or localhost to connect. Demo mode is still available.",
    );
  const selected =
    devices ||
    (await navigator.hid.requestDevice({
      filters: ids.map((productId) => ({ vendorId, productId })),
    }));
  if (!selected.length) return;
  let found: Snapshot | undefined;
  const result = await discover(
    selected,
    async (l) => {
      try {
        found = await read(l);
      } catch (e) {
        priorLog = l.log;
        throw e;
      }
    },
    tx,
  );
  link.close();
  link = result.link;
  device = result.d;
  lastDevice = device;
  snap = found!;
  draft = structuredClone(snap.settings);
  profile = savedProfile = "Device";
  syncAxes();
  notice(
    "Device settings loaded. Lighting effects are previews until applied.",
  );
}
async function perform(operation: string, job: () => Promise<void>) {
  if (busy) return;
  busy = operation;
  render();
  try {
    await job();
  } catch (e) {
    if (device && link.closed) await demo();
    notice((e as Error).message || String(e));
  } finally {
    busy = "";
    render();
  }
}
function navigate(p: string) {
  page = p;
  expanded = false;
  views();
  render();
}
async function click(a: string) {
  if (busy) return;
  const [cmd, val] = a.split("-");
  if (cmd === "finish") {
    whiteShell = val === "White";
    try {
      localStorage.setItem(finishKey, whiteShell ? "white" : "black");
    } catch {
      /* Keep the in-memory choice. */
    }
    display?.finish(whiteShell);
    views();
    $("viewBar")
      .querySelector<HTMLButtonElement>(`[data-act="finish-${val}"]`)
      ?.focus({ preventScroll: true });
    return;
  }
  notice("");
  const idx = Number(val),
    entry = [...profiles][idx];
  if (Object.hasOwn(pages, a)) {
    navigate(a);
    return;
  }
  switch (cmd) {
    case "stage":
      draft.active = idx;
      syncAxes();
      break;
    case "rate":
      draft.rate = idx;
      break;
    case "numbers":
      numbered = !numbered;
      $("views")
        .querySelector(".numbers")
        ?.setAttribute("aria-pressed", String(numbered));
      display?.showNumbers(numbered);
      $("stage").classList.toggle("numbered", numbered);
      return;
    case "view":
      view = val;
      if (display) display.view(view);
      else $("stage").innerHTML = view === "Bottom" ? bottom : fallback;
      views();
      return;
    case "expand":
      expanded = !expanded;
      views();
      return;
    case "swatch":
      draft.color = val;
      break;
    case "discard":
      draft = structuredClone(snap.settings);
      profile = savedProfile;
      syncAxes();
      break;
    case "connect":
      await perform(device ? "Disconnecting…" : "Connecting…", async () => {
        if (device) {
          lastDevice = undefined;
          await demo();
        } else await connect();
      });
      return;
    case "apply":
      await perform("Applying…", async () => {
        const current = link;
        try {
          const fx = await apply(current, snap, draft);
          if (current !== link) return;
          snap.settings = structuredClone(draft);
          savedProfile = profile;
          notice(
            !device
              ? "Demo updated. No hardware was changed."
              : fx
                ? "Changes sent. Confirm the lighting effect visually."
                : "Changes verified on the mouse.",
          );
        } catch (e) {
          if (device) {
            current.close();
            await demo();
            notice(
              "Some changes may have been saved. Reconnect to read settings. " +
                (e as Error).message,
            );
          } else throw e;
        }
      });
      return;
    case "diagnostics":
      diagnostics();
      return;
    case "close":
      dialog.close();
      return;
    case "probe":
      dialog.close();
      await perform("Refreshing…", async () => {
        const current = link;
        const fresh = await read(current);
        if (current !== link) return;
        for (const k of [
          "effect",
          "color",
          "zone",
          "reverse",
          "speed",
        ] as const)
          Object.assign(fresh.settings, { [k]: snap.settings[k] });
        snap = fresh;
        draft = structuredClone(snap.settings);
        syncAxes();
        notice("Readings refreshed. Pending edits cleared.");
      });
      return;
    case "load":
      load(...entry);
      return;
    case "save": {
      const name = ($("newName") as HTMLInputElement).value.trim();
      if (!name || name === "Device" || profiles.has(name)) {
        notice("Enter a new, unique profile name.");
        return;
      }
      profiles.set(name, validate(draft));
      profile = name;
      saveLocal();
      break;
    }
    case "remove":
      if (idx >= 3 && confirm("Delete " + entry[0] + "?")) {
        profiles.delete(entry[0]);
        if (profile === entry[0]) profile = "Default";
        if (savedProfile === entry[0]) savedProfile = "Default";
        saveLocal();
      }
      break;
    case "export": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(
          [JSON.stringify({ name: entry[0], settings: entry[1] }, null, 2)],
          { type: "application/json" },
        ),
      );
      a.download = entry[0] + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    }
    case "import":
      $("upload").click();
      return;
  }
  render();
}
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLElement>("[data-act]")?.dataset
    .act;
  if (a) void click(a).catch((e) => notice(e.message));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && expanded) {
    expanded = false;
    views();
  }
});
function adjust(k: string, v: number) {
  const d = draft.stages[draft.active];
  if (k === "x" || k === "y") {
    d[k] = v;
    if (linked) d.y = d.x;
    ($(k) as HTMLInputElement).value = String(v);
  } else Object.assign(draft, { [k]: v });
}
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.type === "range") {
    const k = el.dataset.key!,
      v = +el.value;
    adjust(k, v);
    $("out-" + k).textContent = v + el.dataset.unit!;
    el.style.setProperty(
      "--pct",
      ((v - Number(el.min)) * 100) / (Number(el.max) - Number(el.min)) + "%",
    );
    actions();
  } else if (el.id === "color") {
    draft.color = el.value;
    actions();
  }
});
document.addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement,
    k = el.id,
    v = el.value;
  // Blurring the name field must not replace the Save button before click.
  if (k === "newName") return;
  notice("");
  if (k === "tx") {
    tx = Number(v);
    return;
  }
  if (k === "profile") {
    if (v === "Device") load(v, snap.settings);
    else load(v, profiles.get(v)!);
    return;
  }
  if (k === "upload") {
    try {
      const f = el.files?.[0];
      if (!f) return;
      if (f.size > 65536) throw Error("File too large.");
      const p = JSON.parse(await f.text());
      const s = validate(p.settings);
      if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 36)
        throw Error("Invalid profile name.");
      if (p.name === "Device" || profiles.has(p.name))
        throw Error("Profile already exists. Rename the profile in the file.");
      profiles.set(p.name, s);
      load(p.name, s);
      saveLocal();
    } catch (e) {
      notice("Import failed. " + (e as Error).message);
    } finally {
      el.value = "";
    }
    return;
  }
  if (k === "linked") {
    linked = el.checked;
    if (linked) draft.stages[draft.active].y = draft.stages[draft.active].x;
  } else if (k === "x" || k === "y")
    adjust(k, Math.min(35000, Math.max(100, Math.round(+v))));
  else if (k === "smart" || k === "reverse") draft[k] = el.checked;
  else if (["effect", "zone", "wheel", "color"].includes(k))
    Object.assign(draft, { [k]: v });
  render();
});
navigator.hid?.addEventListener("disconnect", async (e) => {
  if (e.device !== device) return;
  await demo();
  notice("Mouse disconnected. Demo mode is active.");
  render();
});
navigator.hid?.addEventListener("connect", (e) => {
  if (
    !device &&
    !busy &&
    e.device === lastDevice &&
    candidates([e.device]).length &&
    !different(snap.settings, draft)
  )
    void perform("Reconnecting…", () => connect([e.device]));
});
async function start() {
  $("tools").innerHTML =
    btn("diagnostics", "Diagnostics", Activity) +
    `<a class="square" aria-label="GitHub repository" href="https://github.com/liwang2013/RazerWebHub" target="_blank" rel="noopener noreferrer">${icon(Github)}</a>`;
  try {
    display = scene($("stage"), navigate);
    display.finish(whiteShell);
  } catch {
    view = "Top";
    $("stage").innerHTML = fallback;
    $("stage").classList.add("fallback");
  }
  views();
  await demo();
  render();
}
void start();
