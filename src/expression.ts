import { T, V } from "./kit";

// Face_04 is a single static expression. Separate the disconnected islands
// (lashes, brow, sclera and skin) by their bounds in the model's bind pose.
function shapes(mesh: T.Mesh, iris: boolean) {
  const g = (mesh.geometry = mesh.geometry.clone()),
    p = g.attributes.position;
  const parent = Array.from({ length: p.count }, (_, i) => i);
  function find(i: number): number {
    return parent[i] === i ? i : (parent[i] = find(parent[i]));
  }
  const indices = g.index!.array;
  for (let i = 0; i < indices.length; i++)
    parent[find(indices[i])] = find(indices[i - (i % 3)]);
  const boxes = new Map<number, T.Box3>();
  const points = parent.map((_, i) => {
    const key = find(i),
      box = boxes.get(key) ?? new T.Box3();
    const v = new V().fromBufferAttribute(p, i).multiplyScalar(1000);
    boxes.set(key, box.expandByPoint(v));
    return v;
  });
  const targets = ["close", "smile", "look", "lower"].map(
    () => new T.BufferAttribute(new Float32Array(p.count * 3), 3),
  );
  points.forEach(({ x, y, z }, i) => {
    const b = boxes.get(find(i))!,
      a = Math.abs(x),
      side = Math.sign(x);
    if (iris) {
      targets[0].setXYZ(i, 0, (1544 - y) * 0.001, -0.014);
      targets[2].setXYZ(i, 0.003, 0, -side * 0.001);
      targets[3].setY(i, -0.003);
      return;
    }
    if (z < 50) return;
    const k = (a - 38) / 23;
    const line = 1544 + 4 * k * k;
    const skin = b.max.y > 1600,
      brow = b.min.y > 1569;
    if (brow) {
      targets[0].setY(i, -0.002);
      targets[1].setY(i, 0.002 * (1 - k * 0.6));
    } else if (!skin && b.max.y > 1530) {
      const white = b.min.y < 1537;
      const lash = b.max.y > 1563 && b.min.y < 1550;
      targets[0].setXYZ(
        i,
        0,
        (line - y + (lash ? (y - 1559) * 0.24 : 0)) * 0.001,
        white ? -0.013 : lash ? 0.002 : -0.004,
      );
    } else if (skin) {
      const weight =
        T.MathUtils.smoothstep(a, 6, 19) *
        (1 - T.MathUtils.smoothstep(a, 56, 72)) *
        (1 - T.MathUtils.smoothstep(Math.abs(y - 1551), 14, 30));
      targets[0].setXYZ(i, 0, (line - y) * 0.001 * weight, 0.002 * weight);
      const lip = Math.exp(-(((a - 13) / 10) ** 2 + ((y - 1498) / 9) ** 2));
      const cheek = Math.exp(-(((a - 39) / 18) ** 2 + ((y - 1523) / 14) ** 2));
      targets[1].setXYZ(
        i,
        side * 0.002 * lip,
        0.005 * lip + 0.002 * cheek,
        0.001 * cheek,
      );
    }
  });
  g.morphTargetsRelative = true;
  g.morphAttributes.position = targets;
  mesh.updateMorphTargets();
  return mesh.morphTargetInfluences!;
}
export function expression(root: T.Group) {
  const weights: number[][] = [];
  root.getObjectByName("Face_04")?.traverse((m) => {
    if (m instanceof T.Mesh)
      weights.push(shapes(m, m.material.map?.image.src.endsWith("/Eye.jpg")));
  });
  const smooth = T.MathUtils.smoothstep;
  return (
    time: number,
    rest: number,
    focus: number,
    joy: number,
    horizontal: number,
    down: number,
    alert = false,
  ) => {
    const t = time % 13.7;
    let blink = 0;
    for (const start of [2.25, 6.85, 7.18, 11.1]) {
      const u = t - start;
      blink += smooth(u, 0, 0.074) * (1 - smooth(u, 0.096, 0.225));
    }
    const glance =
      0.34 * Math.sin(time * 1.2) + 0.18 * Math.tanh(5 * Math.sin(time * 2.1));
    for (const w of weights) {
      w[0] = alert ? 0 : Math.max(blink, rest, 0.08 * joy);
      w[1] = 0.17 + 0.09 * Math.sin(time * 1.7) + 0.37 * rest + 0.68 * joy;
      w[2] = T.MathUtils.lerp(glance, horizontal, focus);
      w[3] = down * focus;
    }
  };
}
