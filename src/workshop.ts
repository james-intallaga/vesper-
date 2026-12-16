import { loadCast, loadHerd } from "./cast";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { T, group } from "./kit";

const library = new Map<string, T.Mesh[]>();
let loading: Promise<void> | undefined;
export async function readModels(data: ArrayBuffer) {
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  library.clear();
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const [section, finish] = o.name.split("_");
    const parts = library.get(section) ?? [];
    if (["ice", "white", "amber"].includes(finish))
      o.material = new T.MeshBasicMaterial({ color: o.material.color });
    parts.push(o);
    library.set(section, parts);
  });
  for (const name of [
    "Tender",
    "FoilL",
    "FoilR",
    "Nest",
    "Scanner",
    "Console",
    "Palm",
    "LeftPalm",
    "Stride",
    ...[0, 1, 2, 3].flatMap((i) => ["Mid" + i, "Far" + i]),
    "Facade0",
    "Facade1",
    "Facade2",
    "Facade3",
    "Terminal",
    "Collar",
    "Acacia",
    "Shoulder",
    "Crown",
    "Carapace",
    "Atlas",
    "Arbor0",
    "Arbor1",
    "Dock",
    "Relay",
    "Pavilion",
    "Portrait",
    "Jacket",
    "Hair",
  ])
    if (!library.has(name)) throw new Error("Missing mesh " + name);
}
export const bakes: {
  suites?: T.Texture;
  plating?: T.Texture;
  canopy?: T.Texture;
  skyline?: T.Texture;
} = {};
async function surfaces() {
  const load = new T.TextureLoader();
  await Promise.allSettled([
    load.loadAsync("/models/suites.jpg").then((t) => {
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      bakes.suites = t;
    }),
    load.loadAsync("/models/plating.png").then((t) => {
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 4;
      bakes.plating = t;
    }),
    load.loadAsync("/models/foliage.png").then((t) => {
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      bakes.canopy = t;
    }),
    new HDRLoader().loadAsync("/models/skyline.hdr").then((t) => {
      t.mapping = T.EquirectangularReflectionMapping;
      bakes.skyline = t;
    }),
  ]).then((results) => {
    for (const r of results)
      if (r.status === "rejected")
        console.warn("Surface unavailable", r.reason);
  });
}
export function prepareModels() {
  return (loading ??= Promise.all([
    surfaces(),
    loadHerd().catch((e) => console.warn("Herd unavailable", e)),
    loadCast().catch((e) => console.warn("Cast unavailable", e)),
    fetch("/models/vesper.glb")
      .then((r) => r.arrayBuffer())
      .then(readModels),
  ])
    .then(() => {})
    .catch((error) => {
      loading = undefined;
      console.warn("Using base geometry", error);
    }));
}
export function mount(
  parent: T.Object3D,
  name: string,
  materials: Record<string, T.Material> = {},
) {
  const node = group(parent);
  node.name = name;
  for (const part of library.get(name) ?? []) {
    const finish = part.name.split("_")[1];
    const child = new T.Mesh(part.geometry, materials[finish] ?? part.material);
    child.name = part.name;
    node.add(child);
  }
  return node;
}

export function parts(
  name: string,
): ReadonlyArray<T.Mesh<T.BufferGeometry, T.Material>> {
  return (library.get(name) ?? []) as T.Mesh<T.BufferGeometry, T.Material>[];
}
export function portrait(part = "Portrait") {
  return library.get(part)?.[0].geometry as T.BufferGeometry | undefined;
}

// Atlas UVs stop inside the room so neighbouring floors do not bleed in.
export const suitesGLSL = `
uniform sampler2D suites;
uniform bool furnished;
vec3 interiorView(vec2 panel,vec2 parallax,float seed,bool retail){
 vec2 room=floor(panel);
 float variant=fract(sin(dot(room,vec2(17.183,43.513))+seed*19.)*4358.73);
 vec2 cell=vec2(floor(variant*3.),retail?0.:1.+step(.5,fract(variant*17.)));
 vec2 coord=fract(panel)+clamp(parallax,vec2(-.24),vec2(.24));
 coord.x=mix(coord.x,1.-coord.x,step(.5,fract(seed*97.+variant*10.)));
 return texture2D(suites,(cell+clamp(coord,.018,.982))/3.).rgb;
}
`;
