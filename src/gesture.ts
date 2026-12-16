import { T, V } from "./kit";
import { expression } from "./expression";
const faces = new WeakMap<T.Group, ReturnType<typeof expression>>();
const q = () => new T.Quaternion();
const clamp = T.MathUtils.clamp;
export function performanceRig(o: T.Group) {
  const face = expression(o);
  faces.set(o, face);
  const rest: Array<[T.Object3D, T.Quaternion]> = [];
  o.traverse((b) => {
    if (/^(thumb|index|middle|ring|pinky)_0/.test(b.name))
      rest.push([b, b.quaternion.clone()]);
  });
  return (t: number, still: number, alert = false) => {
    for (const [b, r] of rest) b.quaternion.copy(r);
    face(t, still, 0, 0, 0, 0, alert);
  };
}
function turn(j: T.Object3D, rotation: T.Quaternion, weight = 1) {
  const local = j
    .parent!.getWorldQuaternion(q())
    .invert()
    .multiply(rotation)
    .multiply(j.getWorldQuaternion(q()));
  j.quaternion.slerp(local, weight);
}
function orient(
  o: T.Group,
  name: string,
  pitch: number,
  yaw: number,
  roll = 0,
) {
  const basis = o.getWorldQuaternion(q());
  turn(
    o.getObjectByName(name)!,
    basis
      .clone()
      .multiply(q().setFromEuler(new T.Euler(pitch, yaw, roll, "YXZ")))
      .multiply(basis.invert()),
  );
}
function frame(forward: T.Vector3, normal: T.Vector3) {
  const x = forward.clone().normalize(),
    z = x.clone().cross(normal).normalize();
  return q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, z.clone().cross(x), z),
  );
}
// Solve at the wrist, with a separate hand frame so the fingers can cup
// an object off the forearm axis. Inputs other than the target are actor-local.
export function hand(
  o: T.Group,
  side: number,
  point: T.Vector3,
  along: T.Vector3,
  palm: T.Vector3,
  blend: number,
  curl: number,
  radius: number,
) {
  const suffix = side > 0 ? "_l" : "_r";
  const joint = (s: string) => o.getObjectByName(s + suffix)!;
  const pos = (s: string) => joint(s).getWorldPosition(new V());
  const basis = o.getWorldQuaternion(q()),
    dir = along.normalize().applyQuaternion(basis);
  const normal = palm.applyQuaternion(basis);
  normal.addScaledVector(dir, -normal.dot(dir)).normalize();
  const offset = dir
    .clone()
    .multiplyScalar(0.077)
    .addScaledVector(normal, radius);
  const a = pos("upperarm"),
    b = pos("lowerarm"),
    c = pos("hand");
  const u = a.distanceTo(b),
    v = b.distanceTo(c);
  const line = point.clone().sub(offset).sub(a),
    d = clamp(line.length(), 0.105, u + v - 0.004);
  line.normalize();
  const pole = new V(0.48 * side, -1, -0.62).applyQuaternion(basis);
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  const h = (u * u - v * v + d * d) / (2 * d);
  const elbow = line
    .clone()
    .multiplyScalar(h)
    .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - h * h)));
  const arm = joint("upperarm"),
    fore = joint("lowerarm"),
    wrist = joint("hand");
  const start = [arm, fore, wrist].map((j) => j.quaternion.clone());
  turn(arm, q().setFromUnitVectors(b.sub(a).normalize(), elbow.normalize()));
  turn(
    fore,
    q().setFromUnitVectors(
      pos("hand").sub(pos("lowerarm")).normalize(),
      a.addScaledVector(line, d).sub(pos("lowerarm")).normalize(),
    ),
  );
  const axis = pos("middle_01").sub(pos("hand"));
  const inward = axis
    .clone()
    .cross(pos("index_01").sub(pos("pinky_01")))
    .multiplyScalar(side);
  turn(wrist, frame(dir, normal).multiply(frame(axis, inward).invert()));
  const center = pos("hand").add(offset);
  const across = dir.clone().cross(normal).normalize();
  for (const [i, f] of ["index", "middle", "ring", "pinky"].entries()) {
    const amount = clamp(curl * (1 + i * 0.045), 0, 1);
    const tight = radius < 0.04;
    for (let j = 1; j <= 3; j++) {
      const angle = (tight ? [0.94, 1.32, 0.78] : [0.29, 0.64, 0.48])[j - 1];
      turn(joint(f + "_0" + j), q().setFromAxisAngle(across, amount * angle));
    }
  }
  const thumb = pos("thumb_02"),
    tip = pos("thumb_03");
  const opposition = center
    .clone()
    .addScaledVector(across, -side * (radius + 0.002))
    .addScaledVector(dir, 0.008);
  turn(
    joint("thumb_02"),
    q().setFromUnitVectors(
      tip.sub(thumb).normalize(),
      opposition.sub(thumb).normalize(),
    ),
    curl * 0.84,
  );
  [arm, fore, wrist].forEach((j, i) => j.quaternion.slerp(start[i], 1 - blend));
  return center;
}
export function meditate(o: T.Group, t: number, w: number) {
  const breath = Math.sin(1.34 * t);
  orient(o, "head", 0.15 * w, 0);
  orient(o, "spine_03", (-0.04 + 0.012 * breath) * w, 0);
  for (const s of [-1, 1]) {
    const target = o.localToWorld(
      new V(s * 0.012, 1.072 + 0.019 * s + 0.006 * breath, 0.239 + 0.012 * s),
    );
    hand(
      o,
      s,
      target,
      new V(-s, -0.28, 0.75),
      new V(0, 1, 0.12),
      w,
      w * 0.22,
      0.018,
    );
  }
}
export function reins(o: T.Group, s: number, target: T.Vector3, pace: number) {
  return hand(
    o,
    s,
    target,
    new V(-s * 0.22, -0.24, 1),
    new V(-s, -0.15, 0),
    1,
    0.91 + 0.07 * pace,
    0.028,
  );
}
export function rideGaze(o: T.Group, t: number, amount: number, phase: number) {
  orient(
    o,
    "head",
    -0.11 - amount * (0.3 + 0.035 * Math.sin(phase * 6.283 - 1.5)),
    0.04 * Math.sin(t * 0.92),
  );
  faces.get(o)?.(t, 0, amount, 0.5, 0, 0);
}
export function reach(
  o: T.Group,
  point: T.Vector3,
  blend: number,
  grip: number,
  t: number,
  pull: number,
) {
  const local = o.worldToLocal(point.clone());
  const yaw = clamp(Math.atan2(local.x, local.z), -0.74, 0.74);
  const pitch = clamp(
    Math.atan2(1.55 - local.y, Math.hypot(local.x, local.z)),
    -0.34,
    0.78,
  );
  const lean =
    clamp((Math.hypot(local.x, local.z) - 0.36) * 1.4, 0, 0.31) * (1 - pull);
  orient(
    o,
    "spine_03",
    lean * blend,
    (yaw * 0.34 + 0.21 - 0.18 * pull) * blend,
    0.04 * blend,
  );
  orient(
    o,
    "head",
    (pitch * 0.55 - lean) * blend,
    (yaw * 0.42 - 0.19 + 0.17 * pull) * blend,
    0.06 * pull * blend,
  );
  faces.get(o)?.(
    t,
    0,
    blend,
    pull * blend,
    clamp(yaw * 1.6, -1, 1),
    pitch * 1.18,
  );
  const lift = clamp((local.y - 1.23) * 1.8, -0.34, 0.82);
  return hand(
    o,
    -1,
    point,
    new V(0.11 + 0.46 * pull, lift, 1),
    new V(1 - 0.46 * pull, 0.28 + 0.68 * pull, -0.13),
    blend,
    0.16 * blend + 0.84 * grip,
    0.058,
  );
}
