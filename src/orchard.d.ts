import type { Group, Mesh, Vector3 } from "three";
export function orchard(
  scene: Group,
  game: boolean,
): {
  trunks: Vector3[];
  ripe: { m: Mesh; v: Vector3 }[];
};
