import { ascent, ascentDuration, climbRatio } from "./flight";
import { contact } from "./streets";
import { T, V, group, mesh, box, lit, glow } from "./kit";
import { vehicle, wheel } from "./hull";
import type { actor } from "./cast";
import type { flowingHair } from "./groom";

const ease = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;

export function prologue(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  sky: T.Mesh,
  woman: ReturnType<typeof actor>,
  hair: ReturnType<typeof flowingHair>,
  valley: T.Group,
  readout: HTMLElement,
) {
  const stage = group(scene);
  stage.visible = false;
  const ship = vehicle(stage, true);
  const baseScale = ship.scale.clone();
  const canopy = ship.userData.hood as T.Mesh;
  // The nose sensors share the glazing mesh. Only pivot cockpit vertices.
  const hinge = group(ship, -0.49, 0.42, 0);
  if (canopy) {
    const glass = canopy.geometry;
    const nose: number[] = [],
      lid: number[] = [];
    const vertices = glass.attributes.position;
    for (let i = 0; i < (glass.index?.count ?? vertices.count); i++) {
      const j = glass.index?.getX(i) ?? i;
      if (vertices.getZ(j) < -3) nose.push(j);
      else lid.push(j);
    }
    canopy.geometry = glass.clone();
    canopy.geometry.setIndex(nose);
    const cover = glass.clone();
    cover.setIndex(lid);
    mesh(hinge, cover, canopy.material as T.Material, 0.49, -0.42, 0);
  }
  // Cut a cockpit well through the solid exterior of the display model.
  // Use local coordinates so the opening follows the tender during ascent.
  const glazed = new Set<T.Material>();
  ship.getObjectByName("Tender")?.children.forEach((part) => {
    if (!(part instanceof T.Mesh) || part === canopy) return;
    const material = part.material as T.Material;
    if (glazed.has(material)) return;
    glazed.add(material);
    const compile = material.onBeforeCompile.bind(material);
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-cockpit";
    material.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.vertexShader =
        "varying vec3 cabinPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n cabinPoint=position;",
        );
      shader.fragmentShader =
        "varying vec3 cabinPoint;\n" +
        shader.fragmentShader.replace(
          "void main() {",
          `void main() {
        if(cabinPoint.y>-.18 && length((cabinPoint.xz-vec2(0.,-1.19))/vec2(.454,1.03))<1.)discard;`,
        );
    };
  });
  const lining = lit(0x131927);
  lining.side = T.DoubleSide;
  const well = mesh(
    ship,
    new T.CylinderGeometry(1, 1, 0.71, 48, 1, true),
    lining,
    0,
    0.11,
    -1.19,
  );
  well.scale.set(0.458, 1, 1.04);
  box(ship, lining, 0, 0.22, -0.78, 0.58, 0.73, 0.15);
  box(ship, lining, 0, 0.32, -1.96, 0.54, 0.21, 0.28);
  box(ship, lining, 0, -0.19, -1.19, 0.91, 0.05, 2.02);
  for (const x of [-0.33, 0.33]) {
    box(ship, lining, x, 0.24, -1.2, 0.104, 0.2, 0.88);
    box(ship, glow(0xff985e), x, 0.345, -1.18, 0.016, 0.012, 0.45);
  }
  box(ship, glow(0x89dfff), 0, 0.436, -1.95, 0.36, 0.021, 0.04);
  const pad = group(stage, -6.6, 0, -0.1);
  const shade = contact();
  mesh(pad, new T.PlaneGeometry(7, 12), shade, 0, 0.012, 0).rotation.x =
    -Math.PI / 2;
  const foot = mesh(stage, new T.PlaneGeometry(0.93, 0.62), contact());
  foot.rotation.x = -Math.PI / 2;
  const stairs = group(pad, 1.2, 1.43, -1.45);
  const metal = lit(0x5c6572, 0.45),
    edge = glow(0xffbf78);
  for (let i = 0; i < 8; i++) {
    box(stairs, metal, i * 0.3, -i * 0.18, 0, 0.32, 0.085, 1.06);
    box(
      stairs,
      edge,
      i * 0.3 + 0.151,
      -i * 0.18 + 0.033,
      0,
      0.025,
      0.017,
      0.96,
    );
  }
  for (const s of [-1, 1]) {
    box(stairs, metal, 1.05, -0.74, s * 0.51, 2.78, 0.145, 0.064).rotation.z =
      -Math.atan(0.6);
  }
  const cabin = new T.PointLight(0xffac64, 7, 5);
  cabin.position.set(1.1, 2.62, -2.44);
  pad.add(cabin);
  const lift = new T.PointLight(0x65cbff, 0, 7);
  lift.position.set(0, 0.52, 0);
  pad.add(lift);
  const fill = new T.DirectionalLight(0xadcaff, 1.24);
  fill.position.set(4, 6, 3);
  stage.add(fill);
  const ring = wheel(stage);
  ring.base.position.set(-12, 26, -85);
  ring.base.rotation.set(0.54, -0.38, 0.22);
  ring.base.scale.setScalar(0.095);
  const route = new T.CatmullRomCurve3([
    new V(0.92, 0, -0.1),
    new V(0.48, 0, -0.84),
    new V(-0.8, 0, -1.49),
    new V(-2.97, 0, -1.55),
  ]);
  const length = route.getLength();
  let prev = 0;
  return (s: number, t: number) => {
    stage.visible = true;
    fill.intensity = 1.24 * ease(s, 0, 2);
    const rise = ease(s, 0.22, 1.56),
      walk = T.MathUtils.clamp((s - 1.45) / 3.3, 0, 1);
    const climb = T.MathUtils.clamp((s - 4.75) / 2.65, 0, 1);
    const enter = ease(s, 7.4, 8.65),
      seal = ease(s, 8.57, 9.58);
    const thrust = ease(s, 9.5, 11.8);
    const flight = T.MathUtils.clamp((s - 12) / 10, 0, 1);
    const broadside = s >= 15.4 && s < 18.6;
    const orbit = s >= 15.4;
    const approach = T.MathUtils.clamp((s - 18.6) / 3.4, 0, 1);
    const transit = ease(s, 15.4, 19.6);
    valley.visible = !orbit;
    camera.near = orbit ? 0.001 : 0.03;
    fill.color
      .setHex(0xadcaff)
      .lerp(new T.Color(0xffc697), broadside ? 1 - transit : 0);
    const pull = ease(s, 0, 4.75);
    const portrait = Math.min(1, camera.aspect / 1.42);
    function shot(
      x: number,
      y: number,
      z: number,
      a: number,
      b: number,
      c: number,
      fov = 36,
    ) {
      camera.fov =
        (2 *
          Math.atan(
            Math.tan((fov * Math.PI) / 360) / Math.pow(portrait, 0.73),
          ) *
          180) /
        Math.PI;
      camera.updateProjectionMatrix();
      camera.position.set(x, y, z);
      camera.lookAt(a, b, c);
    }
    woman.root.visible = s < 9.36;
    if (woman.root.visible) {
      const pos = route.getPointAt(walk);
      const dir = route.getTangentAt(walk);
      const steps = climb * 8;
      pos.x += 0.39 * (1 - rise) - 2.43 * climb - 1.2 * enter;
      pos.y =
        -0.45 * (1 - rise) +
        0.18 * (Math.floor(steps) + ease(steps % 1, 0, 0.83)) +
        0.22 * ease(s, 6.99, 7.6) -
        1.34 * ease(s, 8.08, 8.8);
      pos.z += 0.24 * enter;
      woman.root.position.copy(pos);
      woman.root.rotation.y =
        mix(-1.33, Math.atan2(dir.x, dir.z), ease(s, 1, 1.98)) - 1.57 * enter;
      const gait = ease(s, 1.36, 1.9) * (1 - enter);
      woman.pose(
        t,
        gait,
        (walk * length) / 1.26 + steps / 2 + enter,
        0,
        0,
        0,
        1 - rise + enter,
        1 - rise + enter,
      );
      hair(t, gait);
    }
    hinge.rotation.z = 2.2 * (1 - seal);
    shade.opacity = 1 - thrust;
    foot.visible = s < 4.8;
    foot.position.copy(woman.root.position).setY(0.022);

    stairs.scale.setScalar(Math.max(0.001, 1 - seal));
    pad.visible = s < 12;
    cabin.intensity = 1.45 * (1 - seal);
    lift.intensity = 45 * ease(s, 9.25, 10) * (1 - ease(s, 10, 12));
    ship.userData.configure(5000 * thrust, Math.max(0, s - prev));
    prev = s;
    const p = ship.position;
    // Hold the wheel at a fixed size in world space. Equal intervals
    // cover equal fractions of the remaining gap during the final push.
    const travel = broadside
      ? mix(0.187, 0.54, (s - 15.4) / 3.2)
      : orbit
        ? 1 - 0.46 * Math.exp(-3.86 * approach)
        : flight * 0.32 + 0.68 * flight ** 2;
    if (s >= 12) {
      // Keep mission time independent from the cuts and optical scaling.
      const mission = ascentDuration * flight;
      const seconds = Math.floor(mission);
      const height = ascent(mission).distance * climbRatio;
      const pad2 = (v: number) => String(v).padStart(2, "0");
      readout.textContent =
        "T+" +
        pad2(Math.floor(seconds / 60)) +
        ":" +
        pad2(seconds % 60) +
        "   ·   " +
        Math.round(height / 1000) +
        " km altitude";
      readout.style.opacity = String(ease(s, 12, 13) * (1 - ease(s, 21, 21.9)));
    }
    p.set(
      -6.6 - 5.4 * travel,
      1.02 + 5.5 * ease(s, 9.65, 12.8) + 18.54 * travel,
      -0.1 - 1.8 * ease(s, 10, 12.8) - 83.1 * travel,
    );
    ship.rotation.set(
      0.19 * ease(s, 10.7, 13),
      0.066 * thrust,
      0.23 * Math.sin(flight * 6.28),
    );
    // Compress distance optically as the miniature gives way to the full-scale rim.
    const scale = orbit
      ? 0.19 * Math.exp(-3.35 * approach)
      : Math.exp(-3.3 * flight ** 2);
    ship.scale.setScalar(scale).multiply(baseScale);
    ring.rim.rotation.z = s * 0.023 + travel * 1.28;
    (scene.fog as T.FogExp2).density = 0.017 * (1 - ease(s, 10, 16));
    const uniforms = (sky.material as T.ShaderMaterial).uniforms;
    uniforms.orbit.value = broadside ? 1 : orbit ? 2 : 0;
    uniforms.transit.value = transit;
    if (s < 4.75) {
      shot(
        1.9 * pull,
        1.15 + 0.65 * pull,
        4.16 + 3.2 * pull,
        -2.98 * pull,
        0.925 + 0.84 * pull,
        -pull,
        36 + 7 * pull,
      );
    } else if (s < 7.55) {
      shot(
        -0.6 - 1.24 * climb,
        1.05 + 1.41 * climb,
        2.75 - 0.24 * climb,
        -3.66 - climb * 2.61,
        1.08 + climb * 1.04,
        -1.55,
        36,
      );
    } else if (s < 9.6) {
      shot(
        -3.7 - enter * 0.75,
        4.21,
        -4.72,
        -6.19,
        2.15 - 0.29 * enter,
        -1.55,
        37,
      );
    } else if (s < 12) {
      shot(1.6, 0.5 + thrust * 1.9, 8.9, -6.6, p.y + 0.22, -0.3, 45);
    } else if (broadside) {
      const u = (s - 15.4) / 3.2;
      const range = scale * (80 + 26 * Math.sin(u * Math.PI));
      shot(
        p.x + range,
        p.y - 2 * scale,
        p.z,
        p.x,
        p.y - range * 0.055,
        p.z + range * (u - 0.5) * 0.5,
        37,
      );
    } else {
      const side =
        8.2 * (1 - ease(s, 12, 17)) - 2.8 * Math.sin(flight * Math.PI);
      const range = 17 + 6 * Math.sin(flight * Math.PI);
      shot(
        p.x + side * scale,
        p.y - 1.4 * scale,
        p.z + range * scale,
        p.x,
        p.y + scale * (2.1 - 0.9 * transit),
        p.z,
        40,
      );
    }
    sky.position.copy(camera.position);
  };
}
