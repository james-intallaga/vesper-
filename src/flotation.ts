import { yachtScale as scale } from "./yachtDimensions";
import { elevation } from "./swell";
import { T } from "./kit";

// Integrate buoyancy over the waterplane, using the model's own hull sections.
// Forces are divided by equilibrium mass. Lever arms refer to the centre
// of flotation, so level water produces no trimming moment.
export function flotation(sections: number[][]) {
  const cells: { x: number; z: number; weight: number }[] = [];
  let area = 0,
    moment = 0;
  for (let i = 1; i < sections.length; i++) {
    const [a, wa] = sections[i - 1],
      [b, wb] = sections[i];
    const z = 0.5 * (a + b),
      w = 0.5 * (wa + wb);
    const dA = (b - a) * w * 0.5;
    for (const u of [-0.75, -0.25, 0.25, 0.75]) {
      cells.push({ x: u * w, z, weight: dA });
      area += dA;
      moment += dA * z;
    }
  }
  const center = moment / area;
  for (const c of cells) {
    c.weight /= area;
    c.z -= center;
  }
  let up = 0,
    dp = 0,
    dr = 0;
  const pose = { height: 0, pitch: 0, roll: 0, impact: 0 };
  const running = { ...pose };
  let stern = 0,
    heaveRate = 0,
    trimAngle = 0,
    trimRate = 0,
    slam = 0,
    blend = 0;
  function reset() {
    stern = heaveRate = trimAngle = trimRate = slam = blend = 0;
    up = dp = dr = pose.height = pose.pitch = pose.roll = pose.impact = 0;
  }
  function update(
    dt: number,
    t: number,
    p: T.Vector3,
    yaw: number,
    v: T.Vector3,
    speed: number,
    turn: number,
  ) {
    const stepCount = Math.max(1, Math.ceil(dt * 120)),
      step = dt / stepCount;
    const plane = T.MathUtils.smoothstep(Math.abs(speed), 2, 22);
    for (let j = 1; j <= stepCount; j++) {
      const ago = dt - step * j,
        angle = yaw - turn * ago,
        c = Math.cos(angle),
        s = Math.sin(angle);
      let lift = 0,
        trim = 0,
        heel = 0,
        impact = 0;
      for (const cell of cells) {
        const { x, z, weight } = cell;
        const h = elevation(
          p.x - v.x * ago + c * x + s * (z + center),
          p.z - v.z * ago + c * (z + center) - s * x,
          t - ago,
        );
        const level = pose.height - pose.pitch * z + pose.roll * x;
        const rate = up - dp * z + dr * x;
        // Linearised displacement around a 0.54 m draft, with quadratic
        // entry damping. Dry sections cannot exert downward suction.
        const depth = 0.54 * scale + h - level;
        const pressure =
          Math.max(
            0,
            (18.1666667 / scale) * depth - (5.1 + 1.28 * Math.abs(rate)) * rate,
          ) * T.MathUtils.smoothstep(depth, 0, 0.12);
        const force = (pressure - 9.81) * weight;
        lift += force;
        trim -= force * z;
        heel += force * x;
        if (z < -2.5) impact += Math.max(0, force);
      }
      // Planing lift, bow rise and lateral acceleration at the centre of mass.
      up += (lift + 2.55 * plane) * step;
      dp += (trim / (13.6 * scale * scale) + 0.98 * plane - 0.72 * dp) * step;
      dr +=
        (heel / (1.64 * scale * scale) +
          0.172 * turn * T.MathUtils.clamp(speed, -8, 26) -
          0.94 * dr) *
        step;
      pose.height += up * step;
      pose.pitch += dp * step;
      pose.roll += dr * step;
      // Shift the support point aft as the wetted keel shortens. Sample
      // both chines; at a crest the transom can separate and fall back.
      const water = (x: number, z: number) =>
        elevation(
          p.x - v.x * ago + c * x + s * z,
          p.z - v.z * ago + c * z - s * x,
          t - ago,
        );
      const fast = T.MathUtils.clamp(speed / (300 / 3.6), 0, 1);
      const planing = T.MathUtils.smoothstep(speed, 7, 28);
      blend = T.MathUtils.damp(blend, planing, 5, step);
      const aft =
        (water(-1.16, 5.65 * scale) + water(1.16, 5.65 * scale)) * 0.5;
      const ahead = water(0, 1.6);
      const target =
        0.118 +
        0.093 * fast +
        0.069 * T.MathUtils.clamp(ahead - aft, -0.75, 0.75);
      trimRate += ((target - trimAngle) * 56 - 10 * trimRate) * step;
      trimAngle += trimRate * step;
      const compression = aft - stern;
      const thrust = T.MathUtils.clamp(
        9.81 + compression * 124 - heaveRate * 12,
        0,
        50,
      );
      const landing =
        Math.max(0, -heaveRate) * T.MathUtils.smoothstep(thrust, 14, 40);
      slam = Math.max(slam * Math.exp(-step * 6), Math.min(1, landing * 0.38));
      heaveRate += (thrust - 9.81) * step;
      stern += heaveRate * step;
      // Limit penetration on an exceptionally steep wave face.
      if (stern < aft - 0.33) {
        stern = aft - 0.33;
        heaveRate = Math.max(0, heaveRate);
      }
      pose.impact = T.MathUtils.damp(pose.impact, Math.min(1, impact), 7, step);
    }
    const mix = T.MathUtils.lerp;
    running.pitch = mix(pose.pitch, trimAngle, blend);
    running.height = mix(
      pose.height,
      stern +
        0.54 * scale +
        (0.134 * scale * speed) / (300 / 3.6) +
        5.65 * scale * Math.sin(trimAngle),
      blend,
    );
    running.roll = pose.roll * (1 - 0.36 * blend);
    running.impact = mix(pose.impact, slam, blend);
    return running;
  }
  return { update, reset };
}
