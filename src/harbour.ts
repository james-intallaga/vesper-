import { scanSurface } from "./joinery";
import { summit } from "./valley";
import { villa } from "./littoral";
import { clearance } from "./gates";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  terrainSampler,
  woodland,
  coastSurfaces,
  littoralDetail,
} from "./littoral";
import { T, V, group, mesh, lit, batch, box, rng, cyl, tube } from "./kit";
import { attach, bendInstances, curve } from "./habitat";

// East and south in tens of metres relative to the arch. Inspired by
// Port Jackson's geography, simplified for a navigable inland lake.
const coast = [
  [0, -18],
  [25, -26],
  [45, -24],
  [62, -41],
  [53, -82],
  [60, -91],
  [82, -52],
  [104, -83],
  [98, -116],
  [113, -128],
  [122, -70],
  [149, -61],
  [158, -98],
  [179, -116],
  [174, -58],
  [204, -37],
  [223, -65],
  [219, -111],
  [235, -90],
  [259, -123],
  [274, -115],
  [256, -69],
  [289, -54],
  [312, -34],
  [335, -8],
  [351, -50],
  [348, -75],
  [379, -66],
  [417, -112],
  [430, -174],
  [452, -186],
  [482, -167],
  [507, -192],
  [491, -223],
  [451, -241],
  [399, -205],
  [386, -249],
  [422, -268],
  [387, -349],
  [422, -363],
  [462, -288],
  [487, -321],
  [535, -315],
  [562, -380],
  [589, -354],
  [568, -288],
  [589, -234],
  [630, -202],
  [682, -220],
  [742, -273],
  [804, -316],
  [852, -287],
  [838, -245],
  [899, -264],
  [964, -235],
  [1000, -183],
  [1032, -145],
  [1016, -94],
  [1045, -58],
  [1007, -28],
  [987, 55],
  [928, 97],
  [872, 88],
  [843, 127],
  [772, 148],
  [710, 122],
  [674, 139],
  [645, 86],
  [602, 100],
  [582, 57],
  [600, 12],
  [563, -34],
  [576, -85],
  [552, -113],
  [541, -61],
  [524, -44],
  [483, -39],
  [452, -11],
  [477, 48],
  [459, 113],
  [412, 98],
  [398, 39],
  [366, 65],
  [343, 139],
  [291, 115],
  [288, 85],
  [274, 151],
  [235, 136],
  [241, 67],
  [218, 39],
  [194, 48],
  [164, 89],
  [142, 70],
  [139, 34],
  [122, 28],
  [113, 55],
  [92, 49],
  [91, 26],
  [70, 30],
  [57, 50],
  [42, 42],
  [40, 21],
  [20, 18],
  [0, 18],
];
const islands = [
  [187, 9, 6, 4],
  [307, 46, 13, 6],
  [493, -98, 6, 18],
  [558, -193, 24, 9],
  [781, -81, 60, 32],
  [875, 28, 14, 21],
  [959, -143, 23, 11],
];
const size = 2048,
  unit = 6,
  west = -5244;
let field: Uint8Array;
export function shoreline() {
  if (!field) {
    const inside = new Uint8Array(size * size),
      dist = new Float32Array(size * size).fill(200);
    const path = new T.CatmullRomCurve3(
      coast.map(
        ([e, s]) =>
          new V((120 + s * 10 - west) / unit, (425 + e * 10) / unit, 0),
      ),
      true,
    ).getPoints(1400);
    for (let j = 0; j < size; j++) {
      const crossings = [];
      for (let k = 1; k < path.length; k++) {
        const a = path[k - 1],
          b = path[k];
        if (a.y > j !== b.y > j)
          crossings.push(a.x + ((b.x - a.x) * (j - a.y)) / (b.y - a.y));
      }
      crossings.sort((a, b) => a - b);
      for (let k = 0; k < crossings.length; k += 2)
        inside.fill(
          1,
          j * size + Math.ceil(crossings[k]),
          j * size + Math.ceil(crossings[k + 1]),
        );
    }
    for (const [e, s, w, h] of islands) {
      for (let y = -10 * w; y <= 10 * w; y += unit)
        for (let x = -10 * h; x <= 10 * h; x += unit) {
          if ((x / h) ** 2 + (y / w) ** 2 < 100 + 8 * Math.sin(x * 0.045))
            inside[
              Math.round((425 + e * 10 + y) / unit) * size +
                Math.round((120 + s * 10 + x - west) / unit)
            ] = 0;
        }
    }
    // Two chamfer passes give the shader and boat exactly the same shoreline.
    for (let i = size + 1; i < dist.length - size - 1; i++) {
      if (inside[i] !== inside[i - 1] || inside[i] !== inside[i - size])
        dist[i] = 0;
      else
        dist[i] = Math.min(
          dist[i - 1] + 1,
          dist[i - size] + 1,
          dist[i - size - 1] + 1.414,
          dist[i - size + 1] + 1.414,
        );
    }
    field = new Uint8Array(dist.length);
    for (let i = dist.length - size - 2; i >= 0; i--) {
      dist[i] = Math.min(
        dist[i],
        dist[i + 1] + 1,
        dist[i + size] + 1,
        dist[i + size + 1] + 1.414,
        dist[i + size - 1] + 1.414,
      );
      field[i] =
        128 + (inside[i] ? -1 : 1) * Math.min(127, Math.round(dist[i] * 3));
    }
  }
  const tex = new T.DataTexture(field, size, size, T.RedFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
export function coastDistance(x: number, z: number) {
  const u = (x - west) / unit,
    v = -z / unit;
  if (!field || u < 0 || v < 0 || u >= size - 1 || v >= size - 1) return 254;
  const a = Math.floor(u),
    b = Math.floor(v),
    i = b * size + a,
    L = T.MathUtils.lerp;
  return (
    (L(
      L(field[i], field[i + 1], u - a),
      L(field[i + size], field[i + size + 1], u - a),
      v - b,
    ) -
      128) *
    2
  );
}
export const lakeEdge = `if(broad&&z< -450.){
 vec2 coastUV=(vec2(q.x+5244.,-z)/6.+.5)/2048.;
 float lake=(texture2D(coastMap,coastUV).r*255.-128.)*2.;
 edge=mix(edge,lake,smoothstep(450.,570.,-z));
 }`;
export function archipelago(
  scene: T.Scene,
  scans: ReturnType<typeof coastSurfaces>,
) {
  const rand = rng(662);
  const height = (x: number, z: number, d = coastDistance(x, z)) => {
    // Feather every open tile boundary into the zero-height meadow.
    // The mesh and collision sampler both subtract 11 cm after sampling.
    const edge = Math.min(-580 - z, z + 12280, x + 4310, 2890 - x);
    const blend = T.MathUtils.smoothstep(edge, 0, 350);
    const hill =
      23 +
      11 * Math.sin(x * 0.019 + z * 0.013) +
      14 * Math.cos(z * 0.016 - x * 0.004) +
      38 * Math.sin(x * 0.006 + z * 0.007) ** 2;
    return (
      blend *
        Math.max(0, hill) *
        T.MathUtils.smoothstep(d, 0, 210) *
        T.MathUtils.smoothstep(-z, 585, 980) +
      T.MathUtils.smoothstep(
        edge,
        4 + 3 * Math.sin(0.085 * x) + 1.3 * Math.cos(0.154 * z),
        53,
      ) *
        Math.min(3, Math.max(0, d * 0.136))
    );
  };
  const ground = terrainSampler(coastDistance, height);
  const rock = scans.land;
  const scatter = rng(1978);
  const outcrops: number[][] = [];
  const lots: number[][] = [];
  const homes = rng(442);
  const trees: number[][] = [];
  for (let j = 0; j < 13; j++)
    for (let i = 0; i < 8; i++) {
      const g = new T.PlaneGeometry(900, 900, 90, 90).rotateX(-Math.PI / 2),
        p = g.attributes.position,
        c = [];
      let visible = false;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k) + i * 900 - 3860,
          z = p.getZ(k) - j * 900 - 1030,
          d = coastDistance(x, z),
          h = height(x, z, d);
        p.setXYZ(k, x, d < 0 ? Math.max(-4, d * 0.136) - 0.11 : h - 0.11, z);
        if (h > 0.11) visible = true;
        const color = new T.Color(
          d < 22 ? 0xc49260 : d < 43 ? 0x777e3c : 0x325131,
        ).multiplyScalar(0.7 + 0.52 * rand());
        c.push(color.r, color.g, T.MathUtils.smoothstep(d, 12, 55));
        if (
          d >= 0 &&
          d < 9 &&
          z < -620 &&
          Math.sin(0.009 * x + 0.018 * z) > 0.02
        )
          outcrops.push([x, z, Math.min(h, 1.8)]);
        if (d > 14 && z < -640) {
          const density =
            0.35 +
            0.17 * Math.sin(x * 0.047 + z * 0.029) +
            0.21 * Math.cos(z * 0.021 - x * 0.036);
          if (
            d > 47 &&
            d < 189 &&
            z < -950 &&
            x % 30 === 0 &&
            z % 30 === 0 &&
            k % 91 !== 0 &&
            k >= 91 &&
            Math.sin(x * 0.007 - z * 0.013) > 0.1 &&
            homes() < 0.23
          ) {
            const levels = [
              height(x - 7, z),
              height(x + 7, z),
              height(x, z - 7),
              height(x, z + 7),
            ];
            const hi = Math.max(...levels),
              lo = Math.min(...levels);
            if (hi - lo < 6) {
              lots.push([
                x,
                hi + 0.18,
                z,
                Math.atan2(levels[0] - levels[1], levels[2] - levels[3]),
                hi - lo + 2,
                0.77 + homes() * 0.32,
              ]);
              continue;
            }
          }
          if (scatter() < density * (d > 215 ? 0.34 : 1)) {
            const tx = x + scatter() * 9 - 4.5,
              tz = z + scatter() * 9 - 4.5;
            trees.push([
              tx,
              Math.max(0, ground(tx, tz)),
              tz,
              3.7 + scatter() * 7.9,
            ]);
          }
        }
      }
      if (!visible) {
        g.dispose();
        continue;
      }
      // Omit underwater tiles before depth quantisation can expose them
      // through the water at long range.
      const idx = g.index!,
        dry = [];
      for (let t = 0; t < idx.count; t += 3) {
        const a = idx.getX(t),
          b = idx.getX(t + 1),
          c = idx.getX(t + 2);
        if (Math.max(p.getY(a), p.getY(b), p.getY(c)) > 0) dry.push(a, b, c);
      }
      g.setIndex(dry);
      g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      mesh(scene, curve(g), rock);
    }
  // Only inspect obstacles near the candidate landing, even on large islands.
  const rocks = new Map<string, number[][]>();
  const cell = (x: number, z: number) =>
    Math.floor(x / 16) + "," + Math.floor(z / 16);
  function blocked(x: number, z: number) {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const near = rocks.get(cell(x + i * 16, z + j * 16));
        if (near?.some(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 < r * r))
          return true;
      }
    return false;
  }
  const strata = rng(720);
  const blocks = batch(
    scene,
    new T.DodecahedronGeometry(1, 0),
    scans.bluff,
    outcrops.length * 4,
    (o, i) => {
      const [x, z, h] = outcrops[Math.floor(i / 4)];
      const w = 1.25 + 4.2 * strata();
      o.scale.set(w, 0.34 * w, w * (0.54 + strata() * 0.4));
      o.position.set(
        x + 12 * strata() - 6,
        h + strata() - 1.35,
        z + 12 * strata() - 6,
      );
      const key = cell(o.position.x, o.position.z);
      if (!rocks.has(key)) rocks.set(key, []);
      rocks.get(key)!.push([o.position.x, o.position.z, w + 1.2]);
      o.rotation.set(0.14 * strata(), strata() * 6, 0.07 + strata() * 0.12);
    },
  );
  bendInstances(blocks);
  scans.shade(trees);
  const occupied = new Set(lots.map(([x, , z]) => x + z * 20000));
  const canopyUpdate = woodland(
    scene,
    trees.filter(
      ([x, , z]) =>
        !occupied.has(Math.round(x / 30) * 30 + Math.round(z / 30) * 600000),
    ),
    height,
  );
  terraces(scene, lots);
  const china = lit(0xedece4, 0.16, 0.42),
    dark = lit(0x183242, 0.45, 0.17);
  china.side = T.DoubleSide;
  // Moored sailing boats in protected bays.
  for (let j = 0; j < 154; j++) {
    const z = -790 - rand() * 5700,
      x = rand() * 4000 - 2300,
      d = coastDistance(x, z);
    if (clearance(x, z) < 16 || d > -58 || d < -278) continue;
    const boat = group(scene, x, 0, z);
    boat.rotation.y = rand() * 0.72;
    attach(boat);
    const hull = new T.SphereGeometry(1, 16, 8);
    const hp = hull.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const z = hp.getZ(i);
      hp.setXYZ(
        i,
        hp.getX(i) * 1.89 * (1 + 0.31 * z),
        0.81 + Math.min(0.06, hp.getY(i)) * 1.37 + 0.41 * z * z,
        z * 6.23,
      );
    }
    hull.computeVertexNormals();
    mesh(boat, hull, china);
    box(boat, dark, 0, 1.16, 0.4, 2.25, 0.74, 4.8);
    box(boat, china, 0, 1.61, 0.4, 2.4, 0.19, 5);
    tube(
      boat,
      dark,
      [new V(0, 17, 0), new V(0, 9, -2.78), new V(0, 1, -5.84)],
      0.034,
    );
    cyl(boat, dark, 0, 9, 0, 0.05, 0.115, 17);
    const jib = new T.PlaneGeometry(1, 1, 9, 12);
    const jp = jib.attributes.position;
    for (let i = 0; i < jp.count; i++) {
      const u = jp.getX(i) + 0.5,
        v = jp.getY(i) + 0.5;
      jp.setXYZ(
        i,
        Math.sin(u * 3.14) * (1 - v) * 0.94,
        2 + 13 * v,
        -0.21 - u * (1 - v) * 4.72,
      );
    }
    jib.computeVertexNormals();
    mesh(boat, jib, china);
    const sail = new T.BufferGeometry();
    sail.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, 17, 0, 0, 2, 0, 1.4, 2, 6], 3),
    );
    sail.computeVertexNormals();
    mesh(boat, sail, china);
  }

  const shoreUpdate = littoralDetail(scene, coastDistance, height);
  return {
    update(p: T.Vector3) {
      shoreUpdate(p);
      canopyUpdate(p);
    },
    height,
    blocked,
    ground(x: number, z: number) {
      if (z >= -580) return summit(x, z);
      if (z < -12280 || x < -4310 || x > 2890) return 0;
      return Math.max(0, ground(x, z));
    },
  };
}

export const route = [
  [138, -350],
  [160, -630],
  [87, -1070],
  [136, -1790],
  [95, -2300],
  [202, -2840],
  [151, -3450],
  [268, -3930],
  [-205, -4500],
  [-825, -4970],
  [-1160, -5130],
  [-1060, -5640],
  [-1440, -6090],
  [-1450, -6870],
  [-1030, -7820],
  [-1250, -9100],
];

function terraces(scene: T.Scene, lots: number[][]) {
  const ivory = lit(0xe5ded1, 0.19, 0.43),
    stone = scanSurface("medieval_blocks_02", 5, 2, 0x928574),
    bronze = lit(0x805333, 0.54, 0.36),
    glass = lit(0x37555b, 0.67, 0.19);
  const wall = villa();
  function layer(
    mat: T.Material,
    w: number,
    h: number,
    d: number,
    y: number,
    front = 0,
    side = 0,
  ) {
    const geo =
      mat === wall
        ? new T.BoxGeometry()
        : new RoundedBoxGeometry(1, 1, 1, 1, 0.045);
    bendInstances(
      batch(scene, geo, mat, lots.length, (o, i) => {
        const [x, b, z, a, depth, s] = lots[i];
        o.rotation.y = a;
        o.scale.set(w * s, h || depth, d * s);
        o.position.set(
          x + s * (Math.sin(a) * front + Math.cos(a) * side),
          b + (h ? y : -depth / 2),
          z + s * (Math.cos(a) * front - Math.sin(a) * side),
        );
      }),
    );
  }
  layer(stone, 13, 0, 10, 0);
  layer(ivory, 16, 0.42, 13, 0, 1);
  layer(wall, 14, 6.4, 10, 3.3);
  layer(glass, 15.6, 0.8, 0.1, 0.62, 7.35);
  layer(bronze, 15.8, 0.17, 12, 3.19, 0.77);
  layer(ivory, 16.3, 0.32, 12.8, 3.37, 0.96);
  layer(glass, 15.8, 0.82, 0.09, 3.93, 7.25);
  layer(ivory, 16.4, 0.41, 12.7, 6.65, 0.74);
  const rail = lit(0x283135, 0.7, 0.26);
  const soffit = lit(0x77533b, 0.05, 0.67);
  for (const level of [0, 3.23]) {
    layer(rail, 15.74, 0.054, 0.09, 1.04 + level, 7.34);
    layer(soffit, 15.45, 0.065, 2.14, 3.07 + level, 6.07);
    for (let i = -4; i <= 4; i++) {
      layer(rail, 0.053, 0.85, 0.065, 0.61 + level, 7.34, i * 1.94);
      layer(bronze, 0.085, 2.9, 0.18, 1.66 + level, 5.08, i * 1.64);
    }
    for (const sign of [-1, 1]) {
      layer(rail, 0.09, 0.055, 2.41, 1.04 + level, 6.15, sign * 7.81);
      layer(ivory, 0.29, 2.98, 0.42, 1.68 + level, 6.84, sign * 7.56);
    }
  }
  layer(stone, 6, 0.52, 4, 6.96, -2, -2);
  for (let j = 0; j < 5; j++)
    layer(bronze, 0.15, 6.5, 0.68, 3.34, 5.27, 4.43 + j * 0.54);
}
