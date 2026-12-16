import { colony, reefTexture } from "./reef";
import { waterCeiling } from "./underwater";
import { loftHull } from "./yacht";
import { yachtScale } from "./yachtDimensions";
import { marine } from "./pods";
import { swimmer } from "./swim";
import { T, V, group, mesh, rng, time, noise, batch, lit, ball } from "./kit";
import { channelEdge } from "./river";
import { clearance, gates } from "./gates";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { sin, cos, min, max, abs } = Math;
// All tiles use the same signed shoreline as navigation. The deeper basin
// opens gradually toward the lake. Negative Y is below mean water level.
export function bed(x: number, z: number) {
  const d = min(-channelEdge(x, z), clearance(x, z) * 2);
  const outer = T.MathUtils.smoothstep(-z, 530, 2400);
  const ridge =
    sin(0.122 * x + 0.086 * z) +
    0.72 * sin(0.21 * z - 0.058 * x) +
    0.34 * cos(0.53 * x + 0.31 * z);
  const valley =
    3.4 * cos(0.031 * z - 0.023 * x) + 2.7 * sin(0.055 * x + 0.019 * z);
  // Raised reef shelves leave deeper channels for the large swimmers.
  const shelf = sin(x * 0.061 + z * 0.023) + 0.53 * cos(z * 0.066 - x * 0.037);
  const garden = Math.exp(-(((x - 124) / 30) ** 2 + ((z + 1493) / 14) ** 2));
  const passage = T.MathUtils.smoothstep(z, -1519, -1503);
  const basin = T.MathUtils.smoothstep(Math.abs(z + 1526), 11, 27);
  const rim = 7.5 + 0.53 * ridge + 0.23 * cos(0.47 * x - 0.08 * z);
  const density = Math.max(
    T.MathUtils.smoothstep(shelf, -0.52, 1.35) * basin,
    T.MathUtils.smoothstep(garden, 0.06, 0.77) * passage,
  );
  const reefDepth = T.MathUtils.lerp(17 + valley * 0.46, rim, density);
  return -min(
    0.44 * d,
    reefDepth,
    1.2 + 0.42 * d,
    13 + outer * 10 + valley + ridge,
    1.1 + d * 0.32 + ridge * 0.3,
  );
}
const caustic = `
float lace(vec2 q,float t){
 vec2 f=q+.37*sin(q.yx*1.53+t*.81)+.26*cos(q.xy*2.71-t*.62);
 float k=abs(sin(f.x+t*.45)+sin(f.y-t*.41)+.51*cos(f.x+f.y+t*.51));
 return pow(max(0.,1.-k),6.);
}`;
function light(mat: T.MeshStandardMaterial, motion = 0) {
  mat.customProgramCacheKey = () => "reef" + motion;
  mat.onBeforeCompile = (s) => {
    s.uniforms.t = time;
    s.vertexShader =
      "varying vec3 marine;uniform float t;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 #ifdef USE_INSTANCING
 ${motion === 1 ? "transformed.x+=.082*position.y*position.y*sin(t*1.6+instanceMatrix[3].x+position.y);" : motion === 2 ? "transformed.z+=.16*max(0.,.2-position.x)*sin(8.*t+13.*position.x+instanceMatrix[3].z);" : ""}
 marine=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #else
 marine=(modelMatrix*vec4(transformed,1.)).xyz;
 #endif
 #include <project_vertex>`,
      );
    s.fragmentShader =
      "varying vec3 marine;uniform float t;\n" +
      caustic +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec2 q=marine.xz+marine.y*vec2(.48,.19);
 float sun=(lace(q*1.82,t)+.65*lace(q.yx*2.67,t*.78))*exp(.068*marine.y);
 float fogDepth=max(.0,-marine.y);
 vec3 attenuation=exp(-vec3(.027,.009,.003)*fogDepth);
 diffuseColor.rgb*=attenuation;
 diffuseColor.rgb*=vec3(.96,1.,1.01)*(.97+.19*cos(q.x*.57-q.y*.35+t*.6)+1.84*sun);
 totalEmissiveRadiance+=vec3(.029,.089,.072)*sun;
 #if defined(USE_COLOR) && defined(USE_INSTANCING)
 float pores=sin(dot(marine,vec3(143.,87.,42.)))*cos(dot(marine,vec3(-89.,136.,66.)));
 diffuseColor.rgb*=.93+.18*pores*(1.-smoothstep(.006,.022,length(fwidth(marine))));
 #elif defined(USE_MAP) && !defined(USE_INSTANCING)
 diffuseColor.rgb*=vec3(1.11,1.38,1.57);
 #endif
 `,
      );
  };
  return mat;
}
function fan() {
  const rand = rng(128),
    parts: T.BufferGeometry[] = [];
  function branch(
    p: T.Vector3,
    a: number,
    len: number,
    r: number,
    level: number,
  ) {
    const to = p
      .clone()
      .add(new V(sin(a) * len, cos(a) * len, (rand() - 0.5) * len * 0.63));
    const g = new T.CylinderGeometry(0.63 * r, r, p.distanceTo(to), 6);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new V(0, 1, 0),
        to.clone().sub(p).normalize(),
      ),
    );
    g.translate((to.x + p.x) * 0.5, (to.y + p.y) * 0.5, (to.z + p.z) * 0.5);
    parts.push(g);
    if (level > 0)
      for (const sign of [-1, 1])
        branch(
          to,
          a * 0.77 + sign * (0.28 + rand() * 0.68),
          len * (0.63 + 0.31 * rand()),
          r * 0.7,
          level - 1,
        );
  }
  branch(new V(), 0, 0.47, 0.075, 4);
  return mergeGeometries(parts);
}
function fishShape() {
  const parts: T.BufferGeometry[] = [];
  function part(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
  ) {
    g.translate(x, y, z);
    const c = new T.Color(color),
      colors = [];
    for (let i = 0; i < g.attributes.position.count; i++) {
      const p = g.attributes.position,
        h = p.getY(i),
        u = p.getX(i);
      const b =
        parts.length === 0
          ? (0.81 - 0.43 * sin(h * 7)) *
            (1 - 0.65 * Math.max(0, cos(29 * u)) ** 3)
          : 1;
      colors.push(c.r * b, c.g * b, c.b * b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    if (!parts.length) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const taper = 0.98 - 0.61 * T.MathUtils.smoothstep(-x, 0.0, 0.46);
        p.setY(i, p.getY(i) * taper);
        p.setZ(i, p.getZ(i) * taper);
      }
      g.computeVertexNormals();
    }
    parts.push(g);
  }
  part(
    new T.SphereGeometry(1, 18, 10).scale(0.47, 0.178, 0.089),
    0,
    0,
    0,
    0xc0f4ff,
  );
  for (const s of [-1, 1]) {
    part(
      new T.ConeGeometry(0.089, 0.26, 5).rotateZ(s * 1.02).scale(1, 1, 0.21),
      -0.51,
      s * 0.069,
      0,
      0xffa429,
    );
    part(new T.SphereGeometry(0.032, 7, 5), 0.303, 0.052, s * 0.066, 0x06172c);
    part(new T.SphereGeometry(0.011, 5, 4), 0.315, 0.062, s * 0.09, 0xffffff);
    part(
      new T.ConeGeometry(0.087, 0.23, 5).rotateZ(1.19).scale(1, 1, 0.2),
      -0.077,
      s * 0.151,
      0,
      0xffbf44,
    );
  }
  return mergeGeometries(parts);
}
export function bluewater() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.035, 128);
  camera.rotation.order = "YXZ";
  const waterColor = new T.Color(0x07546b);
  scene.background = waterColor;
  scene.userData.underwater = true;
  scene.add(new T.HemisphereLight(0xcdedff, 0x345875, 2.35));
  const sun = new T.DirectionalLight(0xfffaf0, 4.24);
  sun.position.set(-2.9, 7.7, -5.8);
  scene.add(sun);
  const lamp = new T.PointLight(0xe4fff6, 19, 13);
  scene.add(lamp);
  const sky = mesh(
    scene,
    new T.SphereGeometry(94, 48, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { t: time },
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: noise + waterCeiling,
    }),
  );
  const pods = marine(scene, bed);
  function scan(name: string, normal = false) {
    const m =
      reefTexture(name + (normal ? "_nor_gl" : "_Diffuse")) ??
      new T.TextureLoader().load(
        "/coast/" + name + (normal ? "_nor_gl" : "_Diffuse") + ".jpg",
      );
    m.wrapS = m.wrapT = T.RepeatWrapping;
    m.anisotropy = 12;
    if (!normal) m.colorSpace = T.SRGBColorSpace;
    return m;
  }
  const sand = scan("coral_gravel"),
    sandN = scan("coral_gravel", true),
    reef = scan("coral_ground_02"),
    reefN = scan("coral_ground_02", true);
  sand.wrapS = sand.wrapT = T.RepeatWrapping;
  sand.colorSpace = T.SRGBColorSpace;
  const ground = light(
    new T.MeshStandardMaterial({
      map: sand,
      normalMap: sandN,
      normalScale: new T.Vector2(0.42, 0.42),
      roughness: 0.95,
      color: 0xfff9e8,
      vertexColors: true,
    }),
  );
  const rock = light(
      new T.MeshStandardMaterial({
        map: reef,
        normalMap: reefN,
        roughness: 0.94,
        color: 0xe0d4c1,
      }),
    ),
    weed = light(lit(0x729446, 0, 0.69), 1);
  const coral = light(lit(0xffffff, 0, 0.69));
  const polyps = light(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }),
  );
  const stag = colony(false),
    sponge = colony(true);
  weed.side = T.DoubleSide;
  const rockShape = new T.IcosahedronGeometry(1, 2),
    branch = fan();
  const rp = rockShape.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i),
      y = rp.getY(i),
      z = rp.getZ(i);
    const r =
      1 +
      0.12 * cos(x * 7 + y * 4) * sin(z * 8 + x * 2) +
      0.055 * sin(x * 16 + z * 15);
    rp.setXYZ(i, x * r, y * r, z * r);
  }
  rockShape.computeVertexNormals();
  const blade = new T.PlaneGeometry(1, 1, 1, 9);
  for (let i = 0; i < blade.attributes.position.count; i++) {
    const p = blade.attributes.position,
      y = p.getY(i) + 0.5;
    p.setXYZ(
      i,
      p.getX(i) * 0.156 * sin(Math.PI * (0.08 + 0.91 * y)),
      y * 2.31,
      0.12 * sin(y * 7),
    );
  }
  blade.computeVertexNormals();
  const disk = new T.SphereGeometry(1, 18, 8);
  const dp = disk.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i),
      y = dp.getY(i),
      z = dp.getZ(i),
      a = Math.atan2(x, z),
      r = Math.hypot(x, z);
    const k = 1 + 0.135 * cos(7 * a) + 0.04 * sin(19 * a);
    dp.setXYZ(i, x * k, y * 0.47 + 1.13 * r * r + 0.41 * r * cos(8 * a), z * k);
  }
  disk.computeVertexNormals();
  const N = 5,
    L = 36;
  const tiles = Array.from({ length: N * N }, () => {
    const g = new T.PlaneGeometry(L, L, 24, 24).rotateX(-Math.PI / 2);
    g.setAttribute(
      "color",
      new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      ),
    );
    const bottom = mesh(scene, g, ground);
    const layer = (geo: T.BufferGeometry, m: T.Material, n: number) => {
      const b = new T.InstancedMesh(geo, m, n);
      scene.add(b);
      return b;
    };
    return {
      bottom,
      rocks: layer(rockShape, rock, 115),
      stags: layer(stag, polyps, 138),
      tubes: layer(sponge, polyps, 46),
      kelp: layer(blade, weed, 710),
      fans: layer(branch, coral, 36),
      plates: layer(disk, coral, 110),
      i: Infinity,
      j: Infinity,
    };
  });
  const temp = new T.Object3D();
  const palette = [0xda6135, 0xfa9837, 0xe06962, 0xab86b3, 0x4cb6ac, 0xefd996];
  function stream(x: number, z: number) {
    const cx = Math.floor(x / L),
      cz = Math.floor(z / L);
    for (let i = cx - 2; i <= cx + 2; i++)
      for (let j = cz - 2; j <= cz + 2; j++) {
        const tile = tiles[(((i % N) + N) % N) * N + (((j % N) + N) % N)];
        const proximity = Math.hypot(
          Math.max(0, Math.abs((i + 0.5) * L - x) - L * 0.5),
          Math.max(0, Math.abs((j + 0.5) * L - z) - L * 0.5),
        );
        tile.stags.visible = tile.tubes.visible = proximity < 26;
        if (tile.i === i && tile.j === j) continue;
        tile.i = i;
        tile.j = j;
        const rand = rng(Math.imul(i, 72344561) ^ Math.imul(j, 92349053));
        const { bottom, rocks, kelp, fans, plates, stags, tubes } = tile;
        const g = bottom.geometry,
          p = g.attributes.position,
          uv = g.attributes.uv;
        const colors = g.attributes.color;
        colors.needsUpdate = true;
        for (let k = 0; k < p.count; k++) {
          colors.setXYZ(k, 1.26, 1.26, 1.26);
          const x = (i + (k % 25) / 24) * L,
            z = (j + Math.floor(k / 25) / 24) * L;
          p.setXYZ(k, x, bed(x, z), z);
          uv.setXY(k, x * 0.16, z * 0.16);
        }
        p.needsUpdate = uv.needsUpdate = true;
        g.computeVertexNormals();
        g.computeBoundingSphere();
        const layers = [rocks, kelp, fans, plates, stags, tubes];
        for (const b of layers) b.count = 0;
        function add(
          b: T.InstancedMesh,
          x: number,
          y: number,
          z: number,
          w: number,
          h: number,
          d: number,
          color?: number,
        ) {
          temp.position.set(x, y, z);
          temp.scale.set(w, h, d);
          temp.rotation.set(
            rand() * 0.25,
            rand() * 6.28,
            (rand() - 0.5) * 0.37,
          );
          temp.updateMatrix();
          if (color) b.setColorAt(b.count, new T.Color(color));
          b.setMatrixAt(b.count++, temp.matrix);
        }
        for (let k = 0; k < 114; k++) {
          const x = (i + rand()) * L,
            z = (j + rand()) * L,
            y = bed(x, z),
            s = 0.45 + rand() ** 2 * 1.23;
          if (y > -2) continue;
          if (
            Math.abs(x - 122 + Math.sin((z + 1490) * 0.35) * 0.42) < 1.32 &&
            Math.abs(z + 1492) < 12
          )
            continue;
          const w = min(s, -y * 0.27);
          add(rocks, x, y - 0.13, z, w * 1.33, w * 0.8, w);
          const gx = (x - i * L) / 1.5,
            gz = (z - j * L) / 1.5;
          for (
            let dx = max(0, Math.floor(gx) - 2);
            dx <= min(24, Math.ceil(gx) + 2);
            dx++
          )
            for (
              let dz = max(0, Math.floor(gz) - 2);
              dz <= min(24, Math.ceil(gz) + 2);
              dz++
            ) {
              const idx = dz * 25 + dx;
              const gain =
                1 -
                0.86 *
                  Math.exp(
                    (-((dx - gx) ** 2 + (dz - gz) ** 2) * 1.34) / (w * w),
                  );
              const val = max(0.105, colors.getX(idx) * gain);
              colors.setXYZ(idx, val, val, val);
            }
          if (k % 3 !== 1) {
            const tint = [
              0xf9cca0, 0xcea48a, 0xd9ac74, 0xffbd96, 0xbca2b7, 0xf09464,
            ][Math.floor(rand() * 6)];
            for (let n = 0; n < (k % 3 === 0 ? 2 : 1); n++) {
              const size = (0.43 + 0.73 * rand()) * Math.min(1.4, w * 1.35);
              const a = rand() * 6.28;
              add(
                stags,
                x + 0.41 * w * cos(a),
                y + w * 0.54 - 0.12,
                z + 0.41 * w * sin(a),
                size,
                size * (0.68 + rand() * 0.38),
                size,
                tint,
              );
            }
          } else {
            const size = 0.45 + 0.72 * rand();
            add(
              tubes,
              x,
              y + w * 0.65 - 0.15,
              z,
              size,
              size * 1.27,
              size,
              k % 2 ? 0xff992c : 0xd34c28,
            );
          }
          if (k < 36) {
            const col = palette[Math.floor(rand() * palette.length)],
              size = 0.32 + rand() * 0.97;
            add(fans, x, y + w * 0.48, z, size, size, size, col);
            for (let u = 0; u < 3; u++)
              add(
                plates,
                x + 0.56 * w * cos(u * 2),
                y + w * (0.58 + 0.18 * u),
                z + 0.56 * w * sin(u * 2),
                0.57 * size,
                0.078 * size,
                0.45 * size,
                col,
              );
          }
          for (let u = 0; u < 6; u++) {
            const xx = x + rand() * 3 - 1.5,
              zz = z + rand() * 3 - 1.5;
            add(
              kelp,
              xx,
              bed(xx, zz) - 0.22,
              zz,
              0.31 + rand() * 0.64,
              min(-y * 0.19, 0.19 + rand() ** 2 * 0.67),
              1,
            );
          }
        }
        for (const b of layers) {
          b.instanceMatrix.needsUpdate = true;
          if (b.instanceColor) b.instanceColor.needsUpdate = true;
          b.computeBoundingSphere();
        }
      }
  }
  // Dense coral heads lining the sandy swim-through below the mooring.
  const garden = group(scene, 122, 0, -1490);
  const seeded = rng(832);
  const heads = Array.from({ length: 46 }, (_, i) => {
    const dir = i % 2 ? 1 : -1,
      z = 3 - i * 0.31;
    const x = dir * (1.91 + seeded() * 3.5) + 0.41 * sin(z * 0.6);
    const w = 0.53 + 0.64 * seeded();
    return { x, z, w, y: bed(122 + x, -1490 + z) - 0.22 };
  });
  batch(garden, rockShape, rock, heads.length, (o, i) => {
    const { x, z, w, y } = heads[i];
    o.position.set(x, y, z);
    o.rotation.y = seeded() * 6;
    o.scale.set(w, w * 0.85, w * 1.14);
  });
  for (const [geo, num, palette] of [
    [stag, 4, [0xf0cba0, 0xffce88, 0xc78d67, 0xfa9786, 0xe4c3b3]],
    [sponge, 1, [0xe27a23, 0xffa632, 0xe45838]],
  ] as const) {
    const patch = batch(garden, geo, polyps, heads.length * num, (o, i) => {
      const { x, z, w, y } = heads[Math.floor(i / num)];
      const angle = i * 2.4;
      const dist = num === 1 ? 0.23 : 0.65;
      o.position.set(
        x + cos(angle) * w * dist,
        y + w * (num === 1 ? 0.76 : 0.54) - 0.063,
        z + sin(angle) * w * dist,
      );
      o.rotation.set(seeded() * 0.34, angle, seeded() * 0.44 - 0.22);
      o.scale.setScalar(w * (0.58 + 0.57 * seeded()));
    });
    for (let i = 0; i < patch.count; i++)
      patch.setColorAt(
        i,
        new T.Color(palette[Math.floor(seeded() * palette.length)]),
      );
  }
  // The backlit columns continue down from each dry arch.
  for (const a of gates)
    for (const sign of [-1, 1]) {
      const root = group(
        scene,
        a.x + sign * a.r * cos(a.a),
        0,
        a.z - sign * a.r * sin(a.a),
      );
      batch(root, rockShape, rock, 64, (o, i) => {
        const b = i * 2.4,
          w = a.r * 0.17;
        o.position.set(cos(b) * a.r * 0.246, -i * 0.53, sin(b) * a.r * 0.246);
        o.scale.set(w, w * 1.42, w * 1.25);
        o.rotation.y = b;
      });
    }
  const random = rng(172),
    swarms = Array.from({ length: 6 }, (_, k) => {
      const fish = batch(
        scene,
        fishShape(),
        light(
          new T.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.37,
            metalness: 0.28,
          }),
          2,
        ),
        32 * 9,
        () => {},
      );
      const agents = Array.from({ length: 32 }, (_, i) => {
        for (let n = i; n < 32 * 9; n += 32)
          fish.setColorAt(
            n,
            new T.Color(
              [0xffe7a2, 0x69daff, 0xff9f4f, 0xaadfff, 0x71ffd3, 0xffd8cb][k],
            ),
          );
        return {
          x: random() * 8 - 4,
          y: random() * 3 - 1.5,
          z: random() * 5 - 2.5,
          size: 0.126 + random() * 0.245,
        };
      });
      fish.frustumCulled = false;
      return { fish, agents };
    });
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 7500 }, () => random() - 0.5),
      3,
    ),
  );
  const particles = new T.Points(
    dustGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: time },
      vertexShader: `uniform float t;varying float alpha;
 void main(){vec3 p=mod(position*42.+vec3(t*.061,t*.096,0.)-cameraPosition+21.,42.)-21.;
 alpha=.19*(1.-smoothstep(5.,21.,length(p)));
 gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
 gl_PointSize=clamp(11./gl_Position.w,1.,5.);}`,
      fragmentShader:
        "varying float alpha;void main(){gl_FragColor=vec4(.58,.97,1.,alpha*(1.-smoothstep(.06,.5,length(gl_PointCoord-.5))));}",
    }),
  );
  particles.frustumCulled = false;
  scene.add(particles);
  const avatar = swimmer(),
    position = new V();
  scene.add(avatar.root);
  // Exhalations leave the regulator in world space, independent of the swimmer.
  const port = avatar.root.getObjectByName("exhaustPort");
  const air = batch(
    scene,
    new T.SphereGeometry(1, 10, 8),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 norm;varying vec3 eye;
 void main(){vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
 norm=normalMatrix*normal;eye=-v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 norm;varying vec3 eye;
 void main(){vec3 n=normalize(norm);float f=pow(1.-abs(dot(n,normalize(eye))),2.);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.4,.69,.61)))),29.);
 gl_FragColor=vec4(vec3(.63,.91,1.)+glint,.06+.72*f+.83*glint);}`,
    }),
    96,
    () => {},
  );
  air.frustumCulled = false;
  const bubbles = Array.from({ length: 96 }, () => ({
    pos: new V(),
    born: -100,
    r: 0.01,
  }));
  let emitted = 0,
    nextBreath = 0;
  function exhale(t: number) {
    if (port && t >= nextBreath && t % 4.25 < 1.46) {
      nextBreath = t + 0.042;
      for (let i = 0; i < 3; i++) {
        const b = bubbles[emitted++ % 96];
        port.getWorldPosition(b.pos);
        b.pos.x += random() * 0.036 - 0.018;
        b.born = t;
        b.r = 0.004 + 0.018 * random() ** 2;
      }
    }
    air.count = 0;
    for (const [i, b] of bubbles.entries()) {
      const a = t - b.born;
      if (a < 0 || a >= 3.5) continue;
      temp.position.copy(b.pos);
      temp.position.y += a * (0.42 + 27 * b.r);
      if (temp.position.y > -0.035) continue;
      temp.position.x += a * (0.14 + 0.104 * sin(a * 4 + i));
      temp.position.z += a * 0.1 * cos(a * 5 + i);
      const r = b.r * (1 + 0.2 * a) * min(1, (3.5 - a) * 2);
      temp.scale.set(r, r * 0.81, r);
      temp.updateMatrix();
      air.setMatrixAt(air.count++, temp.matrix);
    }
    air.instanceMatrix.needsUpdate = true;
  }
  const anchor = new V(),
    velocity = new V();
  const hull = group(scene);
  hull.scale.setScalar(yachtScale);
  loftHull(hull, lit(0xc7d4db), lit(0x0e2732), lit(0x899fa2));
  const heading = new V(),
    right = new V(),
    motion = new V();
  let surface = false;
  // Reserve vertical room for a full kick and the underside of the yacht.
  function swimmable(x: number, z: number) {
    return (
      channelEdge(x, z) < -2.4 && clearance(x, z) > 1.8 && bed(x, z) < -2.66
    );
  }
  function enter(p: T.Vector3, yaw: number, boat: T.Vector3, boatYaw: number) {
    for (const b of bubbles) b.born = -100;
    nextBreath = 0;
    anchor.copy(boat);
    hull.position.copy(boat);
    hull.rotation.y = boatYaw;
    if (p.distanceTo(boat) < 1) {
      for (const side of [1, -1]) {
        const x = p.x + side * 4 * cos(yaw),
          z = p.z - side * 4 * sin(yaw);
        if (bed(x, z) < -3 && channelEdge(x, z) < -3) {
          p.set(x, 0, z);
          break;
        }
      }
    }
    if (!swimmable(p.x, p.z)) {
      // A beach entry can face either bank. Choose the nearest usable water.
      search: for (let r = 1; r <= 32; r++)
        for (let j = 0; j < 32; j++) {
          const a = yaw + (j * Math.PI) / 16,
            x = p.x - r * sin(a),
            z = p.z - r * cos(a);
          if (swimmable(x, z)) {
            p.set(x, 0, z);
            break search;
          }
        }
      if (!swimmable(p.x, p.z)) p.copy(boat);
    }
    position.set(p.x, max(-4, bed(p.x, p.z) + 1.57), p.z);
    camera.rotation.set(-0.31, yaw, 0, "YXZ");
    velocity.set(0, 0, 0);
    avatar.reset(yaw);
    surface = false;
  }
  function move(
    dt: number,
    yaw: number,
    pitch: number,
    x: number,
    z: number,
    vertical: number,
    boost: boolean,
    aspect: number,
  ) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    const p = position,
      t = time.value;
    camera.getWorldDirection(heading);
    right.set(cos(yaw), 0, -sin(yaw));
    motion.copy(heading).multiplyScalar(-z).addScaledVector(right, x);
    motion.y += vertical;
    if (surface && vertical >= 0) motion.y = 0;
    const moving = motion.lengthSq() > 0.0001;
    const pace = avatar.drive(dt, moving, boost);
    motion.clampLength(0, 1).multiplyScalar((boost ? 10 : 3.9) * pace);
    velocity.lerp(motion, 1 - Math.exp(-dt * (moving ? 4.7 : 1.55)));
    if (!moving && velocity.lengthSq() < 0.0004) velocity.setScalar(0);
    const steps = max(1, Math.ceil((velocity.length() * dt) / 0.45));
    for (let i = 0; i < steps; i++) {
      const u = p.x + (velocity.x * dt) / steps,
        v = p.z + (velocity.z * dt) / steps;
      if (swimmable(u, p.z)) p.x = u;
      else velocity.x = 0;
      if (swimmable(p.x, v)) p.z = v;
      else velocity.z = 0;
    }
    const dx = p.x - anchor.x,
      dz = p.z - anchor.z,
      ca = cos(hull.rotation.y),
      sa = sin(hull.rotation.y);
    const underHull =
      Math.hypot((dx * ca - dz * sa) / 2.02, (dz * ca + dx * sa) / 6.04) < 1;
    const floor = bed(p.x, p.z) + 1.57;
    p.y = T.MathUtils.clamp(
      p.y + dt * velocity.y,
      floor,
      underHull ? -0.96 : -0.34,
    );
    if (surface && vertical < 0) {
      surface = false;
      p.y = -0.78;
    }
    if (vertical > 0 && p.y >= -0.35 && !underHull) surface = true;
    if (surface && underHull) surface = false;
    avatar.pose(t, dt, p, velocity, yaw, surface);
    camera.position
      .copy(p)
      .addScaledVector(heading, -3.06)
      .addScaledVector(right, 1.19);
    // Keep the lens below the surface. Retract the chase boom before a
    // bank crosses the sightline instead of lifting the camera into air.
    const end = camera.position.clone();
    end.y = min(-0.34, end.y + 0.48);
    camera.position.copy(p);
    const sample = new V();
    for (let i = 1; i <= 16; i++) {
      sample.lerpVectors(p, end, i / 16);
      const low = bed(sample.x, sample.z) + 1.48;
      if (low > -0.42 || clearance(sample.x, sample.z) < 0.8) break;
      sample.y = max(low, sample.y);
      camera.position.copy(sample);
    }
    camera.lookAt(
      p.clone().addScaledVector(heading, 1.36).addScaledVector(right, 0.42),
    );
    if (surface) return;
    if (avatar.root.parent !== scene) scene.add(avatar.root);
    exhale(t);
    stream(p.x, p.z);
    garden.visible = Math.hypot(p.x - 122, p.z + 1490) < 45;
    pods(p, t);
    lamp.intensity = 9 + min(18, -p.y);
    waterColor
      .setRGB(0.004, 0.127, 0.162)
      .multiplyScalar(0.56 + 0.44 * Math.exp(p.y * 0.079));
    sky.position.copy(camera.position);
    lamp.position.copy(camera.position).addScaledVector(right, 1.1);
    for (const [k, { fish, agents }] of swarms.entries()) {
      const a = 0.24 * t + k * 1.51,
        r = 7 + 3 * k;
      fish.count = 0;
      const cx = anchor.x + cos(a) * r,
        cz = anchor.z + sin(a) * r - 8;
      for (let ix = -1; ix <= 1; ix++)
        for (let iz = -1; iz <= 1; iz++) {
          const xx = cx + (Math.round((p.x - cx) / 54) + ix) * 54,
            zz = cz + (Math.round((p.z - cz) / 54) + iz) * 54;
          if (Math.hypot(xx - p.x, zz - p.z) > 61) continue;
          for (const agent of agents) {
            const fx = xx + agent.x + 0.61 * sin(t + agent.z),
              fz = zz + agent.z,
              base = bed(fx, fz);
            if (base > -3) continue;
            const fy = max(
              base + 1,
              -4 - k * 1.87 + agent.y + sin(t + agent.x) * 0.32,
            );
            temp.position.set(fx, fy, fz);
            const d = temp.position.distanceTo(p);
            if (d < 3) temp.position.sub(p).setLength(2.8).add(p);
            temp.rotation.set(0, -a - Math.PI / 2, 0.1 * sin(t + agent.x));
            temp.scale.setScalar(agent.size);
            temp.updateMatrix();
            fish.setMatrixAt(fish.count++, temp.matrix);
          }
        }
      fish.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    scene,
    camera,
    avatar,
    position,
    enter,
    move,
    get surface() {
      return surface;
    },
    dispose() {
      for (const m of [sand, sandN, reef, reefN]) m.dispose();
      const assets = new Set<T.Material | T.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          assets.add(o.geometry);
          assets.add(o.material);
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      assets.forEach((a) => a.dispose());
    },
  };
}
