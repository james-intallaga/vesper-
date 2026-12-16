import { climate } from "./climate";
import { pennine } from "./pennine";
import {
  valleyScale as S,
  surveyTrail as trailAt,
  bridlePath,
  shoulderHeight,
} from "./aurelia";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { T, V, mesh, batch, time, noise, rng, group } from "./kit";
import { curve, attach, bendInstances } from "./habitat";
import type { coastSurfaces } from "./littoral";

const { sin, cos, abs, hypot, max, min } = Math;
const smooth = T.MathUtils.smoothstep;
// Each fork is wide enough for the yacht. Both enter the same plunge pool.
function localFork(x: number, side: number) {
  const u = x + 330;
  return (
    680 +
    17 * sin(0.031 * u) +
    side * (0.28 * u + 13 * sin(0.042 * u) + 5 * sin(0.083 * u))
  );
}
// Curving precipice shared by collision, bathymetry and spray.
// Erosion along the escarpment cuts two deep amphitheatres.
export function brink(v: number) {
  return (
    12 +
    7 * sin(0.066 * v) +
    5 * cos(0.11 * v) +
    14 * sin(0.017 * v) -
    54 * Math.exp(-(((v + 182) / 55) ** 2)) -
    35 * Math.exp(-(((v + 406) / 38) ** 2))
  );
}
export const lipGL = (v: string) =>
  `(12.+7.*sin(.066*${v})+5.*cos(.11*${v})+14.*sin(.017*${v})-54.*exp(-pow(abs((${v}+182.)/55.),2.))-35.*exp(-pow(abs((${v}+406.)/38.),2.)))`;
// Sample the border ridge from north to south, with west to the right.
function alpineRelief(u: number, v: number) {
  const x = 288 - v * 0.305,
    y = 204.0 - (u + 367) * 0.305;
  const i = Math.floor(x),
    j = Math.floor(y),
    k = j * 512 + i;
  const a = x - i,
    b = y - j;
  return (
    (1 - b) *
      ((1 - a) * pennine.charCodeAt(k) + a * pennine.charCodeAt(k + 1)) +
    b *
      ((1 - a) * pennine.charCodeAt(k + 512) + a * pennine.charCodeAt(k + 513))
  );
}
function gorge(u: number, v: number) {
  const e = u - brink(v);
  return max(9 - e, e - 103 - 10 * cos(v * 0.082), abs(v + 238) - 292);
}
function localEdge(x: number, z: number) {
  if (x < -470 || x > 180 || z < 135 || z > 960) return 1e5;
  const d = min(abs(z - localFork(x, 1)), abs(z - localFork(x, -1)));
  return min(
    gorge(x + 370, z - 680),
    max(-330 - x, d - 15 - 2 * cos(x * 0.069) - 20 * smooth(x, 22, 111)),
  );
}
// Keep navigable water, terrain, the chart and the water shader in the same frame.
export function forkZ(x: number, side: number) {
  return S * localFork(x / S, side);
}
export function tributary(x: number, z: number) {
  return x < 230 ? S * localEdge(x / S, z / S) : 1e5;
}
// Sample the same diagonal as the nonuniform PlaneGeometry grid.
let heights: Float32Array | undefined;
export function summit(x: number, z: number) {
  x /= S;
  z /= S;
  if (!heights) return S * elevation(x, z);
  if (x < -1130 || x >= -70 || z < 120 || z >= 1360) return 0;
  const u =
    x < -506
      ? (x + 1130) / 3
      : x < -140.24
        ? 208 + (x + 506) / 0.72
        : 716 + ((x + 140.24) * 60) / 70.24;
  const v =
    z < 625
      ? (z - 120) / 2.5
      : z < 1137
        ? 202 + (z - 625) / 0.8
        : 842 + ((z - 1137) * 36) / 223;
  const i = Math.min(775, Math.floor(u)),
    j = Math.min(877, Math.floor(v));
  const k = j * 777 + i,
    a = u - i,
    b = v - j;
  const h = heights;
  return (
    S *
    (a + b <= 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + 777] * b
      : h[k + 778] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + 777] * (1 - a))
  );
}
export const streams = `
 if(broad && q.x<230.){
 vec2 local=q/${S.toFixed(1)};
 if(local.x> -470. && local.y>135. && local.y<960.){
 float run=local.x+330.;
 float offset=local.y-680.-17.*sin(.031*run);
 float split=.28*run+13.*sin(.042*run)+5.*sin(.083*run);
 float fork=abs(abs(offset)-abs(split))-15.-2.*cos(local.x*.069)-20.*smoothstep(22.,111.,local.x);
 float v=local.y-680.;
 float e=run+40.-${lipGL("v")};
 float gorge=max(max(9.-e,e-103.-10.*cos(v*.082)),abs(v+238.)-292.);
 edge=min(edge,${S.toFixed(1)}*min(gorge,max(-run,fork)));
 }}`;
const perlin = new ImprovedNoise();
function crags(x: number, z: number) {
  const warp = perlin.noise(x / 88, z / 88, 5.1) * 26;
  let ridge = 0;
  for (let scale = 104; scale > 2; scale *= 0.49) {
    const n = perlin.noise((x + warp) / scale, (z - warp * 0.48) / scale, 6.22);
    ridge += scale * ((1 - abs(n)) ** 3 - 0.52);
  }
  return ridge;
}
const rockIslands = [
  [-509, 13],
  [-478, 3],
  [-462, 5],
  [-395, 6],
  [-374, 19],
  [-349, 3],
  [-284, 7],
  [-241, 4],
  [-136, 24],
  [-105, 6],
  [-96, 2],
  [-33, 6],
  [4, 3],
  [39, 7],
];
function elevation(x: number, z: number) {
  const u = x + 370,
    v = z - 680;
  if (u < -760 || u > 300 || abs(v) > 560) return 0;
  const rim =
    smooth(u, -760, -520) *
    (1 - smooth(u, 125, 300)) *
    (1 - smooth(abs(v), 385, 535 + 22 * sin(0.037 * u) + 3 * sin(u * 0.16)));
  const distance = localEdge(x, z);
  const lookout = hypot(x + 426, z - 756);
  const ridge = (a: number, b: number, w: number, h: number) =>
    h * max(0, 1 - hypot(u - a, (v - b) * 0.84) / w) ** 1.65;
  const peaks =
    ridge(-216, 113, 420, 285) +
    ridge(-335, -140, 375, 236) +
    ridge(-133, -199, 230, 144) +
    ridge(-54, 228, 218, 128) +
    ridge(-462, 264, 268, 176) +
    ridge(-563, 102, 246, 169) +
    ridge(-558, -236, 250, 227) +
    ridge(-252, -365, 186, 118) +
    ridge(-306, 368, 216, 99);
  const stratum =
    sin(0.052 * v + 0.013 * u) +
    0.48 * cos(0.108 * v - 0.062 * u) +
    0.24 * sin(0.26 * v + 0.12 * u) +
    0.095 * cos(0.64 * u - 0.33 * v);
  const fold =
    abs(v) > 18 && abs(v) < 156 && abs(u) < 65
      ? smooth(abs(v), 18, 43) *
        (1 - smooth(abs(v), 110, 156)) *
        (4 * perlin.noise(v * 0.084, u * 0.065, 3) +
          1.4 * sin(v * 0.48 + u * 0.14))
      : 0;
  const cliff =
    (1 -
      smooth(
        u + fold - abs(v) * 0.25 + stratum * min(10, abs(v) * 0.28),
        -10,
        1,
      )) *
    (1 - smooth(abs(v), 95, 215));
  const shelf = cliff * (109 + stratum * 6 + min(1, abs(v) * 0.013) * 26);
  const h =
    max(peaks * (1 + 0.025 * stratum), shelf) +
    max(0, 13 + 6 * stratum + 9 * sin(v * 0.048 + u * 0.016)) *
      smooth(abs(v), 25, 100);
  const rough = crags(x, z);
  const bed = max(
    0,
    h +
      rough *
        0.28 *
        smooth(h, 12, 175) *
        smooth(abs(v) + max(0, -u - 35), 18, 74),
  );
  // A long southern shoulder carries the switchbacks out of the valley.
  const contours = shoulderHeight(x, z, bed);
  const flank =
    smooth(v, 62, 145) * (1 - smooth(v, 439, 525)) * smooth(u, -217, -114);
  const shoulder = max(0, contours + rough * 0.225 + 4.2 * stratum);
  const natural =
    rim *
    T.MathUtils.lerp(bed, shoulder, flank) *
    smooth(
      distance,
      0,
      3 + smooth(u, -5, 42) * 36 + smooth(abs(v), 24, 80) * 26,
    );
  // A broad shelf feeding a broken cataract. The stream accelerates
  // over the lip and falls into a sinuous slot below the high plain.
  const along = abs(v + 238);
  const e = u - brink(v);
  const sill =
    (1 - smooth(along, 287, 320)) *
    smooth(e, -120, -94) *
    (1 - smooth(e, 9, 10));
  // Resistant rock outcrops split the flow before the edge.
  let spur = 0;
  for (const [center, width] of rockIslands) {
    const section = (v - center + 0.045 * rough) / width;
    spur = max(spur, 1 - section * section - ((e + 3) / 47) ** 2);
  }
  // Differential erosion leaves fluted basalt benches below the brink.
  const crest =
    113.85 +
    spur * (7 + 0.12 * rough + 3.5 * stratum) +
    max(0, -e) * 0.13 +
    0.48 * stratum +
    13 * smooth(along, 284, 302);
  const cut = e - spur * 6;
  const bench = 1.15 * stratum + 0.024 * rough;
  const bank =
    crest *
      (1 -
        0.38 * smooth(cut, -0.7, 3.5) -
        0.26 * smooth(cut, 3.45, 6.1) -
        0.36 * smooth(cut, 6.08, 9)) +
    bench * smooth(cut, 0, 2) * (1 - smooth(cut, 7, 9));
  const belt =
    smooth(u, -755, -580) *
    (1 - smooth(u, -258, -104)) *
    (1 - smooth(abs(v), 378, 540));
  const ridges =
    belt > 0
      ? belt * (max(0, alpineRelief(u, v) - 29) * 1.85 + rough * 0.27)
      : 0;
  // Undulating alpine pastures below the cirque, clear of Larch Pass.
  const meadow =
    smooth(v, 94, 203) *
    (1 - smooth(v, 322, 509)) *
    smooth(u, -322, -203) *
    (1 - smooth(u, -157, -54));
  const pasture =
    151 + 19 * sin(v * 0.021) + 12 * cos(u * 0.027 + v * 0.014) + rough * 0.068;
  const massif = max(
    T.MathUtils.lerp(natural * (1 - 0.65 * belt), pasture, meadow),
    ridges * smooth(distance, 0, 55),
  );
  const ice =
    lookout < 65
      ? smooth(hypot(x + 423, z - 754), 1.6, 7) *
        (0.57 * perlin.noise(x * 0.32, z * 0.37, 9.3) +
          0.18 * sin(0.93 * x + 0.58 * z) +
          0.84 * perlin.noise(x * 0.13, z * 0.15, 2))
      : 0;
  const peak = T.MathUtils.lerp(
    223 + ice,
    T.MathUtils.lerp(
      max(
        massif,
        // The reservoir closes against a forested catchment upstream.
        (143 + rough * 0.31 + stratum * 4) *
          smooth(e, -270, -113) *
          (1 - smooth(e, -105, -71)) *
          (1 - smooth(along, 280, 318)),
        (145 + rough * 0.28) *
          smooth(along, 275, 298) *
          (1 - smooth(along, 300, 321)) *
          smooth(e, -180, -103) *
          (1 - smooth(e, 0, 9)),
      ),
      bank,
      sill,
    ),
    smooth(lookout, 7, 65),
  );
  const trail = trailAt(x, z);
  if (!trail) return peak;
  const road =
    trail.height + (0.045 / S) * (1 - smooth(trail.distance, 0, 2.7));
  return T.MathUtils.lerp(road, peak, smooth(trail.distance, 3.7, 22));
}
export function range(
  scene: T.Scene,
  scans: ReturnType<typeof coastSurfaces>,
  trees: number[][],
) {
  const random = rng(7322);
  const land = new T.PlaneGeometry(1060, 1120, 776, 878)
    .rotateX(-Math.PI / 2)
    .translate(-600, 0, 680);
  heights = new Float32Array(land.attributes.position.count);
  const p = land.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const col = i % 777,
      row = Math.floor(i / 777);
    const x =
      col < 208
        ? -1130 + col * 3
        : col < 716
          ? -506 + (col - 208) * 0.72
          : -140.24 + ((col - 716) * 70.24) / 60;
    const z =
      row < 202
        ? 120 + row * 2.5
        : row < 842
          ? 625 + (row - 202) * 0.8
          : 1137 + ((row - 842) * 223) / 36;
    const y = elevation(x, z);
    heights[i] = y;
    p.setXYZ(i, x, y, z);
    p.setY(i, y - 0.012 - 0.23 * (1 - smooth(y, 0, 0.32)));
    const c = 0.52 + random() * 0.32;
    colors.push(c, Math.min(16, trailAt(x, z)?.distance ?? 16), c);
  }
  // Bake grazing light and sky occlusion from the same surface used by the rider.
  for (let i = 0; i < p.count; i++) {
    if (heights[i] < 8) continue;
    const x = p.getX(i) * S,
      z = p.getZ(i) * S,
      h = heights[i] * S;
    let horizon = 0,
      basin = 0;
    for (const d of [12, 36, 96, 240, 490]) {
      const lit = summit(x + 0.58 * d, z - 0.82 * d);
      horizon = max(horizon, (lit - h) / d);
      basin = max(
        basin,
        (lit + summit(x - 0.58 * d, z + 0.82 * d) - 2 * h) / d,
      );
    }
    colors[3 * i + 2] =
      (1 - 0.6 * smooth(horizon, 0.42, 0.82)) *
      (1 - 0.48 * smooth(basin, 0.24, 1.65));
  }
  land.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  land.scale(S, S, S);
  curve(land);
  // Blend heath into exposed strata on steep slopes.
  const landShader = scans.land.onBeforeCompile.bind(scans.land);
  const mat = scans.land.clone();
  const [snowMap, snowNormal] = scans.powder();
  mat.customProgramCacheKey = () => "aurelia";
  mat.onBeforeCompile = (s, r) => {
    landShader(s, r);
    s.uniforms.snowMap = { value: snowMap };
    s.uniforms.snowNormal = { value: snowNormal };
    s.fragmentShader =
      "uniform sampler2D snowMap,snowNormal;\n" + s.fragmentShader;
    s.vertexShader =
      "varying float incline;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nincline=normal.y;",
      );
    s.fragmentShader =
      "varying float incline;\n" +
      s.fragmentShader
        .replace(
          "vec2 face=(q+vec2(.4,1.32)*h)*.215;",
          "vec2 face=vec2(q.y+.25*q.x,h+.17*q.x)*.12+.23*vec2(n(q*.018),n(q*.035));",
        )
        .replace(
          "float bank=",
          `vec3 blend=pow(abs(cross(dFdx(site),dFdy(site)) / max(.000001,length(cross(dFdx(site),dFdy(site))))),vec3(4.));
          blend/=max(.001,dot(blend,vec3(1.)));
          vec2 sideUV=vec2(q.x,h+.15*q.x)*.12;
          ledge=ledge*blend.x+(texture2D(cliff,sideUV).rgb*blend.z+texture2D(cliff,q*.11).rgb*blend.y);
          ledgeBump=ledgeBump*blend.x+texture2D(cliffN,sideUV).xyz*blend.z+texture2D(cliffN,q*.11).xyz*blend.y;
          float bands=fb(vec2(q.x*.014+q.y*.017,h*.12+q.x*.022+.9*n(q*.04)));
          ledge*=vec3(.74,.93,1.04)*(.42+.64*bands+.47*fb(q*.022+vec2(h*.013,-h*.004)));
          vec2 strata=vec2((q.x+q.y)*.035,h*.073+2.13*bands+q.x*.027+2.7*fb(q*.028+vec2(h*.01)));
          float joints=fb(strata);
          float crack=smoothstep(.34,.52,joints);
          float seep=fb(vec2(q.y*.1+q.x*.08,h*.008));
          ledge*=mix(vec3(.48,.56,.61),vec3(.88,.99,1.07),crack)*(.57+.65*seep);
          vec2 fissure=vec2(q.y*.062+q.x*.029,h*.027);
          float ribs=fb(fissure+vec2(.7*n(fissure*.82),.55*bands));
          ledge*=.45+.89*smoothstep(.25,.69,ribs);
          float flake=fb(vec2(q.y*.21+h*.063,q.x*.17+h*.26)+ribs*1.6);
          ledge*=.36+1.16*smoothstep(.28,.69,flake);
          float scree=fb(vec2(q.y*.35+h*.12,h*.7+q.x*.09)+2.*joints);
          ledge*=.54+.9*smoothstep(.32,.64,scree);
          float highland=smoothstep(345.,638.,h);
          vec2 seamUV=vec2(q.y*.105+q.x*.052,h*.037+q.x*.013);
          float facets=fb(seamUV+vec2(seep*1.12,joints*.72));
          ledge=mix(ledge,ledge*vec3(1.24,1.5,1.67)*(.74+facets)+vec3(.029,.048,.071)*(.42+facets),highland);
          ledge=mix(ledge,texture2D(cliff,face*3.75).rgb*vec3(.7,.79,.86),.29*(1.-smoothstep(8.,58.,distance(cameraPosition,site))));
          ledgeBump.xy+=vec2(joints-.5,seep-.5)*.56;
          float bank=`,
        )
        .replace(
          "vec2 root=q",
          "green*=smoothstep(.38,.74,incline)* (1.-smoothstep(497.,686.,h));vec2 root=q",
        )
        .replace(
          "diffuseColor.rgb=terrain",
          "terrain=mix(terrain*vec3(.72,.85,.92),vec3(.15,.21,.28),.19*smoothstep(180.,660.,h));float powder=fb(q*.103+vec2(h*.026,0.));float snow=smoothstep(548.,714.,h+scatter*51.+fb(q*.018)*97.)*smoothstep(.23,.43,incline+powder*.49-.21+.44*(facets-.5)+.18*(ribs-.5));vec2 drift=q*.23+vec2(.09,-.047)*powder;vec3 snowBase=texture2D(snowMap,drift).rgb;float ice=smoothstep(.31,.72,powder+.25*n(q*.027));snow*=.87+.13*ice;terrain=mix(terrain,snowBase*vec3(.73,.87,1.05)*(.86+.14*scatter+.23*powder),snow);relief=mix(relief,(texture2D(snowNormal,drift).xyz*2.-1.)*1.4,snow);diffuseColor.rgb=terrain",
        )
        .replace(
          "diffuseColor.rgb=terrain",
          `
         float dist=vColor.g*3.+.43*(n(q*1.9)-.5)+.38*(n(q*.32)-.5);
         float trail=1.-smoothstep(2.4,4.05,dist);
         float rut=1.-smoothstep(.18,.53,abs(dist-.92));
         vec3 dirt=mix(texture2D(sand,q*.34).rgb,texture2D(shingle,q*.62).rgb,.2+.32*smoothstep(.7,2.1,dist));
         terrain=mix(terrain,dirt*vec3(1.38,1.05,.76)*(.8+.39*n(q*1.32)-rut*.18),trail);
         relief=mix(relief,beachBump*2.-1.,trail);
         vec3 rockFace=normalize(cross(dFdx(site),dFdy(site)));
         float directSun=smoothstep(-.24,.8,dot(rockFace,normalize(vec3(.58,.7,-.82))));
         terrain*=mix(vec3(1.),mix(vec3(.27,.38,.56),vec3(1.56,1.38,1.26),vColor.b*(.18+.82*directSun)),smoothstep(15.,290.,h));
         float separation=smoothstep(180.,2850.,distance(cameraPosition,site));
         float air=separation*(.11+.14*(1.-smoothstep(270.,820.,h)));
         terrain=mix(terrain,vec3(.089,.16,.245),air);
         diffuseColor.rgb=terrain`,
        );
  };
  mesh(scene, land, mat);
  const rocks: number[][] = [];
  // Wind-scoured shelves collect darker scree at the foot of the falls.
  for (let i = 0; i < 280; i++) {
    const z = 680 + (random() < 0.5 ? -1 : 1) * (22 + random() * 98);
    const x = -366 + random() * 67,
      y = elevation(x, z);
    if (y > 1 && y < 45 && abs(elevation(x + 1, z) - y) < 1 && !trailAt(x, z))
      rocks.push([x, y - 1, z, 0.6 + random() ** 2 * 4]);
  }
  for (let i = 0; i < 20200; i++) {
    const x = -820 + random() * 718,
      z = 230 + random() * 900,
      y = elevation(x, z);
    if (
      y < 0.8 ||
      (trailAt(x, z)?.distance ?? 99) < 8 ||
      (x > -344 && abs(z - 680) < 45) ||
      hypot(x + 426, z - 756) < 20 ||
      (abs(z - 680) < 24 && x > -440)
    )
      continue;
    const slope = hypot(elevation(x + 1, z) - y, elevation(x, z + 1) - y);
    if (slope > 1.18 || y > 176) {
      if (random() < 0.16 && slope < 1.68 && abs(z - 680) > 32 && y < 165)
        rocks.push([x, y - 1, z, 1 + random() * 4]);
      continue;
    }
    if (slope < 1.05 && sin(x * 0.05) + cos(z * 0.049) > -0.4) {
      // Group trees along contour shelves, leaving openings above the falls.
      for (let j = 0; j < 4; j++) {
        const u = x + (random() - 0.5) * 15,
          v = z + (random() - 0.5) * 14;
        const h = elevation(u, v);
        if (
          h < 0.6 ||
          (v < 729 &&
            v > 154 &&
            u + 370 < brink(v - 680) + 6 &&
            u + 370 > brink(v - 680) - 116) ||
          (trailAt(u, v)?.distance ?? 99) < 5 ||
          abs(h - elevation(u + 0.7, v)) > 0.8
        )
          continue;
        trees.push([u * S, h * S - 0.5, v * S, 4 + random() * 12]);
      }
    }
  }
  for (let i = 0; i < 460; i++) {
    const a = random() * 6.283,
      r = 41 + random() ** 2 * 12,
      x = -330 + r * cos(a),
      z = 680 + (r * sin(a)) / 0.83;
    if (localEdge(x, z) > -2 && elevation(x, z) < 8)
      rocks.push([x, elevation(x, z), z, 0.3 + random() ** 3 * 3.2]);
  }
  // Talus breaks out of the snow in fans below each outcrop.
  const alpine = rng(14592);
  const shale: number[][] = [];
  for (let j = 0; j < 215; j++) {
    const x = -426 + (alpine() - 0.5) * 185,
      z = 756 + (alpine() - 0.5) * 183;
    const size = 0.23 + alpine() ** 2 * 1.4;
    for (let k = 0; k < 10; k++) {
      const run = k * 0.65 * size;
      const u = x + run + size * (alpine() - 0.5),
        v = z + size * 2 * (alpine() - 0.5);
      const h = summit(u * S, v * S);
      if (
        h < 510 ||
        abs(h - summit(u * S + 2, v * S)) > 1.64 ||
        abs(h - summit(u * S, v * S + 2)) > 1.64 ||
        hypot(u + 423, v - 754) < 4 ||
        (trailAt(u, v)?.distance ?? 99) < 4
      )
        continue;
      shale.push([
        u * S,
        h,
        v * S,
        size * S * (0.22 + 0.78 * Math.exp(-0.38 * k)),
      ]);
    }
  }
  // A broken rim of schist frames the view. Leave the central sightline
  // toward the river and the final switchback unobstructed.
  for (const [east, north, radius] of [
    [9, 18, 3.8],
    [11, 20, 1.9],
    [17, 7, 3.2],
    [21, 10, 2.8],
    [14, 27, 4.3],
    [27, 9, 4.4],
    [5, 12, 1.1],
  ]) {
    for (let i = 0; i < 25; i++) {
      const x = -1269 + east + (alpine() - 0.5) * radius * 2.4;
      const z = 2262 - north + (alpine() - 0.5) * radius * 2.6;
      const r = radius * (i ? 0.055 + 0.29 * alpine() ** 2 : 1);
      shale.push([x, summit(x, z), z, r]);
    }
  }
  // Water-worn gravel gathers around the promontories.
  const strand = rng(9422);
  for (let patch = 0; patch < 175; patch++) {
    const v = -518 + strand() * 543;
    const x = brink(v) + 103 + 10 * cos(v * 0.082) - 370;
    const size = 0.3 + strand() ** 2 * 1.62;
    for (let k = 0; k < 27; k++) {
      const a = x + (strand() - 0.47) * 5,
        b = v + 680 + (strand() - 0.5) * 9;
      const y = summit(a * S, b * S);
      if (y > 2.1 || abs(localEdge(a, b)) > 1.55) continue;
      shale.push([a * S, y, b * S, size * (0.073 + 0.93 * strand() ** 4)]);
    }
  }
  const stone = new T.DodecahedronGeometry(1, 1);
  const verts = stone.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i),
      y = verts.getY(i),
      z = verts.getZ(i);
    const rough = 1 + 0.42 * perlin.noise(x * 2, y * 2, z * 2);
    verts.setXYZ(i, x * rough, y * rough + 0.21 * x, z * rough);
  }
  stone.computeVertexNormals();
  const granite = scans.bluff.clone();
  granite.onBeforeCompile = scans.bluff.onBeforeCompile;
  granite.customProgramCacheKey = () => "alpine-rock";
  granite.color.setHex(0x8496a9);
  bendInstances(
    batch(scene, stone, granite, shale.length, (o, i) => {
      const [x, y, z, r] = shale[i];
      o.position.set(x, y - r * 0.14, z);
      o.scale.set(r, 0.38 * r, 0.83 * r);
      o.rotation.set(0.25 * alpine(), alpine() * 3, 0.28 * alpine());
    }),
  );
  const slab = new T.BoxGeometry(2, 2, 2, 5, 4, 5);
  const vertices = slab.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const cut =
      0.86 + 0.26 * perlin.noise(x * 1.6, y, z * 1.6) - 0.09 * (x * x + z * z);
    vertices.setXYZ(
      i,
      x * cut - y * 0.16,
      y * 0.84 + 0.37 * perlin.noise(x, y, z + 0.5) + z * 0.14,
      z * cut,
    );
  }
  slab.computeVertexNormals();
  bendInstances(
    batch(scene, slab, scans.bluff, rocks.length, (o, i) => {
      const [x, y, z, r] = rocks[i];
      o.position.set(x * S, summit(x * S, z * S) - r * 0.28 * S, z * S);
      o.scale.set(
        r * 0.73,
        r * (y > 10 ? 0.55 + random() * 1.18 : 0.48 + random()),
        r,
      );
      o.scale.multiplyScalar(S);
      o.rotation.set(0.2 * random(), random() * 6, 0.12);
    }),
  );
  // Larch wayposts, with reflective brass bands at the outside shoulder.
  const posts = bridlePath.flatMap((a, i) => {
    if (i % 4 || i === bridlePath.length - 1) return [];
    const b = bridlePath[i + 1],
      f = 4.35 / hypot(b.x - a.x, b.z - a.z);
    const x = a.x + (b.z - a.z) * f,
      z = a.z - (b.x - a.x) * f;
    return [new V(x, summit(x, z), z)];
  });
  for (const [y, h, w, col] of [
    [0.43, 1.16, 0.081, 0x59351c],
    [0.88, 0.116, 0.084, 0xffbe53],
    [1.031, 0.06, 0.09, 0x332d22],
  ])
    bendInstances(
      batch(
        scene,
        new T.CylinderGeometry(w, w, h, 7),
        new T.MeshStandardMaterial({ color: col }),
        posts.length,
        (o, i) => {
          o.position.copy(posts[i]);
          o.position.y += y;
        },
      ),
    );
  firBelt(scene);
  const wall = group(scene, -370 * S, 0, 680 * S);
  wall.scale.setScalar(S);
  attach(wall);
  // Rock faces step forward under resistant bands. Each ledge follows
  // the same geological strike, with broken blocks bridging the seams.
  const basalt = rng(19377);
  const blocks: number[][] = [];
  for (const [c, w] of rockIslands) {
    for (let level = 0; level < 10; level++) {
      const depth = 1 - level / 10;
      const extent = w * (0.47 + 0.29 * depth) + depth * 4;
      for (let v = c - extent; v < c + extent; ) {
        const span = 1.6 + basalt() * 5;
        const z = min(c + extent, v + 0.5 * span);
        const jut =
          7 +
          depth * (6 + 2 * sin(c)) +
          1.8 * sin(level * 0.84 + c) +
          2.7 * basalt();
        const height = level * 10.6 + 4.3 + 4 * sin(z * 0.21) + basalt() * 6;
        const scale = 1.8 + depth * 3.6 + basalt() * 3;
        // Keep the back half embedded even near a jagged edge.
        const lipX = brink(z);
        let base = lipX + jut - 6;
        while (
          base > lipX - 8 &&
          summit((base - 370) * S, (z + 680) * S) < height * S
        )
          base -= 1;
        blocks.push([
          base,
          height,
          z,
          scale + 1.3,
          4.6 + basalt() * 10,
          span * (0.58 + basalt() * 0.57),
          basalt() * 0.75,
        ]);
        v += span * 0.88;
      }
    }
  }
  const rockShader = scans.bluff.onBeforeCompile.bind(scans.bluff);
  // Narrow buttresses of exposed rock follow the contours beneath the
  // snow line. Anchor each mass in the actual triangulated mountain.
  const ribs: number[][] = [];
  for (let i = 0; i < 4200; i++) {
    const x = -2580 + basalt() * 1130,
      z = 740 + basalt() * 2460;
    const y = summit(x, z);
    if (
      y < 513 ||
      y > 1050 ||
      summit(x + 10, z) > y - 12 ||
      (trailAt(x / S, z / S)?.distance ?? 99) < 15
    )
      continue;
    const size = 4 + basalt() ** 2 * 12;
    ribs.push([x, y, z, size, 0.21 * basalt() - 0.14]);
  }
  bendInstances(
    batch(scene, slab, granite, ribs.length, (o, i) => {
      const [x, y, z, size, r] = ribs[i];
      o.position.set(x - size * 0.19, y - size * 0.6, z);
      o.scale.set(size * 0.81, size * 1.36, size * 0.52);
      o.rotation.set(r, r * 2, 0.12 + r);
    }),
  );
  const outcrop = scans.bluff.clone();
  outcrop.customProgramCacheKey = () => "wet-basalt";
  outcrop.onBeforeCompile = (shader, renderer) => {
    rockShader(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "diffuseColor.rgb=terrain",
      `
    float bed=fb(vec2(h*.26+q.y*.04,q.y*.035)+n(q*.05));
    float moss=smoothstep(.46,.72,bed)*smoothstep(275.,351.,h)*smoothstep(.15,.85,abs(normalize(cross(dFdx(site),dFdy(site))).y));
    terrain=mix(terrain*vec3(.41,.57,.68)*(.38+.93*bed),vec3(.089,.126,.046),moss);
    diffuseColor.rgb=terrain`,
    );
  };
  bendInstances(
    batch(scene, slab, outcrop, blocks.length, (o, i) => {
      const [u, y, v, a, b, c, t] = blocks[i];
      o.position.set((u - 370) * S, y * S, (v + 680) * S);
      o.scale.set(a * S, b * S, c * S);
      o.rotation.set(t * 0.38, t - 0.14, -0.08 + t * 0.29);
    }),
  );
  // Ray-march the reflected direction against a compact copy of the
  // surveyed terrain. Store heights in local units, including the islands.
  const grid = 256;
  const relief = new Uint8Array(grid * grid * 4);
  for (let j = 0; j < grid; j++)
    for (let i = 0; i < grid; i++) {
      const x = (i + 0.5) * 4 - 760,
        z = (j + 0.5) * 4 - 560;
      const k = 4 * (i + j * grid);
      const h = summit((x - 370) * S, (z + 680) * S) / S;
      relief[k] = Math.min(255, Math.round(h * 0.5));
      relief[k + 1] = Math.floor(255 * smooth(h, 185, 260));
      relief[k + 2] = Math.round(
        255 * smooth(summit((x - 367) * S, (z + 677) * S) / S - h, -8, 8),
      );
      relief[k + 3] = 255;
    }
  const reliefMap = new T.DataTexture(relief, grid, grid);
  reliefMap.magFilter = reliefMap.minFilter = T.LinearFilter;
  reliefMap.needsUpdate = true;
  const headwater = new T.PlaneGeometry(1, 1, 460, 36);
  const lip = headwater.attributes.position;
  for (let i = 0; i < lip.count; i++) {
    const z = lip.getX(i) * 572 - 238;
    const d = (lip.getY(i) + 0.5) * 114;
    lip.setXYZ(
      i,
      brink(z) - d,
      116.45 + d * 0.13 + 0.16 * sin(z * 1.42 + d),
      z,
    );
  }
  const highWater = mesh(
    wall,
    headwater,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...climate, t: time, terrainMap: { value: reliefMap } },
      vertexShader: `varying vec3 eye; varying vec2 v;void main(){eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 eye; varying vec2 v;uniform sampler2D terrainMap;uniform vec3 sunAxis;uniform float sunPower,daylight;uniform float t;${noise}
    void main(){
      vec2 flow=vec2((v.x-4.9*t)*.34,v.y);
      float eddy=fb(flow*.48);
      float lip=${lipGL("v.y")};
      float foam=smoothstep(.74,1.06,fb(flow+eddy*2.)+.09*eddy+.39*smoothstep(-28.,0.,v.x-lip));
      vec2 ripples=flow*vec2(2.8,.74)+eddy*2.;
      vec3 N=normalize(vec3(.13+.33*(n(ripples)-.5),1.,.26*(n(ripples+12.7)-.5)));
      vec3 R=reflect(-normalize(eye),N);
      float reflection=pow(1.-clamp(dot(normalize(eye),N),0.,1.),3.);
      vec3 environment=mix(vec3(.47,.57,.74),vec3(.095,.18,.35),smoothstep(.0,.69,R.y));
      float y=116.45+.13*(lip-v.x);
      float stepLength=4.;
      float travel=2.;
      for(int i=0;i<19;i++){
        vec2 uv=(v+R.xz*travel+vec2(760.,560.))/1024.;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
        vec3 land=texture2D(terrainMap,uv).rgb;
        if(land.r*510.>y+travel*R.y){
          environment=mix(vec3(.022,.081,.065),vec3(.38,.46,.58),land.g)*(.51+.8*land.b);
          break;
        }
        travel+=stepLength;
        stepLength*=1.21;
      }
      vec3 deep=mix(vec3(.009,.09,.14),vec3(.02,.32,.29),.32*eddy+.48*smoothstep(-27.,-3.,v.x-lip));
      vec3 lake=mix(deep,environment,.26+.58*reflection);
      float glitter=sunPower*pow(max(dot(R,sunAxis),0.),240.);
      gl_FragColor=vec4((.27+.73*daylight)*mix(lake+glitter*vec3(1.,.78,.49),vec3(.67,.81,.87),foam),1.);
    }`,
    }),
  );
  highWater.geometry.addEventListener("dispose", () => reliefMap.dispose());
  const sheets: number[][] = [];
  let begin = -523;
  while (begin < 46) {
    const island = rockIslands.find(([c]) => c > begin);
    const limit = island ? island[0] - island[1] * 0.84 : 46;
    const end = min(limit, begin + 8 + random() ** 1.45 * 54);
    if (end - begin < 3 && island) {
      begin = island[0] + island[1] * 0.84;
      continue;
    }
    const side = (begin + end) * 0.5;
    sheets.push(
      [side, end - begin + 1.3, 0],
      [side, end - begin, 3 + random() * 6],
    );
    begin =
      island && end === limit
        ? island[0] + island[1] * 0.84
        : end + random() ** 3 * 3;
  }
  for (const [side, width, offset] of sheets) {
    const g = new T.PlaneGeometry(1, 1, 48, 54),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = side + p.getX(i) * width,
        drop = 0.5 - p.getY(i);
      p.setXYZ(
        i,
        brink(z) +
          (22 +
            offset +
            5.4 * sin(z * 0.073) +
            2.4 * sin(z * 0.52) +
            1.6 * cos(z * 0.85)) *
            drop,
        (118.45 + 0.16 * sin(z * 1.42)) * (1 - drop * drop) - 2,
        z +
          drop *
            drop *
            (3 * sin(z * 0.23 + side) + 2.6 * sin(drop * 5 + z * 0.31)),
      );
    }
    mesh(
      wall,
      g,
      new T.ShaderMaterial({
        uniforms: { t: time, daylight: climate.daylight },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform float daylight;varying vec2 v;uniform float t;${noise}
 void main(){
 float age=1.-v.y;
 float phase=age*8.45-t;
 float seed=${side.toFixed(1)};
 vec2 stream=vec2(v.x*${width.toFixed(1)}+seed,phase);
 float curl=fb(stream*vec2(.25,.72)+t*.086)-.5;
 stream.x+=curl*(.6+age*5.);
 float jet=fb(stream*vec2(.83,.61));
 float bubbles=fb(stream*vec2(3.,2.9)+curl*1.6);
 float cloud=fb(stream*vec2(.31,1.1)+4.*curl);
 float edge=min(v.x,1.-v.x)+curl*(.09+.26*age);
 float discharge=fb(vec2(stream.x*.18,seed*.22)+vec2(.12*phase,.22*curl));
 float veil=smoothstep(.28,.62,discharge+.1*bubbles);
 float cover=smoothstep(.0,.082,edge)*smoothstep(.19,.69,jet*.46+bubbles*.31+cloud*.35+.06-age*.095);
 cover*=mix(.53,1.,veil);
 float froth=smoothstep(.31,1.04,cloud*.56+jet*.29+bubbles*.46);
 vec3 colour=mix(vec3(.12,.32,.38),vec3(.79,.87,.91),froth);
 float shade=fb(vec2(stream.x*.095+seed,phase*.36)+curl*.54);
 colour*=mix(vec3(.48,.64,.76),vec3(1.13,1.1,1.),veil)*(.44+.68*smoothstep(.19,.7,shade));
 colour*=mix(vec3(.32,.65,.68),vec3(1.),smoothstep(.0,.45,age+.19*curl))*(.74+.23*smoothstep(-.22,.18,curl)+.12*bubbles);
 gl_FragColor=vec4(colour*(.31+.69*daylight),cover*(.95-.56*smoothstep(.8,1.,age)));}`,
      }),
    );
  }
  // Camera-facing banks of vapour drift downstream and dissipate.
  const vapour = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { t: time, daylight: climate.daylight },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float t;varying vec2 v;varying float life,key;
    void main(){
      key=instanceMatrix[3].x;life=fract(key+t*(.083+instanceMatrix[3].y*.1));
      float a=instanceMatrix[3].z;
      float rim=${lipGL("a")};
      vec3 pos=vec3(rim+30.+life*(29.+sin(key*71.)*17.),life*(21.+92.*pow(abs(sin(42.*key)),2.)),a+life*14.);
      vec4 eye=modelViewMatrix*vec4(pos,1.);
      eye.xy+=position.xy*vec2(77.,57.)*(1.+life);
      gl_Position=projectionMatrix*eye;v=uv;
    }`,
      fragmentShader: `uniform float daylight,t;varying vec2 v;varying float life,key;${noise}
    void main(){
      float billow=fb(v*4.+vec2(key*84.,-t*.28));
      float cloud=1.-smoothstep(.06,.52,length(v-.5)+.35*(billow-.45));
      gl_FragColor=vec4(vec3(.63,.79,.86)*(.31+.69*daylight),cloud*.34*(1.-life)*smoothstep(0.,.12,life)*(.4+billow));
    }`,
    }),
    604,
  );
  for (let i = 0; i < vapour.count; i++)
    vapour.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(random(), random(), random() * 569 - 523),
    );
  vapour.boundingSphere = new T.Sphere(new V(30, 20, -238), 400);
  wall.add(vapour);
  const mist = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < 7300; i++) pts.push(random(), random(), random());
  mist.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  wall.add(
    new T.Points(
      mist,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: time, daylight: climate.daylight },
        vertexShader: `uniform float t;varying float alpha;void main(){float f=fract(position.y+t*.26);float a=position.x*6.283;float r=(6.+position.z*20.)*f;
 float z=position.x*569.-523.;
 float rim=${lipGL("z")};
 vec3 q=vec3(rim+31.+cos(a*22.)*r,1.+f*(9.+29.*position.z),z);
 vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((7700.+10400.*f)/max(1.,-v.z),1.,220.);alpha=.124*(1.-f);}`,
        fragmentShader: `varying float alpha;void main(){gl_FragColor=vec4(.75,.9,.97,alpha*(1.-smoothstep(0.,.49,length(gl_PointCoord-.5))));}`,
      }),
    ),
  );
  mist.boundingSphere = new T.Sphere(new V(24, 12, -238), 400);
}
// Layered whorls and drooping branchlets baked once for the forest belt.
function firBelt(scene: T.Scene) {
  const seed = rng(17391);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#31261b";
  ctx.fillRect(125, 8, 6, 504);
  for (let j = 0; j < 460; j++) {
    const h = 0.04 + seed() * 0.87,
      span = (0.2 + 0.8 * seed()) * (0.05 + h ** 0.79) * 115;
    const sign = seed() < 0.5 ? 1 : -1;
    const y = h * 466;
    const l = 14 + seed() * 17 + (1 - h) * 16;
    ctx.strokeStyle = "hsl(" + (88 + seed() * 38) + ",29%," + l + "%)";
    ctx.lineWidth = 1.2 + seed() * 2;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const t = i / 36,
        x = 128 + span * t * sign,
        z = y + span * (0.58 * t - 0.22 * t * t);
      ctx.moveTo(x, z);
      ctx.lineTo(
        x + sign * (1 + seed() * 10),
        z + (seed() - 0.27) * 20 * (1.18 - t * 0.82),
      );
    }
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.3,
    color: 0xa6bcb5,
  });
  const firs: number[][] = [];
  for (let i = 0; i < 95000; i++) {
    const x = -2770 + seed() * 2110,
      z = 471 + seed() * 2890,
      h = summit(x, z);
    if (
      h < 9 ||
      h > 561 + 42 * sin(x * 0.037) ||
      abs(h - summit(x + 3, z)) > 3.1 ||
      abs(h - summit(x, z + 3)) > 3.35 ||
      (trailAt(x / S, z / S)?.distance ?? 99) < 3.8 ||
      (z < 2204 && x < -1050 && x > -1550) ||
      sin(z * 0.032) + sin(x * 0.021 + z * 0.016) + cos(x * 0.042) < -0.42
    )
      continue;
    firs.push([x, h - 0.48, z, 9 + seed() ** 1.5 * 22]);
  }
  const m = batch(
    scene,
    new T.PlaneGeometry(1, 1),
    mat,
    firs.length * 2,
    (o, i) => {
      const [x, h, z, r] = firs[i >> 1];
      o.scale.set(0.54 * r, r, 1);
      o.rotation.y = x * 7 + (i % 2) * 1.571;
      o.position.set(x, h + r * 0.5, z);
    },
  );
  const tint = new T.Color();
  firs.forEach(([x, h, z], index) => {
    const key = 0.42 + 0.34 * seed() + 0.25 * sin(0.024 * x + 0.034 * z);
    const shade = 0.62 + 0.44 * smooth(h - summit(x + 9, z - 12), -12, 8);
    tint.setRGB(
      (0.64 + 0.37 * key) * shade,
      (0.71 + 0.35 * key) * shade,
      (0.95 - 0.31 * key) * shade,
    );
    m.setColorAt(index * 2, tint);
    m.setColorAt(index * 2 + 1, tint);
  });
  bendInstances(m);
}
