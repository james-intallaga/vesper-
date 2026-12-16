import { create } from "./engine";
import { prepareModels } from "./workshop";
import { outlooks } from "./outlooks";
import { T } from "./kit";
import { flowingHair } from "./groom";
const shot = (eye, target, fov = 40, roll = 0) => ({ eye, target, fov, roll });
const ease = T.MathUtils.smoothstep;
export async function direct(canvas, part) {
  await prepareModels();
  const e = create(canvas);
  e.start(part === "square" ? 0 : 1);
  e.freeze();
  if (part === "crossing") return crossing(e);
  if (part === "reef") return reef(e);
  if (part === "peak") return peak(e);
  return square(e);
}
function crossing(e) {
  e.yacht(true);
  const { boat } = e.filmSet;
  e.keys.add("KeyW");
  for (let i = 0; i < 54; i++) e.step(1 / 24);
  return (t) => {
    const { x, z } = boat.pos;
    // Steer in the physical simulation so the water retains the curved track.
    const desired =
      t < 7.7
        ? 0.14
        : t < 10.7
          ? -0.85
          : t < 15.97
            ? 0.89
            : t < 19.3
              ? -0.39
              : z > -3090
                ? Math.atan2(x - 179, Math.max(50, z + 3060))
                : 0.67;
    for (const [key, d] of [
      ["KeyA", 1],
      ["KeyD", -1],
    ]) {
      if ((desired - boat.yaw) * d > 0.045) e.keys.add(key);
      else e.keys.delete(key);
    }
    if (t === 0) e.helm("Chase");
    if (t === 3) e.helm("Helm");
    if (t === 6) e.helm("Chase");
    if (t === 9) e.helm("Aerial");
    if (t === 17) e.helm("Chase");
    if (t === 21) e.helm("Helm");
    if (t === 24) e.helm("Chase");
    let v;
    const a = boat.yaw;
    if (t >= 9 && t < 17) {
      const u = (t - 9) / 8,
        b = 0.51 - u * 0.92;
      v = shot(
        [
          x + Math.sin(b) * 108,
          85 + 110 * Math.sin(u * 2.8),
          z + Math.cos(b) * 108,
        ],
        [x - 14 * Math.sin(a), 1, z - 12],
        48,
      );
    }
    if ((t >= 17 && t < 21) || (t >= 24 && t < 29)) {
      const b = a + (t < 21 ? 1.38 - 0.24 * (t - 17) : -0.33 + 0.11 * (t - 24));
      v = shot(
        [
          x + Math.sin(b) * 22,
          t < 21 ? 3.1 + (t - 17) * 1.2 : 5,
          z + Math.cos(b) * 22,
        ],
        [x, 1.25, z - 2],
        39,
      );
    }
    if (t >= 29) {
      const u = (t - 29) / 3;
      v = shot([x - 43 - 55 * u, 26 + 90 * u, z + 47], [x, 0, z - 5], 42);
    }
    if (Number.isInteger(t))
      console.log(
        "track",
        t,
        Math.round(x),
        Math.round(z),
        boat.yaw.toFixed(2),
      );
    return e.frameAt(t, v, undefined, 1 / 24);
  };
}
function reef(e) {
  e.yacht("arch");
  e.dive();
  e.keys.add("KeyW");
  const { diver: p } = e.filmSet;
  return (t) => {
    let v;
    if (t < 7) {
      const a = t * 0.151 + 0.34,
        x = 116 + 4.15 * Math.sin(a),
        z = -1499 + 2.82 * Math.cos(a);
      p.set(122.4, -3.12, -1491 - t * 1.39);
      const d = t < 3 ? 4 : 7.3 - (t - 3) * 0.45;
      v =
        t < 3
          ? shot([p.x + d, -3.3, p.z + 2 - t], [p.x - 0.5, -3.1, p.z - 0.2], 36)
          : shot(
              [x + d, -3.4, z + 3.7 - 1.35 * (t - 3)],
              [x + 1.12, -3.56, z],
              46,
            );
    } else {
      const u = (t - 7) / 7,
        a = t * 0.091,
        x = 118 + 22 * Math.sin(a),
        z = -1526 + 10 * Math.cos(a);
      if (t === 7) {
        e.dive();
        e.filmSet.boat.moor(118, -1498, -Math.PI / 2);
        e.dive();
        e.keys.add("KeyW");
      }
      // Move from the jaw to a broadside with the swimmer as scale reference.
      const k = ease(u, 0.12, 1);
      const yaw = Math.atan2(10 * Math.sin(a), 22 * Math.cos(a));
      function along(f, up, side) {
        return [
          x + f * Math.cos(yaw) - side * Math.sin(yaw),
          up,
          z - f * Math.sin(yaw) - side * Math.cos(yaw),
        ];
      }
      e.filmSet.diver.set(...along(3 + 7 * u, -5.46, 5));
      v = shot(
        along(20 - 17 * k, -9.7 + 4 * k, 10 + 26 * k),
        along(9 - 9 * k, -7.45, 0),
        39 + 7 * k,
      );
    }
    return e.frameAt(t, v, undefined, 1 / 24);
  };
}
function peak(e) {
  const spot = outlooks.find((s) => s.id === "aurelia");
  e.outlook(spot);
  const { hero, footing } = e.filmSet;
  const { x, z } = spot,
    y = footing(x, z);
  return (t) => {
    const u = t / 6,
      dist = 4.65 + u * 2 + 810 * u ** 5.7;
    const a = 0.24 - 0.27 * u;
    const v = shot(
      [
        x + dist * Math.cos(a),
        y + 1.21 + dist * (0.04 + 0.36 * u * u),
        z + dist * Math.sin(a),
      ],
      [x, y + 0.98 + dist * 0.055, z],
      36 + 23 * u,
    );
    v.pose = () => {
      hero.root.rotation.set(0, -1.33, 0);
      hero.root.position.set(x, y + 0.03, z);
      hero.pose(t);
    };
    return e.frameAt(t + 80, v, undefined, 1 / 24);
  };
}
function square(e) {
  e.outlook(outlooks[0]);
  const { scene, hero } = e.filmSet;
  const hair = flowingHair(hero.root, false);
  const key = new T.PointLight(0xffdfbc, 7, 6);
  scene.add(key);
  return (t) => {
    let v;
    const d = Math.min(8, Math.max(0, t - 12)) * 1.18;
    const x = 2568.4 - d,
      z = 88 - 0.22 * d;
    if (t < 5) {
      const u = t / 5;
      v = shot(
        [2619 - 65 * u, 26 - 21 * u, 132 - 13 * u],
        [2500 + 4 * u, 10, 89 + 17 * u],
        54,
      );
    } else if (t < 10) {
      const u = (t - 5) / 5;
      v = shot(
        [2505.3 - 1.47 * u, 1.59 - 0.36 * u, 94.6 - u * 4.3],
        [2501, 1.03, 91.4],
        39,
      );
    } else if (t < 12) {
      const u = (t - 10) / 2;
      v = shot(
        [2530 + 6 * u, 6 + 3 * u, 16],
        [2521 + 4 * u, 13 + 5 * u, -8],
        53,
      );
    } else if (t < 15) {
      v = shot([x + 3.2, 1.35, 90.6 - 0.4 * (t - 10)], [x - 1.6, 1.95, z], 45);
    } else if (t < 19) {
      const u = (t - 15) / 4;
      v = shot(
        [x + 3.6, 1.24 + 0.39 * u, 82.7 + 1.8 * u],
        [2553, 3.1 + u * 0.3, 85],
        52,
      );
    } else {
      const u = (t - 19) / 3;
      v = shot(
        [2563 - 3.4 * u, 5.2 + 1.5 * u, 87 - 2 * u],
        [2552, 6.6, 85],
        28,
      );
    }
    v.pose = () => {
      const o = hero.root;
      o.visible = t >= 12 && t < 19;
      key.position.set(x + 1.1, 3, z + 1);
      if (!o.visible) return;
      o.position.set(x, 0.06, z);
      o.rotation.set(0, -1.79, 0);
      hero.pose(t, 1 - ease(t, 17.4, 18), d / 1.25, -0.21 * ease(t, 15, 18));
      hair(t, 1 - ease(t, 17.4, 18));
    };
    return e.frameAt(60 + t, v, undefined, 1 / 24);
  };
}
