import { T, V } from "./kit";
import {
  metresPerUnit,
  orbitHeight,
  hull,
  berthRadius,
  berthDepth,
} from "./dimensions";
import { transfer, cruiseKmh } from "./flight";

// Positions in the rotating rim frame. +Z points out of the docking face.
const axial = new V(0, 0, 1);
const tau = Math.PI * 2;
const polar = (degrees: number, r: number, z: number) =>
  new V(
    r * Math.cos((degrees * tau) / 360),
    r * Math.sin((degrees * tau) / 360),
    z,
  );
export const circuit = new T.CatmullRomCurve3(
  [
    polar(-98, 15, 4.8),
    polar(-66, 13.4, 2.9),
    polar(-41, 12.75, 0),
    polar(-22, 13.9, -3.2),
    polar(2, 10.4, -4.6),
    polar(24, 7.2, -3.5),
    polar(54, 6.4, -1),
    polar(66, 6.1, 0.56),
    polar(83, 5.3, 2.6),
    polar(109, 3.55, 2.4),
    polar(144, 4.21, -0.42),
    polar(162, 5.65, -2.6),
    polar(189, 9.85, -3.9),
    polar(207, 12.8, -2.6),
    polar(220, 13.57, 0.39),
    polar(235, 12.98, 3.26),
  ],
  true,
  "centripetal",
);
circuit.arcLengthDivisions = 2400;
// Look across the approaching arc rather than along the orbital tangent.
// As the path dips between the spokes the framing tracks the core.
function sightseeing(p: T.Vector3, side = 1) {
  const r = Math.hypot(p.x, p.y);
  const outside = T.MathUtils.smoothstep(r, 8, 12);
  const inner = T.MathUtils.smoothstep(r, 4.2, 6.7);
  const angle = Math.atan2(p.y, p.x) + side * (0.64 - 0.31 * outside);
  const subject = inner * (8.68 + 0.95 * outside);
  return new V(subject * Math.cos(angle), subject * Math.sin(angle), 0.22)
    .sub(p)
    .normalize();
}
export function boundary(p: T.Vector3) {
  const r = Math.hypot(p.x, p.y),
    z = Math.abs(p.z);
  // Stay above the tangent plane at the sub-hub point even as the frame rotates.
  if (p.z * metresPerUnit > orbitHeight - 20000) return "Earth approach";
  if (p.length() > 36) return "Tour range";
  if (p.length() < 3.16) return "Maintenance core";
  if (r > hull.ground - 0.095 && r < 11.31 && z < 1.81) return "Hull";
  if (z < 1.32 && r < 8.82) {
    const a = Math.atan2(p.y, p.x) - Math.PI / 2;
    const gap =
      r * Math.abs(Math.sin(a - (Math.round((a * 6) / tau) * tau) / 6));
    const root = T.MathUtils.smoothstep(r, 6.8, 8.78);
    if (z < 0.42 + 0.9 * root && gap < 0.36 + 1.17 * root) return "Spoke";
  }
  return "";
}

// Depart along the clear normal of the current face. From the reverse
// side pass around the perimeter before crossing above the service core.
export function homeward(
  start: T.Vector3,
  rotation: T.Quaternion,
  centre: T.Vector3,
  port: T.Vector3,
) {
  const local = start
    .clone()
    .sub(centre)
    .applyQuaternion(rotation.clone().invert());
  const safe = local.z < 0 ? -4.3 : 4.3;
  const path = [start.clone()];
  function waypoint(p: T.Vector3) {
    const world = p.clone().applyQuaternion(rotation).add(centre);
    if (world.distanceTo(path[path.length - 1]) > 0.00001) path.push(world);
  }
  const radial = local.clone().setZ(0);
  waypoint(radial.clone().setZ(safe));
  if (safe < 0) {
    if (radial.length() < 0.001) radial.x = 1;
    radial.setLength(13.1);
    waypoint(radial.clone().setZ(-4.3));
    waypoint(radial.clone().setZ(4.3));
  }
  // Align the final leg with the non-rotating airlock (+world Z).
  const inbound = port.clone().add(new V(0, 0, 0.85));
  const gate = inbound
    .clone()
    .sub(centre)
    .applyQuaternion(rotation.clone().invert());
  waypoint(gate.setZ(4.3));
  path.push(inbound, port.clone());
  const legs = path.slice(1).map((p, i) => transfer(path[i], p, 0));
  const duration = legs.reduce((sum, l) => sum + l.duration, 0);
  function sample(t: number) {
    let elapsed = t;
    for (const leg of legs) {
      if (elapsed < leg.duration || leg === legs[legs.length - 1]) {
        const s = leg.sample(elapsed);
        return {
          ...s,
          remaining: Math.max(0, duration - t),
          u: Math.min(1, t / duration),
        };
      }
      elapsed -= leg.duration;
    }
    throw Error("No approach legs");
  }
  return { duration, sample };
}
export class OrbitalPilot {
  get reverseView() {
    return sightseeing(this.position, -1);
  }
  get tangent() {
    return this.guided
      ? circuit.getTangentAt(this.progress)
      : this.heading.clone();
  }
  readonly position = new V();
  readonly heading = new V();
  yaw = 0;
  pitch = 0;
  speed = 0;
  rate = 20;
  progress = 0;
  arrivalSeconds = 7;
  guided = false;
  cameraMode = 0;
  blocked = "";
  constructor(guided: boolean, fromHaven = false) {
    this.guided = guided;
    this.position.copy(circuit.getPointAt(0));
    if (fromHaven && !guided)
      this.position.set(0, -berthRadius, berthDepth + 0.53);
    this.aim(sightseeing(this.position));
    if (guided) this.speed = cruiseKmh.space;
  }
  aim(v: T.Vector3) {
    this.yaw = Math.atan2(v.y, v.x);
    this.pitch = Math.asin(T.MathUtils.clamp(v.z, -1, 1));
    this.heading.copy(v);
  }
  steer(dx: number, dy: number) {
    this.manual();
    this.yaw -= dx;
    this.pitch = T.MathUtils.clamp(this.pitch - dy, -1.54, 1.54);
  }
  manual() {
    if (this.guided) {
      this.guided = false;
      this.speed = 0;
    }
  }
  stop() {
    this.manual();
    this.speed = 0;
    this.blocked = "";
  }
  step(dt: number, keys: Set<string>, stick: { x: number; z: number }) {
    this.arrivalSeconds = Math.min(7, this.arrivalSeconds + dt);
    const axis = (a: string, b: string) =>
      Number(keys.has(a)) - Number(keys.has(b));
    const turn = axis("KeyD", "KeyA") + stick.x;
    const throttle = axis("KeyW", "KeyS") - stick.z;
    const rise = axis("KeyE", "KeyQ");
    const boost = keys.has("Space");
    if (keys.has("KeyB")) {
      this.stop();
      return;
    }
    const precise = keys.has("ShiftLeft") || keys.has("ShiftRight");
    if (turn || throttle || rise || boost) this.manual();
    if (this.guided) {
      this.progress = Math.min(
        1,
        this.progress +
          (dt * (precise ? 1 : this.rate) * this.speed) /
            (3.6 * metresPerUnit * circuit.getLength()),
      );
      this.position.copy(circuit.getPointAt(this.progress));
      this.aim(sightseeing(this.position));
      if (this.progress === 1) this.stop();
      return;
    }
    this.yaw -= turn * dt * 1.09;
    const c = Math.cos(this.pitch);
    this.heading.set(
      c * Math.cos(this.yaw),
      c * Math.sin(this.yaw),
      Math.sin(this.pitch),
    );
    const move = this.heading
      .clone()
      .multiplyScalar(throttle || (boost ? 1 : 0))
      .addScaledVector(axial, rise);
    this.speed =
      Math.min(1, move.length()) *
      (precise ? cruiseKmh.local : boost ? cruiseKmh.space : cruiseKmh.maximum);
    if (!this.speed) return;
    this.blocked = "";
    const distance =
      (dt * (precise ? 1 : this.rate) * this.speed) / (3.6 * metresPerUnit);
    const steps = Math.max(1, Math.ceil(distance / 0.024));
    move.normalize().multiplyScalar(distance / steps);
    for (let k = 0; k < steps; k++) {
      const candidate = this.position.clone().add(move);
      this.blocked = boundary(candidate);
      if (this.blocked) {
        this.speed = 0;
        break;
      }
      this.position.copy(candidate);
    }
  }
  region() {
    const p = this.position,
      r = Math.hypot(p.x, p.y);
    if (this.blocked) return this.blocked + " · Holding";
    if (r > 11.31) return "Outer hull";
    if (r > 8.69) return p.z > 0 ? "Terminal face" : "Far face";
    if (r < 4.9) return "Hub perimeter";
    return Math.abs(p.z) < 1.5 ? "Inner habitat" : "Spokes";
  }
}
