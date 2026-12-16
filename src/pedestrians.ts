import { espresso } from "./terrace";
import { hand } from "./gesture";
export type Pedestrian = {
  x: number;
  z: number;
  k: number;
  face?: number;
  chair?: number;
  conversation?: number;
};
function guest(o: T.Group) {
  const cup = espresso();
  o.add(cup);
  const digits: Array<[T.Object3D, T.Quaternion]> = [];
  o.traverse((b) => {
    if (/^(thumb|index|middle|ring|pinky)_0/.test(b.name))
      digits.push([b, b.quaternion.clone()]);
  });
  const local = (name: string) =>
    o.worldToLocal(o.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
  return (t: number, r: number) => {
    for (const [bone, q] of digits) bone.quaternion.copy(q);
    const hip = local("thigh_l").lerp(local("thigh_r"), 0.5);
    const bench = r < 0;
    const lift = (bench ? 0.692 : 0.581) - hip.y,
      shift = -0.022 - hip.z;
    o.translateY(lift);
    o.translateZ(shift);
    const sip = T.MathUtils.smoothstep(Math.sin(t * 0.59), 0.56, 0.975);
    const target = new T.Vector3(
      -0.14,
      (bench ? 0.902 : 0.899) - lift,
      (bench ? 0.315 : r - 0.58) - shift,
    ).lerp(local("head").add(new T.Vector3(-0.014, -0.009, 0.119)), sip);
    target.z += 0.065 * Math.sin(sip * Math.PI);
    const center = hand(
      o,
      -1,
      o.localToWorld(target),
      new T.Vector3(0.35, 0.21 + sip * 0.49, 1),
      new T.Vector3(1, 0, 0),
      1,
      0.74,
      0.05,
    );
    cup.position.copy(o.worldToLocal(center));
    cup.rotation.x = -0.42 * sip;
    hand(
      o,
      1,
      o.localToWorld(
        new T.Vector3(
          0.204,
          (bench ? 0.772 : 0.855) - lift,
          (bench ? 0.28 : 0.402) - shift,
        ),
      ),
      new T.Vector3(-0.4, 0, 1),
      new T.Vector3(0, -1, 0),
      1,
      0.15,
      0.017,
    );
  };
}
import { actor } from "./cast";
import { T, time } from "./kit";
import { attach } from "./habitat";

// Reuse rigs by costume. The nearest pedestrians keep their own stride phase
// even when a block streams out or another walker changes depth order.
export function crowd(scene: T.Scene) {
  const guests = new WeakMap<T.Group, ReturnType<typeof guest>>();
  const pools = Array.from(
    { length: 12 },
    () => [] as ReturnType<typeof actor>[],
  );
  return (people: Pedestrian[], eye: T.Vector3) => {
    const used = pools.map(() => 0);
    const near = people.filter(
      (p) => Math.hypot(p.x - eye.x, p.z - eye.z, eye.y) < 170,
    );
    near.sort(
      (a, b) =>
        Math.hypot(a.x - eye.x, a.z - eye.z) -
        Math.hypot(b.x - eye.x, b.z - eye.z),
    );
    for (let { x, z, k, face, chair, conversation } of near.slice(0, 38)) {
      const id = Math.abs(k),
        sin = Math.sin,
        cos = Math.cos;
      const alongX = Math.abs(x - Math.round(x / 160) * 160) > 19;
      const phase =
        time.value * (1.12 + 0.07 * (id % 4)) +
        (k % 27) +
        1.23 * sin(x * 0.4 + z * 0.68);
      const delta = (k % 2 ? 1 : -1) * 10 * sin(phase / 10);
      const travel = (k % 2 ? 1 : -1) * cos(phase / 10);
      // Turn in place as the path slows, without snapping by half a revolution.
      const yaw =
        (alongX ? Math.PI / 2 : 0) +
        Math.PI * T.MathUtils.smoothstep(-travel, -0.069, 0.069);
      const moving =
        face !== undefined
          ? 0
          : T.MathUtils.smoothstep(Math.abs(travel), 0.024, 0.156);
      if (face === undefined) {
        if (alongX) x += delta;
        else z += delta;
      }

      const kind = chair ? 8 + (Math.floor(id / 2) % 4) : id % 8,
        pool = pools[kind],
        i = used[kind]++;
      if (!pool[i]) {
        pool[i] = actor(chair ? 2 + 4 * (kind - 8) : kind + 1);
        scene.add(pool[i].root);
      }
      const person = pool[i],
        o = person.root;
      o.visible = true;
      o.position.set(x, 0.047, z);
      o.rotation.set(0, face ?? yaw, 0);
      attach(o);
      o.scale.setScalar(chair ? 1 : 0.94 + 0.145 * Math.abs(cos(k * 2.19)));
      const t = time.value + id * 1.37;
      const speaking = conversation
        ? T.MathUtils.smoothstep(
            conversation *
              sin(time.value * 0.9 + (conversation > 0 ? k - 5 : k)),
            0.1,
            0.7,
          ) *
          (0.67 + 0.28 * cos(t * 4))
        : 0;
      person.pose(
        time.value + (id % 10),
        moving,
        (delta * Math.sign(travel)) / 1.78 + id * 0.147,
        face === undefined
          ? 0
          : 0.08 * sin(t * 0.88) + 0.045 * speaking * cos(t * 5),
        0,
        0,
        0,
        !!chair,
        speaking,
      );
      if (chair && o.getObjectByName("thigh_l")) {
        person.shadow.visible = false;
        if (!guests.has(o)) guests.set(o, guest(o));
        guests.get(o)!(t, chair);
      }
    }
    pools.forEach((pool, k) => {
      for (let i = used[k]; i < pool.length; i++) pool[i].root.visible = false;
    });
  };
}
