import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { T, Obj } from "./kit";

type Module =
  | "door_centered_small_01"
  | "door_centered_large_01"
  | "window_centered_large_02"
  | "window_centered_double_02"
  | "window_centered_small_01";
// The kit's bays are centred at -1.5 m. Recess the glazing behind the
// outer frame, with a separate warm interior behind each pane.
export function joinery(parent: Obj, warm = false) {
  const rows = new Map<Module, T.Matrix4[]>();
  function add(
    name: Module,
    frame: T.Matrix4,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
  ) {
    const local = new T.Matrix4().makeScale(w, h, 0.68);
    local.setPosition(x + 1.5 * w, y, z + 0.17);
    const list = rows.get(name) ?? [];
    list.push(local.premultiply(frame));
    rows.set(name, list);
  }
  let cancelled = false;
  async function build() {
    const { scene } = await new GLTFLoader().loadAsync(
      "/models/joinery/joinery.gltf",
    );
    const glass = new T.MeshStandardMaterial({
      color: 0x293a45,
      roughness: 0.17,
      metalness: 0.48,
      emissive: 0xffac60,
      emissiveIntensity: warm ? 0.55 : 0.09,
    });
    const maps = new Set<T.Texture>();
    scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      for (const t of Object.values(o.material))
        if (t instanceof T.Texture) {
          maps.add(t);
          t.anisotropy = 8;
        }
    });
    if (cancelled) {
      maps.forEach((m) => m.dispose());
      return;
    }
    for (const [name, list] of rows) {
      const module = scene.getObjectByName(name)!;
      module.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        const isGlass = o.material.name.endsWith("_glass");
        const batch = new T.InstancedMesh(
          o.geometry,
          isGlass ? glass : o.material,
          list.length,
        );
        batch.name = name;
        list.forEach((m, i) => {
          batch.setMatrixAt(i, m);
          if (!isGlass)
            batch.setColorAt(
              i,
              new T.Color().setScalar(0.68 + 0.31 * Math.cos(i * 4.2) ** 2),
            );
        });
        parent.add(batch);
      });
    }
  }
  return {
    add,
    load: () =>
      build().catch((e) => console.warn("Facade detail unavailable", e)),
    cancel: () => {
      cancelled = true;
    },
  };
}

export function scanSurface(
  name: string,
  u: number,
  v: number,
  color = 0xffffff,
) {
  const loader = new T.TextureLoader();
  function map(kind: string) {
    const tex = loader.load("/solstice/" + name + "_" + kind + ".jpg");
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(u, v);
    tex.anisotropy = 8;
    if (kind === "Diffuse") tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  return new T.MeshStandardMaterial({
    color,
    map: map("Diffuse"),
    normalMap: map("nor_gl"),
    normalScale: new T.Vector2(0.72, 0.72),
    roughnessMap: map("Rough"),
  });
}
