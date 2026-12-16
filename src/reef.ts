import { loadMarine } from "./marineLife";
import { T, rng, V } from "./kit";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Branching staghorn colonies and open tube sponges. The darker inner
// rings form the cavities, the pale growth tips carry direct light.
export function colony(sponge: boolean) {
  const rand = rng(sponge ? 357 : 867);
  const parts: T.BufferGeometry[] = [];
  function stem(base: T.Vector3, tip: T.Vector3, r: number) {
    const rings = sponge
      ? [
          [0, 0.58, 0.29],
          [0.46, 1, 0.7],
          [0.95, 0.86, 1],
          [1, 0.78, 1.18],
          [0.98, 0.63, 0.68],
          [0.57, 0.42, 0.04],
          [0.55, 0, 0.025],
        ]
      : [
          [0, 1, 0.36],
          [0.69, 0.76, 0.73],
          [0.94, 0.47, 1.2],
          [1, 0.035, 1.45],
        ];
    const line = tip.clone().sub(base),
      length = line.length();
    const g = new T.LatheGeometry(
      rings.map(([u, w]) => new T.Vector2(w * r, u * length)),
      sponge ? 11 : 5,
    );
    const pos = g.attributes.position,
      c = [];
    for (let i = 0; i < pos.count; i++) {
      const [u, , shade] = rings[i % rings.length];
      const l = shade * (0.89 + 0.22 * rand());
      c.push(l, l, l);
      pos.setX(i, pos.getX(i) + r * 0.29 * Math.sin(5 * u + tip.x * 17));
      pos.setY(i, pos.getY(i) + 0.19 * r * Math.sin(pos.getZ(i) * 38));
    }
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), line.normalize()),
    );
    g.translate(base.x, base.y, base.z);
    parts.push(g);
  }
  for (let j = 0; j < (sponge ? 6 : 13); j++) {
    const angle = j * 2.4,
      rad = Math.sqrt(j / (sponge ? 6 : 13));
    const dir = new V(Math.sin(angle), 0, Math.cos(angle));
    const base = dir.clone().multiplyScalar(rad * (sponge ? 0.24 : 0.092));
    const tip = dir.clone().multiplyScalar(rad * (sponge ? 0.39 : 0.52));
    tip.y = 0.64 - 0.31 * rad + 0.27 * rand();
    if (sponge) stem(base, tip, 0.075 + 0.071 * rand());
    else {
      stem(base, tip, 0.044 + 0.024 * rand());
      for (let i = 0; i < 4; i++) {
        const root = base.clone().lerp(tip, 0.38 + 0.15 * i);
        const end = root
          .clone()
          .add(
            new V(
              0.095 * Math.cos(i * 2),
              0.14 + 0.14 * rand(),
              0.096 * Math.sin(i * 2),
            ),
          )
          .addScaledVector(dir, 0.08);
        stem(root, end, 0.025 + 0.013 * rand());
      }
    }
  }
  return mergeGeometries(parts)!;
}

// Decode before the first underwater frame, including direct dive links.
const scans = new Map<string, T.Texture>();
let loading: Promise<void> | undefined;
export function warmReef() {
  return Promise.all([loadMarine(), warmTextures()]);
}
function warmTextures() {
  return (loading ??= Promise.all(
    [
      "coral_gravel_Diffuse",
      "coral_gravel_nor_gl",
      "coral_ground_02_Diffuse",
      "coral_ground_02_nor_gl",
    ].map(async (key) => {
      const tex = await new T.TextureLoader().loadAsync(
        "/coast/" + key + ".jpg",
      );
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 12;
      if (key.endsWith("_Diffuse")) tex.colorSpace = T.SRGBColorSpace;
      scans.set(key, tex);
    }),
  )
    .then(() => {})
    .catch(() => {
      loading = undefined;
    }));
}
export function reefTexture(key: string) {
  return scans.get(key)?.clone();
}
