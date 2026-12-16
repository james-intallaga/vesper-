import { T, V, Obj, batch, mesh, glow, lit, rng } from "./kit";
import { alloy, hullPalette } from "./finish";
import { wheel } from "./hull";

// Habitat coordinates: x crosses the band, z is signed arc length,
// y measures altitude inward from the inhabited hull.
import {
  radius,
  halfWidth,
  circumference,
  metresPerUnit as scale,
} from "./dimensions";
export { radius, halfWidth, circumference };
const axis = new V(1, 0, 0);
export function wrap(v: T.Vector3) {
  const theta = v.z / radius,
    r = radius - v.y;
  return v.set(v.x, radius - r * Math.cos(theta), r * Math.sin(theta));
}
export function attach(obj: Obj) {
  const angle = -obj.position.z / radius;
  wrap(obj.position);
  obj.rotateOnWorldAxis(axis, angle);
}
export function curve(geometry: T.BufferGeometry) {
  const pos = geometry.attributes.position,
    v = new V();
  for (let i = 0; i < pos.count; i++) {
    wrap(v.fromBufferAttribute(pos, i));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
export function bendInstances(obj: T.InstancedMesh) {
  const m = new T.Matrix4(),
    part = new T.Object3D();
  for (let i = 0; i < obj.count; i++) {
    obj.getMatrixAt(i, m);
    m.decompose(part.position, part.quaternion, part.scale);
    attach(part);
    part.updateMatrix();
    obj.setMatrixAt(i, part.matrix);
  }
  obj.instanceMatrix.needsUpdate = true;
  obj.computeBoundingSphere();
}
export function habitat(scene: Obj, waterfront = false) {
  const ring = wheel(scene, true);
  ring.base.scale.setScalar(scale);
  ring.base.position.set(0, radius, 0);
  ring.base.rotation.y = Math.PI / 2;
  ring.rim.rotation.z = Math.PI / 6;
  ring.berth.rotation.set(-1.38, 0, 0);

  // Stand midway between two radial spoke junctions in the rotating frame.

  const ceramic = alloy(hullPalette.ceramic, 0.32),
    silver = alloy(hullPalette.silver, 0.56);
  const amber = glow(0xffbb62);
  for (const side of [-1, 1]) {
    for (const [height, w, mat] of [
      [-16, 17, ceramic],
      [1.2, 1.68, silver],
      [2.66, 0.24, amber],
      [-0.08, 0.17, amber],
    ] as const) {
      const rim = mesh(
        scene,
        new T.TorusGeometry(radius - height, w, 10, 768),
        mat,
        side * halfWidth,
        radius,
        0,
      );
      rim.rotation.y = Math.PI / 2;
    }
  }
  batch(scene, new T.BoxGeometry(0.6, 0.42, 1.6), amber, 2048, (o, i) => {
    o.position.set(
      (i % 2 ? 1 : -1) * (halfWidth - 3),
      0.28,
      (Math.floor(i / 2) * circumference) / 1024,
    );
    o.rotation.set(0, 0, 0);
    attach(o);
  });
  return ring;
}
