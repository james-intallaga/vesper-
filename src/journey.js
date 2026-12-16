import { attach } from "./habitat";
import { stampGrass } from "./footprints";
import { hand } from "./gesture";
import { climate } from "./climate";
// Offline 24 fps story reel. All camera positions are in local metres.
import { T, V, time, mesh, group, noise, lit, box, glow, rng } from "./kit";
import { prepareModels, bakes, mount } from "./workshop";
import { vehicle, wheel } from "./hull";
import { create } from "./engine";
import { outlooks } from "./outlooks";
import { actor } from "./cast";
import { goldenHair } from "./strands";
import { flowingHair } from "./groom";
import { mountHorse, lowClouds, meadowRun } from "./pasture";
import { planetShader, geography } from "./planet";
import { contact } from "./streets";
const smooth = T.MathUtils.smoothstep,
  mix = T.MathUtils.lerp;
const view = (eye, target, fov = 40, roll = 0) => ({ eye, target, fov, roll });
export async function direct(canvas, part) {
  await prepareModels();
  if (part === "dock" || part === "ride") return studio(canvas, part);
  const e = create(canvas);
  e.start(part === "city" ? 0 : 1);
  e.freeze();
  if (part === "sea") return sailing(e);
  if (part === "summit") return summitShot(e);
  e.outlook(outlooks[0]);
  const { scene, hero } = e.filmSet;
  const jet = vehicle(scene, true);
  const key = new T.PointLight(0xffdfbc, 7, 6);
  scene.add(key);
  const shade = contact();
  const shadow = mesh(scene, new T.PlaneGeometry(7, 12), shade, 0, 0.05, 0);
  shadow.rotation.x = -Math.PI / 2;
  const hair = flowingHair(hero.root, false);
  return (t) => {
    const u = smooth(t, 59, 69);
    const x = 2571 + 278 * (1 - u),
      z = 85 + 24 * (1 - u),
      y = 1.01 + 116 * (1 - u) ** 1.65;
    jet.position.set(x, y, z);
    jet.rotation.set(
      -0.24 * Math.sin(u * 3.14),
      1.485,
      0.24 * Math.sin(u * 6.283),
    );
    jet.userData.configure(1800 * (1 - smooth(t, 65, 69)), 1 / 24);
    shadow.position.set(x, 0.059, z);
    shadow.rotation.z = 1.49;
    shade.opacity = 1 - smooth(y, 2, 10);
    let v;
    const walk = smooth(t, 68.9, 69.65),
      finish = smooth(t, 76.2, 77);
    const d = 9.3 * Math.min(1, (t - 69) / 7.75);
    const a = 2568.5 - d,
      b = 88 - 0.13 * d;
    key.position.set(a + 1.6, 3, b + 1.2);
    key.intensity = 6 * walk;
    if (t < 63.5)
      v = view(
        [x + 18, y + 6, z + 9],
        [x - 5, y - 2, z],
        43,
        -0.09 * Math.sin(u * 5),
      );
    else if (t < 67) v = view([x - 8, y + 5, z + 15], [x - 5, y - 0.8, z], 48);
    else if (t < 69) v = view([2559.5, 1.58, 93], [x, y + 0.1, z], 36);
    else if (t < 73) v = view([a + 3, 1.19, 90.4], [a - 1.4, 1.96, b], 43);
    else if (t < 77.4) v = view([a + 4, 1.05, 85.3], [2552, 4.72, 85], 57);
    else
      v = view(
        [2563 - 1.15 * (t - 77.4), 5.48 + 0.42 * (t - 77.4), 86.6],
        [2552, 6.55, 85],
        27,
      );
    v.pose = () => {
      const o = hero.root;
      o.visible = t >= 69;
      if (!o.visible) return;
      o.position.set(a, 0.06, b);
      o.rotation.set(0, -1.7, 0);
      hero.pose(t, walk * (1 - finish), d / 1.25, -0.25 * smooth(t, 74, 77));
      hair(t, 1 - finish);
    };
    return e.frameAt(t, v, undefined, 1 / 24);
  };
}

import { landmarks } from "./landmarks";
function sailing(e) {
  e.yacht(true);
  e.helm("Chase");
  const { boat, scene, hero } = e.filmSet;
  const port = group(scene);
  landmarks(port);
  for (const [i, g] of port.children.slice().entries()) {
    const a = i * 2.4,
      r = 80 + i * 13;
    g.position.set(
      114 + Math.sin(a) * r * 1.5,
      10,
      -1710 - Math.abs(Math.cos(a)) * r,
    );
    g.scale.setScalar(0.14 + 0.09 * Math.cos(a) ** 2);
    const { x, z } = g.position;
    box(port, lit(0x657989), x, 4, z, 54, 12, 76);
    box(port, lit(0x2a3743), x, 11, z, 38, 4 + (i % 5), (z % 3) + 25);
    for (let f = 0; f < 4; f++)
      box(port, glow(0xffd7a3), x, 10 + f * 1.05, z + 13, 36, 0.17, 1);
  }
  const quay = group(port, 116, 5.16, -1648);
  const deck = lit(0x657785, 0.28, 0.68),
    stripe = lit(0xd9cfb1),
    frame = lit(0x263a4a),
    gold = glow(0xffbf60);
  box(quay, frame, 0, 0, 0, 115, 2.31, 26);
  for (let i = -11; i <= 11; i++) {
    for (let j = -2; j <= 2; j++)
      box(quay, deck, i * 5, 1.17, j * 5.2, 4.965, 0.06, 5.17);
    box(quay, frame, i * 5, 1.54, 12.7, 0.16, 0.72, 0.16);
    box(quay, gold, i * 5, 1.93, 12.7, 0.19, 0.09, 0.19);
  }
  for (const side of [-1, 1]) {
    box(quay, stripe, 5, 1.212, 2 + side * 5.2, 14, 0.02, 0.09);
    for (let i = -3; i <= 3; i++)
      box(quay, gold, 5 + i * 2, 1.22, 2 + side * 5.38, 0.54, 0.03, 0.065);
  }
  mesh(
    quay,
    new T.RingGeometry(5.7, 5.84, 96),
    stripe,
    5,
    1.218,
    2,
  ).rotation.x = -Math.PI / 2;
  const shadow = mesh(quay, new T.PlaneGeometry(13, 8), contact(), 5, 1.245, 2);
  shadow.rotation.x = -Math.PI / 2;
  const airSteps = group(quay, 3.7, 2.71, 3.16);
  for (let i = 0; i < 8; i++) {
    box(airSteps, frame, 0, -0.18 * i, 0.31 * i, 0.98, 0.09, 0.32);
    box(airSteps, gold, 0, -0.18 * i, 0.31 * i + 0.16, 0.92, 0.024, 0.023);
  }
  for (let i = -3; i <= 3; i++) box(quay, deck, i * 18, 1.3, -8, 17.9, 0.24, 5);

  for (let i = -9; i <= 9; i++)
    box(quay, glow(0xffcd82), i * 6, 1.1, 13, 4, 0.1, 0.1);
  box(quay, lit(0x415261), 0, -3, -96, 182, 7.5, 171);
  for (let i = -8; i <= 8; i++) {
    const x = i * 10;
    box(quay, lit(0x242e3c), x, 3, -19, 9, 6, 10);
    for (let j = 0; j < 6; j++)
      box(
        quay,
        lit(0x31516c, 0.5, 0.22),
        x + j * 1.45 - 3.6,
        3,
        -13.96,
        1.37,
        4.5,
        0.14,
      );
    box(quay, deck, x, 5.93, -18, 10, 0.28, 14);
    box(quay, frame, x, 4.3, -12.9, 10, 0.29, 2.6);
    box(quay, gold, x, 4.1, -11.65, 9.91, 0.055, 0.05);
  }
  const craft = vehicle(quay, true);
  craft.position.set(5, 2.25, 2);
  craft.rotation.y = Math.PI / 2;
  port.position.z = -340;
  port.visible = false;
  quay.position.z -= 340;
  attach(quay);
  quay.position.z += 340;
  e.keys.add("KeyW");
  for (let i = 0; i < 48; i++) e.step(1 / 24);
  return (t) => {
    let v;
    if (t === 50) e.helm("Helm");
    if (t === 52) {
      e.yacht("arch");
      e.dive();
      e.keys.add("KeyW");
      e.keys.add("KeyQ");
    }
    if (t >= 52 && t < 55.5) {
      if (t > 53.3) e.keys.delete("KeyQ");
      const [x, y, z] = e.underwater.p;
      const a = (t - 52) * 0.61;
      v = view(
        [x + 3.04 * Math.cos(a), y - 0.45, z + 3.04 * Math.sin(a)],
        [x, y, z - 0.5],
        42,
      );
    }
    if (t === 55.5) {
      e.dive();
      boat.moor(116, -1895, 0);
      e.helm("Aerial");
      port.visible = true;
      e.keys.add("KeyW");
      for (let i = 0; i < 44; i++) e.step(1 / 24);
    }
    if (t >= 55.5) {
      const u = (t - 55.5) / 3.5;
      const z = boat.pos.z;
      v = view(
        [145 - 20 * u, 71 - 55 * u, z + 87 - 46 * u],
        [115, 9, z - 44],
        53,
      );
      if (t >= 57.75 && t < 61.75) {
        if (t === 57.75) e.helm("Chase");
        const r = t - 57.75,
          step = Math.min(1, Math.max(0, (r - 2.05) / 1.95));
        const z = -1979.9 - Math.min(2.05, r) * 1.34 - step * 2.35;
        const y = 6.39 + step * 1.51;
        v = view(
          [125 - r * 0.46, y + 1.63, z + 2.83],
          [119.7, y + 1.1, z - 0.8],
          38,
        );
        v.pose = () => {
          const o = hero.root;
          o.position.set(119.7, y, z);
          o.rotation.set(0, Math.PI, 0);
          hero.pose(t, 1, 1.08 * r + 0.8 * step);
          attach(o);
          hero.shadow.visible = true;
        };
      }
      if (t >= 61.75) {
        hero.shadow.visible = false;
        airSteps.visible = false;
        v = null;
        const r = (t - 61.75) / 1.25;
        shadow.material.opacity = 1 - r;
        craft.position.y = 2.25 + 14 * r * r;
        craft.position.x = 5 - 9 * r * r;
        craft.userData.configure(1760 * r, 1 / 24);
        v = view(
          [131, 8 + 10 * r, -1972],
          [119 - 6 * r, 8.1 + 13 * r * r, -1986],
          38,
        );
      }
    }
    if (t > 57.85) e.keys.delete("KeyW");
    if (t >= 57.9) e.keys.add("Space");
    return e.frameAt(t, v, undefined, 1 / 24);
  };
}
function summitShot(e) {
  const spot = outlooks.find((s) => s.id === "aurelia");
  e.outlook(spot);
  const { hero, footing } = e.filmSet;
  e.step(0.04);
  const { x, z } = spot,
    y = footing(x, z);
  console.log("peak", x, y, z);
  return (t) => {
    const u = (t - 80) / 5;
    const dist = 3.75 + 2 * u + 620 * u ** 5;
    const a = 0.4 - 0.58 * u;
    const v = view(
      [
        x + dist * Math.cos(a),
        y + 1.23 + dist * (0.02 + 0.54 * u * u),
        z + dist * Math.sin(a),
      ],
      [x, y + 1.34 + dist * 0.08, z],
      35 + 25 * u,
    );
    v.pose = () => {
      hero.root.rotation.set(0, -2.28, 0);
      hero.root.position.set(x, y + 0.035, z);
      hero.pose(t);
    };
    return e.frameAt(t, v, undefined, 1 / 24);
  };
}

function studio(canvas, part) {
  const r = new T.WebGLRenderer({ canvas, antialias: true });
  r.setSize(innerWidth, innerHeight);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(42, 2, 0.025, 1200);
  scene.environment = bakes.skyline;
  scene.environmentIntensity = 0.43;
  const dock = part === "dock";
  const sun = new T.DirectionalLight(0xffe3bd, 2.48);
  scene.add(
    sun,
    sun.target,
    new T.HemisphereLight(0xfff8ed, 0xd3ae89, dock ? 0.63 : 1.32),
  );
  sun.position.set(-6, 7, 3);
  const dome = mesh(
    scene,
    new T.SphereGeometry(750, 64, 48),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        geography: { value: geography() },
        t: time,
        earthAxis: { value: new V(0, 0, 1) },
        space: { value: dock },
      },
      vertexShader:
        "varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float t;uniform bool space;varying vec3 d;${noise}${planetShader}
 void main(){
 vec3 ray=normalize(d);
 vec2 p=ray.xy*235.;
 vec3 stars=vec3(.002,.004,.016)+step(.961,hash(floor(p)))*exp(-60.*dot(fract(p)-.5,fract(p)-.5));
 vec3 c=space?stars:mix(vec3(1.,.78,.5),vec3(.05,.26,.64),smoothstep(-.06,.42,ray.y));
 vec3 earth=planet(c,ray,space?vec3(-.4,-.57,1.):vec3(-.43,.173,1.),space?.63:.10,normalize(vec3(-.8,.83,-.69)));
 gl_FragColor=vec4(mix(c,earth,space?1.:.83),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  const moonTex = new T.TextureLoader().load("/models/lroc_color_2k.jpg");
  const moon = mesh(
    scene,
    new T.SphereGeometry(18, 64, 32),
    new T.MeshStandardMaterial({ map: moonTex, fog: false }),
  );
  moon.visible = !dock;
  const draw = dock ? docking(scene) : riding(scene, sun, r);
  return (t) => {
    time.value = t;
    const v = draw(t);
    cam.position.fromArray(v.eye);
    cam.lookAt(...v.target);
    cam.rotateZ(v.roll);
    cam.fov = v.fov;
    cam.updateProjectionMatrix();
    dome.position.copy(cam.position);
    moon.position.copy(cam.position).add(new V(-72, 108, 535));
    r.render(scene, cam);
    return canvas.toDataURL("image/jpeg", 0.97);
  };
}
function docking(scene) {
  const station = group(scene);
  const { berth } = wheel(new T.Group());
  const metal = lit(0x404d60, 0.63, 0.39),
    trim = lit(0xafb6b7),
    window = glow(0xffd396);
  box(station, metal, 0, 0, -10, 350, 185, 18);
  for (let j = -8; j <= 8; j++) {
    const x = j * 18;
    box(station, trim, x, 0, -1, 15.8, 182, 1.4);
    for (let i = -10; i <= 10; i++) {
      box(station, metal, x, i * 8, 0.22, 16, 6.6, 1.2);
      for (let k = 0; k < 7; k++)
        box(
          station,
          (i * k + j) % 4 ? window : metal,
          x + k * 2 - 6,
          i * 8 + 1,
          0.9,
          1.69,
          0.51,
          0.14,
        );
    }
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      box(station, metal, side * (17 + 3 * j), 0, 1, 2.4, 183, 13 - j * 2);
      box(
        station,
        glow(0x80ddff),
        side * (17 + 3 * j),
        0,
        7.6 - j,
        0.14,
        182,
        0.3,
      );
    }
  }

  scene.add(berth);
  berth.scale.setScalar(7);
  berth.position.set(0, 7.53, 0);
  const ship = vehicle(scene, true);
  const shade = contact();
  const shadow = mesh(scene, new T.PlaneGeometry(8, 14), shade);
  shadow.rotation.x = -Math.PI / 2;
  const lamp = new T.PointLight(0x8fd8ff, 42, 14);
  lamp.position.set(2, 5, 18);
  scene.add(lamp);
  return (t) => {
    const u = (t - 25) / 6,
      k = 1 - u;
    const z = 18 + 67 * k ** 2.65,
      y = 1.31 + 3.3 * k * k;
    ship.position.set(0, y, z);
    ship.rotation.x = -0.093 * k;
    ship.userData.configure(2650 * k * k, 1 / 24);
    shade.opacity = smooth(u, 0.55, 0.91);
    shadow.position.set(0, 0.021, z);
    if (t < 28)
      return view(
        [4.4 - 7 * u, y + 2.7, z + 14],
        [0, y + 0.66, z - 3],
        44,
        -0.088 * k,
      );
    return view(
      [-7.4 + 0.8 * u, 1.51 + 1.95 * k, 11 + 2 * u],
      [0, y + 0.41, z - 1],
      52,
    );
  };
}
function riding(scene, sun, r) {
  r.shadowMap.enabled = true;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 0.1,
    far: 26,
  });
  sun.shadow.normalBias = 0.012;
  scene.fog = new T.FogExp2(0xffe7b8, 0.006);
  const lawn = meadowRun(scene);
  lawn.children[0].receiveShadow = true;
  lawn.children[0].material.color.setHex(0xacbd87);
  for (let i = 0; i < 3; i++) {
    const patch = lawn.children[1].clone();
    patch.position.set(0.14 * i, 0.004 * i, 0.26 + 0.087 * i);
    lawn.add(patch);
  }
  lowClouds(scene);
  const girl = actor(),
    o = girl.root;
  scene.add(o);
  climate.daylight.value = 1;
  goldenHair(o, false);
  const hair = flowingHair(o, false);
  const horse = mountHorse(scene);
  for (const rig of [o, horse.root])
    rig.traverse((m) => {
      if (m.isMesh && !m.material.transparent) m.castShadow = true;
    });
  const reins = horse.root.children.filter(
    (m) => m.geometry?.type === "TubeGeometry",
  );
  const bones = [];
  o.traverse((b) => {
    if (b.isBone) bones.push(b);
  });
  return (t) => {
    const walk = Math.min(1, (t - 31) / 4);
    const climb = smooth(t, 35.15, 37.35);
    const run = Math.max(0, t - 37.6),
      pace = smooth(run, 0, 1.3);
    const distance =
      13 *
      (run < 1.3
        ? 1.3 * (Math.pow(run / 1.3, 3) - 0.5 * Math.pow(run / 1.3, 4))
        : run - 0.65);
    const z = 12 + distance,
      x = 1.4 * Math.sin(distance * 0.055);
    const yaw = 0.077 * Math.cos(distance * 0.055);
    o.position.set(x, 0.012, z);
    o.rotation.set(0, yaw, 0, "YXZ");
    girl.pose(t, 1 - smooth(t, 34.68, 35), walk * 4.5);
    const base = bones.map((b) => b.quaternion.clone());
    horse.pose(o, t, distance / 5.6, pace);
    reins.forEach((m) => (m.visible = climb > 0.84));
    if (climb < 1) {
      const lift = smooth(t, 35.2, 36.84),
        cross = smooth(t, 36.1, 37.3);
      o.position.lerp(
        new V(
          0.79 + 4.5 * (1 - walk),
          0.015 + 0.185 * Math.sin(climb * Math.PI),
          z - 3.45 * (1 - walk),
        ),
        1 - cross,
      );
      o.position.y += 0.74 * (lift - cross);
      o.rotation.y = mix(-0.916 - 0.52 * smooth(t, 34.7, 35.4), yaw, climb);
      o.rotation.x = 0.28 * Math.sin(Math.PI * climb);
      bones.forEach((b, i) =>
        b.quaternion.slerp(
          base[i],
          1 - (/arm|hand/.test(b.name) ? smooth(t, 34.9, 35.7) : climb),
        ),
      );
      o.getObjectByName("thigh_r").rotateX(-0.77 * Math.sin(climb * Math.PI));
      o.getObjectByName("calf_r").rotateX(1.09 * Math.sin(climb * Math.PI));
      o.getObjectByName("thigh_l").rotateZ(1.24 * Math.sin(cross * Math.PI));
      o.getObjectByName("thigh_l").rotateX(0.86 * Math.sin(cross * Math.PI));
      for (const side of [-1, 1])
        hand(
          o,
          side,
          new V(0.28, 1.49, z + 0.15 + side * 0.26),
          new V(-0.25, -0.18, 1),
          new V(0, 1, 0),
          smooth(t, 34.65, 35.4) * (1 - cross),
          0.7,
          0.025,
        );
      hair(t, 1 - walk);
    }
    stampGrass(1 / 24, climb > 0.24 ? horse.root : o, climb > 0.24);
    girl.shadow.visible = climb < 0.24;
    sun.position.set(x + 6, 7, z - 5);
    sun.target.position.set(x, 0, z);
    if (t < 35)
      return view(
        [6.86 - 2 * walk, 1.44 + 0.32 * walk, z + 4.4],
        [3.27 - 2.65 * walk, 1.05, z - 0.85 + walk],
        41,
      );
    if (t < 38)
      return view(
        [4.6, 1.26 + 0.54 * climb, z - 2.7 + 3.5 * climb],
        [0.42, 1.2 + 0.53 * climb, z],
        37,
      );
    const u = (t - 38) / 9,
      a = 1.04 + 2.05 * smooth(u, 0.05, 0.87),
      range = 5.9 + 20 * smooth(u, 0.42, 1);
    return view(
      [
        x + range * Math.sin(a),
        1.04 + u + 4.9 * u ** 4,
        z + range * Math.cos(a),
      ],
      [x, 1.43 + 3.8 * smooth(u, 0.49, 1), z + 0.34 + 2 * u],
      34 + 11 * u,
      -0.052 * Math.sin(u * 6.28),
    );
  };
}
