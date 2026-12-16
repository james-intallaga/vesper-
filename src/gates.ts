// Local frame in metres, negative Z upriver. Radius, rise and azimuth
// are shared by the mesh, the navigation chart and underwater collision.
export const gates = [
  { x: 118, z: -1600, r: 93, h: 107, a: 0.08 },
  { x: 179, z: -3060, r: 123, h: 85, a: -0.18 },
  { x: -1440, z: -6500, r: 178, h: 177, a: 0.26 },
];
export function clearance(x: number, z: number) {
  let min = Infinity;
  for (const a of gates) {
    if (Math.abs(x - a.x) > a.r * 1.6 || Math.abs(z - a.z) > a.r * 1.6)
      continue;
    const c = Math.cos(a.a),
      s = Math.sin(a.a);
    const u = (x - a.x) * c - (z - a.z) * s,
      v = (z - a.z) * c + (x - a.x) * s;
    min = Math.min(min, Math.hypot(Math.abs(u) - a.r, v * 0.94) - a.r * 0.45);
  }
  return min;
}
