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
renderer.setSize(1920, 960);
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
const girl = actor();
girl.root.position.set(3188.7, 0.035, 32);
girl.root.rotation.y = Math.PI;
scene.add(girl.root);
const smooth = T.MathUtils.smoothstep;
const city = new V(3188.7, 1.12, 32);
window.descent = (frame) => {
  const u = frame / 263;
  time.value = frame / 24 + 1;
  const k = 0.48 * u + 0.52 * smooth(u, 0, 1);
  const d = 4.7 * Math.exp(12.43 * (1 - k));
  const arc = smooth(u, 0, 0.35);
  const landing = smooth(u, 0.59, 0.975);
  const pitch = 0.59 + 0.79 * arc - 1.24 * landing;
  const yaw = 1.37 - 1.3 * smooth(u, 0.075, 0.54);
  const target = city.clone();
  target.y +=
    radius * (1 - smooth(u, 0, 0.206)) +
    Math.min(96, d * 0.067) * (1 - landing);
  cam.position
    .set(
      d * Math.cos(pitch) * Math.sin(yaw),
      d * Math.sin(pitch),
      d * Math.cos(pitch) * Math.cos(yaw),
    )
    .add(target);
  cam.lookAt(target);
  cam.rotateZ(-0.19 * Math.sin(u * 6.28));
  cam.fov = 56 + 13 * Math.sin(Math.PI * u) - 7 * landing;
  cam.near = Math.max(0.045, d * 0.002);
  cam.far = Math.max(10800, d * 3 + 1.6e6 * smooth(d, 3400, 22000));
  cam.updateProjectionMatrix();
  dome.position.copy(cam.position);
  dome.scale.setScalar(cam.far / 1380);
  world.water.material.uniforms.altitude.value = cam.position.y;
  scene.fog.density = 0.00000012 + 0.00022 / (1 + Math.pow(d / 1580, 1.55));
  world.city.update(new V(city.x, cam.position.y, city.z));
  girl.pose(time.value, 0, 0, 0);
  finish(scene, cam, 3);
  return renderer.domElement.toDataURL("image/jpeg", 0.97);
};
