import { T, V, rng, time, noise } from "./kit";
import { attach } from "./habitat";
import { breeze } from "./wind";

// Stable across neighbourhood reloads, mirror passes and flights.
export function variety(x: number, z: number) {
  const k = Math.abs(Math.sin(x * 41.38 + z * 19.71) * 47112.47) % 1;
  return k < 0.024 ? 0 : k < 0.057 ? 1 : k < 0.33 ? 2 : k < 0.72 ? 3 : 4;
}
const colours = [0xe53d19, 0xffb323, 0x639044, 0x406842, 0x819944];
export function canopyTint(k: number) {
  return new T.Color().setRGB(
    ...([
      [4.5, 0.22, 0.09],
      [4.3, 1.45, 0.13],
      [1.26, 1.19, 0.72],
      [0.78, 0.91, 0.95],
      [1.64, 1.32, 0.76],
    ][k] as [number, number, number]),
  );
}

// Cut each blade from an atlas with a central fold, serrated lobes and veins.
function leafMap(maple: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const shape = maple
    ? [
        [128, 247],
        [121, 207],
        [44, 214],
        [58, 177],
        [7, 117],
        [69, 133],
        [48, 43],
        [103, 90],
        [128, 3],
        [153, 90],
        [208, 43],
        [187, 133],
        [249, 117],
        [198, 177],
        [212, 214],
        [135, 207],
      ]
    : [
        [128, 252],
        [74, 224],
        [39, 154],
        [52, 86],
        [128, 2],
        [204, 86],
        [217, 154],
        [182, 224],
      ];
  ctx.beginPath();
  for (let i = 0; i < shape.length; i++) {
    const [x, y] = shape[i],
      [a, b] = shape[(i + 1) % shape.length];
    for (let j = 0; j < 10; j++)
      ctx.lineTo(
        x + ((a - x) * j) / 10 + (j % 2) * (b - y) * 0.05,
        y + ((b - y) * j) / 10 - (j % 2) * (a - x) * 0.05,
      );
  }
  ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(16, 0, 240, 0);
  g.addColorStop(0, "#ebebbb");
  g.addColorStop(0.49, "#acaf93");
  g.addColorStop(0.51, "#fffde8");
  g.addColorStop(1, "#cdcfa2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const rand = rng(802);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = "rgba(71,47,22,.09)";
    ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  for (const [x, y] of maple
    ? [
        [7, 117],
        [48, 43],
        [208, 43],
        [249, 117],
        [128, 3],
      ]
    : [[128, 3]]) {
    ctx.save();
    ctx.translate(128, 219);
    ctx.rotate(Math.atan2(x - 128, 219 - y));
    const len = Math.hypot(x - 128, 219 - y);
    ctx.strokeStyle = "#fffbd788";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(0, -len);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 1; i < 13; i++)
      for (const s of [-1, 1]) {
        const d = (-i * len) / 14;
        ctx.beginPath();
        ctx.moveTo(0, d);
        ctx.quadraticCurveTo(s * 29, d - 9, s * 86, d - 68);
        ctx.stroke();
      }
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function crown(maple: boolean) {
  const rand = rng(maple ? 920 : 416),
    up = new V(0, 1, 0);
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    col: number[] = [];
  const wood: number[] = [],
    bark: number[] = [],
    faces: number[] = [];
  function branch(a: T.Vector3, b: T.Vector3, r: number, end: number) {
    const z = b.clone().sub(a).normalize(),
      x = new V(1, 0, 0).cross(z).normalize(),
      y = z.clone().cross(x);
    const n = r > 0.17 ? 18 : r > 0.03 ? 8 : 4,
      steps = r > 0.17 ? 10 : r > 0.02 ? 5 : 1;
    let previous = 0;
    const centers: T.Vector3[] = [];
    const bend = r > 0.17 ? 0 : rand() - 0.5;
    for (let h = 0; h <= steps; h++) {
      const t = h / steps,
        arc = Math.sin(t * Math.PI),
        center = a
          .clone()
          .lerp(b, t)
          .addScaledVector(x, arc * (bend + 0.045 * Math.sin(7 * t)) * r * 1.9)
          .addScaledVector(y, -arc * r * 0.18);
      centers.push(center);
      const base = wood.length / 3;
      for (let i = 0; i < n; i++) {
        const theta = (i * 2 * Math.PI) / n,
          flare = 0.5 + 0.5 * Math.sin(5 * theta + 0.35 * t);
        const w =
          Math.sqrt(T.MathUtils.lerp(r * r, end * end, t)) *
          (1 + 0.27 * Math.exp(-t * 14)) *
          (1 + 0.1 * flare + 0.045 * Math.cos(3 * theta + 4 * t));
        const normal = x
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(y, Math.sin(theta));
        const root = 1 + Math.max(0, 1 - center.y) * flare * 0.82;
        wood.push(
          ...center
            .clone()
            .addScaledVector(normal, w * root)
            .toArray(),
        );
        const tone = 0.49 + 0.32 * flare + 0.18 * rand();
        bark.push(0.156 * tone, 0.094 * tone, 0.061 * tone);
        const j = (i + 1) % n;
        if (h)
          faces.push(
            previous + i,
            previous + j,
            base + i,
            previous + j,
            base + j,
            base + i,
          );
      }
      previous = base;
    }
    for (let i = 1; i < n - 1; i++)
      faces.push(previous, previous + i, previous + i + 1);
    // Interpolate on the actual bent centreline so each collar is embedded.
    return (f: number) => {
      const h = f * steps,
        i = Math.min(steps - 1, Math.floor(h));
      return centers[i].clone().lerp(centers[i + 1], h - i);
    };
  }
  function spray(p: T.Vector3) {
    const a = rand() * 6.283,
      vec = new V(Math.cos(a), rand() * 1.25 - 0.72, Math.sin(a)).normalize();
    const w = vec.clone().cross(up).normalize(),
      length = 0.14 + rand() * 0.18,
      width = length * (maple ? 0.48 : 0.32);
    const k = pos.length / 3,
      tone = (0.55 + rand() * 0.85) * (0.5 + 0.05 * p.y);
    const amber = maple ? 0.55 + rand() * 2.65 : 0.86 + rand() * 0.23;
    for (const v of [0, 1])
      for (const u of [-1, 0, 1]) {
        const pt = p
          .clone()
          .addScaledVector(vec, length * v)
          .addScaledVector(w, width * u);
        pt.y += 0.028 * Math.abs(u) - 0.047 * v;
        pos.push(...pt.toArray());
        uv.push(0.5 + 0.5 * u, v);
        const t = tone * (0.75 + 0.25 * v);
        col.push(t, t * amber, t * (0.66 + rand() * 0.33));
      }
    indices.push(
      k,
      k + 1,
      k + 3,
      k + 1,
      k + 4,
      k + 3,
      k + 1,
      k + 2,
      k + 4,
      k + 2,
      k + 5,
      k + 4,
    );
  }
  const fork = new V(0.12, 3.25, 0);
  branch(new V(0, -0.72, 0), fork, 0.34, 0.25);
  const leader = branch(fork, new V(-0.23, 8.6, 0.13), 0.23, 0.038);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399 + rand() * 0.36,
      h = i / 16;
    const root = leader(h);
    const dir = new V(Math.cos(a), 0, Math.sin(a));
    const elbow = root
      .clone()
      .addScaledVector(dir, (1.5 + rand() * 0.54) * (1 - h * 0.69));
    elbow.y += 0.54 + rand();
    // Divide the available cross-section across successive lateral forks.
    const radius = Math.sqrt((0.23 ** 2 - 0.038 ** 2) / 16);
    const limb = branch(root, elbow, radius, radius / Math.sqrt(5));
    for (let j = 0; j < 5; j++) {
      const b = a + (j === 4 ? 0 : (j % 2 ? -1 : 1) * (1.31 - j * 0.24));
      const bud = limb(0.32 + j * 0.17);
      const mid = bud
        .clone()
        .addScaledVector(
          new V(Math.cos(b), 0.44 + rand() * 0.6, Math.sin(b)),
          (1.55 + rand() * 0.85) * (1 - 0.56 * h),
        );
      const subRadius = radius / Math.sqrt(5);
      const sub = branch(bud, mid, subRadius, subRadius / Math.sqrt(5));
      for (let l = 0; l < 5; l++) {
        const c = b + l * 2.4;
        const shoot = sub(0.29 + 0.177 * l);
        const twig = shoot
          .clone()
          .add(
            new V(Math.cos(c) * 0.94, rand() * 1.65 - 0.48, Math.sin(c) * 0.94),
          );
        const lateral = branch(shoot, twig, subRadius / Math.sqrt(5), 0.005);
        // Each spray grows on a lateral twig, keeping petioles anchored.
        for (let f = 0; f < 4; f++) {
          const node = lateral(0.25 + f * 0.23);
          const az = c + f * 2.4;
          const tip = node
            .clone()
            .add(
              new V(
                0.41 * Math.cos(az),
                rand() * 0.54 - 0.19,
                0.41 * Math.sin(az),
              ),
            );
          branch(node, tip, 0.006, 0.002);
          for (let j = 0; j < 5; j++)
            spray(node.clone().lerp(tip, 0.28 + 0.18 * j));
        }
      }
    }
  }
  const leaves = new T.BufferGeometry(),
    stem = new T.BufferGeometry();
  for (const [geo, points, colors, idx] of [
    [leaves, pos, col, indices],
    [stem, wood, bark, faces],
  ] as const) {
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  leaves.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const mat = new T.MeshStandardMaterial({
    map: leafMap(maple),
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.43,
    roughness: 0.73,
  });
  const trunk = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
  });
  for (const m of [mat, trunk]) {
    m.customProgramCacheKey = () => (m === mat ? "crown" : "timber");
    m.onBeforeCompile = (s) => {
      s.uniforms.windTime = time;
      s.vertexShader =
        breeze +
        "uniform float windTime;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
 #include <begin_vertex>
 vec3 anchor=(modelMatrix*instanceMatrix[3]).xyz;
 float gust=breeze(anchor.xz,windTime);
 float flex=pow(clamp(position.y/11.,0.,1.),2.);
 vec2 dir=normalize(vec2(dot(instanceMatrix[0].xz,vec2(1.,.43)),dot(instanceMatrix[2].xz,vec2(1.,.43))));
 transformed.xz+=dir*flex*(.09+.23*gust);
 ${m === mat ? "transformed.y+=uv.y*(.044+.029*gust)*sin(windTime*5.2+dot(position,vec3(3.,1.,4.)));" : ""}
 `,
        );
      if (m === trunk) {
        s.vertexShader =
          "varying vec3 barkPoint;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n barkPoint=position;",
          );
        s.fragmentShader =
          "varying vec3 barkPoint;\n" +
          noise +
          "\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            `
          #include <color_fragment>
          vec2 grain=vec2(barkPoint.x+.71*barkPoint.z,barkPoint.y);
          grain.x+=.018*sin(grain.y*5.+grain.x*13.)+.009*n(grain*12.);
          float cracks=fb(grain*vec2(72.,6.));
          float lichen=smoothstep(.6,.8,fb(grain*8.));
          diffuseColor.rgb*=.35+1.28*smoothstep(.25,.68,cracks);
          diffuseColor.rgb+=vec3(.095,.113,.045)*lichen;
        `,
          );
      }
      if (m === mat)
        s.fragmentShader = s.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.16:.28);",
        );
    };
  }
  return { leaves, stem, mat, trunk };
}

// Only build leaf meshes when a tree is within walking distance. A fixed
// pool bounds the leaf budget even in dense stands. Both passes share it.
export function closeTrees(scene: T.Scene) {
  const cells = new Map<string, number[][]>();
  // Restore the original transforms when a close tree leaves the pool.
  const proxies = new WeakMap<number[], [T.InstancedMesh, number, number][]>();
  const hidden = new Map<number[], (() => void)[]>();
  function proxy(
    tree: number[],
    mesh: T.InstancedMesh,
    first: number,
    n: number,
  ) {
    if (!proxies.has(tree)) proxies.set(tree, []);
    proxies.get(tree)!.push([mesh, first, n]);
  }
  const pools = new Map<boolean, T.InstancedMesh[]>();
  const last = new V(Infinity, 0, 0);
  function add(tree: number[]) {
    const key = Math.floor(tree[0] / 64) + "," + Math.floor(tree[2] / 64);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(tree);
  }
  function clear() {
    hidden.clear();
    cells.clear();
    last.x = Infinity;
  }
  function update(p: T.Vector3) {
    if (p.distanceToSquared(last) < 2.25) return;
    last.copy(p);
    const near: [number, number[]][] = [];
    const i = Math.floor(p.x / 64),
      j = Math.floor(p.z / 64);
    for (let x = i - 1; x <= i + 1; x++)
      for (let z = j - 1; z <= j + 1; z++)
        for (const tree of cells.get(x + "," + z) ?? []) {
          const [tx, ty, tz, w] = tree,
            d = Math.hypot(tx - p.x, ty + w * 0.65 - p.y, tz - p.z);
          if (d < Math.min(60, 16 + w * 4) + (hidden.has(tree) ? 4 : 0))
            near.push([d - (hidden.has(tree) ? 2 : 0), tree]);
        }
    near.sort((a, b) => a[0] - b[0]);
    for (const pair of pools.values()) for (const m of pair) m.count = 0;
    const pen = new T.Object3D();
    const selected = near.slice(0, 10).map(([, tree]) => tree);
    for (const [tree, restore] of hidden) {
      if (selected.includes(tree)) continue;
      for (const fn of restore) fn();
      hidden.delete(tree);
    }
    for (const tree of selected) {
      const [x, y, z, w] = tree;
      if (!hidden.has(tree)) {
        const restore: (() => void)[] = [];
        for (const [mesh, first, n] of proxies.get(tree) ?? []) {
          const attr = mesh.instanceMatrix;
          const stored = attr.array.slice(first * 16, (first + n) * 16);
          const dirty = () => {
            if (mesh.frustumCulled) attr.addUpdateRange(first * 16, n * 16);
            attr.needsUpdate = true;
          };
          attr.array.fill(0, first * 16, (first + n) * 16);
          dirty();
          restore.push(() => {
            attr.array.set(stored, first * 16);
            dirty();
          });
        }
        hidden.set(tree, restore);
      }
      const k = variety(x, z),
        maple = k < 2;
      if (!pools.has(maple)) {
        const { leaves, stem, mat, trunk } = crown(maple);
        const pair = [
          new T.InstancedMesh(stem, trunk, 10),
          new T.InstancedMesh(leaves, mat, 10),
        ];
        for (const m of pair) {
          scene.add(m);
          m.count = 0;
        }
        pools.set(maple, pair);
      }
      pen.position.set(x, y, z);
      pen.rotation.set(0, x + z, 0);
      pen.scale.set(w * 0.147, w * 0.149, w * 0.147);
      attach(pen);
      pen.updateMatrix();
      const pair = pools.get(maple)!;
      for (const m of pair) {
        m.setMatrixAt(m.count, pen.matrix);
        if (m === pair[1]) m.setColorAt(m.count, new T.Color(colours[k]));
        m.count++;
      }
    }
    for (const pair of pools.values())
      for (const m of pair) {
        m.visible = m.count > 0;
        if (!m.visible) continue;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
      }
  }
  return { add, clear, update, proxy };
}

// One bark mesh per instance. The crossed foliage planes can turn and
// sway independently without carrying pieces of the trunk with them.
export function forkedTrunk() {
  const vertices: number[] = [],
    indices: number[] = [];
  function limb(points: [number, number, number, number][], sides: number) {
    const start = vertices.length / 3;
    points.forEach(([x, y, z, r], row) => {
      for (let j = 0; j < sides; j++) {
        const a = (j * Math.PI * 2) / sides;
        vertices.push(x + r * Math.cos(a), y, z + r * Math.sin(a));
        if (row) {
          const i = start + (row - 1) * sides + j,
            k = i - j + ((j + 1) % sides);
          indices.push(i, i + sides, k, k, i + sides, k + sides);
        }
      }
    });
  }
  limb(
    [
      [0, -0.12, 0, 0.068],
      [0, 0.085, 0, 0.039],
      [0, 0.36, 0, 0.033],
      [0.014, 0.68, 0, 0.024],
      [-0.018, 1.01, 0, 0.015],
      [0.03, 1.47, 0, 0.001],
    ],
    8,
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996,
      x = Math.cos(a),
      z = Math.sin(a),
      y = 0.37 + i * 0.081;
    const dx = (0.014 * (y - 0.36)) / 0.32;
    limb(
      [
        [dx, y, 0, 0.017],
        [dx + 0.11 * x, y + 0.22, 0.11 * z, 0.015],
        [0.28 * x, y + 0.4, 0.28 * z, 0.009],
        [0.43 * x, y + 0.69, 0.43 * z, 0.001],
      ],
      5,
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
