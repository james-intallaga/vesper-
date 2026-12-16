import { T, V, box, lit, glow, sky, environment } from "./kit";
import { prepareModels } from "./workshop";
import { wheel, vehicle } from "./hull";
import { actor } from "./cast";
import { metresPerUnit } from "./dimensions";
await prepareModels();
const s = new T.Scene(),
  camera = new T.PerspectiveCamera(52, 2, 0.035, 3e6),
  r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1920, 960);
document.body.append(r.domElement);
s.environment = environment();
s.environmentIntensity = 0.93;
const light = new T.DirectionalLight(0xffd7a9, 3.8);
light.position.set(-8, 5, 4);
s.add(light, new T.HemisphereLight(0xabbfff, 0x6e4534, 0.83));
const dome = sky(s, 0);
dome.material.uniforms.space.value = true;
dome.scale.setScalar(1900);
const ring = wheel(s, false, true);
ring.base.scale.setScalar(metresPerUnit);
ring.base.position.set(0, 8.68 * metresPerUnit, -0.241 * metresPerUnit);
const hero = actor();
hero.root.rotation.y = 2.76;
s.add(hero.root);
const deck = new T.Group();
s.add(deck);
const metal = lit(0x475466, 0.71, 0.29),
  silver = lit(0xcfd4da, 0.45, 0.33),
  lamp = glow(0xffb647);
box(deck, metal, 0, -0.22, -27, 14, 0.4, 70);
for (let j = 0; j < 22; j++) {
  const z = 6 - j * 3;
  for (const sign of [-1, 1]) {
    box(deck, silver, sign * 3.35, -0.047, z, 6.65, 0.09, 2.976);
    box(deck, lamp, sign * 1.21, 0.004, z, 0.032, 0.01, 2.79);
    box(deck, metal, sign * 5.2, 0.3, z, 0.093, 0.82, 0.13);
    box(deck, metal, sign * 5.2, 0.7, z, 0.08, 0.063, 3);
    box(deck, lamp, sign * 5.2, 0.75, z, 0.055, 0.036, 2.96);
  }
}
// Nested maintenance platforms provide scale cues on the way out.
for (let level = 0; level < 3; level++) {
  const k = 10 ** level,
    base = -4 * k,
    back = -36 * k;
  box(deck, metal, 0, base - 2 * k, back, 112 * k, 4 * k, 106 * k);
  for (let sign of [-1, 1]) {
    box(deck, silver, sign * 46 * k, base + 3 * k, back, 8 * k, 8 * k, 108 * k);
    box(
      deck,
      lamp,
      sign * 46 * k,
      base + 7.1 * k,
      back,
      0.82 * k,
      0.1 * k,
      108 * k,
    );
    for (let j = 0; j < 12; j++) {
      box(
        deck,
        silver,
        sign * (13 + 2.3 * j) * k,
        base,
        back,
        2.22 * k,
        0.21 * k,
        105 * k,
      );
      box(
        deck,
        metal,
        sign * 41 * k,
        base + 6 * k,
        (12 - 8 * j) * k,
        1.5 * k,
        14 * k,
        2 * k,
      );
      box(
        deck,
        lamp,
        sign * 41 * k,
        base + 13 * k,
        (12 - 8 * j) * k,
        1.51 * k,
        0.68 * k,
        2 * k,
      );
    }
  }
}
const shuttle = vehicle(deck, true);
shuttle.position.set(-10, 3, -17);
shuttle.rotation.y = -0.55;
const step = T.MathUtils.smoothstep;
window.harvest = (t) => {
  const u = t / 12,
    k = step(u, 0.14, 0.97),
    d = 3.7 * Math.exp(12.84 * k) + 5 * step(u, 0, 0.28);
  hero.pose(t, 0, 0, -0.22);
  shuttle.position.y = 3 + 0.15 * Math.sin(t * 2);
  const swing = 0.33 - 0.53 * step(u, 0, 0.68),
    rise = 0.39 * step(u, 0.19, 0.55) * (1 - step(u, 0.74, 1));
  camera.position.set(-1.1 + swing * d, 0.42 + d * rise, d);
  camera.near = Math.max(0.045, d * 0.003);
  camera.fov = 49 + 14 * Math.sin(u * Math.PI) - 3 * step(u, 0.78, 1);
  camera.lookAt(
    new V(
      -0.42,
      1.03 +
        Math.min(
          8.68 * metresPerUnit,
          d * (0.067 + 0.347 * step(u, 0.08, 0.42)),
        ),
      0,
    ),
  );
  camera.rotateZ(-0.16 * Math.sin(u * Math.PI));
  camera.updateProjectionMatrix();
  dome.position.copy(camera.position);
  r.render(s, camera);
  return r.domElement.toDataURL("image/jpeg", 0.97);
};
