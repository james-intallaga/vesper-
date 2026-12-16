import { swimmerModel } from "./marineLife";
import { T, V, mesh, group, ball, lit, time, noise } from "./kit";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { channelEdge } from "./river";
import { clearance } from "./gates";

type Animal = "blue" | "orca" | "dolphin";
// Stations (distance from rostrum, half breadth, half height, centre).
// Dimensions are fractions of total length, with horizontal tail flukes.
const profiles = {
  blue: [
    [0, 0, 0, -0.008],
    [0.006, 0.026, 0.012, -0.008],
    [0.026, 0.046, 0.022, -0.007],
    [0.074, 0.06, 0.036, -0.005],
    [0.134, 0.066, 0.055, -0.003],
    [0.192, 0.071, 0.071, -0.002],
    [0.25, 0.075, 0.078, -0.004],
    [0.32, 0.076, 0.079, -0.005],
    [0.43, 0.071, 0.07, -0.003],
    [0.58, 0.055, 0.054, 0.001],
    [0.715, 0.032, 0.035, 0.003],
    [0.83, 0.016, 0.022, 0.003],
    [0.928, 0.009, 0.013, 0],
    [0.973, 0, 0, 0],
  ],
  orca: [
    [0, 0, 0, 0],
    [0.018, 0.037, 0.042, 0],
    [0.06, 0.067, 0.074, 0.005],
    [0.15, 0.094, 0.101, 0.008],
    [0.29, 0.108, 0.115, 0.003],
    [0.4, 0.103, 0.114, 0],
    [0.55, 0.081, 0.096, 0],
    [0.68, 0.049, 0.073, 0],
    [0.81, 0.026, 0.047, 0],
    [0.93, 0.013, 0.023, 0],
    [0.985, 0.003, 0.004, 0],
  ],
  dolphin: [
    [0, 0.002, 0.005, -0.018],
    [0.018, 0.017, 0.014, -0.022],
    [0.084, 0.025, 0.02, -0.019],
    [0.105, 0.048, 0.048, 0],
    [0.146, 0.066, 0.071, 0.008],
    [0.24, 0.083, 0.092, 0.004],
    [0.37, 0.087, 0.097, 0.002],
    [0.53, 0.066, 0.081, 0],
    [0.68, 0.045, 0.054, 0],
    [0.82, 0.019, 0.035, 0],
    [0.927, 0.013, 0.019, 0],
    [0.984, 0, 0, 0],
  ],
};
function cetacean(kind: Animal) {
  const orca = kind === "orca",
    blue = kind === "blue";
  const stations = profiles[kind],
    curve = new T.CatmullRomCurve3(stations.map(([x, w, h]) => new V(x, w, h)));
  const parts: T.BufferGeometry[] = [];
  function skin(fn: (u: number, t: number) => number[], n: number, m: number) {
    const g = new T.PlaneGeometry(1, 1, n, m);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = fn(p.getX(i) + 0.5, Math.PI * 2 * (p.getY(i) + 0.5));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  skin(
    (u, t) => {
      const { x, y: w, z: h } = curve.getPoint(u);
      const k = u * (stations.length - 1),
        i = Math.min(stations.length - 2, Math.floor(k));
      const offset = T.MathUtils.lerp(
        stations[i][3],
        stations[i + 1][3],
        k - i,
      );
      const y = offset + h * Math.cos(t);
      if (!blue) return [0.5 - x, y, w * Math.sin(t)];
      // Swept mouth line and projecting lower jaw.
      const gap =
        y +
        0.009 -
        0.017 * T.MathUtils.smoothstep(x, 0.052, 0.162) +
        0.022 * T.MathUtils.smoothstep(x, 0.162, 0.219);
      const jaw = 1 - T.MathUtils.smoothstep(x, 0.184, 0.224);
      const lip =
        jaw *
        (0.065 * Math.tanh(-gap * 450) -
          0.095 * Math.exp(-((gap / 0.0024) ** 2)));
      const ridge =
        0.004 *
        Math.exp(-((Math.sin(t) * 9) ** 2)) *
        Math.max(0, Math.cos(t)) *
        Math.sin(Math.PI * Math.min(1, x / 0.175));
      return [0.5 - x, y + ridge, w * Math.sin(t) * (1 + lip)];
    },
    blue ? 210 : 104,
    blue ? 136 : 56,
  );
  for (const s of [-1, 1]) {
    // Tapered flukes swept back from the caudal peduncle.
    skin(
      (u, t) => {
        const chord =
          (blue ? 0.055 : 0.062) * Math.pow(Math.max(0, 1 - u * u), 0.74);
        return [
          -0.931 +
            0.5 -
            0.072 * u * u +
            0.015 * Math.sin(Math.PI * u) +
            chord * Math.cos(t),
          0.013 * (1 - u) * Math.sin(t) + 0.014 * u * u,
          s * u * (blue ? 0.142 : 0.175),
        ];
      },
      26,
      16,
    );
    skin(
      (u, t) => {
        const f = Math.sin(Math.PI * (0.1 + u * 0.9)) ** 0.62;
        const w = (orca ? 0.077 : 0.036) * f;
        return [
          (blue ? 0.24 : 0.285) - u * (blue ? 0.165 : 0.117) + w * Math.cos(t),
          -0.038 - u * (orca ? 0.138 : 0.049) + 0.009 * f * Math.sin(t),
          s *
            ((blue ? 0.052 : 0.069) +
              u * (orca ? 0.116 : 0.119) -
              0.032 * u * u),
        ];
      },
      26,
      16,
    );
  }
  skin(
    (u, t) => {
      const w = (blue ? 0.033 : 0.086) * (1 - u) ** 1.3;
      return [
        (blue ? -0.235 : 0.082) - u * (orca ? 0.062 : 0.057) + w * Math.cos(t),
        (blue ? 0.029 : orca ? 0.096 : 0.065) +
          u * (blue ? 0.032 : orca ? 0.209 : 0.115),
        0.022 * (1 - u) * Math.sin(t),
      ];
    },
    25,
    18,
  );
  const geometry = mergeGeometries(parts);
  const material = lit(0xffffff, 0.13, 0.32);
  material.side = T.DoubleSide;
  material.customProgramCacheKey = () => kind;
  material.onBeforeCompile = (s) => {
    s.uniforms.t = time;
    s.vertexShader =
      "varying vec3 animal;uniform float t;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 animal=position;
 float stroke=t*${blue ? "0.84" : orca ? "2.37" : "3.64"};
 float tail=smoothstep(-.06,.55,-position.x);
 transformed.y+=tail*.059*sin(stroke+position.x*5.);
 transformed.z+=tail*.019*sin(stroke*.61+position.x*3.);
 transformed.y+=position.z*.14*sin(stroke)*smoothstep(.09,.22,position.x);
 `,
      );
    s.fragmentShader =
      "varying vec3 animal;uniform float t;\n" +
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 vec3 P=animal;
 float u=.5-P.x;
 vec2 st=P.xy+P.z*vec2(.14,.86);
 float spots=fb(st*62.+fb(st*13.)*2.);
 float tone=smoothstep(-.064,.043,P.y);
 vec3 skinColor;
 ${
   orca
     ? `
 float mask=1.-smoothstep(.93,1.04,length(vec2((u-.149)*21.,(P.y-.041+.23*(u-.149))*47.)));
 float bib=1.-smoothstep(-.003,.003,P.y+.028+.043*sin(clamp(u*4.8,0.,3.14159))+.034*smoothstep(.57,.78,u));
 float blaze=1.-smoothstep(.89,1.,length(vec2((u-.62)*9.,(P.y+.048-.29*(u-.62))*43.)));
 float saddle=smoothstep(.49,.545,u)*(1.-smoothstep(.56,.69,u)) * smoothstep(.014,.076,P.y);
 skinColor=mix(vec3(.006,.013,.021)+.11*saddle,vec3(.87,.93,.94),max(mask,max(blaze,bib)));
 `
     : blue
       ? `
 float fold=atan(abs(P.z),-P.y-.004);
 float pleats=smoothstep(.018,.08,u)*(1.-smoothstep(.32,.46,u))*(1.-smoothstep(1.18,1.59,fold));
 float rib=pow(.5+.5*cos(fold*56.+sin(10.*u)*1.1),4.);
 float flecks=fb(st*153.+fb(st*39.)*1.7);
 float belly=1.-smoothstep(-.063,.015,P.y);
 skinColor=mix(vec3(.052,.092,.128),vec3(.31,.392,.41),belly);
 skinColor*=.87+.32*spots+.36*smoothstep(.50,.66,flecks);
 skinColor*=1.+pleats*(.043-.24*rib);
 float gap=P.y+.009-.017*smoothstep(.052,.162,u)+.022*smoothstep(.162,.219,u);
 float lip=1.-smoothstep(.178,.215,u);
 skinColor*=1.+lip*.33*exp(-pow(abs(gap+.004)*360.,2.));
 skinColor*=1.-lip*.96*(1.-smoothstep(.0012,.0028,abs(gap)));
 `
       : `
 skinColor=mix(vec3(.62,.72,.74),vec3(.054,.138,.19),smoothstep(-.057,.041,P.y+.016*sin(10.*u)));
 `
 }
 float mouth=(1.-smoothstep(.0009,.0023,abs(P.y+${blue ? ".009" : ".026"}-.26*pow(abs(u-.1),2.))))*(1.-smoothstep(.09,${blue ? ".215" : ".139"},u));
 diffuseColor.rgb=skinColor*(1.-${blue ? "0." : ".82"}*mouth)*(.88+.2*spots);
 diffuseColor.rgb+=vec3(.04,.11,.12)*pow(max(0.,1.-abs(sin(st.x*56.+t)+cos(st.y*82.-t*.43)+.36*spots)),7.)*tone;
 `,
      );
  };
  const root = new T.Group();
  mesh(root, geometry, material);
  for (const side of [-1, 1]) {
    const x = blue ? 0.309 : orca ? 0.393 : 0.355,
      z = blue ? 0.0704 : orca ? 0.083 : 0.066;
    ball(
      root,
      lit(0x040a0c, 0.32, 0.12),
      x,
      blue ? 0.009 : 0.001,
      side * z,
      blue ? 0.004 : 0.009,
      blue ? 0.003 : 0.006,
      blue ? 0.003 : 0.006,
    );
  }
  return root;
}

export function marine(scene: T.Scene, bed: (x: number, z: number) => number) {
  const list: [
    Animal | "humpback",
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    ["blue", 118, -1526, 31, 9.4, 22, 0.091],
    ["orca", 177, -2963, 7.7, 5.9, 14, 0.204],
    ["orca", -1444, -6440, 7.1, 5.2, 11, 0.24],
    ["blue", -1250, -9010, 27, 10, 29, 0.082],
    ["orca", 145, -1215, 7.75, 6, 19, 0.24],
    ["orca", 118, -1546, 7, 7, 13, 0.18],
    ["humpback", 118, -1576, 13, 6.1, 13, 0.107],
    ["humpback", -1463, -6490, 14, 7.4, 21, 0.117],
  ];
  const animals = list.map(([type, x, z, size, h, r, rate], i) => {
    const o = type === "blue" ? cetacean(type) : swimmerModel(type, i);
    o.scale.setScalar(size);
    scene.add(o);
    return { o, x, z, h, r, rate, i, size };
  });
  const dolphins = Array.from({ length: 6 }, (_, i) => {
    const o = swimmerModel("dolphin", i);
    o.scale.setScalar(i === 4 ? 1.85 : 2.67 + i * 0.058);
    scene.add(o);
    return o;
  });
  // The slower residents follow separate loops along the reef edge.
  const residents = (
    [
      ["turtle", 1.22, 123, -1497, 3.7, 0.164, 0, -3.36],
      ["turtle", 0.93, 117, -1501, 4.8, 0.148, 2.7, -2.63],
      ["manatee", 3.26, 116, -1499, 4.15, 0.151, 0.34, -4.22],
      ["manatee", 2.07, 116, -1502, 3.75, 0.15, 0.12, -4.86],
      ["turtle", 1.34, 127, -1519, 5.2, 0.182, 1.5, -5.8],
    ] as const
  ).map(([kind, size, x, z, r, rate, phase, y], i) => {
    const o = swimmerModel(kind, i);
    o.scale.setScalar(size);
    scene.add(o);
    return { o, x, z, r, rate, phase, y, size };
  });
  return (p: T.Vector3, t: number) => {
    for (const { o, x, z, r, rate, phase, y, size } of residents) {
      const a = t * rate + phase;
      const cx = x + r * Math.sin(a),
        cz = z + r * 0.68 * Math.cos(a);
      const u = cx + Math.round((p.x - cx) / 82) * 82,
        v = cz + Math.round((p.z - cz) / 82) * 82;
      const lower = bed(u, v) + 1.65 + size * 0.16;
      o.visible =
        lower < -1.18 && clearance(u, v) > size && channelEdge(u, v) < -7;
      if (!o.visible) continue;
      const d = Math.hypot(u - p.x, v - p.z);
      const lift = 1 - T.MathUtils.smoothstep(d, 0.66, 3.3);
      o.position.set(
        u,
        Math.min(
          -1.02,
          Math.max(lower, y + 0.52 * Math.sin(2 * a) + lift * 0.94),
        ),
        v,
      );
      o.rotation.set(
        0.096 * Math.sin(a),
        Math.atan2(0.68 * Math.sin(a), Math.cos(a)),
        0.14 * Math.cos(2 * a) + 0.025 * Math.sin(t * 1.7 + phase),
        "YXZ",
      );
    }
    for (const { o, x, z, h, r, rate, i, size } of animals) {
      o.visible = Math.hypot(x - p.x, z - p.z) < 110;
      if (!o.visible) continue;
      const a = rate * t + i * 1.23;
      const xx = x + r * Math.sin(a),
        zz = z + 10 * Math.cos(a);
      const elevation = Math.max(
        bed(xx, zz) + size * 0.156 + 1,
        -h + 1.37 * Math.sin(a * 1.86),
      );
      o.position.set(xx, Math.min(-size * 0.155, elevation), zz);
      o.rotation.set(
        0,
        Math.atan2(10 * Math.sin(a), r * Math.cos(a)),
        0.093 * Math.cos(a * 1.86),
        "YXZ",
      );
    }
    // Reuse one local pod on a deterministic circuit in each stretch.
    const centerX = 118 + 14 * Math.sin(t * 0.318),
      centerZ = -1510 + 7 * Math.cos(t * 0.318);
    const x = 118 + Math.round((p.x - centerX) / 96) * 96,
      z = -1490 + Math.round((p.z - centerZ) / 96) * 96;
    for (const [i, o] of dolphins.entries()) {
      const a = t * 0.318 + i * 0.23 - 0.61;
      const u = x + 14 * Math.sin(a),
        v = z - 17 + 7 * Math.cos(a) - i * 1.42;
      o.visible =
        channelEdge(u, v) < -14 &&
        clearance(u, v) > 3 &&
        Math.hypot(u - p.x, v - p.z) < 55;
      const gap = Math.hypot(u - p.x, v - p.z);
      const avoid = 1 - T.MathUtils.smoothstep(gap, 1.5, 6);
      o.position.set(
        u + avoid * 3.9,
        -3.3 + avoid * 0.9 + 0.94 * Math.sin(t * 1.26 + i * 2) - i * 0.38,
        v,
      );
      o.rotation.set(
        0,
        Math.atan2(7 * Math.sin(a), 14 * Math.cos(a)),
        0.23 * Math.cos(t * 1.26 + i * 2),
        "YXZ",
      );
    }
  };
}
