import { blade as grassBlade, grassMaterial } from "./blades";
import { leafy,thin } from "./wind";
import { T, V, mesh, ball, group, lit, rng } from "./kit";
import { botanical } from "./cast";
export function orchard(scene, game = false) {
  const rand = rng(413);
  const straw = lit(0xedb969, 0, 0.85),
    band = lit(0x963229, 0, 0.56);
  // Long fissures, short cross-grain flecks and patches of grey lichen.
  function texture(w, h, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext("2d"), rng(779));
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const bark = texture(512, 1024, (c, r) => {
    c.fillStyle = "#70523e";
    c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 16500; i++) {
      const x = r() * 512,
        y = r() * 1184 - 160,
        w = r() * r() * 6,
        h = 3 + r() ** 4 * 162;
      c.strokeStyle = i % 3 ? "rgba(34,22,18,.38)" : "rgba(213,188,142,.52)";
      c.lineWidth = w + 0.4;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 6, y + h * 0.36, x - 8, y + h * 0.7, x + 3, y + h);
      c.stroke();
    }
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = i % 2 ? "#bbb39669" : "#18171068";
      c.fillRect(512 * r(), 1024 * r(), r() * 4, 1 + r() * 3);
    }
  });
  bark.wrapS = bark.wrapT = T.RepeatWrapping;
  const wood = new T.MeshStandardMaterial({
    map: bark,
    bumpMap: bark,
    bumpScale: 0.026,
    roughness: 0.94,
  });
  const blade = texture(256, 128, (c, r) => {
    c.beginPath();
    for (let j = 0; j <= 196; j++) {
      const f = j / 196,
        t = f * Math.PI * 2,
        u = (1 - Math.cos(t)) * 0.5;
      c.lineTo(
        4 + 249 * u,
        64 +
          Math.sign(Math.sin(t)) *
            Math.pow(Math.abs(Math.sin(t)), 1.42) *
            (64 - u * 11 - (j % 3) * 1.45),
      );
    }
    c.closePath();
    c.clip();
    const g = c.createLinearGradient(0, 0, 0, 128);
    ["#93b045", "#477420", "#86A83E", "#aec661", "#5a8127"].forEach((v, i) =>
      g.addColorStop(i / 4, v),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 4600; i++) {
      c.fillStyle = i % 2 ? "#f1fa8927" : "#13261a36";
      c.fillRect(r() * 256, r() * 128, r() * 4, r() * 3);
    }
    for (let k = -1; k <= 1; k += 2)
      for (let i = 0; i < 12; i++) {
        const x = i * 19 + 4;
        c.strokeStyle = "#daea8677";
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(x, 64);
        c.quadraticCurveTo(x + 40, 64 + 30 * k, x + 51, 64 + 68 * k);
        c.stroke();
      }
    c.fillStyle = "#d1da79";
    c.fillRect(0, 63, 253, 2);
  });
  const foliage = new T.MeshStandardMaterial({
    map: blade,
    alphaTest: 0.46,
    side: T.DoubleSide,
    roughness: 0.59,
  });
  leafy(foliage, "orchard");
  const part = (name) => botanical.scene.getObjectByName(name).geometry;
  const leafGeo = part("Malus");
  const stocks = [],
    forks = [];
  function timber(key, items) {
    const m = new T.InstancedMesh(part(key), wood, items.length);
    items.forEach(([a, d, width], i) => {
      const q = new T.Quaternion().setFromUnitVectors(
        new V(0, 1, 0),
        d.clone().normalize(),
      );
      m.setMatrixAt(
        i,
        new T.Matrix4().compose(a, q, new V(width, d.length(), width)),
      );
    });
    scene.add(m);
  }
  const xyz = [],
    uv = [],
    indices = [],
    trunks = [],
    ripe = [];
  function twig(a, b, w, tip = w * 0.42) {
    const d = b.clone().sub(a),
      len = d.length(),
      N = w > 0.07 ? 10 : w > 0.022 ? 6 : 3,
      L = w > 0.07 ? 12 : 6;
    if (w > 0.14) {
      stocks.push([a, d, w]);
      rand();
      rand();
      return;
    }
    if (w >= 0.035 && w < 0.07) {
      forks.push([a, d, w]);
      rand();
      rand();
      return;
    }
    const right = new V(0, 0, 1).cross(d).normalize(),
      other = d.clone().normalize().cross(right);
    const drift = right
      .clone()
      .multiplyScalar((rand() - 0.5) * len * 0.21)
      .addScaledVector(other, len * 0.046);
    const seed = rand() * 10;
    for (let j = 0; j <= N; j++) {
      const t = j / N,
        center = a
          .clone()
          .lerp(b, t)
          .addScaledVector(drift, Math.sin(Math.PI * t));
      const width = w * (1 - t) + tip * t + w * 0.34 * Math.exp(-10 * t);
      for (let i = 0; i <= L; i++) {
        const f = i / L,
          theta = f * 2 * Math.PI,
          h = width * (1 + 0.093 * Math.sin(theta * 5 + seed + t * 4));
        const v = center
          .clone()
          .addScaledVector(right, h * Math.cos(theta))
          .addScaledVector(other, h * Math.sin(theta));
        const n = xyz.length / 3;
        xyz.push(v.x, v.y, v.z);
        uv.push(f, seed + (len * t) / (w * 12));
        if (i && j) indices.push(n - L - 2, n - L - 1, n, n - L - 2, n, n - 1);
      }
    }
  }
  function finishBark() {
    timber("Stock", stocks);
    timber("Bough", forks);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(scene, geo, wood);
  }
  const apple = new T.SphereGeometry(1, 18, 14),
    p = apple.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i),
      s = 1 + 0.16 * y;
    p.setXYZ(i, p.getX(i) * s, y - 0.24 * y ** 9, p.getZ(i) * s);
  }
  apple.computeVertexNormals();
  const fruit = lit(0xffffff, 0, 0.33);
  fruit.map = texture(256, 128, (c, r) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#ffb236");
    g.addColorStop(0.23, "#ee3313");
    g.addColorStop(0.68, "#be1012");
    g.addColorStop(1, "#fa7323");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
    for (let j = 0; j < 780; j++) {
      c.fillStyle = "#ffcb4512";
      c.fillRect(r() * 256, r() * 128, 1, r() * 36);
      c.fillStyle = "#ffeda994";
      c.fillRect(r() * 256, r() * 128, 0.8, 0.72);
    }
  });
  const leaves = [],
    crop = [],
    grass = [],
    flowers = [],
    dummy = new T.Object3D();
  function batch(list, geo, rough = 0.65) {
    const m = new T.InstancedMesh(
      geo,
      list === grass
        ? grassMaterial()
        : geo === leafGeo || geo === rest
          ? foliage
          : new T.MeshStandardMaterial({
              side: T.DoubleSide,
              roughness: rough,
            }),
      list.length,
    );
    list.forEach(([a, x, y, z, c], i) => {
      dummy.position.copy(a);
      dummy.scale.set(x, y, z);
      dummy.rotation.set(rand() * 0.96 - 0.48, rand() * 6, rand() * 1.7 - 0.85);
      if (list === grass) {
        dummy.position.y = game ? 0.006 : -0.06;
        dummy.rotation.x = dummy.rotation.z = 0;
        dummy.scale.set(1, y * 1.64, 1);
      }
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, new T.Color(c).multiplyScalar(0.66 + rand() * 0.55));
    });
    if(list===grass)thin(m,6,58);
    if(geo===leafGeo||geo===rest)thin(m,22,185,.25);
    scene.add(m);
  }
  const leaf = new T.OctahedronGeometry(1);
  // Seed the original aisle first so the reachable fruit at the entrance
  // remains in place when the outer rows are added.
  const columns = game ? [-3,-2,-1,0,1,2,-5,-4,3,4] : [-3,-2,-1,0,1,2]
  for (let row = 0; row < (game ? 10 : 8); row++)
    for (const col of columns) {
      const x = (col + 0.5) * 4.4,
        z = -row * 4.6 - 0.48;
      const a = new V(x, -0.065, z),
        fork = new V(x + rand() * 0.23 - 0.11, 0.75 + rand() * 0.34, z + 0.04);
      trunks.push(a);
      twig(a, fork, 0.168, 0.111);
      for (let k = 0; k < 7; k++) {
        let t = k * 0.898 + rand() * 0.33;
        twig(
          a.clone().lerp(fork, 0.18),
          new V(x + 0.56 * Math.cos(t), -0.055, z + 0.54 * Math.sin(t)),
          0.08,
          0.018,
        );
      }
      const central = Math.abs(x) < 3 && row < 4;
      const height = rand() * 0.52;
      for (let j = 0; j < 9; j++) {
        const angle = j * 2.4 + rand() * 0.5,
          h = j / 9,
          rad = 1.41 - h * 0.81;
        const end = new V(
          x + Math.cos(angle) * rad,
          1.8 + h * 1.44 + height,
          z + Math.sin(angle) * rad,
        );
        const knot = fork.clone().lerp(end, 0.49);
        knot.y -= 0.09;
        knot.z += rand() * 0.25;
        const joint = fork
          .clone()
          .lerp(new V(x + 0.09, 1.96, z - 0.05), h * 0.94);
        if (j === 0) twig(fork, new V(x + 0.09, 1.96, z - 0.05), 0.106, 0.043);
        knot.y += h * 0.51;
        twig(joint, knot, 0.059, 0.039);
        twig(knot, end, 0.046, 0.016);
        for (let l = 0; l < 7; l++) {
          const f = l * 2.4 + angle,
            reach = 0.41 + rand() * 0.37;
          const start = l < 3 ? knot : end;
          const tip = start
            .clone()
            .add(
              new V(
                Math.cos(f) * reach,
                0.24 + rand() * 0.48,
                Math.sin(f) * reach,
              ),
            );
          twig(start, tip, 0.016, 0.004);
          for (let k = 0; k < (central ? 32 : game ? 13 : 21); k++) {
            const u = 0.24 + rand() * 0.76,
              pt = start.clone().lerp(tip, u);
            const v = new V(rand() - 0.5, rand() - 0.5, rand() - 0.5)
              .normalize()
              .multiplyScalar(rand() * 0.2);
            if (k % 6 === 0) twig(pt, pt.clone().add(v), 0.004, 0.001);
            const size = 0.079 + rand() * 0.078;
            leaves.push([
              pt.add(v),
              size,
              size * 0.6,
              size * 0.51,
              [0xc7db94, 0xadc477, 0xf4ebae, 0x92b587][k % 4],
            ]);
          }
          if (rand() < 0.42) {
            const point = tip.clone();
            point.y -= 0.13;
            twig(tip, point, 0.003, 0.002);
            crop.push([
              point,
              0.051,
              0.059,
              0.051,
              rand() < 0.38 ? 0xff481b : 0xcf1812,
            ]);
          }
        }
      }
      // Four hanging clusters face the walking aisles.
      for (let k = 0; k < 4; k++) {
        const dx = k % 2 ? 1 : -1,
          dz = k < 2 ? 1 : -1;
        const v = new V(
          x + dx * (1.05 + rand() * 0.31),
          1.28 + rand() * 0.38,
          z + dz * 0.79,
        );
        const tip = v.clone().add(new V(0, 0.14, 0)),
          elbow = fork.clone().lerp(tip, 0.6);
        elbow.y += 0.43;
        twig(fork, elbow, 0.036, 0.019);
        twig(elbow, tip, 0.018, 0.004);
        twig(tip, v.clone().add(new V(0.003, 0.071, 0)), 0.004, 0.002);
        for (let j = 0; j < 18; j++)
          leaves.push([
            tip
              .clone()
              .lerp(elbow, rand())
              .add(new V(rand() * 0.15, 0.04, rand() * 0.17)),
            0.108,
            0.083,
            0.056,
            0xd3da96,
          ]);
        const m = mesh(scene, apple, fruit);
        m.position.copy(v);
        m.scale.set(0.048, 0.055, 0.048);
        const stem = mesh(
          m,
          new T.CylinderGeometry(0.032, 0.05, 0.6, 8),
          wood,
          0,
          1,
          0,
        );
        stem.rotation.z = -0.19;
        const sprig = mesh(m, leafGeo, foliage, 0.58, 1.21, 0);
        sprig.scale.set(0.65, 0.33, 0.34);
        sprig.rotation.x = 0.45;
        ripe.push({ m, v });
      }
    }
  for (let i = 0; i < 52000; i++) {
    const x = (rand() - 0.5) * 17,
      z = rand() * 19 - 14;
    const s = rand() * 0.07 + 0.018;
    grass.push([
      new V(x, s * 0.52, z),
      0.012,
      s,
      0.01,
      i % 2 ? 0xc9c354 : 0x79a23c,
    ]);
    if (i % 34 === 0)
      flowers.push([
        new V(x, 0.11, z),
        0.035,
        0.019,
        0.034,
        i % 3 ? 0xfffbe1 : 0xffb223,
      ]);
  }

  // Reserve high tessellation for foliage close enough to read the veins.
  const near = leaves.filter(([v]) => Math.abs(v.x) < 3.8 && v.z > -5);
  const far = leaves.filter(([v]) => Math.abs(v.x) >= 3.8 || v.z <= -5);
  batch(near, leafGeo);
  const rest = new T.PlaneGeometry(2, 2, 4, 2);
  const fold = rest.attributes.position;
  for (let i = 0; i < fold.count; i++) {
    const x = fold.getX(i),
      y = fold.getY(i);
    fold.setXYZ(
      i,
      x,
      y * (1 - 0.89 * Math.pow(Math.abs(x), 2)),
      0.18 * (1 - x * x) - 0.24 * y * y + 0.12 * x * y,
    );
  }
  rest.computeVertexNormals();
  rest.rotateX(-Math.PI / 2);
  batch(far, rest);
  batch(grass, grassBlade());
  batch(crop, new T.SphereGeometry(1, 9, 7), 0.32);
  batch(flowers, leaf);
  function basket(x, y, z, rad) {
    const g = group(scene, x, y, z);
    mesh(
      g,
      new T.CylinderGeometry(rad, rad * 0.76, rad * 1.18, 30),
      straw,
      0,
      rad * 0.59,
      0,
    );
    for (let i = 0; i < 13; i++)
      mesh(
        g,
        new T.TorusGeometry(rad * (0.79 + 0.019 * i), rad * 0.042, 6, 36),
        i % 9 ? straw : wood,
        0,
        (0.04 + i * 0.095) * rad,
        0,
      ).rotation.x = 1.57;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4,
        d = rad * 0.81 * Math.sqrt(i / 22);
      crop.push([
        new V(
          x + d * Math.cos(a),
          y + rad * 1.56 - d * 0.4,
          z + d * Math.sin(a),
        ),
        0.059,
        0.068,
        0.059,
        i % 4 ? 0xdd2114 : 0xff8e15,
      ]);
    }
  }
  for (const side of [-1, 1]) {
    basket(side * 1.05, 0, 0.65, 0.32);
    basket(side * 1.72, 0, 1.02, 0.28);
  }
  batch(crop.splice(-88), apple, 0.28);

  finishBark();
  return { trunks, ripe };
}
