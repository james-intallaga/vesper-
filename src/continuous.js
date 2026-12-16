import { T, V, sky, environment, time } from "./kit";
import { prepareModels, bakes } from "./workshop";
import { meadow } from "./meadow";
import { optics } from "./optics";
import { radius } from "./dimensions";
import { actor } from "./cast";
await prepareModels();
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(58, 2, 0.04, 3e6);
const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerWidth / 2);
document.body.append(renderer.domElement);
const finish = optics(renderer);
scene.environment = bakes.skyline || environment();
scene.environmentIntensity = 0.79;
const dome = sky(scene, 0),
  world = meadow(scene, false);
world.car.visible = false;
const sun = new T.DirectionalLight(0xffd5aa, 3.35);
sun.position.set(-7, 4, 2);
scene.add(sun, new T.HemisphereLight(0xdfebff, 0x9583a3, 1.42));
const arriving = location.search.includes("part=arrival");
const girl = actor();
girl.root.position.set(3188.7, 0.035, 32);
girl.root.rotation.y = Math.PI;
girl.root.visible = !arriving;
scene.add(girl.root);
const smooth = T.MathUtils.smoothstep;

// Keep the planet fixed in world coordinates through the entire pullback.
const earth = new V(-6700000, -1100000, 1800000);
const mat = dome.material;
mat.uniforms.home = { value: earth };
mat.fragmentShader =
  "uniform vec3 home;\n" +
  mat.fragmentShader.replace(
    "c=planet(c,d,vec3(-.95,.68,-.32),.44,sunAxis);",
    `
  vec3 off=home-cameraPosition;
  c=planet(c,d,off,asin(min(.999,6371000./length(off))),normalize(vec3(.67,.65,-.41)));
`,
  );
const city = new V(2500, 10, 89);
if (arriving) {
  cam.position.set(2640, 300, 80);
  world.reflect(renderer, cam);
}
function arrival(t) {
  // Glide around the entire wheel, then ease into the logarithmic descent.
  const circ = smooth(t, 0, 8);
  const u =
    smooth(t, 6, 27) * 0.32 + 0.68 * T.MathUtils.clamp((t - 6) / 21, 0, 1);
  const k = 0.48 * u + 0.52 * smooth(u, 0, 1);
  const d = 127.53 * Math.exp(9.14 * (1 - k)) * (1 + 0.22 * (1 - circ));
  const landing = smooth(u, 0.62, 1);
  const pitch =
    0.59 - 0.72 * (1 - circ) + 0.79 * smooth(u, 0, 0.35) - 1.254 * landing;
  const yaw =
    1.37 - 0.86 * (1 - circ) - 1.14 * smooth(u, 0.06, 0.55) + 0.994 * landing;
  const target = city.clone();
  target.x += 140 * (1 - landing);
  target.y +=
    radius * (1 - smooth(u, 0, 0.23)) + Math.min(96, d * 0.067) * (1 - landing);
  cam.position
    .set(
      d * Math.cos(pitch) * Math.sin(yaw),
      d * Math.sin(pitch),
      d * Math.cos(pitch) * Math.cos(yaw),
    )
    .add(target);
  cam.lookAt(target);
  cam.rotateZ(-0.15 * Math.sin(u * 6.283));
  cam.fov = 56 + 12 * Math.sin(Math.PI * u) - 2 * landing;
  if (t >= 27) {
    const j = (t - 27) / 5;
    cam.position.set(2619 - 65 * j, 26 - 21 * j, 132 - 13 * j);
    cam.lookAt(2500 + 4 * j, 10, 89 + 17 * j);
  }
  const dusk = smooth(t, 21, 29);
  climate.daylight.value = 1 - 0.91 * dusk;
  sun.intensity = 3.35 - 2.41 * dusk;
  world.city.update(cam.position);
  return d;
}
window.continuous = (t) => {
  time.value = t + 1;
  const d = arriving ? arrival(t) : outward(t);
  cam.near = Math.max(0.025, d * 0.0009);
  cam.far = Math.max(10800, d * 3 + 1.6e6 * smooth(d, 3400, 22000));
  cam.updateProjectionMatrix();
  mat.uniforms.space.value = d > 12000;
  dome.position.copy(cam.position);
  dome.scale.setScalar(cam.far / 1380);
  world.water.material.uniforms.altitude.value = cam.position.y;
  scene.fog.density = 0.00022 / (1 + Math.pow(d / 1580, 1.55));
  finish(scene, cam, 3);
  return renderer.domElement.toDataURL("image/jpeg", 0.97);
};
import { orchard } from "./orchard";
import { reach } from "./gesture";
import { climate } from "./climate";
const grove = new T.Group();
if (!arriving) scene.add(grove);
const fruit = arriving
  ? null
  : orchard(grove)
      .ripe.filter((a) => a.v.x > 0 && a.v.z > 0)
      .sort((a, b) => a.v.x - b.v.x)[0];
if (!arriving) {
  grove.position.x = 118;
  fruit.v.x += 118;
  grove.updateMatrixWorld();
  sun.position.set(4, 6, -5);
}
function outward(t) {
  const v = fruit.v,
    o = girl.root;
  o.position.set(v.x + 0.32, 0, v.z - 0.395);
  o.rotation.set(0, -0.29, 0);
  girl.pose(t, 0, 0, -0.05);
  const hold = smooth(t, 1.6, 4),
    release = smooth(t, 5, 7.4);
  const goal = v
    .clone()
    .lerp(new V(o.position.x - 0.18, 1.245, o.position.z + 0.314), release);
  const hand = reach(o, goal, hold, smooth(t, 3.84, 4.52), t, release);
  fruit.m.position
    .copy(v)
    .lerp(hand, smooth(t, 4.14, 4.62))
    .sub(grove.position);
  fruit.m.rotation.z = -0.34 * smooth(t, 4, 5.1) + 0.26 * release;
  // A single dolly, with the lens anchored on the fruit until the orchard fills the frame.
  const push = smooth(t, 0, 4.8),
    pull = 0.855 * smooth(t, 5.2, 29.8) + 0.145 * smooth(t, 27, 35.5);
  const d = 4.23 - 3.75 * push + 0.48 * Math.expm1(17.52 * pull);
  const pitch =
    0.11 + 0.16 * push + 0.99 * smooth(t, 9, 17) - 1.07 * smooth(t, 21, 26.5);
  const yaw =
    0.31 -
    1.14 * push +
    1.09 * smooth(t, 5.7, 12) +
    1.09 * smooth(t, 17, 27) +
    0.4 * smooth(t, 27, 35);
  const aim = fruit.m.position.clone().add(grove.position);
  aim.lerp(new V(o.position.x, 1.19, o.position.z), 0.94 * (1 - push));
  aim.y += radius * smooth(d, 85000, 975000);
  aim.lerp(earth, 0.93 * smooth(t, 27.4, 34.5));
  cam.position
    .set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    )
    .multiplyScalar(d)
    .add(aim);
  cam.lookAt(aim);
  cam.rotateY(-0.163 * smooth(t, 31, 35));
  cam.rotateZ(-0.14 * Math.sin(smooth(t, 13, 28) * Math.PI));
  cam.fov = 38 - 8 * push + 27 * smooth(t, 7, 18) - 7 * smooth(t, 27, 35);
  grove.visible = d < 4600;
  girl.root.visible = d < 1200;
  world.city.update(cam.position);
  return d;
}
