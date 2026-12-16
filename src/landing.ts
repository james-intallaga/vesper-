import { channelEdge } from "./river";
import { clearance } from "./gates";
import { V, T } from "./kit";

// Search from the actual mooring, including both banks and island shores.
// Reject exposed rocks and leave enough dry ground for a mounted turn.
export function landing(
  boat: T.Vector3,
  yaw: number,
  blocked: (x: number, z: number) => boolean,
) {
  let best = Infinity,
    bearing = yaw;
  function cast(angle: number) {
    const dx = -Math.sin(angle),
      dz = -Math.cos(angle);
    const dry = (d: number) => {
      const x = boat.x + d * dx,
        z = boat.z + d * dz;
      return channelEdge(x, z) >= 5 && clearance(x, z) > 3 && !blocked(x, z);
    };
    for (let d = 2; d < Math.min(best + 2, 16000); d += 2) {
      if (!dry(d)) continue;
      let a = d - 2,
        b = d;
      for (let k = 0; k < 8; k++) {
        const m = (a + b) / 2;
        if (dry(m)) b = m;
        else a = m;
      }
      if (b < best) {
        best = b;
        bearing = angle;
      }
      return;
    }
  }
  const step = Math.PI / 64;
  for (let i = 0; i < 128; i++) cast(yaw + i * step);
  const centre = bearing;
  for (let i = -8; i <= 8; i++) cast(centre + (i * step) / 8);
  if (!Number.isFinite(best)) return;
  return new V(
    boat.x - best * Math.sin(bearing),
    0,
    boat.z - best * Math.cos(bearing),
  );
}
