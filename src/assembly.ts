import { T } from "./kit";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake only rigid parts in local space, leaving bearings and vehicles movable.
export function weld(root: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const list = buckets.get(o.material) ?? [];
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (!g.attributes.uv)
      g.setAttribute(
        "uv",
        new T.BufferAttribute(
          new Float32Array(g.attributes.position.count * 2),
          2,
        ),
      );
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    list.push(g);
    buckets.set(o.material, list);
  });
  root.clear();
  for (const [m, geos] of buckets) {
    const merged = mergeGeometries(geos);
    root.add(new T.Mesh(merged, m));
  }
}
