import { T, V } from "./kit";
import {
  metresPerUnit,
  radius,
  orbitHeight,
  berthDepth,
  berthRadius,
  hubRun,
  dockScale,
  dockTarget,
  launchHeight,
} from "./dimensions";

export const cruiseKmh = {
  local: 100,
  fast: 1000,
  maximum: 6000,
  space: 10000,
};
export const metresPerSecond = (kmh: number) => kmh / 3.6;

// The departure and berth are expressed in orbital model units. Invert
// arc length so even the bowed part of the transfer has constant cruise speed.
export function transfer(start: T.Vector3, port: T.Vector3, lift: number) {
  const point = (u: number) =>
    start
      .clone()
      .lerp(port, u)
      .add(new V(0, lift * Math.sin(u * Math.PI), 0));
  const lengths = [0];
  let last = start;
  for (let i = 1; i <= 512; i++) {
    const next = point(i / 512);
    lengths.push(lengths[i - 1] + next.distanceTo(last) * metresPerUnit);
    last = next;
  }
  const length = lengths[512],
    speed = metresPerSecond(cruiseKmh.space);
  const ramp = Math.min(8, length / speed);
  const duration = length / speed + ramp;
  function sample(seconds: number) {
    const t = T.MathUtils.clamp(seconds, 0, duration),
      left = duration - t;
    const distance =
      t < ramp
        ? (speed * t * t) / (2 * ramp)
        : left < ramp
          ? length - (speed * left * left) / (2 * ramp)
          : speed * (t - ramp / 2);
    let lo = 0,
      hi = 512;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < distance) lo = mid;
      else hi = mid;
    }
    const u =
      (lo + (distance - lengths[lo]) / (lengths[hi] - lengths[lo])) / 512;
    return {
      u,
      position: point(u),
      distance,
      remaining: left,
      kmh: cruiseKmh.space * Math.min(1, t / ramp, left / ramp),
    };
  }
  return { duration, length, sample };
}

// Use radial altitude to convert local tangential motion into ground arc length.
export function fly(
  position: T.Vector3,
  yaw: number,
  throttle: number,
  climb: number,
  tilt: number,
  metres: number,
) {
  const velocity = new V(
    -Math.sin(yaw) * throttle,
    climb + throttle * tilt,
    -Math.cos(yaw) * throttle,
  );
  if (velocity.lengthSq() > 1) velocity.normalize();
  velocity.z *= radius / (radius - position.y);
  position.addScaledVector(velocity, metres);
}

// Metres and seconds. Integrate the partial frame before reaching the limiter.
export const acceleration = 100_000;
export function thrust(initial: number, dt: number, limit: number) {
  const ramp = Math.min(dt, Math.max(0, (limit - initial) / acceleration));
  const speed = Math.min(limit, initial + ramp * acceleration);
  return {
    speed,
    distance:
      initial * ramp + 0.5 * acceleration * ramp * ramp + speed * (dt - ramp),
  };
}

// The horizontal wheel rotates the axial berth offset downwards.
// The shuttle target lies another 0.82 berth units below its origin.
export const ascentRise =
  orbitHeight -
  berthDepth * metresPerUnit +
  dockTarget[1] * dockScale -
  launchHeight;
export const ascentRun =
  hubRun + berthRadius * metresPerUnit - dockTarget[2] * dockScale;
export const ascentLength = Math.hypot(ascentRise, ascentRun);
export const climbRatio = ascentRise / ascentLength;
export const forwardRatio = ascentRun / ascentLength;
const rampSeconds = 30,
  vmax = metresPerSecond(cruiseKmh.space);
// Both smooth ramps together cover one ramp's worth of cruise distance.
export const ascentDuration = ascentLength / vmax + rampSeconds;
export const launchRate = ascentDuration / 120;
export function ascent(seconds: number) {
  const t = T.MathUtils.clamp(seconds, 0, ascentDuration);
  const left = ascentDuration - t;
  const u = Math.min(t, left, rampSeconds) / rampSeconds;
  const rampDistance = vmax * rampSeconds * u * u * u * (1 - u * 0.5);
  const distance =
    t < rampSeconds
      ? rampDistance
      : left < rampSeconds
        ? ascentLength - rampDistance
        : vmax * (t - rampSeconds * 0.5);
  return { distance, speed: vmax * u * u * (3 - 2 * u), remaining: left };
}
export function ascentTime(distance: number) {
  let a = 0,
    b = ascentDuration;
  for (let i = 0; i < 36; i++) {
    const mid = (a + b) / 2;
    if (ascent(mid).distance < distance) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}
