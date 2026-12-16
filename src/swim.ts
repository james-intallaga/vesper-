import { goldenHair } from "./strands";
import { elevation } from "./swell";
import { scuba } from "./scuba";
import { T, V } from "./kit";
import { flowingHair } from "./groom";
import { actor } from "./cast";

// Direct each segment from its current pose in the actor's coordinate
// frame. This also handles the mirrored bind axes of the two arms.
export function swimmer(equipped = true) {
  const hero = actor(0),
    root = hero.root;
  const gear = equipped ? scuba(root) : undefined;
  // Damp the dry blond highlights on the swimmer only.
  root.traverse((o) => {
    if (
      o instanceof T.Mesh &&
      o.material.map?.image?.src?.endsWith("/Hair_t.jpg")
    ) {
      o.material.color.setHex(0xbda682);
      o.material.roughness = 0.44;
    }
  });
  goldenHair(root, true);
  const flow = flowingHair(root, true);
  hero.shadow.visible = false;
  const s = (name: string) => root.getObjectByName(name)!;
  const q = () => new T.Quaternion();
  function aim(a: string, b: string, dir: T.Vector3) {
    const from = s(a),
      to = s(b);
    if (!from || !to) return;
    const line = to
      .getWorldPosition(new V())
      .sub(from.getWorldPosition(new V()))
      .normalize();
    const rot = q().setFromUnitVectors(
      line,
      dir.normalize().applyQuaternion(root.getWorldQuaternion(q())),
    );
    const parent = from.parent!.getWorldQuaternion(q());
    from.quaternion.premultiply(
      parent.clone().invert().multiply(rot).multiply(parent),
    );
  }
  let phase = 0,
    beat = 0,
    amplitude = 0,
    driving = false,
    glide = 2.1,
    burst = 0,
    effort = 0,
    bank = 0;
  const up = new V(0, 1, 0),
    travel = new V(0, 0, -1);
  function reset(yaw: number) {
    phase = beat = amplitude = effort = bank = burst = 0;
    glide = 2.1;
    driving = false;
    travel.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  }

  // Two alternating kick cycles. Keep the stroke clock independent of
  // momentum so the fins can rest while the swimmer is still travelling.
  function drive(dt: number, moving: boolean, boost: boolean) {
    const duration = 1.95;
    const step = dt * (boost ? 1.42 : 1);
    if (moving && !driving) beat = 0;
    driving = moving;
    if (moving) {
      beat += step;
      if (beat >= duration + glide) {
        beat -= duration + glide;
        glide = 2.1 + 0.32 * Math.sin(++burst * 2.4);
      }
    }
    const envelope = moving
      ? T.MathUtils.smoothstep(beat, 0, 0.26) *
        (1 - T.MathUtils.smoothstep(beat, duration - 0.45, duration))
      : 0;
    amplitude = T.MathUtils.damp(amplitude, envelope, moving ? 14 : 8, dt);
    if (amplitude < 0.001) amplitude = 0;
    if (amplitude > 0) phase += (step * 4 * Math.PI) / duration;
    return (
      1 - 0.22 * T.MathUtils.smoothstep(beat, duration - 0.25, duration + glide)
    );
  }
  function pose(
    t: number,
    dt: number,
    p: T.Vector3,
    v: T.Vector3,
    yaw: number,
    surface: boolean,
  ) {
    hero.pose(t);
    const speed = v.length(),
      strength = T.MathUtils.smoothstep(speed, 0.05, 2.5);
    effort = T.MathUtils.damp(effort, strength, 4.5, dt);
    const moving = speed > 0.28;
    const target = moving
      ? v.clone().normalize()
      : new V(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (surface) target.y = 0;
    travel.lerp(target, 1 - Math.exp(-dt * 5)).normalize();
    if (!dt && !moving) travel.copy(target);
    const heading = Math.atan2(travel.x, travel.z);
    const dip = Math.asin(T.MathUtils.clamp(travel.y, -0.97, 0.97));
    bank = T.MathUtils.damp(bank, 0.075 * Math.sin(phase) * amplitude, 6, dt);
    const stroke = surface && !equipped;
    // Match the 256 x 7.5 cm displacement patch in wake.ts.
    const waterline = stroke
      ? elevation(p.x, p.z, t) * ((0.075 * 256) / 75)
      : 0;
    const cycle = beat / 1.95;
    const pulse = (center: number, width: number) =>
      amplitude * Math.exp(-(((cycle - center) / width) ** 2));
    const pull = pulse(0.34, 0.18),
      recover = pulse(0.57, 0.145),
      frog = pulse(0.69, 0.116);
    const pitch = stroke
      ? 1.14 + 0.135 * effort - 0.078 * pull
      : surface
        ? 1.17
        : 1.08 + 0.43 * effort - dip;
    root.rotation.set(pitch, 0.0, bank, "YXZ");
    root.rotation.y = heading;
    root.position
      .copy(p)
      .addScaledVector(
        up,
        (stroke
          ? waterline + 0.268 + 0.014 * effort + 0.021 * pull
          : surface
            ? 0.29
            : 0) +
          0.012 * Math.sin(t * 1.6),
      );
    root.position.addScaledVector(
      new V(0, -0.96, 0).applyQuaternion(root.quaternion),
      1,
    );
    // Lift the eyes toward travel while the spine stays streamlined.
    const neck = s("head");
    if (neck) {
      const parent = neck.parent!.getWorldQuaternion(q());
      const r = q().setFromAxisAngle(
        new V(1, 0, 0).applyQuaternion(root.quaternion),
        stroke ? -0.92 - 0.057 * effort - 0.051 * pull : -0.52 - 0.14 * effort,
      );
      neck.quaternion.premultiply(
        parent.clone().invert().multiply(r).multiply(parent),
      );
    }
    for (const sign of [-1, 1]) {
      const side = sign > 0 ? "_l" : "_r";
      const kick = phase + sign * Math.PI * 0.5;
      if (stroke) {
        // Paired breaststroke. Sweep out, draw under the shoulders, reach
        // while the heels tuck, then close the legs and hold the glide.
        const idle = 1 - effort,
          scull = idle * Math.sin(t * 2.3);
        const reach = (x: number, forward: number, down: number) =>
          new V(
            sign * x,
            forward * Math.sin(pitch) - down * Math.cos(pitch),
            forward * Math.cos(pitch) + down * Math.sin(pitch),
          );
        aim(
          "upperarm" + side,
          "lowerarm" + side,
          reach(
            0.18 + 0.6 * idle + 0.71 * pull + 0.26 * recover,
            0.96 - 0.63 * idle - 1.38 * pull - 0.71 * recover,
            0.17 + 0.31 * idle + 0.26 * pull,
          ),
        );
        aim(
          "lowerarm" + side,
          "hand" + side,
          reach(
            -0.39 - 0.46 * recover + 0.18 * scull,
            1 - 0.47 * pull,
            0.035 + 0.68 * pull - 0.15 * recover,
          ),
        );
        aim(
          "hand" + side,
          "middle_01" + side,
          reach(-0.12 + 0.26 * pull, 1, 0.04 + 0.46 * pull),
        );
        aim(
          "thigh" + side,
          "calf" + side,
          new V(
            sign * (0.075 + 0.29 * recover + 0.36 * frog),
            -1,
            0.12 + 0.66 * recover + 0.12 * scull,
          ),
        );
        aim(
          "calf" + side,
          "foot" + side,
          new V(
            sign * (0.038 + 0.53 * frog),
            -1 + 0.64 * recover,
            -0.06 - 0.98 * recover - 0.24 * frog,
          ),
        );
        aim(
          "foot" + side,
          "ball" + side,
          new V(sign * (0.06 + 0.46 * recover), -1, 0.1 + 0.51 * recover),
        );
        continue;
      }
      // Reach either side of the mask. Elbows ease outward as she slows.
      const rest = 1 - effort;
      const sweep =
        0.042 * amplitude * Math.sin(kick - 0.65) + 0.018 * Math.sin(t * 1.7);
      aim(
        "upperarm" + side,
        "lowerarm" + side,
        new V(sign * (0.055 + 0.49 * rest + sweep), 1, -0.126 + 0.53 * rest),
      );
      aim(
        "lowerarm" + side,
        "hand" + side,
        new V(-sign * (0.275 + 0.16 * rest - sweep), 1, -0.032 + 0.32 * rest),
      );
      aim(
        "hand" + side,
        "middle_01" + side,
        new V(-sign * 0.15, 1, 0.062 + sweep),
      );
      const a = 0.205 * Math.sin(kick) * amplitude;
      aim(
        "thigh" + side,
        "calf" + side,
        new V(sign * (0.12 - 0.07 * effort), -1, a),
      );
      aim(
        "calf" + side,
        "foot" + side,
        new V(
          sign * 0.052,
          -1,
          a -
            0.065 -
            0.23 * (1 - effort) -
            0.23 * amplitude * Math.max(0, Math.cos(kick - 0.53)),
        ),
      );
      aim(
        "foot" + side,
        "ball" + side,
        new V(
          sign * 0.07,
          -1,
          Math.tan(
            -0.58 +
              0.15 * (1 - effort) +
              0.33 * amplitude * Math.sin(kick - 0.93),
          ),
        ),
      );
    }
    gear?.(amplitude * Math.sin(phase - 0.93));
    flow(t, speed, true, surface ? waterline : undefined);
  }
  return { root, pose, drive, reset };
}
