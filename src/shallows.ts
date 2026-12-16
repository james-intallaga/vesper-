import { T } from "./kit";
import { channelEdge } from "./river";
import { clearance } from "./gates";

// Conservative turning circle for a 12 m hull. Keep the last safe position
// on impacts and deflect glancing blows down the bank.
export function margin(x: number, z: number) {
  return Math.min(-channelEdge(x, z) - 8, clearance(x, z) - 7);
}
export function advanceHull(pos: T.Vector3, v: T.Vector3, dt: number) {
  const length = v.length() * dt;
  if (!length) return 1;
  const steps = Math.ceil(length / 1.5);
  const dx = (v.x * dt) / steps,
    dz = (v.z * dt) / steps;
  let slide = 1;
  for (let i = 0; i < steps; i++) {
    const x = pos.x + dx,
      z = pos.z + dz;
    if (margin(x, z) >= 0) {
      pos.set(x, 0, z);
      continue;
    }
    const nx = margin(x + 0.25, z) - margin(x - 0.25, z),
      nz = margin(x, z + 0.25) - margin(x, z - 0.25);
    const n = Math.hypot(nx, nz);
    if (n < 1e-6) return 0;
    const projection = (dx * nx + dz * nz) / n;
    const tangent = Math.hypot(
      dx - (projection * nx) / n,
      dz - (projection * nz) / n,
    );
    const ratio = tangent / Math.hypot(dx, dz);
    // Free a grounding toward deeper water so the next turn can engage.
    const push = Math.max(
      0.025,
      -margin(x, z) / Math.max(0.5, 2 * n) + 0.04,
      -projection + 0.02,
    );
    const u = x + (push * nx) / n,
      w = z + (push * nz) / n;
    if (margin(u, w) < 0) return 0;
    pos.set(u, 0, w);
    if (ratio < 0.28) return 0;
    slide = Math.min(slide, 0.94);
  }
  return slide;
}
