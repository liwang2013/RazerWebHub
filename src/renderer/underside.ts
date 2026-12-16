import * as T from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import artwork from "./bottom.svg?raw";

// Share the foot outlines, switch positions and printing with the static view.
// In drawing units the chassis ends at height 5 and the skates reach the desk.
export function underside() {
  const base = new T.Group();
  base.rotation.x = Math.PI / 2;
  base.scale.set(-1 / 200, 1 / 200, 1 / 200);
  base.position.set(0, 5 / 200, -685 / 200);
  const { paths, xml } = new SVGLoader().parse(artwork);
  const materials = new Map<number, T.MeshStandardMaterial>();
  for (const path of paths) {
    const element = path.userData?.node as SVGElement;
    const height = Number(element.dataset.depth);
    if (!height) continue;
    const color = path.color.getHex();
    let material = materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.62 });
      materials.set(color, material);
    }
    const bevel = Math.min(1.6, height / 2);
    const shapes = SVGLoader.createShapes(path);
    // The sensor sits below the ring that touches the desk.
    const bore = Number(element.dataset.bore);
    if (bore) {
      const hole = new T.Path();
      hole.absarc(
        Number(element.getAttribute("cx")),
        Number(element.getAttribute("cy")),
        bore,
        0,
        Math.PI * 2,
        true,
      );
      shapes[0].holes.push(hole);
    }
    const geometry = new T.ExtrudeGeometry(shapes, {
      depth: height - bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 24,
    });
    base.add(new T.Mesh(geometry, material));
  }
  // Keep the lettering on the body so it follows the surface under rotation.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.translate(256, -512);
  ctx.fillStyle = "#92969b";
  ctx.textAlign = "center";
  for (const label of xml.querySelectorAll("text")) {
    ctx.font = `${label.getAttribute("font-size") || 20}px Arial, sans-serif`;
    ctx.fillText(
      label.textContent || "",
      Number(label.getAttribute("x")),
      Number(label.getAttribute("y")),
    );
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  const print = new T.Mesh(
    new T.PlaneGeometry(512, 512),
    new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false }),
  );
  print.position.set(0, 768, 4.5);
  base.add(print);
  return base;
}
