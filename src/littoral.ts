import { variety, canopyTint, closeTrees, forkedTrunk } from "./canopy";
import { blade, grassMaterial } from "./blades";
import { T, batch, rng, lit, time, noise } from "./kit";
import { attach, bendInstances, radius, wrap } from "./habitat";
import { leafy } from "./wind";

export function coastSurfaces() {
  const loader = new T.TextureLoader();
  const textures: T.Texture[] = [];
  function scan(id: string, normal = false) {
    const map = loader.load(
      "/coast/" + id + (normal ? "_nor_gl" : "_Diffuse") + ".jpg",
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    if (!normal) map.colorSpace = T.SRGBColorSpace;
    textures.push(map);
    return map;
  }
  const sand = scan("damp_beach_sand"),
    sandN = scan("damp_beach_sand", true);
  const shingle = scan("river_small_rocks"),
    shingleN = scan("river_small_rocks", true);
  const heath = scan("aerial_grass_rock"),
    heathN = scan("aerial_grass_rock", true);
  const cliff = scan("coast_land_rocks_01"),
    cliffN = scan("coast_land_rocks_01", true);
  const canopyShadow = { value: null as T.Texture | null };
  const beach = {
    sand: { value: sand },
    sandN: { value: sandN },
    shingle: { value: shingle },
    shingleN: { value: shingleN },
  };
  function material(boulder: boolean) {
    const m = new T.MeshStandardMaterial({
      roughness: 0.92,
      vertexColors: !boulder,
    });
    m.customProgramCacheKey = () => (boulder ? "weathered" : "heath");
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, beach, {
        heath: { value: heath },
        heathN: { value: heathN },
        cliff: { value: cliff },
        cliffN: { value: cliffN },
        canopyShadow,
      });
      s.uniforms.clock = time;
      s.vertexShader =
        "varying vec3 site;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `
 #ifdef USE_INSTANCING
 site=(instanceMatrix*vec4(transformed,1.)).xyz;
 #else
 site=transformed;
 #endif
 #include <project_vertex>`,
        );
      s.fragmentShader =
        "varying vec3 site; uniform sampler2D canopyShadow,sand,sandN,shingle,shingleN,cliff,cliffN,heath,heathN;uniform float clock;\n" +
        noise +
        "\n" +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
 float h=site.y-site.z*site.z/${(2 * radius).toFixed(1)};
 vec2 q=site.xz;
 float scatter=n(q*.34)+.4*n(q*1.6);
 float flood=.064*sin(q.x*.76+clock*1.74)+.047*sin(q.y*.91-clock*2.3);
 float wet=1.-smoothstep(.12,.74,h-flood+.11*scatter);
 vec2 grain=q*.26;
 vec2 gravel=q*.52;
 float stony=smoothstep(.39,.98,scatter+.18*sin(q.y*.154));
 vec3 beach=mix(texture2D(sand,grain).rgb,texture2D(shingle,gravel).rgb,stony);
 vec3 beachBump=mix(texture2D(sandN,grain).xyz,texture2D(shingleN,gravel).xyz,stony);
 vec2 face=(q+vec2(.4,1.32)*h)*.215;
 vec3 ledge=texture2D(cliff,face).rgb*vec3(1.45,1.21,1.04)*(.71+.39*n(vec2(q.x*.43,h*5.6+q.y*.16)));
 vec3 ledgeBump=texture2D(cliffN,face).xyz;
 float bank=${boulder ? "1." : "smoothstep(.9,2.7,h+scatter)"};
 float green=${boulder ? "0." : "smoothstep(2.35,4.6,h+scatter+1.5*n(q*.05))"};
 ${boulder ? "" : "if(q.y < -579.){green=max(green,vColor.b);wet*=1.-vColor.b;}"}
 vec2 root=q*.023+vec2(.021,-.013)*scatter;
 vec3 meadow=texture2D(heath,root).rgb*vec3(.82,1.94,.92)*(.47+.85*n(q*.034));
 vec3 terrain=mix(mix(beach*1.18,ledge,bank),meadow,green);
 vec3 relief=mix(mix(beachBump,ledgeBump,bank),texture2D(heathN,root).xyz,green)*2.-1.;
 diffuseColor.rgb=terrain*(1.-.46*wet);
 float swash=exp(-abs(h-flood+.05*scatter)*22.)*smoothstep(.33,.92,n(q*6.+flood)+.42*n(q*12.));
 totalEmissiveRadiance+=vec3(.37,.49,.54)*swash*(1.-green);
 ${boulder ? "" : "diffuseColor.rgb*=(.76+.42*vColor.r)*(1.-.84*texture2D(canopyShadow,(vec2(q.x+4500.,-q.y)+3.)/12288.).r);"}
 `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
 normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,.0,relief.y)*.58);
 roughnessFactor=mix(.93,.27,wet);
 `,
          );
    };
    return m;
  }
  return {
    shade(trees: number[][]) {
      canopyShadow.value = forestShade(trees);
      textures.push(canopyShadow.value);
    },
    beach,
    powder: () => [scan("snow_02"), scan("snow_02", true)],
    bluff: material(true),
    land: material(false),
    dispose() {
      textures.forEach((m) => m.dispose());
    },
  };
}
export function woodland(
  scene: T.Scene,
  trees: number[][],
  height: (x: number, z: number) => number,
) {
  const rand = rng(481);
  const details = closeTrees(scene);
  const map = new T.TextureLoader().load("/models/foliage.png");
  map.colorSpace = T.SRGBColorSpace;
  const leaves = leafy(
    new T.MeshBasicMaterial({
      map,
      alphaTest: 0.255,
      side: T.DoubleSide,
      alphaToCoverage: true,
    }),
    "card",
  );
  const cards = new T.PlaneGeometry(1, 1, 3, 2).translate(0, 0.5, 0);
  // Curl outer branch tips away from the central trunk.
  const cp = cards.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i),
      v = cp.getY(i);
    cp.setZ(i, (0.115 - 0.86 * x * x) * v);
  }
  const bark = lit(0x655447, 0, 0.89);
  const trunk = forkedTrunk();
  const groves = new Map<number, number[][]>();
  for (const tree of trees) {
    details.add(tree);
    const tile = Math.floor(tree[0] / 850) * 100 + Math.floor(tree[2] / 850);
    if (!groves.has(tile)) groves.set(tile, []);
    groves.get(tile)!.push(tree);
  }
  const visibility: ((p: T.Vector3) => void)[] = [];
  for (const grove of groves.values()) {
    const stems = batch(scene, trunk, bark, grove.length, (o, i) => {
      const [x, y, z, w] = grove[i];
      o.position.set(x, y, z);
      o.scale.setScalar(w);
      o.rotation.y = x;
    });
    bendInstances(stems);
    const bounds = new T.Box3().setFromObject(stems).expandByScalar(24);
    const shrubs = grove.filter(
      ([x, , z]) => Math.sin(x * 0.105 - z * 0.082) > 0.05,
    );
    if (shrubs.length) {
      const brush = batch(scene, cards, leaves, shrubs.length * 4, (o, i) => {
        const [x, , z, w] = shrubs[Math.floor(i / 4)];
        const a = Math.floor((i % 4) / 2) * 2.4 + x,
          dx = x + Math.cos(a) * w * 0.62,
          dz = z + Math.sin(a) * w * 0.62;
        o.position.set(dx, height(dx, dz) - 0.28, dz);
        o.rotation.set(0.18 + rand() * 0.22, a + (i % 2) * 1.57, 0.06, "YXZ");
        o.scale.set(2.1 + rand() * 1.6, 1.65 + rand() * 1.1, 1.6);
      });
      bendInstances(brush);
      const tone = new T.Color();
      for (let i = 0; i < brush.count; i++)
        brush.setColorAt(
          i,
          tone.setRGB(
            0.97 + rand() * 0.84,
            0.83 + rand() * 0.51,
            0.42 + rand() * 0.51,
          ),
        );
      visibility.push((p) => {
        brush.visible = bounds.distanceToPoint(p) < 720;
      });
    }
    const canopy = batch(scene, cards, leaves, grove.length * 3, (o, i) => {
      const [x, y, z, w] = grove[i % grove.length];
      o.position.set(x, y + w * 0.2 - 0.2, z);
      const a = Math.floor(i / grove.length);
      o.rotation.set(
        a === 2 ? 0.12 + 0.05 * rand() : 0.035 + 0.055 * rand(),
        x + 1.047 * a,
        0.14 * (rand() - 0.5),
        "YXZ",
      );
      o.scale.set(
        w * (1.58 + 0.55 * rand()),
        w * (1.91 + 0.27 * rand()),
        w * 1.5,
      );
    });
    for (let j = 0; j < grove.length; j++) {
      const [x, , z] = grove[j];
      const sun = 0.55 + 0.26 * Math.sin(0.05 * x + 0.071 * z) + rand() * 0.44;
      const tone = new T.Color(0.96 + 0.45 * rand(), 1.06, 0.74 + 0.55 * rand())
        .multiplyScalar(sun)
        .multiply(canopyTint(variety(x, z)));
      for (let k = 0; k < 3; k++) canopy.setColorAt(j + k * grove.length, tone);
    }
    bendInstances(canopy);
    // Secondary boughs break up the silhouette of near trees.
    const outer = batch(scene, cards, leaves, grove.length * 4, (o, k) => {
      const [x, y, z, w] = grove[Math.floor(k / 4)];
      const a = x + k * 1.571,
        off = 0.28 * w;
      o.position.set(
        x + Math.cos(a) * off,
        y + w * (0.41 + 0.16 * rand()),
        z + Math.sin(a) * off,
      );
      o.rotation.set(
        0.11 + rand() * 0.44,
        1.57 - a,
        (rand() - 0.5) * 0.88,
        "YXZ",
      );
      o.scale.set(w * (0.8 + 0.78 * rand()), w * (0.53 + 0.46 * rand()), w);
    });
    bendInstances(outer);
    grove.forEach((tree, i) => {
      details.proxy(tree, stems, i, 1);
      details.proxy(tree, outer, i * 4, 4);
      for (let k = 0; k < 3; k++)
        details.proxy(tree, canopy, i + k * grove.length, 1);
    });
    for (let i = 0; i < outer.count; i++) {
      const tree = grove[Math.floor(i / 4)];
      outer.setColorAt(i, canopyTint(variety(tree[0], tree[2])));
    }
    // Cull before the renderer builds its draw list. One crown plane per
    // tree comes first so thinning never removes an entire hillside.
    visibility.push((p) => {
      const distance = bounds.distanceToPoint(p);
      outer.visible = distance < 390;
      stems.visible = distance < 6100;
      canopy.visible = distance < 6100;
      canopy.count = Math.ceil(
        grove.length * (3 - 1.8 * T.MathUtils.smoothstep(distance, 1150, 4900)),
      );
    });
  }
  const eye = new T.Vector3();
  return (p: T.Vector3) => {
    wrap(eye.copy(p));
    for (const update of visibility) update(eye);
    details.update(p);
  };
}

// Lightweight baked sky occlusion for groves. The map uses the same
// horizontal frame as the land and does not move when the camera turns.
export function forestShade(trees: number[][]) {
  const n = 2048,
    bytes = new Uint8Array(n * n);
  for (const [x, , z, w] of trees) {
    const cx = (x + 4500 + w * 0.26) / 6,
      cy = (-z - w * 0.48) / 6,
      r = w * 0.24;
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let i = Math.floor(cx - r); i <= cx + r; i++) {
        const k = y * n + i;
        const f = Math.max(0, 1 - ((i - cx) ** 2 + (y - cy) ** 2) / (r * r));
        bytes[k] = Math.min(242, bytes[k] + 184 * f * f);
      }
  }
  const m = new T.DataTexture(bytes, n, n, T.RedFormat);
  m.minFilter = T.LinearMipmapLinearFilter;
  m.magFilter = T.LinearFilter;
  m.generateMipmaps = true;
  m.needsUpdate = true;
  return m;
}
export function villa() {
  const m = lit(0xbeb4a2, 0.18, 0.48);
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 house;varying float seed;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 house=position*vec3(14.,length(instanceMatrix[1].xyz),11.);
 seed=instanceMatrix[3].x;
 `,
      );
    s.fragmentShader =
      "varying vec3 house;varying float seed;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 vec2 bay=vec2((house.x+house.z)*.47,house.y/3.2);
 float litRoom=fract(723.21*sin(seed+floor(bay.y)*11.+floor(bay.x*.49)*4.));
 vec2 trim=abs(fract(bay)-.5);
 float glass=(1.-smoothstep(.403,.47,trim.x))*(1.-smoothstep(.28,.34,trim.y));
 vec3 pane=mix(vec3(.029,.076,.108),vec3(.99,.546,.213),step(.64,litRoom));
 diffuseColor.rgb=mix(diffuseColor.rgb,pane,glass)*smoothstep(-4.8,-.8,house.y);
 totalEmissiveRadiance+=.76*glass*pane;
 `,
      );
  };
  return m;
}

// Sample the same triangles used for rendering the harbour landscape.
export function terrainSampler(
  distance: (x: number, z: number) => number,
  height: (x: number, z: number) => number,
) {
  return function ground(x: number, z: number) {
    const a = Math.floor(x / 10) * 10,
      b = Math.floor(z / 10) * 10,
      u = (x - a) / 10,
      v = (z - b) / 10;
    const h = (x: number, z: number) => {
      const d = distance(x, z);
      return (d < 0 ? Math.max(-4, d * 0.136) : height(x, z)) - 0.11;
    };
    if (u + v < 1)
      return h(a, b) * (1 - u - v) + u * h(a + 10, b) + v * h(a, b + 10);
    return (
      (u + v - 1) * h(a + 10, b + 10) +
      (1 - u) * h(a, b + 10) +
      (1 - v) * h(a + 10, b)
    );
  };
}
// Load the small stones and sedge clumps only around the observer.
// Match the diagonal used by PlaneGeometry so roots touch the actual slope.
export function littoralDetail(
  scene: T.Scene,
  distance: (x: number, z: number) => number,
  height: (x: number, z: number) => number,
) {
  const ground = terrainSampler(distance, height);
  const stone = new T.IcosahedronGeometry(1, 1),
    gravel = lit(0x908172, 0.04, 0.77);
  const rush = blade(),
    reed = grassMaterial();
  const dummy = new T.Object3D(),
    tone = new T.Color();
  const tiles = Array.from({ length: 25 }, () => {
    const rocks = new T.InstancedMesh(stone, gravel, 540);
    const grass = new T.InstancedMesh(rush, reed, 3900);
    rocks.count = grass.count = 0;
    scene.add(rocks, grass);
    return { rocks, grass, i: Infinity, j: Infinity };
  });
  return (p: T.Vector3) => {
    const i0 = Math.floor(p.x / 24),
      j0 = Math.floor(p.z / 24);
    const near = p.z < -565 && p.y < 56 && Math.abs(distance(p.x, p.z)) < 104;
    for (const { grass, rocks } of tiles) grass.visible = rocks.visible = near;
    if (!near) return;
    for (let i = i0 - 2; i <= i0 + 2; i++)
      for (let j = j0 - 2; j <= j0 + 2; j++) {
        const tile = tiles[(((i % 5) + 5) % 5) * 5 + (((j % 5) + 5) % 5)];
        if (tile.i === i && tile.j === j) continue;
        tile.i = i;
        tile.j = j;
        const { rocks, grass } = tile;
        const random = rng(Math.imul(i, 73536193) ^ Math.imul(j, 34257861));
        rocks.count = grass.count = 0;
        for (let k = 0; k < 535; k++) {
          const x = (i + random()) * 24,
            z = (j + random()) * 24,
            d = distance(x, z);
          if (d < -2 || d > 64) continue;
          const h = ground(x, z);
          const band =
            Math.sin(0.87 * x + 0.61 * z) + Math.sin(0.34 * z - 0.51 * x);
          if (d < 9 && band > -0.84) {
            const r = 0.045 + 0.54 * random() ** 4;
            dummy.position.set(x, Math.max(-0.16, h) + 0.016, z);
            dummy.scale.set(
              r,
              r * (0.31 + random() * 0.54),
              r * (0.44 + random() * 0.52),
            );
            dummy.rotation.set(
              0.19 * random(),
              random() * 6.28,
              random() * 0.4,
            );
            attach(dummy);
            dummy.updateMatrix();
            rocks.setColorAt(
              rocks.count,
              tone.setScalar((0.38 + random() * 0.6) * (d < 1 ? 0.47 : 1)),
            );
            rocks.setMatrixAt(rocks.count++, dummy.matrix);
          } else if (d > 4 && band > -0.66 && grass.count < 3880) {
            const len = (0.32 + random() * 0.57) * (1 + 0.17 * band);
            for (let r = 0; r < 16; r++) {
              const dx = 0.51 * (random() - 0.5),
                dz = 0.51 * (random() - 0.5);
              dummy.position.set(x + dx, h - 0.063, z + dz);
              dummy.scale.set(1, len * (0.54 + 0.59 * random()), 1);
              dummy.rotation.set(0, 6.28 * random(), 0);
              attach(dummy);
              dummy.updateMatrix();
              grass.setMatrixAt(grass.count++, dummy.matrix);
            }
          }
        }
        if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
        for (const m of [rocks, grass]) {
          m.instanceMatrix.needsUpdate = true;
          m.computeBoundingSphere();
        }
      }
  };
}
