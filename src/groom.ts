import { Lock } from "./hair-dynamics";
import { T, V, rng } from "./kit";

// Guide roots in metres, measured on the rest pose of Pearl.
export function groom(root: T.Group, horse: T.Object3D) {
  const rand = rng(5301),
    sin = Math.sin,
    cos = Math.cos;
  const guides: { bone: T.Object3D; offset: T.Vector3; p: T.Vector3 }[] = [];
  function anchor(name: string, x: number, y: number, z: number) {
    const bone = horse.getObjectByName(name)!;
    const offset = bone.worldToLocal(new V(x, y, z));
    guides.push({ bone, offset, p: new V() });
  }
  for (let i = 0; i <= 30; i++) {
    const f = i / 30,
      z = 0.55 + 0.62 * f;
    anchor(
      z < 0.74 ? "Neck1" : z < 0.91 ? "Neck2" : z < 1.09 ? "Neck3" : "Head",
      0,
      1.63 + 0.412 * f + 0.022 * sin(5 * f),
      z,
    );
  }
  anchor("Tail1", 0, 1.49, -0.838);
  anchor("Head", 0, 2.028, 1.25);
  const steps = 16,
    count = 1550,
    vertices = count * (steps + 1) * 2;
  const geo = new T.BufferGeometry(),
    points = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
  const colors = new T.BufferAttribute(new Float32Array(vertices * 3), 3),
    idx: number[] = [];
  const locks = Array.from({ length: count }, (_, i) => {
    const tail = i < 680,
      bang = i >= 1450,
      guide = tail ? 31 : bang ? 32 : Math.floor(rand() * 31);
    const side = rand() < 0.37 ? -1 : 1,
      spread = rand(),
      a = rand() * 6.28;
    const length = tail
      ? 0.78 + 0.53 * rand()
      : bang
        ? 0.14 + 0.14 * rand()
        : 0.312 + 0.283 * rand();
    const width =
      (i % 5 === 0 ? 0.017 : 0.003 + 0.0045 * rand()) * (tail ? 1.16 : 1);
    const c = new T.Color(tail ? 0xeee9de : 0xfff9ed).multiplyScalar(
      0.56 + 0.48 * rand(),
    );
    for (let k = 0; k <= steps; k++) {
      const j = 2 * (i * (steps + 1) + k),
        tone = 0.67 + 0.33 * sin((k / steps) * 2);
      for (const b of [0, 1])
        colors.setXYZ(j + b, c.r * tone, c.g * tone, c.b * tone);
      if (k < steps) idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
    const id = tail ? 62 + (i % 13) : bang ? 0 : guide * 2 + (side > 0 ? 1 : 0);
    return { tail, bang, guide, side, spread, a, length, width, id };
  });
  geo.setIndex(idx);
  geo.setAttribute("position", points);
  geo.setAttribute("color", colors);
  const strands = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      emissive: 0x4c4841,
    }),
  );
  strands.frustumCulled = false;
  root.add(strands);
  const sims = Array.from(
    { length: 75 },
    (_, i) =>
      new Lock(
        steps,
        i < 62 ? 0.6 : 1.32,
        i < 62 ? i * 0.081 + (i % 2) * 1.55 : i * 0.62,
      ),
  );
  const inv = new T.Matrix4();
  return (t: number, phase: number, wind: number) => {
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    for (const g of guides)
      g.p.copy(g.offset).applyMatrix4(g.bone.matrixWorld).applyMatrix4(inv);
    const lines = sims.map((sim, i) =>
      sim.step(
        guides[i < 62 ? i >> 1 : 31].p,
        t,
        wind,
        i < 62 ? "mane" : "tail",
        i % 2 ? 1 : -1,
      ),
    );
    let j = 0;
    const beat = phase * 6.283;
    for (const {
      tail,
      bang,
      guide,
      side,
      spread,
      a,
      length,
      width,
      id,
    } of locks) {
      const p = guides[guide].p;
      for (let k = 0; k <= steps; k++) {
        const u = k / steps,
          d = u * length,
          flutter = beat - 6 * d + guide * 0.115;
        const wave = wind * sin(flutter) + 0.47 * sin(t * 5.4 - 12 * d + a);
        let x, y, z;
        if (bang) {
          x = 0.04 * cos(a) + u * 0.023 * wave;
          y = 0.076 * sin(u * 3.1) - d * 0.65 + 0.021 * sin(a);
          z = 0.62 * d + 0.018 * cos(a);
        } else {
          const index = (d * steps) / (tail ? 1.32 : 0.6),
            k0 = Math.floor(index),
            v = index - k0;
          const path = lines[id],
            q = path[k0],
            r = path[k0 + 1];
          const fan = spread * (tail ? 0.076 + 0.061 * u : 0.032 + 0.042 * u);
          const twist = a + 0.41 * sin(d * 8 + a + t * 3);
          const noise =
            u * u * (0.011 + 0.021 * wind) * sin(10 * t - 14 * d + 3 * a);
          x = q.x + (r.x - q.x) * v - p.x + fan * cos(twist) + noise;
          y = q.y + (r.y - q.y) * v - p.y + fan * sin(twist) + noise * 0.65;
          if (!tail) {
            const crest = Math.sin(Math.PI * Math.min(1, d / 0.53));
            y +=
              crest *
                (0.068 +
                  0.034 * sin(a + guide * 0.42) +
                  0.031 * sin(6 * t - 8 * d + guide * 0.24)) +
              0.014;
            x += side * 0.066 * crest;
          } else {
            y -= u * u * 0.105;
            x += u * 0.059 * sin(t * 4.3 - 4 * d + id * 0.69);
          }
          z =
            q.z +
            (r.z - q.z) * v -
            p.z +
            (tail ? 0.068 : 0.035) * sin(twist) +
            noise * 0.4;
        }
        const w = width * (1 - u ** 2.35),
          dx = w * cos(a + u),
          dy = w * sin(a + u);
        points.setXYZ(j++, p.x + x - dx, p.y + y - dy, p.z + z - 0.4 * w);
        points.setXYZ(j++, p.x + x + dx, p.y + y + dy, p.z + z + 0.4 * w);
      }
    }
    points.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

// Only deform the original skinned locks. Water drag and buoyancy act in
// world space so looking up cannot launch the ends out of the water.
export function flowingHair(root: T.Group, submerged: boolean) {
  const strands = ["B", "B_L_", "B_R_"].map((name, i) => {
    const chain = ["01", "02", "03", "04", "05", i ? "End" : "_End"].map(
      (n) => root.getObjectByName("Bone_hair_" + name + n)!,
    );
    return { chain, lock: new Lock(5, 0.48, i * 1.67), side: [0, 1, -1][i] };
  });
  let old = root.quaternion.clone(),
    last = -1,
    wind = 0;
  const lag = new V();
  return (t: number, speed: number, visible = true, waterline?: number) => {
    if (!visible || !strands.every((s) => s.chain.every(Boolean))) return;
    const dt = Math.min(0.1, Math.max(0, t - last)),
      flow = 1 - Math.exp(-Math.abs(speed) / (submerged ? 1.86 : 13));
    const inv = root.quaternion.clone().invert();

    const aft = submerged ? new V(0, -1, 0) : new V(0, 0, -1);
    const delay = aft
      .clone()
      .applyQuaternion(old)
      .applyQuaternion(inv)
      .sub(aft);
    if (t - last > 0.2 || t < last) {
      lag.setScalar(0);
      wind = flow;
    } else lag.lerp(delay.multiplyScalar(3.7), 1 - Math.exp(-dt * 5));
    old.copy(root.quaternion);
    last = t;
    wind = T.MathUtils.damp(wind, flow, submerged ? 3.2 : 5.2, dt);
    root.updateMatrixWorld(true);
    for (const { chain, lock, side } of strands) {
      const base = root.worldToLocal(chain[0].getWorldPosition(new V()));
      const path = submerged
        ? null
        : lock.step(
            base,
            t,
            submerged ? 0.18 + wind * 0.57 : wind,
            "rider",
            side,
          );
      const nape = chain[0].getWorldPosition(new V()).y;
      for (let i = 0; i < 5; i++) {
        const node = chain[i],
          u = (i + 1) / 5;
        const d = new V();
        if (path) {
          d.subVectors(path[i + 1], path[i])
            .normalize()
            .addScaledVector(lag, u * wind)
            .normalize()
            .applyQuaternion(root.quaternion);
        } else {
          const wave = t * (1.24 + 0.46 * wind) - u * 2.9 + side * 0.36;
          d.set(
            side * (0.027 + 0.06 * u) + (0.035 + 0.065 * u) * Math.sin(wave),
            -1,
            -0.23 * (1 - u),
          )
            .addScaledVector(lag, u * wind)
            .applyQuaternion(root.quaternion);
          const here = node.getWorldPosition(new V());
          const span = Math.max(
            0.001,
            here.distanceTo(chain[i + 1].getWorldPosition(new V())),
          );
          if (waterline !== undefined) {
            // Let the wet lengths settle just below the wave crest. Preserve
            // the bone length while easing the vertical tangent toward level.
            const trail = T.MathUtils.smoothstep(u, 0.39, 1);
            const crest = Math.max(waterline + 0.057, nape - 0.117 * u);
            const level = T.MathUtils.lerp(
              crest,
              waterline - 0.101 + 0.012 * Math.sin(wave),
              trail,
            );
            const slope = T.MathUtils.clamp(
              (level - here.y) / (0.03 + span),
              -0.78,
              0.38,
            );
            d.y = 0;
            d.setLength(Math.sqrt(1 - slope * slope));
            d.y = slope;
          } else {
            d.y += 0.39 * (1 - wind) + 0.074 * u * Math.sin(wave + 0.8);
            d.normalize();
            if (here.y + d.y * span > -0.035) {
              const slope = Math.max(-0.9, (-0.035 - here.y) / span);
              d.y = 0;
              d.setLength(Math.sqrt(1 - slope * slope));
              d.y = slope;
            }
          }
        }
        const axis = chain[i + 1]
          .getWorldPosition(new V())
          .sub(node.getWorldPosition(new V()))
          .normalize();
        node.quaternion.copy(
          node
            .parent!.getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(new T.Quaternion().setFromUnitVectors(axis, d))
            .multiply(node.getWorldQuaternion(new T.Quaternion())),
        );
      }
    }
  };
}
