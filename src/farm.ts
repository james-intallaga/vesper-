import { breeze, thin } from "./wind";
import { blade, grassMaterial } from "./blades";
import { T, V, group, batch, mesh, rng, time } from "./kit";

import { contact } from "./streets";
import { shore } from "./river";
import { herd } from "./cast";
// Every plant is one indexed mesh. Fold each blade around a raised midrib
// and progressively twist the older leaves toward the ground.
function maize(seed: number, far = false) {
  const random = rng(seed),
    veins: number[] = [],
    points: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const add = (v: T.Vector3, c: T.Color, k = 1, across = -1) => {
    veins.push(across);
    points.push(v.x, v.y, v.z);
    colors.push(c.r * k, c.g * k, c.b * k);
  };
  function strip(
    rows: number,
    cols: number,
    vertex: (u: number, v: number) => void,
  ) {
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const n = points.length / 3;
        vertex(i / rows, j / cols);
        if (i && j)
          indices.push(n - cols - 2, n - 1, n, n, n - cols - 1, n - cols - 2);
      }
  }
  const stalk = new T.Color(0x749335),
    gold = new T.Color(0xe5ac54);
  const pole = (
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    tip: number,
    c: T.Color,
  ) => {
    strip(1, 5, (u, v) =>
      add(
        a
          .clone()
          .lerp(b, u)
          .add(
            new V(Math.sin(v * 6.283), 0, Math.cos(v * 6.283)).multiplyScalar(
              r + (tip - r) * u,
            ),
          ),
        c,
        0.55 + 0.45 * u,
      ),
    );
  };
  pole(new V(), new V(0, 2.04, 0), 0.021, 0.006, stalk);
  for (let j = 0; j < 12; j++) {
    const angle = j * Math.PI + 0.46 * random() + j * 0.117;
    const forward = new V(Math.cos(angle), 0, Math.sin(angle)),
      across = new V(-forward.z, 0, forward.x);
    const len = 0.87 - 0.37 * Math.abs((j - 5) / 6) ** 1.8;
    const base = new V(0, 0.16 + 0.144 * j, 0);
    const tint = new T.Color(j < 2 ? 0xb69441 : j > 8 ? 0x94b638 : 0x55852c);
    const twist = (random() - 0.5) * 2;
    strip(far ? 4 : 9, far ? 2 : 4, (u, v) => {
      const w =
        (v - 0.5) *
        0.099 *
        (0.24 + 0.76 * Math.sin(Math.PI * u) ** 0.7) *
        (1 - u ** 8);
      const p = base
        .clone()
        .addScaledVector(forward, len * (0.2 * u + 0.69 * u * u));
      p.y +=
        len * (1.65 * u - (1.93 - j * 0.09) * u * u) +
        Math.abs(w) * 0.48 +
        w * (twist * u + 0.27 * Math.sin(u * 21));
      p.addScaledVector(across, w + 0.055 * Math.sin(u * 3.7) * twist * u);
      add(
        p,
        tint,
        (0.32 + 0.82 * u) *
          (v === 0.5 ? 1.53 : v === 0 || v === 1 ? 1.12 : 0.79),
        v,
      );
    });
    if (!far && (j === 5 || j === 7)) {
      const ear = base.clone().addScaledVector(forward, 0.041);
      strip(6, 8, (u, v) => {
        const r = 0.045 * (1 - u ** 4) * (0.44 + 0.56 * Math.sin(u * 3));
        const p = ear
          .clone()
          .addScaledVector(forward, u * 0.097)
          .add(
            new V(r * Math.sin(v * 6.283), u * 0.293, r * Math.cos(v * 6.283)),
          );
        add(p, u > 0.94 ? gold : stalk, 0.76 + u * 0.6);
      });
      for (let i = 0; i < 6; i++) {
        const top = ear.clone().addScaledVector(forward, 0.092);
        top.y += 0.27;
        pole(
          top,
          top
            .clone()
            .add(
              new V(
                random() * 0.048 - 0.024,
                0.045 + random() * 0.036,
                random() * 0.04 - 0.02,
              ),
            ),
          0.004,
          0.0006,
          gold,
        );
      }
    }
  }
  for (let i = 0; i < (far ? 3 : 11); i++) {
    const a = i * 2.4;
    pole(
      new V(0, 1.93 + i * 0.011, 0),
      new V(0.124 * Math.sin(a), 2.08 + random() * 0.16, 0.124 * Math.cos(a)),
      0.007,
      0.0016,
      gold,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("vein", new T.Float32BufferAttribute(veins, 1));
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export const pastureStart = new V(-23.6, 1.7, 5.4);
export function farmland(scene: T.Scene, floor: T.ShaderMaterial) {
  const root = group(scene),
    random = rng(15533);
  const shadowPass = fieldLight(scene, root, floor);
  const plantMat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.76,
  });
  plantMat.onBeforeCompile = (s) => {
    s.uniforms.windTime = time;
    s.fragmentShader =
      "varying float acrossLeaf;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float lineWidth=fwidth(acrossLeaf);
 if(acrossLeaf>=0.){
 float rib=1.-smoothstep(.006,.019+lineWidth,abs(acrossLeaf-.5));
 float striation=sin(acrossLeaf*169.)*.095+sin(acrossLeaf*302.)*.056;
 diffuseColor.rgb*=1.+.23*rib+striation*(1.-smoothstep(.007,.065,lineWidth));
 }`,
      );
    s.vertexShader =
      breeze +
      "attribute float vein;varying float acrossLeaf;uniform float windTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 acrossLeaf=vein;
 vec3 anchor=instanceMatrix[3].xyz;
 float wind=breeze(anchor.xz,windTime)+.34*sin(windTime*3.8+anchor.z*2.);
 transformed.xz+=vec2(instanceMatrix[0].x,instanceMatrix[2].x)*.023*wind*position.y*position.y;
 transformed.y+=.026*wind*length(position.xz);`,
      );
  };
  const crops: {
    crop: T.InstancedMesh;
    near: T.BufferGeometry;
    far: T.BufferGeometry;
  }[] = [];
  for (let k = 0; k < 4; k++) {
    const crop = batch(root, maize(k + 395), plantMat, 320, (o, i) => {
      const row = i % 16,
        along = Math.floor(i / 16) * 4 + ((k + row) % 4);
      o.position.set(
        -31.5 - row * 0.78 + random() * 0.079,
        0,
        7 - along * 0.328 + random() * 0.126,
      );
      o.rotation.set(0.04 * random(), random() * 6, 0.095 * (random() - 0.5));
      o.scale.setScalar(0.79 + random() * 0.31);
    });
    crops.push({ crop, near: crop.geometry, far: maize(k + 395, true) });
    for (let i = 0; i < crop.count; i++)
      crop.setColorAt(
        i,
        new T.Color().setRGB(
          0.75 + random() * 0.46,
          0.76 + random() * 0.32,
          0.65 + random() * 0.48,
        ),
      );
  }
  const turf = blade(),
    meadowMat = shadowPass.grass();
  const pastureGrass = batch(root, turf, meadowMat, 186000, (o) => {
    let x, z;
    do {
      x = -9 - random() * 23;
      z = 11 - random() * 35;
    } while (shore(x, z) < 0.24);
    o.position.set(x, 0, z);
    o.scale.set(1, 0.074 + random() ** 2 * 0.19, 1);
    o.rotation.y = random() * 6.28;
  });
  thin(pastureGrass, 6, 62);
  const animals: T.Mesh[] = [];
  const shade = contact();
  for (const [id, x, z, yaw] of locations) {
    const sample = herd?.children[id] as
      | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      | undefined;
    if (!sample) continue;
    const m = sample.clone(),
      scale = 0.93 + 0.12 * random();
    m.position.set(x, 0.009, z);
    m.rotation.y = yaw;
    m.scale.setScalar(scale);
    const mat = (m.material = sample.material.clone());
    mat.color.setRGB(
      0.87 + random() * 0.13,
      0.86 + random() * 0.14,
      0.83 + random() * 0.17,
    );
    mat.roughness = 0.88;
    mat.metalness = 0;
    m.layers.enable(6);
    if (id >= 3) {
      mat.color.multiplyScalar(0.75);
      mat.customProgramCacheKey = () => "fleece";
      mat.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
        s.vertexShader =
          "varying vec3 wool;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n wool=position;",
          );
        s.fragmentShader =
          "varying vec3 wool;\n" +
          s.fragmentShader.replace(
            "#include <color_fragment>",
            `#include <color_fragment>
 vec3 fleeceUV=wool*vec3(41.,39.,45.);
 float coverage=smoothstep(.23,.53,wool.y)*(1.-smoothstep(.16,.34,wool.z));
 fleeceUV+=.57*sin(fleeceUV.yzx*1.37+cos(fleeceUV.zxy*2.79));
 float lock=sin(fleeceUV.x*4.2+sin(fleeceUV.y*6.))*cos(fleeceUV.y*5.8+sin(fleeceUV.z*4.))*cos(fleeceUV.z*5.);
 diffuseColor.rgb*=1.+coverage*(.33*lock-.075);`,
          );
      };
    }
    root.add(m);
    animals.push(m);
    const size = [2.85, 2.54, 1.53, 1.67, 1.59, 1.03][id] * scale;
    const shadow = mesh(
      root,
      new T.PlaneGeometry(size * 0.55, size),
      shade,
      x,
      0.019,
      z,
    );
    shadow.rotation.set(-Math.PI / 2, yaw, 0, "YXZ");
  }
  return {
    dispose() {
      shadowPass.dispose();
      for (const c of crops) {
        if (c.near !== c.crop.geometry) c.near.dispose();
        else c.far.dispose();
      }
    },
    update(
      p: T.Vector3,
      t: number,
      show: boolean,
      renderer: T.WebGLRenderer,
      visitor?: T.Vector3,
    ) {
      root.visible = show && p.distanceToSquared(pastureStart) < 220 ** 2;
      if (!root.visible) {
        shadowPass.draw(renderer, t);
        return;
      }
      for (const c of crops)
        c.crop.geometry =
          Math.hypot(p.x + 37, p.y, p.z + 6) > 35 ? c.far : c.near;
      for (const [i, m] of animals.entries()) {
        const u = i * 4.56 + t * (0.43 + (i % 4) * 0.06);
        const w = m.morphTargetInfluences!;
        w[0] =
          (0.974 + 0.024 * Math.sin(t * 3.7 + i)) *
          T.MathUtils.smoothstep(Math.sin(u), -0.48, 0.34);
        w[1] =
          Math.sin(0.74 * u + 0.61 * Math.sin(u * 1.38)) * (0.98 - 0.56 * w[0]);
        const seed = i * 2.19;
        const listen = visitor
          ? 1 -
            T.MathUtils.smoothstep(
              m.position.distanceTo(visitor),
              1.95,
              4.3 + 0.42 * Math.sin(seed),
            )
          : 0;
        if (visitor && listen > 0) {
          const dx = visitor.x - m.position.x,
            dz = visitor.z - m.position.z;
          const yaw = Math.atan2(dx, dz) - m.rotation.y;
          w[0] *= 1 - listen;
          w[1] = T.MathUtils.lerp(w[1], Math.tanh(3 * Math.sin(yaw)), listen);
        }
        w[2] = 0.5 + 0.49 * Math.sin(t * (2.25 + 0.26 * Math.sin(seed)) + seed);
        const flick = (phase: number) =>
          Math.pow(Math.max(0, Math.cos(phase)), 54);
        w[3] = flick(t * 1.82 + seed + 0.38 * Math.sin(u));
        w[4] = flick(t * 1.29 + seed * 1.77);
        const chewing =
          0.5 + 0.5 * Math.sin(t * 6.9 + seed + 0.6 * Math.sin(u));
        w[5] =
          chewing * (0.62 + 0.38 * Math.cos(u * 0.78)) * (1 - listen * 0.75);
      }
      shadowPass.draw(renderer, t);
    },
  };
}
// A small directional silhouette pass projects the same animated bodies
// onto both the soil and individual blades of grass.
function fieldLight(scene: T.Scene, root: T.Group, floor: T.ShaderMaterial) {
  const target = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false });
  const cam = new T.OrthographicCamera(-15, 15, 15, -15, 0.1, 100);
  cam.position.set(-58, 20, 5);
  cam.lookAt(-23, 0, -5);
  cam.layers.set(6);
  cam.updateMatrixWorld();
  const matrix = new T.Matrix4().multiplyMatrices(
    cam.projectionMatrix,
    cam.matrixWorldInverse,
  );
  const ink = new T.MeshBasicMaterial({
    color: 0xffffff,
    side: T.DoubleSide,
    depthTest: false,
    fog: false,
  });
  const uniforms = {
    pastureMap: { value: target.texture },
    pastureView: { value: matrix },
    pastureEnabled: { value: false },
  };
  const shader = `uniform sampler2D pastureMap;
 uniform mat4 pastureView;
 uniform bool pastureEnabled;
 float underHerd(vec3 p){
 if(!pastureEnabled || p.x < -44. || p.x > -9. || abs(p.z+5.)>17.)return 0.;
 vec2 st=(pastureView*vec4(p,1.)).xy*.5+.5;
 vec2 v=vec2(.0011,.0005);
 return .25*(texture2D(pastureMap,st+v).r+texture2D(pastureMap,st-v).r+texture2D(pastureMap,st+vec2(-v.y,v.x)).r+texture2D(pastureMap,st+vec2(v.y,-v.x)).r);
 }`;
  Object.assign(floor.uniforms, uniforms);
  floor.fragmentShader =
    shader +
    floor.fragmentShader.replace(
      "float farSide=",
      "c*=1.-.33*underHerd(v); float farSide=",
    );
  let last = -10;
  return {
    dispose() {
      target.dispose();
      ink.dispose();
    },
    draw(renderer: T.WebGLRenderer, t: number) {
      uniforms.pastureEnabled.value = root.visible;
      if (!root.visible || Math.abs(t - last) < 0.083) return;
      last = t;
      const bg = scene.background,
        material = scene.overrideMaterial,
        old = renderer.getRenderTarget();
      scene.background = new T.Color(0);
      scene.overrideMaterial = ink;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(old);
      scene.overrideMaterial = material;
      scene.background = bg;
    },
    grass: () => grassMaterial(shader, uniforms),
  };
}

const locations = [
  [0, -22.7, -1.7, -1.15],
  [1, -27.4, -4.8, 0.84],
  [2, -25.7, -3.1, 0.3],
  [0, -18, -9.7, 0.52],
  [1, -24, -14, -0.38],
  [0, -28, -11, 1.95],
  [2, -26, -10, 1.65],
  [3, -19.7, 1.3, -0.71],
  [4, -18.3, -0.6, -1.33],
  [5, -19.1, 0.41, -1.45],
  [3, -16.2, -3.6, 2.3],
  [4, -16.3, 3.7, 1.19],
  [3, -14.2, 2.65, 0.23],
  [5, -15.3, 3, 0.97],
  [3, -27.8, 2.2, 0.69],
  [4, -29.1, 0.8, 0.1],
  [5, -28.4, 1.31, -0.67],
  [3, -21, -7.7, 1.1],
  [4, -23.3, -7.9, -1.59],
];

export function livestockAt(p: T.Vector3) {
  if (p.y > 2.2 || p.x > -11 || p.x < -32 || p.z > 6 || p.z < -17) return false;
  return locations.some(([id, x, z, yaw]) => {
    const dz = (p.x - x) * Math.sin(yaw) + (p.z - z) * Math.cos(yaw);
    const dx = (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw);
    const r = [0.61, 0.58, 0.44, 0.43, 0.44, 0.34][id];
    return dx * dx + (dz * 0.57) ** 2 < r * r;
  });
}
