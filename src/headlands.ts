import { T, V, rng, batch, mesh, group, lit, noise, time } from "./kit";
import { attach } from "./habitat";
import { gates } from "./gates";
import { herd } from "./cast";
import { contact } from "./streets";

export function rockGates(scene: T.Scene) {
  const rand = rng(472);
  const rock = lit(0xa67754, 0.035, 0.87);
  const stone = new T.TextureLoader().load(
    "/coast/coast_land_rocks_01_Diffuse.jpg",
  );
  stone.colorSpace = T.SRGBColorSpace;
  stone.wrapS = stone.wrapT = T.RepeatWrapping;
  rock.map = stone;
  rock.side = T.DoubleSide;
  rock.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 stoneP;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 #ifdef USE_INSTANCING
 stoneP=(instanceMatrix*vec4(transformed,1.)).xyz;
 #else
 stoneP=transformed;
 #endif
 #include <project_vertex>`,
      );
    s.fragmentShader =
      "varying vec3 stoneP;\n" +
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
 vec3 p=stoneP;
 vec2 slab=vec2(.73*p.x+.55*p.z,p.y+.15*p.z);
 float bed=slab.y+.12*slab.x+.62*n(slab*.24)+.12*n(slab*1.8);
 float face=sin(bed*3.1+.68*sin(bed*2.))*.5+.5;
 vec3 grain=texture2D(map,slab*.09).rgb;
 vec3 sandstoneTint=mix(vec3(.24,.118,.058),vec3(.68,.43,.246),.31+.23*face+.36*n(slab*.45));
 diffuseColor.rgb=sandstoneTint*(.42+2.65*grain)*(.69+.31*smoothstep(.06,.19,face));
 diffuseColor.rgb*=.31+.69*smoothstep(.24,3.6,p.y+n(slab*.57));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.148,.051),smoothstep(.52,.81,n(slab*.32))*smoothstep(11.,24.,p.y));
 `,
      );
  };
  for (const [j, a] of gates.entries()) {
    const g = group(scene, a.x, 0, a.z);
    g.rotation.y = a.a;
    attach(g);
    const geo = new T.PlaneGeometry(1, 1, 240, 88),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        theta = (p.getY(i) + 0.5) * Math.PI * 2;
      const t = u * Math.PI,
        x = Math.cos(t),
        y = Math.sin(t);
      const rough =
        Math.sin(21 * t + j + 4 * theta) * 0.56 +
        Math.cos(9 * theta - 7 * t) * 0.39 +
        0.24 * Math.sin(31 * theta + 23 * t);
      const w =
        a.r *
        (0.165 +
          0.18 * x * x +
          0.032 * Math.sin(t * 9 + j) +
          0.028 * rough +
          0.014 * Math.sin(t * 38 + theta * 3));
      const bulge =
        w *
        Math.sign(Math.cos(theta)) *
        Math.pow(Math.abs(Math.cos(theta)), 0.68);
      const height =
        (a.h + 6) * y - 6 + bulge * y + 2.2 * Math.sin(6 * t + j) + rough;
      const ledge =
        0.48 * Math.sin(height * 1.2 + x * 7) +
        1.26 * Math.sin(0.35 * height + theta + x * 4) +
        0.33 * Math.cos(height * 2.7);
      p.setXYZ(
        i,
        (a.r + bulge + ledge) * x + 1.38 * Math.sin(t * 8),
        height,
        (w * 1.22 + ledge) * Math.sin(theta) + 3.2 * Math.sin(4 * t),
      );
    }
    geo.computeVertexNormals();
    mesh(g, geo, rock);
    batch(g, new T.DodecahedronGeometry(1, 0), rock, 148, (o, i) => {
      const sign = i % 2 ? 1 : -1,
        t = rand() * 6.28,
        r = a.r * (0.16 + rand() * 0.22);
      o.position.set(
        a.r * sign + r * Math.sin(t),
        rand() * 2 - 1,
        r * Math.cos(t),
      );
      const w = 1.1 + rand() ** 2 * a.r * 0.095;
      o.scale.set(w, w * (0.4 + rand() * 0.9), w * 0.85);
      o.rotation.set(rand() * 0.54, t, rand() * 0.42);
    });
    const moss = lit(0x506537, 0.03, 0.92);
    batch(g, new T.IcosahedronGeometry(1, 1), moss, 210, (o, i) => {
      const t = 0.83 + rand() * 1.57,
        x = Math.cos(t),
        y = Math.sin(t),
        w = a.r * (0.165 + 0.18 * x * x + 0.032 * Math.sin(t * 9 + j));
      const size = 0.36 + rand() * 1.76;
      o.position.set(
        (a.r + w) * x + 1.38 * Math.sin(t * 8),
        (a.h + 6 + w) * y - 6 + 2.2 * Math.sin(6 * t + j) - 0.18,
        3.2 * Math.sin(4 * t) + (rand() - 0.5) * w * 0.86,
      );
      o.scale.set(size, size * 0.79, size * 0.83);
    });
  }
}

export function grazers(
  scene: T.Scene,
  ground: (x: number, z: number) => number,
) {
  const locations = [
    [0, -42],
    [18, 105],
    [210, -2295],
    [580, -3495],
    [-860, -5355],
    [-690, -8235],
    [423, -1671],
  ];
  const shade = contact();
  const animals = Array.from({ length: 9 }, (_, i) => {
    const id = [0, 3, 1, 4, 5, 2, 4, 3, 5][i];
    const sample = herd?.children[id] as
      | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      | undefined;
    if (!sample) return;
    const root = group(scene);
    const m = sample.clone();
    m.material = m.material.clone();
    root.add(m);
    const w = id < 3 ? 2.7 : 1.46;
    mesh(
      root,
      new T.PlaneGeometry(w * 0.62, w),
      shade,
      0,
      0.045,
      0,
    ).rotation.x = -Math.PI / 2;
    // Remove the layout offsets in Herd.blend before steering the animal.
    m.position.set(0, 0, 0);
    const stature = [1.74, 1.55, 1.01, 1.04, 1.02, 0.63][id];
    const feet = [
      [-0.79, 0.318],
      [-0.664, 0.289],
      [-0.366, 0.108],
      [-0.346, 0.183],
      [-0.393, 0.187],
      [-0.203, 0.068],
    ][id];
    const offsets = Array.from({ length: 4 }, () => new T.Vector4());
    m.material.customProgramCacheKey = () => "planted-walk";
    m.material.onBeforeCompile = (s) => {
      s.uniforms.footDelta = { value: offsets };
      s.uniforms.stature = { value: stature };
      s.vertexShader =
        "uniform vec4 footDelta[4]; uniform float stature;\n" +
        s.vertexShader.replace(
          "#include <morphtarget_vertex>",
          `#include <morphtarget_vertex>
 float y=position.y/stature;
 float leg=1.-smoothstep(.063,.406,y);
 int limb=(position.z>0.?2:0)+(position.x>0.?1:0);
 vec4 stepPose=footDelta[limb];
 float knee=sin(3.14159265*clamp((y-.05)/.32,0.,1.));
 transformed.xyz+=stepPose.xyz*leg;
 transformed.z+=stepPose.w*knee;`,
        );
    };
    return { root, m, offsets, stature, feet };
  });
  return (p: T.Vector3) => {
    let range = 260,
      site = locations[0];
    for (const l of locations) {
      const d = Math.hypot(l[0] - p.x, l[1] - p.z);
      if (d < range) {
        range = d;
        site = l;
      }
    }
    for (const [i, a] of animals.entries()) {
      if (!a) continue;
      a.root.visible = range < 260;
      if (!a.root.visible) continue;
      // Travel is measured in strides. A grazing pause advances neither
      // the path nor the legs. Stagger the four contacts by a quarter cycle.
      const duration = 8.3 + i * 0.33,
        period = duration + 7 + i * 0.41;
      const u = time.value + i * 5.43,
        block = Math.floor(u / period),
        local = u - block * period;
      const f = Math.min(1, local / duration);
      const cycles =
        7 * (block + f - Math.sin(2 * Math.PI * f) / (2 * Math.PI));
      const walking =
        T.MathUtils.smoothstep(local, 0, 1.55) *
        (1 - T.MathUtils.smoothstep(local, duration - 1.55, duration));
      const stride = a.stature * 0.35,
        radius = 1.73 + 0.09 * (i % 3),
        angle = i * 2.51 + (cycles * stride) / radius;
      const x = site[0] + ((i % 3) - 1) * 4.6 + radius * Math.cos(angle);
      const z =
        site[1] + (Math.floor(i / 3) - 1) * 5.4 + radius * Math.sin(angle);
      const h = (xx: number, zz: number) =>
        site[1] < -600 ? ground(xx, zz) : 0;
      const yaw = -angle;
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const bob = 0.006 * a.stature * walking * Math.cos(cycles * Math.PI * 4);
      a.root.position.set(x, h(x, z) + bob, z);
      a.root.rotation.set(
        -Math.atan((h(x + s, z + c) - h(x - s, z - c)) * 0.5),
        yaw,
        Math.atan((h(x + c, z - s) - h(x - c, z + s)) * 0.5),
        "YXZ",
      );
      attach(a.root);
      for (let k = 0; k < 4; k++) {
        const shift = [0, 0.5, 0.75, 0.25][k];
        const phase = (cycles + shift) % 1;
        // Extend stance into the final quarter at rest so all four feet land.
        const stance = 0.75 - 0.11 * walking;
        const swing = Math.max(0, (phase - stance) / (1 - stance));
        const rise = Math.sin(Math.PI * swing) ** 2;
        // The stance centre is fixed in world space. Rotate it back into
        // the animal's changing frame, including the inside/outside turn.
        const turn =
          ((0.32 - phase + T.MathUtils.smoothstep(swing, 0, 1)) * stride) /
          radius;
        const r = radius + (k % 2 ? 1 : -1) * 0.109 * a.stature,
          fore = a.feet[k >> 1];
        a.offsets[k].set(
          r * (Math.cos(turn) - 1) - fore * Math.sin(turn),
          rise * 0.057 * a.stature - bob,
          r * Math.sin(turn) + fore * (Math.cos(turn) - 1),
          (k < 2 ? -1 : 1) * rise * 0.052 * a.stature,
        );
      }
      const w = a.m.morphTargetInfluences!;
      w[0] = 1 - walking;
      w[1] = 0.36 * Math.sin(0.64 * u);
      w[2] = 0.5 + 0.49 * Math.sin(time.value * 2.1 + i);
      w[3] = Math.max(0, Math.sin(time.value + i)) ** 32;
      w[4] = Math.max(0, Math.cos(time.value * 2 + i)) ** 50;
      w[5] = 0.5 + 0.45 * Math.sin(time.value * 5 + i);
    }
  };
}
