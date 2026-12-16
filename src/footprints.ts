import { T, V } from "./kit";
import { wrap } from "./habitat";
import { createInteractionField } from "./vendor/field-grass/three/interactionField";

const field = createInteractionField({
  minX: -6.4,
  maxX: 6.4,
  minZ: -6.4,
  maxZ: 6.4,
  cellSize: 0.08,
  maxBodies: 4,
  ghostsPerBody: 40,
  minGhostDistance: 0.1,
  maxAge: 1.5,
  footprints: [
    { halfLength: 0.14, halfWidth: 0.077, falloff: 0.19 },
    { halfLength: 0.18, halfWidth: 0.105, falloff: 0.24 },
  ],
});
const origin = new T.Vector2(-1e6, -1e6);
export const tracks = {
  trackMap: { value: field.deformation },
  trackMin: { value: origin },
  trackSize: { value: field.gridColumns * field.config.cellSize },
};
let actor: T.Object3D | undefined,
  feet: T.Object3D[] = [];
const local = new V(),
  world = new V();
export function stampGrass(dt: number, root?: T.Object3D, mounted = false) {
  if (actor !== root) {
    field.reset();
    actor = root;
    feet = (
      mounted ? ["FFL", "FFR", "FFBL", "FFBR"] : ["ball_l", "ball_r"]
    ).flatMap((name) => root?.getObjectByName(name) ?? []);
  }
  if (!root) return;
  const { cellSize } = field.config,
    size = tracks.trackSize.value;
  wrap(root.getWorldPosition(world));
  // Snap the moving texture to world cells. Wake positions stay in world space.
  const minX = Math.floor(world.x / cellSize) * cellSize - size / 2,
    minZ = Math.floor(world.z / cellSize) * cellSize - size / 2;
  if (
    Math.abs(minX - origin.x) > size / 2 ||
    Math.abs(minZ - origin.y) > size / 2
  )
    field.reset();
  origin.set(minX, minZ);
  Object.assign(field.config, {
    minX,
    minZ,
    maxX: minX + size,
    maxZ: minZ + size,
  });
  root.getWorldDirection(world);
  const heading = Math.atan2(world.z, world.x);
  field.update(
    dt,
    feet.map((foot, slot) => {
      foot.getWorldPosition(world);
      root.worldToLocal(local.copy(world));
      wrap(world);
      return {
        x: world.x,
        z: world.z,
        heading,
        slot,
        kind: mounted ? 1 : 0,
        lifted: local.y > (mounted ? 0.105 : 0.12),
      };
    }),
  );
}
