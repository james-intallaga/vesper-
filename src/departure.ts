import { actor } from "./cast";
import { T, V, group } from "./kit";
import { wheel, vehicle } from "./hull";
import { earthside } from "./earth";
import {
  metresPerUnit,
  spin,
  orbitHeight,
  hubRun,
  launchHeight,
} from "./dimensions";
import {
  ascentLength,
  ascentRise,
  ascentRun,
  climbRatio,
  forwardRatio,
} from "./flight";

export function departure(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  dome: T.Mesh,
  sun: T.DirectionalLight,
) {
  const yard = group(scene);
  earthside(yard);
  const pilot = actor();
  pilot.root.position.set(-1.65, -1.32, 11.7);
  pilot.root.rotation.y = 2.05;
  yard.add(pilot.root);
  const key = new T.PointLight(0xffdec3, 2.4, 4);
  key.position.set(-0.3, 0.94, 11.3);
  yard.add(key);
  if (new URLSearchParams(location.search).has("silhouette")) {
    const sky = dome.material as T.ShaderMaterial;
    sky.fragmentShader = sky.fragmentShader
      .replace("smoothstep(0.,.22,h)", "smoothstep(0.,.83,h)")
      .replace("smoothstep(.07,.52,h)", "smoothstep(.13,.94,h)");
    pilot.root.rotation.y = Math.PI - 0.12;
    key.intensity = 0;
    pilot.root.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial) {
        o.material.color.multiplyScalar(0.008);
        o.material.envMapIntensity = 0.01;
        o.material.roughness = 1;
      }
    });
  }
  const steps = yard.getObjectByName("shuttle-steps")!;
  const ship = vehicle(scene, true);
  const ring = wheel(scene);
  ring.base.scale.setScalar(metresPerUnit);
  ring.base.rotation.x = Math.PI / 2;
  ring.berth.quaternion.copy(ring.base.quaternion).invert();

  const origin = new V(5.6, launchHeight, 9.6);
  ring.base.position.set(origin.x, orbitHeight, origin.z - hubRun);

  const uniforms = (dome.material as T.ShaderMaterial).uniforms;
  const smooth = T.MathUtils.smoothstep;
  const initial = new V();
  const initialDirection = new V();
  function home() {
    const narrow = Math.max(0, 1 - camera.aspect);
    initial.set(2.5, 1.32, 26 + 10 * narrow);
    initialDirection.set(-0.21, 0.145, -1).normalize();
    camera.fov = 72 + 10 * (1 - smooth(camera.aspect, 0.5, 1.35));
    camera.updateProjectionMatrix();
    camera.position.copy(initial);
    camera.lookAt(initial.clone().add(initialDirection));
  }
  let last = 0;
  return {
    home,
    ship,
    pilot,
    draw(
      t: number,
      distance: number,
      speed: number,
      day: boolean,
      travelling: boolean,
    ) {
      pilot.pose(t, 0, 0, 0.09 + 0.1 * Math.sin(t * 0.49));
      pilot.root.visible = !travelling;
      const left = ascentLength - distance;
      const launch = smooth(distance, 0, 65),
        arrival = 1 - smooth(left, 0, 250);
      const altitude = climbRatio * distance;
      const space = smooth(altitude, 2500, 74000);
      const lift = 1 - smooth(left, 0, 60);
      ring.rim.rotation.z = t * spin;
      ring.base.visible = ship.visible = !day;
      steps.visible = false;
      yard.visible = altitude < 2300;
      uniforms.day.value = day;
      uniforms.altitude.value = altitude;
      scene.fog = null;
      sun.color
        .set(day ? 0xfff5dc : 0xffc68a)
        .lerp(new T.Color(0xc5deff), space);
      sun.intensity = day ? 4 : 2.7 + space * 1.1;
      sun.position.set(-7, day ? 12 : 4, 2);
      ship.position
        .copy(origin)
        .add(new V(0, altitude, -distance * forwardRatio));
      // Transition to level flight over the receiving platform.
      ship.position.y +=
        lift * left * climbRatio + (travelling ? 0 : 0.09 * Math.sin(t * 1.5));
      ship.position.z += lift * left * (1 - forwardRatio);
      const sideBank =
        smooth(altitude, 3100, 49000) * (1 - smooth(altitude, 108000, 164000));
      ship.rotation.set(
        (Math.atan2(ascentRise, ascentRun) - 0.33 * sideBank) *
          launch *
          (1 - arrival),
        1.07 * (1 - launch),
        (0.28 * sideBank - 0.11 * Math.sin(distance / 37000)) *
          launch *
          (1 - arrival),
        "YXZ",
      );
      ship.userData.configure(speed * 3.6, Math.max(0, t - last));
      last = t;
      if (!travelling) return;
      const portrait = 1 - smooth(camera.aspect, 0.5, 1.35);
      const range =
        29 +
        portrait * 14 +
        68 * smooth(distance, 30, 380) * (1 - arrival) -
        8 * arrival;
      const side = sideBank;
      const elevation =
        0.08 + 0.56 * launch - 1.02 * side + 0.22 * space - 0.97 * arrival;
      const bearing =
        0.24 +
        side * 0.54 +
        0.13 * Math.sin(distance / 22500) * (1 - arrival) -
        0.24 * arrival;
      const forward = new V(
        -Math.sin(bearing) * Math.cos(elevation),
        Math.sin(elevation),
        -Math.cos(bearing) * Math.cos(elevation),
      );
      const chase = ship.position.clone().addScaledVector(forward, -range);
      const blend = smooth(distance, 0, 15);
      camera.position.copy(initial).lerp(chase, blend);
      const focus = ship.position
        .clone()
        .add(new V(0, range * 0.18 * (1 - arrival), 0));
      camera.lookAt(
        initial
          .clone()
          .addScaledVector(initialDirection, range)
          .lerp(focus, blend),
      );
      camera.fov = 72 + portrait * 10 - launch * 6;
      camera.updateProjectionMatrix();
    },
  };
}
