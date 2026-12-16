import { planetShader, geography } from "./planet";
import { noise, time } from "./kit";
import { reach } from "./gesture";
import { lowClouds, mountHorse, meadowRun } from "./pasture";
import { orchard } from "./orchard";
import { T, V, mesh, ball, group, lit, rng } from "./kit";
import { actor, loadCast } from "./cast";
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(43, 2, 0.035, 900),
  r = new T.WebGLRenderer({ antialias: true });
r.setSize(1920, 960);
document.body.append(r.domElement);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0xffe2ac);
scene.fog = new T.FogExp2(0xffe5ba, 0.047);
const sun = new T.DirectionalLight(0xffdfaa, 2.65);
sun.position.set(4, 6, -5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -5,
  right: 5,
  top: 5,
  bottom: -5,
  near: 0.1,
  far: 22,
});
sun.shadow.normalBias = 0.006;
scene.add(sun, new T.HemisphereLight(0xfff7e0, 0xffcfac, 1.46));
const bounce = new T.DirectionalLight(0xfff1dd, 0.73);
bounce.position.set(-2, 2, 5);
scene.add(bounce);
const floor = mesh(
  scene,
  new T.PlaneGeometry(150, 150),
  lit(0x879344, 0, 0.92),
);
floor.position.y = -0.065;
floor.rotation.x = -Math.PI / 2;
await loadCast();
const trees = orchard(scene),
  girl = actor(),
  o = girl.root;
scene.add(o);
const apple = trees.ripe
  .filter((a) => a.v.z > 0 && a.v.x > 0)
  .sort((a, b) => a.v.x - b.v.x)[0];
const v = apple.v;
const horse = mountHorse(scene);
const lawn = meadowRun(scene);
const clouds = lowClouds(scene);
scene.traverse((a) => {
  if (a.isMesh) {
    a.castShadow = true;
    a.receiveShadow = true;
  }
});
const smooth = T.MathUtils.smoothstep;
const sky = new T.Mesh(
  new T.SphereGeometry(680, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { geography: { value: geography() }, t: time },
    depthWrite: false,
    vertexShader:
      "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float t; ${noise} ${planetShader} varying vec3 d;void main(){vec3 n=normalize(d);float t=max(0.,n.y);vec3 c=mix(vec3(1.,.87,.61),vec3(.09,.44,.75),smoothstep(-.07,.46,t));float h=length(n-normalize(vec3(-.21,.17,-1.)));c+=vec3(.85,.55,.24)*(.05/(h+.025));vec3 globe=planet(c,n,vec3(-.46,.147,.89),.094,normalize(vec3(-.8,.83,-.69)));gl_FragColor=vec4(mix(c,globe,.69),1.);}`,
  }),
);
scene.add(sky);
const study = new URLSearchParams(location.search).has("study");
const extended = location.search.includes("longride");
if (extended) {
  const [turf, grass] = lawn.children;
  turf.material.color.setRGB(1.26, 1.42, 1.03);
  grass.geometry.scale(0.009, 1, 0.009);
  grass.material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  grass.material.onBeforeCompile = (shader) => {
    shader.uniforms.seconds = time;
    shader.vertexShader =
      "uniform float seconds;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      vec3 transformed=position;
      float gust=sin(instanceMatrix[3].z*.8+instanceMatrix[3].x*.53+seconds*2.);
      transformed.x+=position.y*position.y*(.043+.026*gust);
      vColor.rgb=mix(vec3(.33,.46,.058),instanceColor*.94,position.y*.8);`,
      );
  };
  grass.castShadow = false;
}
function draw(t) {
  time.value = t;
  const still = study && t >= 10;
  const run = t >= 10 && !still;
  girl.pose(
    t,
    0,
    0,
    run || still ? 0 : -0.05,
    0,
    0,
    still ? smooth(t, 10.35, 11.9) : 0,
  );
  girl.shadow.visible = !run;
  horse.root.visible = run;
  const angle = -0.29;
  apple.m.visible = !still;
  if (still) {
    o.position.set(v.x + 0.32, 0, v.z - 0.395);
    o.rotation.set(0, angle, 0);
    const u = smooth(t, 10, 14.5);
    cam.position
      .copy(o.position)
      .add(new V(-0.79 + 0.73 * u, 1.52, 1.45 - 0.81 * u));
    cam.lookAt(o.position.x - 0.045, 1.305 + 0.238 * u, o.position.z + 0.065);
    cam.fov = 33 - u * 4;
  } else if (!run) {
    o.position.set(v.x + 0.32, 0, v.z - 0.395);
    o.rotation.set(0, angle, 0);
    const pick = smooth(t, 1.8, 4.02),
      release = smooth(t, 5.03, 8.8);
    const goal = v
      .clone()
      .lerp(new V(o.position.x - 0.18, 1.245, o.position.z + 0.314), release);
    goal.y += 0.042 * Math.sin(Math.PI * release);
    const hand = reach(o, goal, pick, smooth(t, 3.84, 4.52), t, release);
    apple.m.position.copy(v).lerp(hand, smooth(t, 4.14, 4.62));
    apple.m.rotation.z = -0.34 * smooth(t, 4, 5.1) + 0.26 * release;
    const face = o.position.clone().add(new V(0, 1.45, 0));
    if (t < 3.3) {
      cam.position.set(1.26 + 0.25 * t, 1.17 + 0.2 * t, 5.54 - 0.75 * t);
      cam.lookAt(face.x - 0.15, 1.11 + 0.1 * t, 0);
      cam.fov = 41 - 2 * t;
    } else if (t < 6) {
      cam.position.copy(v).add(new V(-0.61 + 0.039 * (t - 3), 0.14, 0.23));
      cam.lookAt(apple.m.position.clone().add(new V(0.025, -0.016, 0)));
      cam.fov = 32;
    } else {
      cam.position
        .copy(face)
        .add(new V(-0.87 + (t - 6) * 0.35, 0.06, 1.19 + 0.19 * (t - 6)));
      cam.lookAt(face.x, 1.38, face.z);
      cam.fov = 30 + 2 * (t - 6);
    }
  } else {
    const u = (t - 10) / 12,
      z = 9 + u * 156,
      x = 1.7 * Math.sin(u * 7);
    o.position.set(x, 0.015, z);
    o.rotation.set(0, 0.076 * Math.cos(7 * u), 0, "YXZ");
    if (!extended) horse.pose(o, t, u * 27.5, 1);
    const a = 1.02 + 1.99 * smooth(u, 0, 0.97),
      dist = 5.7 + 16 * smooth(u, 0.43, 1);
    cam.position.set(
      x + dist * Math.sin(a),
      1.09 + u * 0.92 + 6 * u ** 4,
      z + dist * Math.cos(a),
    );
    cam.lookAt(
      x,
      1.32 + u * 0.47 + 3.25 * smooth(u, 0.53, 1),
      z + 0.39 + u * 2,
    );
    cam.fov = 34 + u * 10;
    cam.rotateZ(-0.047 * Math.sin(u * 6.28));
    if (extended) {
      // Cut on the stride, always moving into the open end of the pasture.
      const sec = t - 10,
        k = sec % 10,
        runZ = 34 + k * 13;
      o.position.set(x, 0.015, runZ);
      horse.pose(o, t, sec * 2.29, 1);
      if (sec < 5) {
        cam.position.set(
          x + 5.6 + sec * 0.24,
          0.66 + 0.14 * sec,
          runZ + 4 - sec * 0.72,
        );
        cam.lookAt(x, 1.36, runZ + 0.8);
        cam.fov = 36;
      } else if (sec < 10) {
        cam.position.set(x + 3.6 - k * 0.34, 2.34, runZ - 4.3);
        cam.lookAt(x, 1.86, runZ + 0.33);
        cam.fov = 41;
      } else if (sec < 15) {
        cam.position.set(x + 11, k * 1.1 + 9, runZ - 2 - k * 1.7);
        cam.lookAt(x, 1, runZ + 3);
        cam.fov = 38;
      } else {
        cam.position.set(
          x + 1.7 + 0.48 * k,
          0.42 + 0.11 * k,
          runZ - 1.9 - 0.25 * k,
        );
        cam.lookAt(x, 1.49, runZ + 0.66);
        cam.fov = 33;
      }
      cam.rotateZ(0.018 * Math.sin(sec * 0.8));
      sun.position.set(x + 6, 7, runZ - 5);
      sun.target.position.set(x, 0, runZ);
      scene.fog.density = 0.006;
    } else {
      sun.position.set(x + 6, 7, z - 5);
      sun.target.position.set(x, 0, z);
      scene.add(sun.target);
      scene.fog.density = 0.006;
    }
  }
  sky.position.copy(cam.position);
  cam.updateProjectionMatrix();
  r.render(scene, cam);
}
// Accumulate three pose samples across a short shutter in the gallop.
const film = document.createElement("canvas");
film.width = 1920;
film.height = 960;
const ctx = film.getContext("2d", { alpha: false });
window.harvest = (t) => {
  if (t < 10 || study) {
    draw(t);
    return r.domElement.toDataURL("image/jpeg", 0.97);
  }
  for (let i = 0; i < 3; i++) {
    draw(t + i / 340);
    ctx.globalAlpha = [1, 0.8, 1 / 6][i];
    ctx.drawImage(r.domElement, 0, 0);
  }
  return film.toDataURL("image/jpeg", 0.97);
};
if (!location.search) r.setAnimationLoop((t) => draw((t / 1000) % 22));
