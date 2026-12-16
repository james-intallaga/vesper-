import { T, V } from "./kit";

// The GLB has separate foot controls and upper/lower segment bones.
// Work in sagittal coordinates (forward, up) and preserve each bind length.
export function strideRig(horse: T.Object3D, root: T.Group) {
  const bone = (name: string) => horse.getObjectByName(name)!;
  const legs = ["L", "R"].flatMap((side) =>
    [false, true].map((back) => {
      const prefix = back ? "Back" : "Front";
      return {
        back,
        side,
        top: bone(prefix + "UpperLeg" + side),
        lower: bone(prefix + "LowerLeg" + side),
        foot: bone("IK" + prefix + "Leg" + side),
        toe: bone((back ? "FFB" : "FF") + side),
      };
    }),
  );
  const local = (b: T.Object3D) =>
    root.worldToLocal(b.getWorldPosition(new V()));
  function turn(b: T.Object3D, angle: number) {
    const axis = new V(1, 0, 0)
      .applyQuaternion(root.quaternion)
      .applyQuaternion(
        b.parent!.getWorldQuaternion(new T.Quaternion()).invert(),
      );
    b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis, angle));
  }
  const wrap = (q: number) => q - Math.round(q);
  const smooth = T.MathUtils.smoothstep;
  const originals = legs
    .map(({ top, lower, foot }) => [top, lower, foot])
    .flat()
    .map((b) => ({ b, q: b.quaternion.clone(), v: b.position.clone() }));
  return {
    restore() {
      for (const { b, q, v } of originals) {
        b.quaternion.copy(q);
        b.position.copy(v);
      }
    },
    apply(phase: number, amount: number) {
      for (const { b, q, v } of originals) {
        q.copy(b.quaternion);
        v.copy(b.position);
      }
      if (amount < 0.01) return;
      for (const { back, side, top, lower, foot, toe } of legs) {
        const t = wrap(
          phase -
            (back
              ? side === "L"
                ? 0.703
                : 0.532
              : side === "L"
                ? 0.098
                : 0.916),
        );
        const stance = (1 - smooth(Math.abs(t), 0.092, 0.224)) * amount;
        if (!stance) continue;
        const a = local(top),
          b = local(lower),
          c = local(foot),
          hoof = local(toe);
        const l = a.distanceTo(b),
          r = b.distanceTo(c);
        const centre = back ? -0.522 : 0.592;
        const end = c.clone();
        end.z = T.MathUtils.lerp(
          c.z,
          centre - 5.45 * T.MathUtils.clamp(t, -0.125, 0.125),
          stance,
        );
        end.y = T.MathUtils.lerp(
          c.y,
          0.172 + 0.035 * smooth(Math.abs(t), 0.072, 0.139),
          stance,
        );
        const dy = end.y - a.y,
          dz = end.z - a.z;
        const dist = Math.min(l + r - 0.0003, Math.hypot(dy, dz));
        const slope = Math.atan2(-dz, -dy);
        const flex = Math.acos(
          T.MathUtils.clamp(
            (l * l + dist * dist - r * r) / (2 * l * dist),
            -1,
            1,
          ),
        );
        const upper = slope + (back ? 1 : -1) * flex;
        const correction = upper - Math.atan2(a.z - b.z, a.y - b.y);
        turn(top, correction);
        const knee = local(lower);
        end.z = a.z - dist * Math.sin(slope);
        end.y = a.y - dist * Math.cos(slope);
        turn(
          lower,
          Math.atan2(knee.z - end.z, knee.y - end.y) -
            Math.atan2(b.z - c.z, b.y - c.y) -
            correction,
        );
        foot.position.copy(foot.parent!.worldToLocal(root.localToWorld(end)));
        const ankle = Math.atan2(c.z - hoof.z, c.y - hoof.y);
        turn(foot, (-0.35 - ankle) * stance);
      }
    },
  };
}
