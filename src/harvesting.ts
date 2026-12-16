import { reach } from "./gesture";
import { T, V, group, mesh } from "./kit";
import { orchard } from "./orchard";
import { contact } from "./streets";
export const entry = new V(-209, 0, -98);
export function inGrove(p: T.Vector3) {
  return Math.abs(p.x - entry.x) < 24 && Math.abs(p.z - entry.z + 21) < 28;
}
export function harvest(scene: T.Scene) {
  const root = group(scene, entry.x, 0, entry.z);
  const trees = orchard(root, true);
  const shade = contact();
  for (const a of trees.trunks) {
    const m = mesh(root, new T.PlaneGeometry(4.4, 4), shade, a.x, 0.037, a.z);
    m.rotation.x = -Math.PI / 2;
  }
  const local = new V(),
    hint = document.querySelector<HTMLButtonElement>("#pick")!;
  type Apple = (typeof trees.ripe)[number];
  let next: Apple | undefined,
    held: Apple | undefined,
    count = 0,
    elapsed = 0;

  const respawn = new Map<Apple, number>();
  function blocked(p: T.Vector3) {
    if (!inGrove(p) || p.y > 4) return false;
    local.subVectors(p, entry);
    return (
      trees.trunks.some(
        (a) => Math.hypot(local.x - a.x, local.z - a.z) < 0.46,
      ) ||
      (p.y < 2.2 && Math.hypot(Math.abs(local.x) - 1.05, local.z - 0.65) < 0.45)
    );
  }
  const stance = new V();
  let heading = 0,
    approachTime = 0;
  function approach(p: T.Vector3, move: T.Vector3, speed: number) {
    if (!held || elapsed > 0 || !speed) return;
    const delta = stance.clone().sub(p).setY(0);
    move.copy(delta).clampLength(0, Math.min(speed, 0.045)).divideScalar(speed);
  }
  function update(
    t: number,
    dt: number,
    p: T.Vector3,
    person: T.Group | undefined,
  ) {
    root.visible = p.distanceToSquared(entry) < 380 ** 2;
    for (const [a, delay] of respawn) {
      if (delay <= dt) {
        a.m.visible = true;
        respawn.delete(a);
      } else respawn.set(a, delay - dt);
    }
    if (root.visible)
      for (const a of trees.ripe) {
        if (a !== held && !respawn.has(a))
          a.m.visible =
            Math.hypot(p.x - entry.x - a.v.x, p.z - entry.z - a.v.z) < 27;
      }
    next = undefined;
    if (held) {
      const near = Math.hypot(stance.x - p.x, stance.z - p.z) < 0.045;
      if (person && !near && elapsed === 0) {
        approachTime += dt;
        if (approachTime < 1.6) return;
        // A blocked path must never trap the player in an approach.
        held = undefined;
        count--;
        return;
      }
      elapsed += dt;
      const u = Math.min(1, elapsed / 2.35);
      if (person && u < 1) {
        const smooth = T.MathUtils.smoothstep;
        const release = smooth(u, 0.86, 1);
        const extend = smooth(u, 0.025, 0.32) * (1 - release);
        const grip = smooth(u, 0.31, 0.415) * (1 - release);
        const pull = smooth(u, 0.43, 0.71);
        const goal = held.v.clone().add(entry);
        const chest = person.localToWorld(
          new V(-0.092, 1.245 - 0.29 * smooth(u, 0.73, 0.94), 0.347),
        );
        goal.lerp(chest, pull);
        goal.y += 0.042 * Math.sin(pull * Math.PI);
        const to = reach(person, goal, extend, grip, t, pull).sub(entry);
        held.m.position.lerpVectors(held.v, to, smooth(u, 0.34, 0.43));
        held.m.rotation.z = -0.35 * smooth(u, 0.355, 0.49) + 0.26 * pull;
        held.m.scale
          .set(0.048, 0.055, 0.048)
          .multiplyScalar(1 - smooth(u, 0.85, 0.91));
      } else {
        held.m.scale.set(0.048, 0.055, 0.048);
        held.m.rotation.z = 0;
        held.m.visible = false;
        held.m.position.copy(held.v);
        respawn.set(held, 60);
        held = undefined;
      }
    }
    if (person && inGrove(p) && !held) {
      local.subVectors(p, entry);
      let best = 1.68;
      for (const a of trees.ripe) {
        const d = local.distanceTo(a.v);
        if (a.m.visible && d < best) {
          const angle = Math.atan2(a.v.x - local.x, a.v.z - local.z);
          for (const offset of [0, 0.36, -0.36, 0.72, -0.72, 1.12, -1.12]) {
            const dir = angle + offset;
            const trial = a.v
              .clone()
              .add(entry)
              .add(new V(-0.48 * Math.sin(dir), 0, -0.48 * Math.cos(dir)))
              .setY(p.y);
            if (blocked(trial)) continue;
            const mid = p.clone().lerp(trial, 0.5);
            if (blocked(mid) || blocked(p.clone().lerp(trial, 0.75))) continue;
            stance.copy(trial);
            heading = dir + 0.31;
            next = a;
            best = d;
            break;
          }
        }
      }
    }
    hint.hidden = !next;
    if (next)
      hint.textContent =
        "Pick apple · P" + (count ? "   /   " + count + " picked" : "");
  }
  function pick() {
    if (!next) return "";
    approachTime = 0;
    held = next;
    next = undefined;
    elapsed = 0;
    hint.hidden = true;

    count++;
    return count === 1 ? "First apple picked" : count + " apples picked";
  }
  return {
    update,
    approach,
    get heading() {
      return held ? heading : undefined;
    },
    pick,
    blocked,
    get count() {
      return count;
    },
  };
}
