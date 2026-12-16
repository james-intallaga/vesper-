import { CatmullRom } from "three/src/extras/core/Interpolations.js";
import { T, V, group, ball, mesh, lit, tube, cyl, glow, box } from "./kit";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function scuba(root: T.Group) {
  const joint = (name: string) => root.getObjectByName(name)!;
  if (!joint("head")) return () => {};
  const rubber = lit(0x111d2b, 0.02, 0.69),
    navy = new T.MeshPhysicalMaterial({
      color: 0x162e48,
      roughness: 0.58,
      sheen: 0.46,
      sheenColor: 0x6290a3,
      sheenRoughness: 0.67,
    }),
    seam = lit(0x36849a, 0.26, 0.36);
  const steel = lit(0xc2d0d2, 0.76, 0.26),
    amber = lit(0xe89d33, 0.28, 0.44),
    signal = glow(0x62dfee);
  const glass = new T.MeshPhysicalMaterial({
    color: 0x5db1bf,
    transparent: true,
    opacity: 0.34,
    roughness: 0.088,
    clearcoat: 1,
    depthWrite: false,
  });
  const suit = group(root);
  function bind(o: T.Object3D, name: string) {
    joint(name).attach(o);
  }
  function profile(o: T.Group, m: T.Material, rows: number[][]) {
    const g = new T.LatheGeometry(
      rows.map(([y, r]) => new T.Vector2(r, y)),
      32,
    );
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [, w, d, z] = rows[i % rows.length];
      p.setZ(i, w ? (p.getZ(i) * d) / w + z : z);
    }
    g.computeVertexNormals();
    mesh(o, g, m);
  }
  const torso = group(suit);
  const pack = group(torso);
  mesh(
    pack,
    new RoundedBoxGeometry(0.225, 0.38, 0.065, 4, 0.026),
    rubber,
    0,
    1.21,
    -0.104,
  );
  for (const sign of [-1, 1]) {
    const strap = [
      new V(0.083 * sign, 1.046, 0.064),
      new V(0.094 * sign, 1.17, 0.051),
      new V(0.097 * sign, 1.294, 0.1),
      new V(0.1 * sign, 1.379, 0.063),
      new V(0.098 * sign, 1.409, 0),
      new V(0.095 * sign, 1.316, -0.094),
    ];
    const web = tube(torso, rubber, strap, 0.012);
    const v = web.geometry.attributes.position;
    for (let i = 0; i < v.count; i++)
      v.setX(i, sign * 0.096 + 1.24 * (v.getX(i) - sign * 0.096));
    web.geometry.computeVertexNormals();
    box(torso, amber, 0.094 * sign, 1.24, 0.096, 0.043, 0.023, 0.009);
  }
  const tank = group(pack, 0, 1.19, -0.209);
  cyl(tank, steel, 0, 0, 0, 0.085, 0.085, 0.454);
  for (const s of [-1, 1])
    ball(tank, steel, 0, s * 0.226, 0, 0.085, 0.054, 0.085);
  for (const y of [-0.211, -0.126, 0.131, 0.219])
    cyl(tank, abs(y) > 0.2 ? amber : rubber, 0, y, 0, 0.089, 0.089, 0.036);
  cyl(tank, rubber, 0, -0.248, 0, 0.087, 0.086, 0.062);
  cyl(tank, steel, 0, 0.292, 0, 0.029, 0.029, 0.053);
  cyl(tank, rubber, 0, 0.324, 0, 0.041, 0.041, 0.028);
  tube(
    torso,
    amber,
    [
      new V(-0.032, 1.49, -0.226),
      new V(-0.144, 1.35, -0.179),
      new V(-0.153, 1.139, -0.035),
      new V(-0.12, 1.074, 0.04),
      new V(-0.083, 1.052, 0.06),
    ],
    0.011,
  );
  const face = group(suit);
  const rim = (m: T.Material, w: number, h: number, d: number, z: number) =>
    mesh(face, new RoundedBoxGeometry(w, h, d, 5, 0.024), m, 0, 1.555, z);
  rim(glass, 0.163, 0.066, 0.021, 0.126);
  // Continuous lens, rubber skirt and low-profile nose pocket.
  const outline = [
    [-0.083, 0.019],
    [-0.065, 0.041],
    [0, 0.043],
    [0.065, 0.041],
    [0.083, 0.019],
    [0.072, -0.029],
    [0.027, -0.037],
    [0, -0.021],
    [-0.027, -0.037],
    [-0.072, -0.029],
    [-0.083, 0.019],
  ];
  tube(
    face,
    rubber,
    outline.map(([x, y]) => new V(x, 1.554 + y, 0.118 - 0.27 * abs(x))),
    0.008,
  );
  ball(face, rubber, 0, 1.519, 0.114, 0.023, 0.024, 0.023);
  ball(face, rubber, 0, 1.484, 0.128, 0.042, 0.037, 0.026);
  ball(face, steel, 0, 1.484, 0.148, 0.032, 0.031, 0.013);
  ball(face, navy, 0, 1.484, 0.157, 0.026, 0.026, 0.008);
  for (const s of [-1, 1])
    box(face, rubber, s * 0.089, 1.555, 0.026, 0.012, 0.026, 0.149);
  const hoseStart = group(face, -0.03, 1.485, 0.13),
    hoseEnd = group(tank, -0.028, 0.293, 0);
  group(face, 0.036, 1.476, 0.134).name = "exhaustPort";
  bind(face, "head");
  bind(torso, "spine_03");
  const hoses = mesh(root, new T.PlaneGeometry(), rubber);
  const finMaterial = lit(0xffffff, 0.12, 0.44);
  finMaterial.side = T.DoubleSide;
  finMaterial.vertexColors = true;
  const fins: ((load: number) => void)[] = [];
  const limbs: (() => void)[] = [];
  for (const side of [-1, 1]) {
    const suffix = side > 0 ? "_l" : "_r";
    const pos = (n: string) =>
      root.worldToLocal(joint(n + suffix).getWorldPosition(new V()));
    const boot = group(suit);
    const x = side * 0.057;
    // Loft the heel, arch and toe along the foot's bent centreline.
    // Each section gives y, z, half width, half depth and tilt in degrees.
    const sections = [
      [0.115, -0.054, 0.015, 0.016, 47],
      [0.106, -0.044, 0.029, 0.03, 47],
      [0.095, -0.032, 0.032, 0.034, 47],
      [0.083, -0.02, 0.033, 0.035, 47],
      [0.071, -0.008, 0.034, 0.035, 47],
      [0.058, 0.005, 0.036, 0.034, 47],
      [0.045, 0.019, 0.04, 0.033, 49],
      [0.032, 0.035, 0.044, 0.032, 54],
      [0.021, 0.054, 0.048, 0.03, 62],
      [0.011, 0.076, 0.049, 0.027, 70],
      [0.004, 0.097, 0.046, 0.031, 77],
      [-0.002, 0.115, 0.039, 0.028, 90],
      [-0.011, 0.13, 0.028, 0.019, 90],
      [-0.018, 0.14, 0.012, 0.009, 90],
      [-0.022, 0.145, 0, 0, 90],
    ];
    // Project the heel backward under the Achilles without widening the
    // instep. Shift the section centre by half the added sole depth so
    // the upper surface stays fixed and the tread follows the heel.
    const heel = [0, 0.009, 0.021, 0.025, 0.019, 0.008, 0.001];
    heel.forEach((projection, i) => {
      const row = sections[i];
      const tilt = (row[4] * Math.PI) / 180;
      row[0] -= 0.5 * projection * Math.sin(tilt);
      row[1] -= 0.5 * projection * Math.cos(tilt);
      row[3] += 0.5 * projection;
    });
    const pocket = new T.BufferGeometry(),
      xyz: number[] = [],
      tint: number[] = [],
      faces: number[] = [];
    const rings = 40;
    // Smooth the silhouette between tread stations, retaining the exact
    // dimensions at every original ring.
    const subdivisions = 4;
    const last = sections.length - 1;
    for (let i = 0; i <= last * subdivisions; i++) {
      const station = i / subdivisions;
      const k = Math.floor(station);
      const [y, z, width, depth, angle] = sections[k].map((value, j) =>
          CatmullRom(
            station - k,
            sections[Math.max(0, k - 1)][j],
            value,
            sections[Math.min(last, k + 1)][j],
            sections[Math.min(last, k + 2)][j],
          ),
        ),
        tilt = (angle * Math.PI) / 180;
      for (let j = 0; j < rings; j++) {
        const a = (j * 2 * Math.PI) / rings;
        const rounded = (n: number) =>
          Math.sign(n) *
          Math.pow(abs(n), 1 - 0.22 * T.MathUtils.smoothstep(station, 3, 4));
        const h = rounded(Math.sin(a)),
          w = rounded(Math.cos(a));
        xyz.push(
          x + width * w,
          y + depth * h * Math.sin(tilt),
          z + depth * h * Math.cos(tilt),
        );
        const color =
          h < -0.58
            ? 0x0e1722
            : h < -0.43
              ? 0x315568
              : station < 3
                ? 0x182939
                : 0x182534;
        tint.push(...new T.Color(color).toArray());
        const a0 = i * rings + j,
          b0 = i * rings + ((j + 1) % rings);
        if (i) faces.push(a0 - rings, b0 - rings, a0, b0 - rings, b0, a0);
      }
    }
    pocket.setIndex(faces);
    pocket.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    pocket.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
    pocket.computeVertexNormals();
    const molded = lit(0xffffff, 0.03, 0.56);
    molded.vertexColors = true;
    mesh(boot, pocket, molded);
    // Low chevron treads follow the molded sole.
    for (const i of [3, 4, 6, 7, 8, 9, 10]) {
      const row = sections[i],
        tilt = (row[4] * Math.PI) / 180;
      const path = Array.from({ length: 13 }, (_, j) => {
        const a = (j - 6) * 0.108,
          offset = row[3] * Math.cos(a) ** (i < 4 ? 1 : 0.78);
        const sweep = 0.005 * (1 - Math.cos(a * 2));
        return new V(
          x + row[2] * Math.sign(a) * abs(Math.sin(a)) ** (i < 4 ? 1 : 0.78),
          row[0] - offset * Math.sin(tilt) - sweep * Math.cos(tilt),
          row[1] - offset * Math.cos(tilt) + sweep * Math.sin(tilt),
        );
      });
      tube(boot, rubber, path, 0.0016);
    }
    // The seal follows the shin as the foot extends during recovery.
    const cuff = group(suit);
    profile(cuff, rubber, [
      [-0.026, 0.007, 0.007, 0],
      [-0.018, 0.026, 0.027, 0],
      [-0.008, 0.032, 0.033, 0],
      [0.006, 0.034, 0.035, 0],
      [0.022, 0.031, 0.032, 0],
      [0.045, 0.03, 0.031, 0],
      [0.049, 0.029, 0.03, 0],
    ]);
    profile(cuff, seam, [
      [0.039, 0.0306, 0.0316, 0],
      [0.042, 0.0305, 0.0315, 0],
    ]);
    limbs.push(() => {
      cuff.position.copy(pos("foot"));
      cuff.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        pos("calf").sub(cuff.position).normalize(),
      );
    });
    for (const s of [-1, 1]) {
      const rail = [
        [-0.044, 0.099, 0.026],
        [-0.023, 0.067, 0.03],
        [0.009, 0.032, 0.036],
        [0.043, 0.005, 0.042],
        [0.085, -0.009, 0.045],
        [0.11, -0.012, 0.045],
        [0.145, -0.011, 0.055],
      ];
      tube(
        boot,
        rubber,
        rail.map(([z, y, w]) => new V(x + s * w, y, z)),
        0.004,
      );
      tube(
        boot,
        seam,
        rail.slice(1, 6).map(([z, y, w]) => new V(x + s * w, y + 0.004, z)),
        0.0012,
      );
    }
    const blade = new T.PlaneGeometry(1, 1, 10, 20),
      p = blade.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i) + 0.5,
        w = p.getX(i) * 2;
      const stripe = u > 0.84 && u < 0.91;
      colors.push(
        ...new T.Color(
          stripe ? 0xeab856 : Math.abs(w) > 0.7 ? 0x184967 : 0x112437,
        ).toArray(),
      );
      p.setXYZ(
        i,
        x + w * (0.044 + 0.061 * u - 0.018 * Math.max(0, 1 - u * 6) ** 2),
        0.025 * Math.max(0, 1 - 5 * u) ** 2 -
          0.02 -
          0.021 * u +
          0.015 * w * w -
          0.039 * u * u,
        0.064 + 0.459 * u - 0.032 * Math.cos(w * 3) * u ** 5,
      );
    }
    blade.computeVertexNormals();
    blade.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const parts: T.BufferGeometry[] = [blade];
    mesh(boot, blade, finMaterial);
    for (const k of [0, 5, 10]) {
      parts.push(
        tube(
          boot,
          k === 5 ? navy : rubber,
          Array.from({ length: 21 }, (_, j) =>
            new V().fromBufferAttribute(p, j * 11 + k),
          ),
          k === 5 ? 0.004 : 0.007,
        ).geometry,
      );
    }
    // Water resistance bends the blade and its three ribs together.
    for (const part of parts) {
      const vertices = part.attributes.position;
      const rest = vertices.clone();
      let previous = NaN;
      fins.push((load) => {
        if (load === previous) return;
        previous = load;
        for (let i = 0; i < vertices.count; i++) {
          const u = Math.max(0, (rest.getZ(i) - 0.14) / 0.39);
          vertices.setY(i, rest.getY(i) + side * load * 0.069 * u * u);
        }
        vertices.needsUpdate = true;
        if (part === blade) part.computeVertexNormals();
      });
    }
    bind(boot, "foot" + suffix);
  }
  return (load: number) => {
    for (const bend of fins) bend(load);
    root.updateMatrixWorld(true);
    for (const update of limbs) update();
    const a = root.worldToLocal(hoseStart.getWorldPosition(new V())),
      b = root.worldToLocal(hoseEnd.getWorldPosition(new V()));
    hoses.geometry.dispose();
    hoses.geometry = new T.TubeGeometry(
      new T.CatmullRomCurve3([
        a,
        new V(-0.187, 1.431, 0.103),
        new V(-0.222, 1.41, -0.073),
        b,
      ]),
      20,
      0.011,
      7,
    );
  };
}
const abs = Math.abs;
