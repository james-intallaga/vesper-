import { blade, grassMaterial } from "./blades";
import { joinery, scanSurface } from "./joinery";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { human } from "./dimensions";
import { mount } from "./workshop";

import {
  T,
  V,
  Obj,
  group,
  ball,
  cyl,
  lit,
  box,
  tube,
  mesh,
  batch,
  rng,
  glow,
  noise,
} from "./kit";
import { flare } from "./finish";
export function timber(color: number) {
  const wood = lit(color, 0.09, 0.47);
  wood.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 grain;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngrain=position;",
      );
    s.fragmentShader =
      "varying vec3 grain;\n" +
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 vec2 timberUV=vec2(grain.x+grain.y*.73,grain.z+grain.y*.42);
 float g=fb(timberUV*vec2(43.,2.9)+.7*fb(timberUV*5.));
 diffuseColor.rgb*=.35+.72*g+.22*sin(34.*g)+.36*fb(timberUV*vec2(99.,.9));`,
      );
  };
  return wood;
}
export function earthside(p: Obj) {
  const rand = rng(1953),
    oak = timber(0x995a36),
    iron = lit(0x201b1c, 0.65),
    gold = lit(0xb37343, 0.65),
    beige = lit(0xffdfac),
    lamp = glow(0xffd28c);
  const led = new T.PointLight(0xffae59, 8, 5);
  led.position.set(-3.78, -0.5, 9);
  p.add(led);
  for (const [x, z] of [
    [9, 4],
    [13, -2],
    [-8, 0],
  ]) {
    cyl(p, oak, x, -2.24, z, 0.23, 0.34, 0.62);
  }
  function lawn() {
    const lawnRandom = rng(7083);
    const grass = grassMaterial();
    grass.vertexShader = grass.vertexShader.replace(
      "tint*=1.-.51",
      "tint*=vec3(.53,.49,.51);tint*=1.-.51",
    );
    batch(p, blade(), grass, 154000, (o) => {
      const x = lawnRandom() * 32 - 16,
        z = lawnRandom() * 28 + 1;
      o.position.set(
        x,
        ground(x, z) -
          (Math.abs(x + 7.2 + 0.026 * ((z - 18.1) / 0.69) ** 2) < 0.81 && z > 16
            ? 0.47
            : 0.014),
        z,
      );
      o.scale.y = 0.08 + lawnRandom() ** 2 * 0.19;
      o.rotation.y = 6.28 * lawnRandom();
    });
  }
  // Stillwater Lane. Keep the clearing level for the deck and shuttle,
  // then let the road descend between wooded ridges.
  const ridgeNoise = new ImprovedNoise();
  const ground = (x: number, z: number) => {
    const r = Math.hypot(x, z - 9),
      fade = T.MathUtils.smoothstep(r, 19, 92);
    return (
      -2.255 +
      fade *
        (T.MathUtils.smoothstep(r, 420, 1760) *
          (132 +
            170 * ridgeNoise.noise(x * 0.0018, z * 0.0022, 3.57) +
            61 * ridgeNoise.noise(x * 0.0049, z * 0.005, 9.2) +
            27 * ridgeNoise.noise(x * 0.015, z * 0.013, 2.4)) -
          4 +
          2 * Math.sin(x * 0.048 + z * 0.026) +
          1.8 * Math.sin(z * 0.069) +
          T.MathUtils.smoothstep(r, 130, 520) *
            (35 +
              37 * ridgeNoise.noise(x * 0.006, z * 0.005, 1.22) +
              13 * ridgeNoise.noise(x * 0.016, z * 0.013, 3.1)))
    );
  };
  lawn();
  const land = new T.PlaneGeometry(4800, 4800, 512, 512).rotateX(-Math.PI / 2);
  const vertices = land.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const stretch = (a: number) => a * (0.264 + 0.736 * (a / 2400) ** 2);
    const x = stretch(vertices.getX(i)),
      z = stretch(vertices.getZ(i));
    vertices.setXYZ(i, x, ground(x, z), z);
  }
  land.computeVertexNormals();
  const turf = lit(0x394526, 0, 0.98);
  turf.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 hill;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nhill=position;",
      );
    s.fragmentShader =
      "varying vec3 hill;\n" +
      noise +
      "\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
     float cover=fb(hill.xz*.08); diffuseColor.rgb*=.42+.91*cover+.46*n(hill.xz*2.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.097,.146),smoothstep(90.,730.,length(hill))); `,
      );
  };
  mesh(p, land, turf);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 20; i++) {
      const z = 18.4 - i * 1.9;
      box(p, oak, side * 16, -1.64, z, 0.088, 1.21, 0.088);
      if (i < 19)
        for (const y of [-1.25, -1.79])
          box(p, oak, side * 16, y, z - 0.95, 0.05, 0.104, 1.92);
    }
  }
  for (let j = 0; j < 5; j++)
    box(p, oak, -7.2, -1.46 - j * 0.17, 16.51 + j * 0.3, 2.23, 0.19, 0.315);
  const road = (z: number) =>
    -32 + 14 * Math.sin(z * 0.025) + 7 * Math.sin(z * 0.061);
  const lane = new T.PlaneGeometry(1, 1, 1, 1000),
    lp = lane.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const z = 460 - Math.floor(i / 2),
      x = road(z) + (i % 2 ? 2.65 : -2.65);
    lp.setXYZ(i, x, ground(x, z) + 0.18, z);
  }
  lane.computeVertexNormals();
  const gravel = lit(0x535056, 0, 0.92);
  gravel.side = T.DoubleSide;
  mesh(p, lane, gravel);
  const tiles = scanSurface("grey_roof_tiles", 3, 1.6, 0x909eac),
    masonry = scanSurface("medieval_blocks_02", 2.6, 0.48, 0x9d9487),
    slate = lit(0x283039, 0.35, 0.55),
    plaster = lit(0xb6a38b, 0, 0.9),
    panes = glow(0xffbc6d);
  function roof(o: Obj, w: number, d: number, y: number) {
    const rise = w * 0.34;
    for (const sign of [-1, 1]) {
      const pitch = -sign * Math.atan(0.68);
      const panel = box(
        o,
        tiles,
        sign * w * 0.25,
        y + rise * 0.5,
        0,
        w * 0.605,
        0.135,
        d,
      );
      panel.rotation.z = pitch;
      const uv = panel.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getY(i), sign > 0 ? 1 - uv.getX(i) : uv.getX(i));
      cyl(o, iron, sign * w * 0.5, y - 0.075, 0, 0.079, 0.079, d).rotation.x =
        Math.PI / 2;
      cyl(
        o,
        iron,
        sign * (w * 0.5 - 0.39),
        y * 0.47,
        -d * 0.39,
        0.052,
        0.052,
        y * 1.05,
      );
      for (const z of [-d / 2, d / 2])
        box(
          o,
          oak,
          sign * w * 0.25,
          y + rise * 0.5 - 0.09,
          z,
          w * 0.61,
          0.17,
          0.12,
        ).rotation.z = pitch;
    }
    for (const z of [-d / 2 + 0.42, d / 2 - 0.42]) {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [-w * 0.46, y - 0.06, z, w * 0.46, y - 0.06, z, 0, y + rise - 0.1, z],
          3,
        ),
      );
      g.computeVertexNormals();
      plaster.side = T.DoubleSide;
      mesh(o, g, plaster);
    }
    box(o, slate, 0, y + rise, 0, 0.18, 0.15, d + 0.08);
    box(o, masonry, -w * 0.23, y + rise * 0.59, 1, 0.46, rise + 0.87, 0.5);
    box(o, slate, -w * 0.23, y + rise * 1.09 + 0.44, 1, 0.58, 0.12, 0.63);
  }
  const village = joinery(p, true);
  const homes: number[][] = [];
  for (const [z, s] of [
    [-124, -1],
    [-82, 1],
    [-53, -1],
    [55, -1],
    [115, 1],
  ]) {
    const x = road(z) + s * 16,
      g = group(p, x, ground(x, z), z);
    homes.push([x, z]);
    g.rotation.y = rand() * 0.44 - 0.22;
    box(g, plaster, 0, 0.88, 0, 8, 4, 9);
    roof(g, 9.4, 10, 2.94);
    g.updateMatrix();
    box(g, masonry, 0, 0.09, 0, 8.13, 0.72, 9.13);
    for (const rot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const frame = g.matrix
        .clone()
        .multiply(new T.Matrix4().makeRotationY(rot));
      const z = Math.abs(Math.cos(rot)) > 0.5 ? 4.56 : 4.06;
      village.add("door_centered_small_01", frame, 0, 0, z, 0.94, 0.94);
      for (const x of [-2.43, 2.43])
        village.add("window_centered_large_02", frame, x, 0.23, z, 0.92, 1.05);
    }
    for (const side of [-1, 1])
      for (const j of [-2.4, 0, 2.4]) {
        box(g, j === 0 ? iron : panes, side * 4.02, 1.62, j, 0.06, 1.18, 1.32);
        box(g, j === 0 ? panes : iron, j, 1.62, side * 4.52, 1.43, 1.18, 0.06);
      }
  }
  village.load();
  const grove: number[][] = [];
  for (let i = 0; i < 13000; i++) {
    const a = rand() * Math.PI * 2,
      r = 30 + rand() ** 1.68 * 1190,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (
      (z > 18 && z < 57 && Math.abs(x - 7) < 16) ||
      (x > -3 && x < 11 && z < 0 && z > -86) ||
      Math.abs(x - road(z)) < 5 ||
      homes.some(([a, b]) => Math.hypot(x - a, z - b) < 10) ||
      Math.sin(x * 0.053 + z * 0.025) + Math.sin(0.067 * z) < -0.52
    )
      continue;
    grove.push([x, ground(x, z) - 0.65, z, 3 + rand() ** 2 * 12]);
  }
  const leaves = new T.TextureLoader().load("/models/canopy.png");
  leaves.colorSpace = T.SRGBColorSpace;
  const canopy = new T.MeshBasicMaterial({
    map: leaves,
    color: 0xaca098,
    alphaTest: 0.19,
    side: T.DoubleSide,
  });
  batch(
    p,
    new T.CylinderGeometry(0.09, 0.17, 1, 6),
    lit(0x392c26),
    grove.length,
    (o, i) => {
      const [x, y, z, h] = grove[i];
      o.position.set(x, y + 0.25 * h, z);
      o.scale.y = 0.21 * h;
    },
  );
  batch(p, new T.PlaneGeometry(1, 1), canopy, grove.length * 3, (o, i) => {
    const [x, y, z, h] = grove[Math.floor(i / 3)];
    o.position.set(x, y + h * 0.89, z);
    o.scale.set(h * 1.92, h * 2.24, 1);
    o.rotation.set(0.15 * Math.sin(i), i * 1.047, 0, "YXZ");
  });
  for (const [x, z] of [
    [-18, 21],
    [15, 21],
    [-23, -5],
    [22, 3],
    [-19, 34],
    [24, 44],
  ]) {
    const maple = mount(p, "Acacia", {
      bark: oak,
      jade: lit(0x324a26),
      lime: lit(0x657632),
      sage: lit(0x476349),
    });
    maple.position.set(x, ground(x, z), z);
    maple.scale.setScalar(1.7 + rand());
    maple.rotation.y = x;
  }
  for (let j = 0; j < 41; j++)
    box(
      p,
      j % 2 ? oak : timber(0x84543d),
      -0.05 - j * 0.252,
      -1.43,
      10.6,
      0.247,
      0.17,
      11.5,
    );
  box(p, oak, -3.91, -1.88, 10, 8, 0.88, 10);
  for (const z of [5, 9.8, 14.6]) {
    box(p, iron, 0.062, -0.86, z, 0.092, 1.04, 0.086);
    for (let k = 0; k < 6; k++)
      box(p, iron, 0.06, -0.5 - k * 0.14, z + 2.38, 0.011, 0.012, 4.8);
  }
  for (let k = 0; k < 6; k++)
    box(p, iron, -4, -0.5 - k * 0.14, 5, 8, 0.01, 0.012);
  box(p, oak, 0.06, -0.31, 10, 0.13, 0.085, 10);
  box(p, oak, -4, -0.31, 5, 8, 0.085, 0.13);
  for (let j = 0; j < 7; j++)
    box(p, iron, -1.4 * j, -0.86, 5, 0.085, 1.02, 0.075);
  const house = group(p, -7.21, -1.34, 10.7);
  house.name = "Stillwater Cottage";
  roof(house, human.houseWidth, human.houseDepth, 2.95);
  box(house, oak, 0, -0.48, 0, 6.65, 0.95, 7.8);
  box(house, oak, -3.26, 1.46, 0, 0.17, 2.95, 7.72);
  box(house, oak, 0, 1.46, -3.79, 6.6, 2.95, 0.16);
  const millwork = joinery(house, true);
  const amberGlass = new T.MeshStandardMaterial({
    color: 0x483729,
    emissive: 0xff9438,
    emissiveIntensity: 0.65,
    roughness: 0.21,
    metalness: 0.32,
  });
  for (const s of [1, 0]) {
    const facade = group(house, s ? 0 : 3.29, 0, s ? 3.78 : 0);
    facade.rotation.y = s ? 0 : Math.PI / 2;
    facade.updateMatrix();
    millwork.add(
      "door_centered_small_01",
      facade.matrix,
      0,
      0,
      0.23,
      0.86,
      0.92,
    );
    const width = s ? 6.62 : 7.68;
    for (let i = 0; i < 26; i++)
      box(facade, oak, 0, 0.06 + i * 0.112, 0, width, 0.109, 0.105);
    for (const sign of [-1, 1]) {
      const x = sign * width * 0.286;
      millwork.add(
        "window_centered_large_02",
        facade.matrix,
        x,
        0.25,
        0.19,
        0.93,
        1.02,
      );
      box(facade, iron, x, 1.57, 0.062, 1.78, 1.67, 0.09);
      box(facade, amberGlass, x, 1.57, 0.118, 1.65, 1.54, 0.035);
      for (const u of [-0.28, 0.28])
        box(facade, oak, x + u, 1.57, 0.156, 0.038, 1.58, 0.05);
      box(facade, oak, x, 1.67, 0.154, 1.7, 0.041, 0.05);
      box(facade, oak, x, 0.72, 0.13, 1.9, 0.1, 0.32);
    }
    box(facade, iron, 0, 1.1, 0.103, 1.16, 2.2, 0.11);
    box(facade, oak, 0, 1.08, 0.171, 0.99, 2.13, 0.06);
    box(facade, amberGlass, 0, 1.56, 0.21, 0.65, 0.82, 0.03);
    ball(facade, gold, 0.39, 1, 0.23, 0.048);
    cyl(facade, lamp, 0.79, 2.06, 0.24, 0.073, 0.073, 0.23);
    const light = new T.PointLight(0xffae56, 5, 5);
    light.position.set(0.79, 2.06, 0.59);
    facade.add(light);
  }
  // Deck stringers, newels and handrails meet the sloping footpath.
  for (const sign of [-1, 1]) {
    const x = sign * 1.07;
    box(house, oak, x, -0.53, 6.38, 0.12, 0.22, 1.84).rotation.x = 0.515;
    for (const j of [0, 4]) {
      box(house, oak, x, 0.35 - j * 0.17, 5.81 + j * 0.3, 0.106, 1.08, 0.106);
      box(house, gold, x, 0.91 - j * 0.17, 5.81 + j * 0.3, 0.14, 0.044, 0.14);
    }
    box(house, oak, x, 0.53, 6.41, 0.089, 0.09, 1.58).rotation.x = 0.515;
    box(house, oak, sign * 3.31, 1.44, 3.84, 0.14, 2.89, 0.16);
    for (let j = 0; j < 10; j++) {
      box(
        house,
        oak,
        sign * 3.49,
        2.86,
        -3.82 + j * 0.85,
        0.64,
        0.12,
        0.084,
      ).rotation.z = -sign * 0.55;
    }
  }
  const cladding = scanSurface("grey_plaster", 2.2, 1, 0xe6cdab);
  for (const sign of [-1, 1]) {
    const gable = new T.BufferGeometry();
    gable.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [-3.46, 2.9, 0, 3.46, 2.9, 0, 0, 5.42, 0],
        3,
      ),
    );
    gable.setAttribute(
      "uv",
      new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2),
    );
    gable.computeVertexNormals();
    mesh(house, gable, cladding, 0, 0, sign * 3.87).rotation.y =
      sign > 0 ? 0 : Math.PI;
  }
  millwork.load();
  for (const sign of [-1, 1])
    for (let i = 0; i < 24; i++)
      box(
        house,
        slate,
        sign * 1.9,
        4.308,
        -4.21 + i * 0.366,
        4.61,
        0.044,
        0.031,
      ).rotation.z = -sign * Math.atan(0.68);
  cyl(house, iron, 0, 3.65, 3.97, 0.42, 0.42, 0.09).rotation.x = Math.PI / 2;
  cyl(house, panes, 0, 3.65, 4.025, 0.345, 0.345, 0.03).rotation.x =
    Math.PI / 2;
  box(house, oak, 0, 3.65, 4.05, 0.05, 0.72, 0.04);
  box(house, oak, 0, 3.65, 4.05, 0.72, 0.05, 0.04);
  // Narrow footpath with staggered flagstones from the front steps.
  const stone = lit(0x797165, 0, 0.84);
  for (let i = 0; i < 20; i++) {
    const z = 18.1 + i * 0.69,
      x = -7.2 - 0.026 * i * i;
    const slab = box(p, stone, x, ground(x, z) + 0.032, z, 1.45, 0.08, 0.63);
    slab.rotation.y = -Math.atan(0.075 * i);
  }
  const steps = group(p);
  steps.name = "shuttle-steps";
  for (let j = 0; j < 3; j++) {
    cyl(
      steps,
      iron,
      4.92 + j * 0.33,
      -1.83 - 0.146 * j,
      9.55,
      0.37,
      0.37,
      0.047,
    );
    cyl(
      steps,
      lamp,
      4.92 + j * 0.33,
      -1.843 - 0.146 * j,
      9.55,
      0.374,
      0.367,
      0.021,
    );
    flare(steps, 4.92 + j * 0.33, -1.86 - 0.146 * j, 9.88, 0xff8c37, 0.76);
  }
  box(p, oak, -2.54, -1.5, 17, 2.44, 0.17, 1.85);
  for (let j = 0; j < 14; j++)
    box(p, oak, -1.77 - j * 0.125, -0.74, 16.9, 0.123, 0.08, 1.33);
  cyl(p, beige, -1.98, -0.61, 16.8, 0.087, 0.072, 0.162);
  for (const dx of [-1.84, -3.31])
    for (const dz of [16.4, 17.46])
      box(p, iron, dx, -1.02, dz, 0.063, 0.57, 0.063);
  mesh(
    p,
    new T.TorusGeometry(0.051, 0.012, 9, 31),
    beige,
    -1.89,
    -0.616,
    16.81,
  );
  box(p, lit(0x3e3240), -2.46, -0.677, 16.85, 0.43, 0.032, 0.31).rotation.y =
    0.16;
  for (let j = 0; j < 4; j++) {
    const trellis = group(p, -0.38 - 0.02 * j, -1.36, 11.32 + j * 0.38);
    cyl(trellis, oak, 0, 0.14, 0, 0.18, 0.13, 0.32);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4;
      const b = ball(
        trellis,
        i % 4 ? lit(0x435022) : lit(0xb36563),
        Math.sin(a) * 0.131,
        0.31 + 0.22 * rand(),
        Math.cos(a) * 0.13,
        0.042,
        0.124,
        0.03,
      );
      b.rotation.z = Math.sin(a) * 1.1;
    }
  }
  const roots = [
    new V(-13, -2.24, 15),
    new V(9, -2, 4),
    new V(13, -2, -2),
    new V(-8, -2, 0),
  ];
  const foliage = (color: number) =>
    new T.MeshStandardMaterial({ color, roughness: 0.68, side: T.DoubleSide });
  const crown = {
    bark: oak,
    jade: foliage(0x326842),
    lime: foliage(0x729139),
    sage: foliage(0x347767),
  };
  for (const root of roots) {
    const tree = mount(p, "Acacia", crown);
    tree.position.copy(root);
    tree.rotation.y = root.x * 4.17;
    tree.scale.setScalar(root.x < 0 ? 1.04 : 0.83);
  }
  const bushes = Array.from(
    { length: 52 },
    () => new V(rand() * 24 - 8, -2.33 + rand() * 0.4, 4.7 + rand()),
  );
  for (const m of [0x394820, 0x61733c, 0x4d462b, 0x2e2f20]) {
    batch(p, new T.IcosahedronGeometry(1), lit(m), 2100, (o, i) => {
      const h = rand() * 0.64;
      o.position
        .copy(bushes[i % 52])
        .add(new V(rand() - 0.5, h, rand() * 0.43));
      o.scale.set(0.044, 0.073 + h * 0.054, 0.055);
      o.rotation.z = rand() * 2 - 1;
    });
  }
}
