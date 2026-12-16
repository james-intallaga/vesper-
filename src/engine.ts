import { goldenHair } from "./strands";
import { stampGrass } from "./footprints";
import { atmosphere, weatherAt } from "./climate";
import { scenicFrame, type outlooks } from "./outlooks";
import { outdoorAudio, quietWorld } from "./audio";
import { landing } from "./landing";
import { warmReef } from "./reef";
import { deckY, helmZ } from "./yachtDimensions";
import { swimmer } from "./swim";
import { bed, bluewater } from "./dive";
import { flowingHair } from "./groom";
import { chart } from "./chart";
import { channelEdge, fairway, shore } from "./river";
import { reins } from "./gesture";
import { pastureStart, livestockAt } from "./farm";
import { mountHorse, lowClouds } from "./pasture";
import { entry, harvest, inGrove } from "./harvesting";
import { orbitalEarth } from "./planet";
import { actor } from "./cast";
import { plumage } from "./wings";
import { surfacePass } from "./surfaces";
import { OrbitalPilot, homeward } from "./orbitalPilot";
import { bakes } from "./workshop";
import { districts, urban, block } from "./districts";
import { departure } from "./departure";
import {
  ascent,
  ascentTime,
  ascentDuration,
  climbRatio,
  launchRate,
  ascentLength,
  thrust,
  fly,
  cruiseKmh,
  metresPerSecond,
  transfer,
} from "./flight";
import {
  earthRadius,
  orbitHeight,
  hubRun,
  wheelDiameter,
  dockTarget,
  halfWidth,
  spin,
  spokeRadius,
  human,
  metresPerUnit,
} from "./dimensions";
import { attach, circumference, radius } from "./habitat";

import { optics } from "./optics";
import { room } from "./rooms";
import { stations, rooms } from "./routes";
import {
  T,
  V,
  time,
  environment,
  sky,
  mesh,
  lit,
  box,
  ball,
  glow,
  batch,
  rng,
} from "./kit";
import { meadow, lane, roadPose } from "./meadow";
import { wheel, orbitalShuttle } from "./hull";
export function create(
  canvas: HTMLCanvasElement,
  telemetry: (text: string) => void = () => {},
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const env = environment();
  const finish = optics(renderer);
  let calls = 0;
  let orbital: OrbitalPilot | undefined;
  let returnToPort: (() => void) | undefined;
  const camera = new T.PerspectiveCamera(57, 1, 0.04, 2000);
  camera.rotation.order = "YXZ";
  let reflect = () => {},
    dispose = () => {};
  let scene = new T.Scene(),
    index = 0,
    mode = "Walk",
    tick = 0,
    paused = false,
    drag = false,
    px = 0,
    py = 0;
  let distance = 1,
    head = 0,
    tilt = 0;
  let wide = false;
  let air: ReturnType<typeof atmosphere> | undefined;
  let conditions: ReturnType<typeof weatherAt> | undefined;
  // Keep local mean solar time continuous through scene reloads.
  const zone = new Date().getTimezoneOffset() * 60;
  const hour = new URLSearchParams(location.search).get("hour");
  const override =
    hour !== null && Number.isFinite(+hour) ? Number(hour) * 3600 : null;
  const epoch = override ?? Date.now() / 1000 - zone;

  let hero: ReturnType<typeof actor> | undefined,
    wings: ReturnType<typeof plumage> | undefined;
  let stillness = 0;
  let airborne = false,
    liftHeight = 0,
    spread = 0,
    gait = 0,
    boost = 0,
    stride = 0,
    facing = Math.PI;
  let runBlend = 0,
    runEnabled = false,
    autoForward = false;
  function stopRunning() {
    runEnabled = autoForward = false;
  }
  let horse: ReturnType<typeof mountHorse> | undefined,
    riding = false,
    canter = 0,
    phase = 0;
  let surfaceRig: ReturnType<typeof swimmer> | undefined;
  let swimming = false;
  function ground() {
    swimming = false;
    if (surfaceRig) surfaceRig.root.visible = false;
    cancelShot();
    site = undefined;
    stillness = 0;
    riding = false;
    canter = 0;
    if (horse) horse.root.visible = false;
    stopRunning();
    runBlend = 0;
    if (hero) hero.root.userData.started = false;
    airborne = false;
    liftHeight = spread = gait = boost = stride = 0;
    facing = Math.PI;
  }
  let zoom = 1,
    azimuth = 0,
    elevation = 0,
    launchView = 0;
  type Shot = {
    eye: number[];
    target: number[];
    fov: number;
    roll?: number;
    orbitAngle?: number;
    up?: number[];
    pose?: () => void;
  };
  let shot: Shot | undefined;
  let site: (typeof outlooks)[number] | undefined;
  let cameraRun: { id: string; start: number } | undefined;
  function cancelShot() {
    if (!cameraRun) return;
    cameraRun = undefined;
    setLens();
  }
  const centre = new V(0, 0.118, -74);
  const normal = new V(),
    planetCentre = new V(),
    focus = new V(),
    offset = new V();
  const orbitFrame = new T.Quaternion();
  const pan = new T.Vector2(),
    lateral = new V();
  let lens = 1;
  // The wheel is the rotation pivot at every distance. Ease the gaze toward
  // Earth only on long shots, so moving in always brings the hub back into view.
  function orbitCamera() {
    const range = 29 / zoom;
    offset
      .setFromSphericalCoords(range, Math.PI / 2 - elevation, azimuth)
      .applyQuaternion(orbitFrame);
    const earthward = lateral.subVectors(planetCentre, centre);
    const separation = earthward.length(),
      ground = (earthRadius + 20000) / metresPerUnit;
    earthward.normalize();
    // Restrict the camera to the accessible arc above the surface.
    const limit =
      (range * range + separation * separation - ground * ground) /
      (2 * separation);
    const axial = offset.dot(earthward);
    if (axial > limit) {
      offset.addScaledVector(earthward, -axial);
      if (offset.lengthSq() < 1e-10) offset.set(1, 0, 0).cross(earthward);
      offset
        .setLength(Math.sqrt(Math.max(0, range * range - limit * limit)))
        .addScaledVector(earthward, limit);
    }
    camera.position.copy(centre).add(offset);
    const slope = (0.33 * lens) / Math.min(1, camera.aspect);
    const pull = T.MathUtils.smoothstep(range, 48, 560);
    focus.copy(centre).lerp(planetCentre, pull);
    camera.up.set(0, 1, 0).applyQuaternion(orbitFrame);
    camera.lookAt(focus);
    camera.up.set(0, 1, 0);
    // Pan in the camera plane. Keep the translation proportional to the
    // visible span, so it remains usable from the hull to the far orbit.
    const size = 2 * slope * camera.position.distanceTo(focus);
    lateral
      .set(pan.x, pan.y, 0)
      .multiplyScalar(size)
      .applyQuaternion(camera.quaternion);
    camera.position.add(lateral);
    if (camera.position.distanceToSquared(planetCentre) < ground * ground)
      camera.position.sub(planetCentre).setLength(ground).add(planetCentre);
    camera.near = Math.max(0.04, range * 0.002);
    camera.zoom = 1;
    camera.fov = (2 * Math.atan(slope) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }
  function zoomOrbit(factor: number) {
    zoom = T.MathUtils.clamp(zoom * factor, 29 / 1000, 29 / 12.5);
    orbitCamera();
  }
  function panOrbit(dx: number, dy: number) {
    const h = Math.max(1, canvas.clientHeight);
    pan.x = T.MathUtils.clamp(
      pan.x - dx / h,
      -0.85 * camera.aspect,
      0.85 * camera.aspect,
    );
    pan.y = T.MathUtils.clamp(pan.y + dy / h, -0.85, 0.85);
    orbitCamera();
  }
  function resetZoom() {
    zoom = lens = 1;
    pan.set(0, 0);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
  }
  canvas.onwheel = (e) => {
    if (
      e.ctrlKey ||
      trip >= 0 ||
      !(mode === "Yacht" || index === 3 || (index === 0 && mode === "Fly"))
    )
      return;
    e.preventDefault();
    if (index === 3 && !orbital) {
      const delta =
        (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 0.052 : 0.0026);
      if (e.shiftKey) {
        lens = T.MathUtils.clamp(lens * Math.exp(delta), 0.35, 6);
        orbitCamera();
      } else zoomOrbit(Math.exp(-delta));
      return;
    }
    const aerial = mode === "Yacht" && yachtView === "Aerial";
    zoom = T.MathUtils.clamp(
      zoom * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.036 : 0.0016)),
      aerial ? 0.23 : 0.72,
      aerial ? 3.3 : orbital ? 1.8 : wide ? 7 : 2.15,
    );
    if (index === 3) {
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
  };
  let pilot: "auto" | "hold" | "boost" | "reverse" = "auto",
    elapsed = 0,
    lastFlight = 0,
    travelDistance = 0,
    velocity = 0,
    ignition = false;
  let cruise = 0,
    timeRate = 1,
    duration = 0;
  const formatSpeed = (n: number) =>
    Math.round(n).toLocaleString("en-US") + " km/h";
  function stopCruise() {
    pilot = "auto";
    elapsed = lastFlight = travelDistance = velocity = 0;
    ignition = false;
    cruise = 0;
    timeRate = 1;
    telemetry("");
  }
  let trip = -1,
    active = false,
    result = "";
  let selected = -1;
  function proximity(id: number) {
    if (selected === id) return;
    selected = id;
    window.dispatchEvent(new CustomEvent("nearby", { detail: id }));
  }
  const read = (k: number) => localStorage.getItem("vesper-" + k) === "true";
  let update = (t: number) => {},
    home = () => {},
    car: T.Group | undefined;
  const keys = new Set<string>(),
    stick = { x: 0, z: 0 };
  function setLens() {
    camera.fov =
      index === 2
        ? 72 + 10 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.5, 1.35))
        : index === 3
          ? (2 * Math.atan(Math.max(6.67, 11.98 / camera.aspect) / 79) * 180) /
            Math.PI
          : index < 2
            ? 57 + 12 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.56, 1.16))
            : 57;
    camera.updateProjectionMatrix();
  }
  let divePixels = false;
  function pixelDensity() {
    divePixels = mode === "Dive";
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        divePixels ? 2 : 1.5,
        Math.sqrt(
          (divePixels ? 4000000 : 2400000) / (innerWidth * innerHeight),
        ),
      ),
    );
  }
  function resize() {
    pixelDensity();
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    setLens();
    if (index === 2 && trip < 0) home();
    if (paused && index === 3) render(0);
  }
  resize();
  window.addEventListener("resize", resize);
  let diving: ReturnType<typeof bluewater> | undefined;
  let dryHair: ReturnType<typeof flowingHair> | undefined;
  let yachtView: "Chase" | "Helm" | "Aerial" = "Chase";
  let aerialYaw = 0;
  let waterway: ReturnType<typeof meadow> | undefined;
  function floorHeight(x: number, z: number) {
    return waterway?.terrain?.ground(x, z) ?? 0;
  }
  function immersion(x: number, z: number) {
    if (index === 1) return Math.max(0, -bed(x, z));
    return index === 0 ? T.MathUtils.clamp(-shore(x, z) * 0.24, 0, 0.65) : 0;
  }
  function footing(x: number, z: number) {
    return floorHeight(x, z) - Math.min(1.23, immersion(x, z));
  }
  function canMount() {
    return (
      !!horse &&
      mode === "Walk" &&
      !wide &&
      !airborne &&
      !liftHeight &&
      (riding || immersion(camera.position.x, camera.position.z) < 0.9)
    );
  }
  let city: ReturnType<typeof meadow>["city"] | undefined;
  let grove: ReturnType<typeof harvest> | undefined;
  let visiting = false;
  function load(i: number) {
    shot = undefined;
    azimuth = elevation = launchView = 0;
    surfaceRig = undefined;
    hero = wings = undefined;
    horse = undefined;
    ground();
    orbital = undefined;
    returnToPort = undefined;
    resetZoom();
    diving?.dispose();
    diving = undefined;
    dryHair = undefined;
    yachtView = "Chase";
    waterway = undefined;
    city = undefined;
    grove = undefined;
    document.querySelector<HTMLButtonElement>("#pick")!.hidden = true;
    visiting = false;
    stopCruise();
    keys.clear();
    stick.x = stick.z = 0;
    proximity(-1);
    dispose();
    reflect = dispose = () => {};
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.map?.dispose();
          m.dispose();
        }
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
    });
    scene = new T.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.66;
    index = i;
    wide = false;
    trip = -1;
    active = i >= 4 && read(i);
    result = "";
    time.value = 0;
    mode = i > 1 ? "Fly" : "Walk";
    car = undefined;
    camera.near = 0.04;
    setLens();
    const dome = sky(scene, i);
    if (i === 2) scene.fog = new T.FogExp2(0x88718a, 0.006);
    const fill = new T.HemisphereLight(0xffefdc, 0x9583a3, 1.72);
    scene.add(fill);
    const sun = new T.DirectionalLight(0xffcd8a, 3.5);
    sun.position.set(-7, 4, 2);
    if (i === 1) {
      sun.position.set(-0.42, 0.139, -0.9);
      sun.intensity = 2.88;
    }
    scene.add(sun);
    air = i <= 2 ? atmosphere(scene, sun, fill, i === 2) : undefined;
    conditions = undefined;
    if (i >= 4) {
      mode = "Walk";
      sun.color.setHex(0xdceaff);
      sun.intensity = 2.05;
      const station = room(scene, i - 4);
      dispose = station.dispose;
      result = station.result;
      home = () => {
        camera.position.fromArray(station.pose);
        camera.lookAt(0, i === 11 ? 1.45 : i === 7 ? 1.77 : 2.26, -1);
      };
      update = (t) => station.animate(t, active);
    } else if (i < 2) {
      if (i === 1) void warmReef();
      const m = (waterway = meadow(scene, i === 1));
      reflect = () =>
        m.reflect(renderer, camera, mode === "Walk" && !shot ? eye : undefined);
      dispose = m.dispose;
      city = m.city;
      car = m.car;
      car.visible = i === 0;
      home = () => {
        camera.position.set(
          ...((i === 0 ? [2.8, human.eyes, 9] : [20.25, human.eyes, 4.5]) as [
            number,
            number,
            number,
          ]),
        );
        const portrait = Math.max(
          0,
          Math.min(1, (1.22 - camera.aspect) / 0.68),
        );
        camera.rotation.set(
          i === 1 ? 0.06 : 0.078,
          i === 1 ? -1.03 - 0.17 * portrait : -0.035 - 0.275 * portrait,
          0,
        );
      };
      update = (t) => {
        // The local frame co-rotates with the inhabited rim.
        m.ring.hub.rotation.z = -t * spin;
        scene.userData.altitude = camera.position.y;
        scene.userData.urban = urban(camera.position.x, camera.position.z);
        const downtown =
          scene.userData.urban && !wide && camera.position.y < 3600;
        scene.environment = downtown && bakes.skyline ? bakes.skyline : env;

        m.ring.base.visible = wide || camera.position.y > 1800;
        m.ring.belt.visible = wide;
        m.water.visible = !wide;

        if (mode === "Walk") m.car.position.y = 2.15 + 0.13 * Math.sin(t * 1.4);
      };
    } else if (i === 2) {
      const lift = departure(scene, camera, dome, sun);
      duration = ascentDuration;
      home = lift.home;
      update = (t) => {
        if (trip >= 0) {
          const dt = Math.max(0, t - lastFlight);
          lastFlight = t;
          if (pilot === "auto") {
            elapsed = Math.min(duration, elapsed + dt);
            const sample = ascent(elapsed);
            velocity = sample.speed;
            travelDistance = sample.distance;
          } else if (pilot !== "hold") {
            const direction = pilot === "reverse" ? -1 : 1;
            const thrustStep = thrust(
              velocity,
              dt,
              metresPerSecond(cruiseKmh.space),
            );
            velocity = thrustStep.speed;
            travelDistance = T.MathUtils.clamp(
              travelDistance + direction * thrustStep.distance,
              0,
              ascentLength,
            );
            if (direction < 0 && travelDistance === 0) {
              pilot = "hold";
              velocity = 0;
            }
            elapsed = ascentTime(travelDistance);
            if (direction > 0 && travelDistance >= ascentLength - 1200) {
              pilot = "auto";
              elapsed = ascentTime(ascentLength - 1200);
              travelDistance = ascentLength - 1200;
              velocity = ascent(elapsed).speed;
            }
          }
          const left =
            pilot === "auto"
              ? duration - elapsed
              : (ascentLength - travelDistance) /
                metresPerSecond(cruiseKmh.space);
          const seconds = Math.ceil(left / timeRate);
          const label =
            pilot === "hold"
              ? "Holding"
              : pilot === "reverse"
                ? "Descending"
                : Math.floor(seconds / 60) +
                  ":" +
                  String(seconds % 60).padStart(2, "0");
          telemetry(
            formatSpeed(velocity * 3.6) +
              " · " +
              ((travelDistance * climbRatio) / 1000).toFixed(1) +
              " km up · " +
              label +
              (timeRate > 1 ? " · " + Number(timeRate.toFixed(2)) + "×" : ""),
          );
        }
        lift.draw(t, travelDistance, velocity, active, trip >= 0);
        if (launchView) {
          const centre =
            trip < 0 && launchView === 1
              ? lift.pilot.root.position.clone().add(new V(0, 1.46, 0))
              : lift.ship.position;
          const r = trip < 0 && launchView === 1 ? 1.65 : trip >= 0 ? 105 : 19;
          camera.position
            .setFromSphericalCoords(r, Math.PI / 2 - elevation, azimuth)
            .add(centre);
          camera.lookAt(centre);
          camera.fov = launchView === 1 ? 38 : 52;
          camera.updateProjectionMatrix();
        }
        if (trip >= 0 && elapsed >= duration) {
          trip = -1;
          stopCruise();
          window.dispatchEvent(new Event("docked"));
        }
      };
    } else {
      const w = wheel(scene, false, true),
        ship = orbitalShuttle(scene);
      w.base.position.copy(centre);
      w.base.rotation.set(1.103, 0.043, 0.506);
      normal.set(0, 0, 1).applyQuaternion(w.base.quaternion);
      planetCentre
        .copy(centre)
        .add(
          new V(0, hubRun, earthRadius + orbitHeight)
            .divideScalar(metresPerUnit)
            .applyQuaternion(w.base.quaternion),
        );
      scene.add(orbitalEarth(planetCentre, normal, time));
      w.berth.quaternion.copy(w.base.quaternion).invert();

      ship.position.set(1.8, -0.72, -9.4);
      ship.rotation.y = 1.1;
      // The neutral drag angle looks down the spin axis toward Earth.
      orbitFrame.setFromRotationMatrix(
        new T.Matrix4().lookAt(
          normal.clone().negate(),
          new V(),
          new V(0, 1, 0),
        ),
      );
      home = () => {
        zoom = 29 / 440;
        azimuth = elevation = 0;
        orbitCamera();
      };
      const initialAttitude = w.base.quaternion.clone();
      const orbitAxis = new V(0, 1, 0).applyQuaternion(initialAttitude);
      const revolution = new T.Quaternion();
      const initialRadius = centre.clone().sub(planetCentre);
      const port = w.berth.localToWorld(new V(...dockTarget));
      let route: Pick<
        ReturnType<typeof transfer>,
        "sample" | "duration"
      > = transfer(new V(1.8, -0.72, -9.4), port, -1.1);
      let returning = false;
      const worldQ = new T.Quaternion(),
        orient = new T.Matrix4();
      const up = new V(0, 0, 1),
        yAxis = new V(0, 1, 0),
        axis = new V(0, 0, 1);
      const startAttitude = new T.Quaternion();
      returnToPort = () => {
        if (!orbital) return;
        const frame = w.rim.getWorldQuaternion(worldQ);
        route = homeward(
          ship.getWorldPosition(new V()),
          frame,
          w.base.position,
          port,
        );
        duration = route.duration;
        startAttitude.copy(ship.quaternion);
        orbital = undefined;
        timeRate = 60;
        returning = true;
      };
      duration = route.duration;
      update = (t) => {
        // Film-only time lapse. Keep Earth fixed and the wheel tangent to its orbit.
        if (shot?.orbitAngle != null || !w.base.position.equals(centre)) {
          revolution.setFromAxisAngle(orbitAxis, shot?.orbitAngle ?? 0);
          w.base.position
            .copy(initialRadius)
            .applyQuaternion(revolution)
            .add(planetCentre);
          w.base.quaternion.copy(revolution).multiply(initialAttitude);
          if (shot?.orbitAngle == null) w.base.position.copy(centre);
        }
        w.rim.rotation.z = t * spin;
        w.base.visible = ship.visible = !active;
        if (orbital) {
          const flight = orbital;
          const frame = w.rim.getWorldQuaternion(worldQ);
          const location = flight.position
            .clone()
            .applyQuaternion(frame)
            .add(w.base.position);
          const forward = flight.heading.clone().applyQuaternion(frame);
          up.copy(axis).applyQuaternion(frame);
          ship.position.copy(location);
          orient.lookAt(
            location,
            location.clone().add(flight.tangent.applyQuaternion(frame)),
            up,
          );
          ship.quaternion.setFromRotationMatrix(orient);
          ship.userData.configure(flight.speed, Math.max(0, t - lastFlight));
          lastFlight = t;
          const height = up
            .clone()
            .addScaledVector(forward, -forward.dot(up))
            .normalize();
          const pullBack = T.MathUtils.smoothstep(flight.arrivalSeconds, 1, 7);
          const chase =
            T.MathUtils.lerp(18, flight.guided ? 166 : 105, pullBack) /
            Math.min(1, camera.aspect);
          camera.position
            .copy(location)
            .addScaledVector(forward, -chase / metresPerUnit)
            .addScaledVector(height, (chase * 0.21) / metresPerUnit);
          camera.up.copy(height);
          camera.lookAt(
            location
              .clone()
              .addScaledVector(height, (chase * 0.18) / metresPerUnit),
          );
          if (flight.cameraMode === 3) {
            camera.position
              .copy(location)
              .addScaledVector(forward, -580 / metresPerUnit)
              .addScaledVector(height, 112 / metresPerUnit);
            camera.up.copy(height);
            camera.lookAt(
              location.clone().addScaledVector(height, 71 / metresPerUnit),
            );
          }
          if (flight.cameraMode === 1 && flight.guided) {
            // Frame the retreating arc behind the bow throughout the circuit.
            const back = flight.reverseView.applyQuaternion(frame);
            const vertical = up
              .clone()
              .addScaledVector(back, -back.dot(up))
              .normalize();
            const range = 154 / Math.min(1, camera.aspect);
            camera.position
              .copy(location)
              .addScaledVector(back, -range / metresPerUnit)
              .addScaledVector(vertical, (0.14 * range) / metresPerUnit);
            camera.up.copy(vertical);
            camera.lookAt(
              location
                .clone()
                .addScaledVector(vertical, (0.16 * range) / metresPerUnit),
            );
          } else if (flight.cameraMode === 1) {
            const portrait = 1 / Math.max(0.37, Math.min(1, camera.aspect));
            const offset = new V(-96, 47, -112)
              .multiplyScalar(portrait / metresPerUnit)
              .applyQuaternion(ship.quaternion);
            camera.position.copy(location).add(offset);
            camera.up.copy(yAxis).applyQuaternion(ship.quaternion);
            camera.lookAt(
              location
                .clone()
                .add(
                  new V(0, 17, -0.54)
                    .applyQuaternion(ship.quaternion)
                    .multiplyScalar(1 / metresPerUnit),
                ),
            );
          }
          if (flight.cameraMode === 2) {
            ship.visible = false;
            camera.position.copy(location);
            camera.up.copy(height);
            camera.lookAt(location.clone().add(forward));
          }
          camera.up.set(0, 1, 0);
          camera.near = 2 / metresPerUnit;
          camera.fov =
            (flight.cameraMode === 1 ? 55 : 62) +
            12 * (1 - Math.min(1, camera.aspect));
          camera.updateProjectionMatrix();
          scene.userData.splitOrbit = true;
          const label = flight.guided
            ? "Tour " + Math.round(100 * flight.progress) + "%"
            : flight.region();
          const rate =
            keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1 : flight.rate;
          telemetry(
            label + " · " + formatSpeed(flight.speed) + " · " + rate + "×",
          );
          return;
        }
        if (trip < 0) orbitCamera();
        ship.position.y = -0.72 + 0.036 * Math.sin(t);
        if (trip >= 0) {
          const { u: f, position, remaining, kmh } = route.sample(t - trip);
          ship.userData.configure(kmh, Math.max(0, t - lastFlight));
          lastFlight = t;
          const target = w.base.position.clone();

          ship.position.copy(position);
          const seconds = Math.ceil(remaining / timeRate);
          telemetry(
            formatSpeed(kmh) +
              " · " +
              Math.floor(seconds / 60) +
              ":" +
              String(seconds % 60).padStart(2, "0") +
              " to rim terminal" +
              (timeRate > 1 ? " · " + Number(timeRate.toFixed(2)) + "×" : ""),
          );
          const vehicleScale = 1 / metresPerUnit;
          if (returning) {
            const next = route.sample(t - trip + 8).position;
            const shipWorldPosition = ship.getWorldPosition(new V());
            const dir = next
              .sub(route.sample(Math.max(0, t - trip - 8)).position)
              .normalize();
            const look = new T.Quaternion().setFromRotationMatrix(
              orient.lookAt(new V(), dir, yAxis),
            );
            if (remaining < 0.25) look.identity();
            ship.quaternion
              .copy(startAttitude)
              .slerp(look, Math.min(1, (t - trip) / 14));
            const height = yAxis.clone().applyQuaternion(ship.quaternion);
            camera.position
              .copy(shipWorldPosition)
              .add(
                new V(0, 2.45, 14)
                  .applyQuaternion(ship.quaternion)
                  .multiplyScalar(1 / metresPerUnit),
              );
            camera.up.copy(height);
            camera.lookAt(shipWorldPosition);
            camera.up.copy(yAxis);
            camera.near = 2 / metresPerUnit;
            camera.fov = 62;
            scene.userData.splitOrbit = true;
            camera.updateProjectionMatrix();
            if (remaining <= 0) {
              stopCruise();
              trip = -1;
              window.dispatchEvent(new Event("docked"));
            }
            return;
          }
          ship.rotation.y = 1.1 * (1 - f);
          orbitCamera();
          const focus = target.clone();
          const follow = T.MathUtils.smoothstep(f, 0, 0.21);
          const shipWorld = ship.getWorldPosition(new V());
          camera.position.lerp(
            shipWorld.clone().addScaledVector(new V(0, 2.45, 14), vehicleScale),
            follow,
          );
          // Ease out of the current survey view as the camera joins the shuttle.
          const farFov = camera.fov;
          camera.fov = T.MathUtils.lerp(
            farFov,
            57 + 12 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.5, 1.35)),
            follow,
          );
          // Separate the metre-scale craft from the thousand-kilometre wheel.
          camera.near = 4 / metresPerUnit;
          scene.userData.splitOrbit = true;
          camera.updateProjectionMatrix();
          camera.lookAt(focus.lerp(shipWorld, follow));
          if (remaining <= 0) {
            stopCruise();
            trip = -1;
            window.dispatchEvent(new Event("docked"));
          }
        }
      };
    }
    if (i < 2 || i >= 4) {
      hero = actor();
      scene.add(hero.root);
      goldenHair(hero.root, false);
      dryHair = flowingHair(hero.root, false);
      if (i < 2) wings = plumage(hero.root);
    }
    surfacePass(scene);
    if (i < 2) horse = mountHorse(scene);
    if (i === 0) {
      grove = harvest(scene);

      lowClouds(scene);
    }
    home();
    const frame = update;
    update = (t) => {
      frame(t);
      if (shot && index >= 2) {
        camera.position.fromArray(shot.eye);
        if (shot.up) camera.up.fromArray(shot.up);
        camera.lookAt(new V().fromArray(shot.target));
        camera.up.set(0, 1, 0);
        camera.rotateZ(shot.roll ?? 0);
        camera.fov = shot.fov;
        camera.updateProjectionMatrix();
      }
      dome.position.copy(camera.position);
    };
  }
  function reset() {
    ground();
    resetZoom();
    visiting = false;
    stopCruise();
    wide = false;
    trip = -1;
    if (index === 2 || index === 3) {
      active = false;
      load(index);
      return;
    }
    mode = index === 2 || index === 3 ? "Fly" : "Walk";
    time.value = 0;
    waterway?.boat?.reset();
    home();
    if (car) {
      car.position.set(lane(-10), 2.15, -10);
      car.rotation.set(0.03, 0.79, -0.045);
      car.visible = index === 0;
    }
  }
  function visitCity(id: number, altitude = 0) {
    ground();
    resetZoom();
    if (!car || index !== 0 || !districts[id]) return;
    stopCruise();
    head = tilt = 0;
    wide = false;
    visiting = true;
    const { x, z } = districts[id];
    camera.position.set(
      x + [-11.3, 10.5, -11.8][id],
      human.eyes,
      z + [32, 12, 27][id],
    );
    camera.rotation.set(
      [0.195, 0.16, 0.21][id],
      [-0.081, -0.36, -0.65][id],
      0,
      "YXZ",
    );
    mode = "Walk";
    car.visible = false;
    if (altitude > 0) {
      mode = "Fly";
      car.visible = true;
      car.position.set(x - altitude * 0.48, altitude, z + altitude * 1.32);
      car.rotation.set(0, -0.37, 0);
      tilt = altitude > 4000 ? -0.32 : -0.43;
    }
    render(0);
  }
  function cycle() {
    ground();
    resetZoom();
    stopCruise();
    wide = false;
    if (index === 0 && car && visiting) {
      head = tilt = 0;
      if (mode === "Walk") {
        car.visible = true;
        mode = "Fly";
        car.position.copy(camera.position);
        car.position.y = 6;
        car.rotation.set(0, camera.rotation.y, 0);
      } else {
        mode = "Walk";
        car.visible = false;
        camera.position.copy(car.position);
        camera.position.y = human.eyes;
        const p = camera.position;
        if (grove?.blocked(p)) p.x = entry.x;
        if (city?.blocked(p, 1)) {
          const dx = Math.round(p.x / block) * block - p.x,
            dz = Math.round(p.z / block) * block - p.z;
          if (Math.abs(dx) < Math.abs(dz)) p.x += dx;
          else p.z += dz;
        }
        camera.rotation.set(0.1, car.rotation.y, 0);
      }
      return;
    }
    mode =
      mode === "Walk"
        ? "Fly"
        : mode === "Fly" && index === 0
          ? "Drive"
          : index < 2
            ? "Walk"
            : "Fly";
    if (mode === "Drive" && car) {
      park(0);
      camera.rotation.set(-0.12, 0, 0);
    } else if (mode === "Fly" && car && index === 0) {
      head = 0;
      tilt = 0;
      car.rotation.set(0, 0.46, 0);
      car.position.y = 5;
    } else if (mode === "Walk" && index === 1) {
      camera.position.y =
        human.eyes + floorHeight(camera.position.x, camera.position.z);
      camera.rotation.x = -0.12;
    } else if (mode === "Walk") reset();
    else if (index >= 2) home();
  }
  function park(z: number) {
    ground();
    stopCruise();
    wide = false;
    mode = "Drive";
    distance = -z;
    head = 0;
    tilt = 0;
    car!.position.z = z;
    camera.rotation.set(-0.215, 0, 0);
  }
  const eye = new T.Vector3(),
    eyeRotation = new T.Quaternion();
  const vehiclePos = new T.Vector3(),
    vehicleRotation = new T.Quaternion();
  const overview = new T.PerspectiveCamera(57, 1, 1000, 10_000_000);
  function render(dt: number) {
    if (divePixels !== (mode === "Dive")) pixelDensity();
    time.value += dt * (trip >= 0 ? timeRate : 1);
    const before = camera.position.clone();
    const priorHoof = phase,
      priorStride = stride;
    const onFoot = mode === "Walk" && !wide && !airborne && liftHeight === 0;
    if (!onFoot) stopRunning();
    const running =
      onFoot && (runEnabled || keys.has("ShiftLeft") || keys.has("ShiftRight"));
    const down = (k: string) => (wide ? 0 : +keys.has(k)),
      speed =
        dt *
        (mode === "Walk"
          ? running
            ? 5
            : 1.65
          : down("ShiftLeft")
            ? mode === "Fly" && index < 2
              ? 160
              : 16
            : 7);
    const x = down("KeyD") - down("KeyA") + stick.x;
    let z = down("KeyS") - down("KeyW") + stick.z;
    if (autoForward) {
      if (x || z) autoForward = false;
      else z = -1;
    }
    const boat = waterway?.boat;
    const outdoors = index < 2 && !wide && (onFoot || mode === "Yacht");
    if (!outdoors) quietWorld();
    if (mode === "Dive" && diving && boat && waterway) {
      diving.move(
        dt,
        head,
        tilt,
        x,
        z,
        down("KeyE") - down("KeyQ"),
        !!(down("ShiftLeft") || down("ShiftRight")),
        camera.aspect,
      );
      const p = diving.position,
        meter = document.querySelector("#knots");
      if (meter)
        meter.textContent =
          (diving.surface ? "Surface" : (-p.y).toFixed(1) + " m deep") +
          " · " +
          Math.round(Math.hypot(p.x - boat.pos.x, p.z - boat.pos.z)) +
          " m to yacht";
      if (!diving.surface) {
        const lens = diving.camera;
        if (shot) {
          lens.position.fromArray(shot.eye);
          lens.lookAt(new V().fromArray(shot.target));
          lens.rotateZ(shot.roll ?? 0);
        }
        lens.fov = shot?.fov ?? (camera.aspect < 1 ? 70 : 59);
        lens.updateProjectionMatrix();
        calls = finish(diving.scene, lens, 3);
        return;
      }
      const body = diving.avatar.root;
      if (body.parent !== scene) scene.add(body);
      attach(body);
      camera.position.set(
        p.x + Math.sin(head) * 3.4,
        1.13,
        p.z + Math.cos(head) * 3.4,
      );
      camera.lookAt(p.x, 0.02, p.z);
    } else if (mode === "Yacht" && boat) {
      boat.step(dt, time.value, -z, x, down("Space") + down("KeyB") > 0);
      if (yachtView === "Aerial") {
        // Follow the course without inheriting the hull's roll or wave bounce.
        const delta = boat.yaw - aerialYaw;
        aerialYaw +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) *
          (1 - Math.exp(-dt * 3.6));
        const angle = aerialYaw + head;
        const pitch = T.MathUtils.clamp(0.61 + tilt * 1.32, 0.33, 1.555);
        const range = (179 + 0.48 * Math.abs(boat.speed)) / zoom;
        const ahead = range * 0.105;
        const target = boat.pos
          .clone()
          .add(
            new V(
              -Math.sin(aerialYaw) * ahead,
              0,
              -Math.cos(aerialYaw) * ahead,
            ),
          );
        const horizontal = range * Math.cos(pitch);
        camera.position.set(
          target.x + Math.sin(angle) * horizontal,
          range * Math.sin(pitch),
          target.z + Math.cos(angle) * horizontal,
        );
        camera.position.y = Math.max(
          camera.position.y,
          floorHeight(camera.position.x, camera.position.z) + 15,
        );
        camera.lookAt(target);
      } else if (yachtView === "Helm") {
        const a = boat.yaw + head,
          r = 2.21 / zoom;
        const aim = new V(0, deckY + 1.32, helmZ)
          .applyEuler(boat.attitude)
          .add(boat.pos);
        aim.y += boat.lift;
        camera.position
          .copy(aim)
          .add(new V(Math.sin(a) * r, 0.63 + tilt * 2, Math.cos(a) * r));
        camera.lookAt(aim);
      } else {
        const follow = boat.yaw + head,
          dist =
            (11.8 + Math.abs(boat.speed) * 0.052) /
            zoom /
            Math.min(1, camera.aspect);
        camera.position
          .copy(boat.pos)
          .add(
            new V(
              Math.sin(follow) * dist,
              Math.max(2, 4.75 + tilt * 14 + boat.lift * 0.24),
              Math.cos(follow) * dist,
            ),
          );
        camera.lookAt(
          boat.pos
            .clone()
            .add(
              new V(
                -3 * Math.sin(boat.yaw),
                1.28 + boat.lift * 0.68,
                -3 * Math.cos(boat.yaw),
              ),
            ),
        );
      }
      chart(boat.pos, boat.yaw);
      const hud = document.querySelector("#knots");
      if (hud) hud.textContent = Math.round(boat.speed * 3.6) + " km/h";
    } else if (mode === "Drive" && car) {
      const v = car.position;
      distance -= z * speed * 1.35;
      const { pos, angle } = roadPose(distance);
      v.copy(pos);
      v.y = 1.42 + 0.038 * Math.sin(time.value * 2);
      car.rotation.set(0, angle, 0);
      head = T.MathUtils.clamp(head - x * dt * 1.4, -2.5, 2.5);
      const yaw = angle + head;
      camera.position
        .copy(v)
        .add(
          new V(
            human.carLength * 1.35 * Math.sin(yaw),
            5.2 + tilt * 6,
            human.carLength * 1.35 * Math.cos(yaw),
          ),
        );
      camera.rotation.set(-0.208 - tilt * 0.52, yaw, 0);
    } else if (index === 0 && mode === "Fly" && car) {
      const yaw = car.rotation.y - x * dt * 1.44;
      const chase =
        (human.carLength * 1.42 +
          (3 + 5 * (1 - Math.min(1, camera.aspect))) *
            T.MathUtils.smoothstep(car.position.y, 9, 80)) /
        zoom;
      const climb = down("KeyE") - down("KeyQ");
      car.rotation.set(-climb * 0.12, yaw, x * 0.25, "YXZ");
      const v = car.position;
      if (z > 0) cruise = 0;
      const accelerating = down("Space") || ignition;
      let travel = cruise ? metresPerSecond(cruise) * dt : speed;
      if (accelerating && dt > 0) {
        const step = thrust(
          metresPerSecond(cruise),
          dt,
          metresPerSecond(cruiseKmh.maximum),
        );
        cruise = step.speed * 3.6;
        travel = step.distance;
        ignition = false;
      }
      const throttle = cruise ? 1 : -z;
      const steps = Math.max(1, Math.ceil(travel / 5));
      const prior = new V();
      for (let k = 0; k < steps; k++) {
        prior.copy(v);
        fly(v, yaw, throttle, climb, visiting ? 0 : tilt, travel / steps);
        if (
          city?.blocked(v, 5) &&
          (!city.blocked(prior, 5) || (city.blocked(v) && !city.blocked(prior)))
        ) {
          v.copy(prior);
          stopCruise();
          break;
        }
      }
      if (!visiting && (urban(v.x, v.z) || inGrove(v))) {
        visiting = true;
        window.dispatchEvent(new Event("cityenter"));
      }
      telemetry(
        visiting
          ? (cruise ? formatSpeed(cruise) + " · " : "") +
              Math.round(v.y).toLocaleString("en-US") +
              " m altitude"
          : cruise
            ? formatSpeed(cruise) + " · Cruise"
            : "",
      );
      v.clamp(
        new V(-halfWidth + 24, 3.2, -Infinity),
        new V(halfWidth - 24, 15000, Infinity),
      );
      v.z =
        T.MathUtils.euclideanModulo(v.z + circumference / 2, circumference) -
        circumference / 2;
      const span = circumference / 6;
      const toSpoke = T.MathUtils.euclideanModulo(v.z, span) - span / 2;
      const clearance = spokeRadius + 500;
      if (Math.hypot(toSpoke, v.x) < clearance) {
        const angle = Math.atan2(v.x, toSpoke);
        v.z += clearance * Math.cos(angle) - toSpoke;
        v.x = clearance * Math.sin(angle);
      }
      for (const s of stations)
        if (
          Math.hypot(v.x - lane(s.z) - human.entranceOffset, v.z - s.z) < 10 ||
          Math.hypot(v.x - lane(s.z) - human.entranceOffset - 13, v.z - s.z) <
            15
        )
          v.y = Math.max(v.y, 10);
      camera.position
        .copy(v)
        .add(
          new V(
            chase * Math.sin(yaw + head),
            chase * (0.33 - tilt * 0.48),
            chase * Math.cos(yaw + head),
          ),
        );
      for (let i = 0; i < 6 && city?.blocked(camera.position); i++)
        camera.position.lerp(v, 0.34);
      camera.rotation.set(
        -0.155 + tilt * 0.52 - 0.11 * T.MathUtils.smoothstep(zoom, 1, 2),
        yaw + head,
        0,
      );
    } else {
      if (orbital) {
        const tour = orbital.guided;
        orbital.step(dt, keys, stick);
        if (tour !== orbital.guided)
          window.dispatchEvent(new Event("tourchange"));
      }
      if (mode === "Walk" && index < 2) {
        const rise = Math.max(down("Space"), down("KeyE")),
          sink = Math.max(
            down("KeyQ"),
            down("ControlLeft"),
            down("ControlRight"),
          );
        if (airborne)
          liftHeight = T.MathUtils.clamp(
            liftHeight +
              dt * (rise - sink) * 13 +
              Math.min(Math.max(0, 3 - liftHeight), dt * 6) * (1 - sink),
            0,
            15000 - human.eyes,
          );
        else if (liftHeight > 0) {
          liftHeight = Math.max(0, liftHeight - 12 * dt);
          if (!liftHeight) window.dispatchEvent(new Event("wingchange"));
        }
        if (liftHeight <= 0 && sink && airborne) {
          airborne = false;
          window.dispatchEvent(new Event("wingchange"));
        }
        boost = T.MathUtils.damp(
          boost,
          airborne ? down("ShiftLeft") : 0,
          5,
          dt,
        );
        spread = T.MathUtils.damp(
          spread,
          airborne || liftHeight > 0.3 ? 1 : 0,
          6,
          dt,
        );
      }
      const move = new V(x, 0, z).applyEuler(
        new T.Euler(
          mode === "Fly" ? camera.rotation.x : 0,
          camera.rotation.y,
          0,
          "YXZ",
        ),
      );
      if (mode === "Walk" && move.length() > 1) move.normalize();
      if (riding)
        move.multiplyScalar((running ? 15 : 8) / (running ? 5 : 1.65));
      if (mode === "Walk" && index < 2 && liftHeight > 0)
        move.multiplyScalar((9 + boost * 32) / 1.65);
      if (mode === "Fly") move.y += down("KeyE") - down("KeyQ");
      if (index === 0 && city) {
        const p = camera.position;
        if (onFoot && !riding) grove?.approach(p, move, speed);
        p.x += move.x * speed;
        if (
          city.blocked(p, 0.45) ||
          grove?.blocked(p) ||
          (onFoot && livestockAt(p))
        )
          p.x -= move.x * speed;
        p.z += move.z * speed;
        if (
          city.blocked(p, 0.45) ||
          grove?.blocked(p) ||
          (onFoot && livestockAt(p))
        )
          p.z -= move.z * speed;
        if (!visiting && (urban(p.x, p.z) || inGrove(p))) {
          visiting = true;
          window.dispatchEvent(new Event("cityenter"));
        }
      } else if (index === 1 && onFoot) {
        const p = camera.position;
        const depth = immersion(p.x, p.z);
        const drag = T.MathUtils.smoothstep(depth, 0, 1.2);
        const pace = riding ? (running ? 15 : 8) : running ? 5 : 1.65;
        const wetPace = riding ? 2.1 : running ? 2.35 : 1.22;
        const distance = speed * T.MathUtils.lerp(1, wetPace / pace, drag);
        const steps = Math.max(1, Math.ceil((distance * move.length()) / 0.4));
        for (let i = 0; i < steps; i++) {
          const dx = (move.x * distance) / steps,
            dz = (move.z * distance) / steps;
          const height = floorHeight(p.x, p.z);
          const grade = riding ? 0.64 : 0.91;
          const passable = (x: number, z: number) =>
            Math.abs(floorHeight(x, z) - height) <=
            grade * Math.hypot(x - p.x, z - p.z) + 0.001;
          if (passable(p.x + dx, p.z + dz)) {
            p.x += dx;
            p.z += dz;
          } else if (dx && passable(p.x + dx, p.z)) p.x += dx;
          else if (dz && passable(p.x, p.z + dz)) p.z += dz;
          else break;
        }
        if (riding && immersion(p.x, p.z) > 1.22) {
          riding = false;
          if (horse) horse.root.visible = false;
          window.dispatchEvent(new Event("deepwater"));
        }
      } else if (index !== 3) camera.position.addScaledVector(move, speed);
      if (index >= 4) {
        const pos = camera.position,
          r = Math.hypot(pos.x, pos.z);
        if (r > 8) {
          pos.x *= 8 / r;
          pos.z *= 8 / r;
        }
        const dist = Math.hypot(pos.x, pos.z + 1);
        if (dist < 2.7) {
          pos.x *= 2.7 / dist;
          pos.z = ((pos.z + 1) * 2.7) / dist - 1;
        }
      }
      if (index < 2) {
        camera.position.clamp(
          new V(-halfWidth + 3, 0.6, -circumference / 2),
          new V(halfWidth - 3, 15000, circumference / 2),
        );
        if (mode === "Walk")
          camera.position.y =
            human.eyes +
            liftHeight +
            floorHeight(camera.position.x, camera.position.z);
      }
    }
    if (index === 0 && car) {
      const driving = mode === "Drive",
        v = mode !== "Walk" ? car.position : camera.position;
      const stop = stations.find(
        (s) =>
          Math.abs(s.z - v.z) < 4.8 &&
          ((driving && Math.abs(v.x - lane(s.z)) < 7) ||
            Math.hypot(v.x - lane(s.z) - human.entranceOffset + 5, v.y) < 10),
      );
      proximity(stop?.id ?? -1);
    }
    car?.userData.configure(cruise, dt);
    update(time.value);
    eye.copy(camera.position);
    eyeRotation.copy(camera.quaternion);
    const depth = onFoot ? immersion(eye.x, eye.z) : 0;
    const entering = !swimming;
    swimming =
      !!hero && index === 1 && !riding && depth > (swimming ? 1.02 : 1.18);
    if (surfaceRig) surfaceRig.root.visible = swimming;
    if (hero) {
      const o = hero.root;
      o.visible = mode === "Walk" && !wide;
      if (o.visible) {
        const delta = camera.position.clone().sub(before);
        delta.y = 0;
        const step = delta.length();
        if (step > 0.0001) facing = Math.atan2(delta.x, delta.z);
        const harvesting = onFoot && !riding ? grove?.heading : undefined;
        if (harvesting !== undefined) facing = harvesting;
        const target = facing;
        stillness = T.MathUtils.damp(
          stillness,
          onFoot &&
            !riding &&
            harvesting === undefined &&
            step < 0.0001 &&
            keys.has("KeyN")
            ? 1
            : 0,
          keys.has("KeyN") ? 3.6 : 8,
          dt,
        );
        if (!onFoot || riding || harvesting !== undefined) stillness = 0;
        o.rotation.y +=
          Math.atan2(
            Math.sin(target - o.rotation.y),
            Math.cos(target - o.rotation.y),
          ) *
          (1 - Math.exp(-dt * 14));
        if (!o.userData.started) {
          o.rotation.y = facing = camera.rotation.y + Math.PI;
          o.userData.started = true;
        }
        if (dt > 0 && autoForward && step < 0.0001) stopRunning();
        runBlend = T.MathUtils.damp(
          runBlend,
          running && step > 0.0001 ? 1 : 0,
          14,
          dt,
        );
        // Advance the animation only by actual ground displacement, after collisions.
        if (liftHeight < 0.05)
          stride += step / T.MathUtils.lerp(1.76, 3.33, runBlend);
        gait = T.MathUtils.damp(
          gait,
          step > 0.0001 && liftHeight < 0.05 ? 1 : 0,
          15,
          dt,
        );
        o.rotation.order = "YXZ";
        o.rotation.x = spread * (0.44 + 0.68 * boost);
        const wade = Math.min(1.23, depth);
        if (swimming) {
          if (!surfaceRig) {
            surfaceRig = swimmer(false);
            scene.add(surfaceRig.root);
          }
          if (entering) surfaceRig.reset(camera.rotation.y);
          surfaceRig.drive(dt, step > 0.0001, running);
          surfaceRig.pose(
            time.value,
            dt,
            new V(eye.x, -0.43, eye.z),
            delta.multiplyScalar(dt > 0 ? 1 / dt : 0),
            camera.rotation.y,
            true,
          );
          o.visible = false;
        } else {
          o.position.set(
            eye.x,
            (index === 1 ? eye.y - human.eyes - liftHeight : 0) +
              0.035 -
              wade +
              liftHeight +
              0.84 * (1 - Math.cos(o.rotation.x)),
            eye.z,
          );
          hero.shadow.visible = !riding && liftHeight < 0.1 && !wade;
          hero.pose(
            time.value,
            riding ? 0 : gait,
            stride,
            spread * (0.34 + boost * 0.47),
            spread,
            runBlend,
            stillness,
          );
          if (riding && horse) {
            phase += step / 5.6;
            canter = T.MathUtils.damp(canter, step > 0.001 ? 1 : 0, 10, dt);
            const dx = 0.9 * Math.sin(o.rotation.y),
              dz = 0.9 * Math.cos(o.rotation.y);
            const slope =
              (footing(eye.x + dx, eye.z + dz) -
                footing(eye.x - dx, eye.z - dz)) /
              1.8;
            horse.pose(
              o,
              time.value,
              phase,
              canter,
              canter * (0.67 + 0.33 * runBlend),
              -T.MathUtils.clamp(Math.atan(slope), -0.55, 0.55),
            );
          }
          o.userData.hairRun = riding ? 0 : runBlend;
          if (!riding) dryHair?.(time.value, step / Math.max(dt, 0.001));
          wings?.(time.value, spread, boost);
        }
        if (!shot || index < 2) {
          const offset = new V(
            riding ? 1.78 : 0,
            (riding ? 0.78 : 0.64) + spread * 0.65,
            (riding ? 5.12 : index >= 4 ? 2.24 : 3.55) + spread * 3.9,
          ).applyQuaternion(camera.quaternion);
          const focus = swimming
            ? new V(eye.x, 0.16, eye.z)
            : o.position.clone().add(new V(0, riding ? 0.71 : 1.13, 0));
          camera.position.copy(focus).add(offset);
          camera.position.y = Math.max(
            0.4 + floorHeight(camera.position.x, camera.position.z),
            camera.position.y,
          );
          // Keep the whole sight line above convex hills when orbiting.
          if (index === 1) {
            const ray = camera.position.clone().sub(focus);
            const samples = Math.ceil(ray.length() / 0.4);
            for (let j = 1; j < samples; j++) {
              const u = j / samples;
              const terrain = floorHeight(
                focus.x + ray.x * u,
                focus.z + ray.z * u,
              );
              camera.position.y = Math.max(
                camera.position.y,
                focus.y + (terrain + 0.32 - focus.y) / u,
              );
            }
          }
          if (index >= 4)
            camera.position.setLength(Math.min(camera.position.length(), 9.36));
          for (let i = 0; i < 10 && city?.blocked(camera.position, 0.28); i++)
            camera.position.lerp(focus, 0.18);
          camera.lookAt(
            focus
              .clone()
              .add(
                new V(0, 0, riding ? -0.86 : -2).applyQuaternion(eyeRotation),
              ),
          );
        }
      }
    }
    grove?.update(
      time.value,
      dt,
      mode === "Walk" ? eye : car!.position,
      onFoot && !riding ? hero?.root : undefined,
    );
    if (waterway) {
      if (diving && mode !== "Dive" && diving.avatar.root.parent === scene)
        diving.scene.add(diving.avatar.root);
      const sailing = mode === "Yacht" && !!boat;
      if (boat && !sailing) boat.step(dt, time.value, 0, 0, true);
      if (boat && sailing && hero) {
        const o = hero.root;
        o.visible = true;
        hero.shadow.visible = false;
        hero.pose(time.value);
        o.userData.hairRun = 0;
        boat.helm.getWorldPosition(o.position);
        boat.helm.getWorldQuaternion(o.quaternion);
        o.rotateY(Math.PI);
        for (const side of [-1, 1])
          reins(o, side, o.localToWorld(new V(side * 0.24, 1.09, 0.42)), 0.6);
      }
      dryHair?.(time.value, boat?.speed ?? 0, sailing);
      const wet =
        onFoot && (index === 1 ? channelEdge : shore)(eye.x, eye.z) < 0;
      if (outdoors && dt > 0) {
        const depth = wet
          ? Math.min(
              1,
              -(index === 1 ? channelEdge : shore)(eye.x, eye.z) / 1.2,
            )
          : 0;
        outdoorAudio(
          phase,
          riding ? phase - priorHoof : 0,
          stride,
          onFoot && !riding ? stride - priorStride : 0,
          depth,
          sailing ? Math.abs(boat!.speed) : 0,
          sailing ? boat!.slam : 0,
        );
      }
      waterway.ripples.step(
        renderer,
        sailing ? boat!.pos : eye,
        time.value,
        dt,
        sailing,
        boat?.yaw ?? 0,
        sailing ? boat!.speed : 0,
        wet,
        sailing ? boat!.slam : 0,
      );
    }
    if (shot && index < 2) {
      camera.position.fromArray(shot.eye);
      camera.lookAt(new V().fromArray(shot.target));
      camera.rotateZ(shot.roll ?? 0);
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
    }
    if (cameraRun) {
      const phase = (time.value - cameraRun.start) / 12;
      if (phase >= 1 || phase < 0 || shot || x || z || airborne || trip >= 0)
        cancelShot();
      else {
        const view = scenicFrame(cameraRun.id, phase);
        camera.position.fromArray(view.eye);
        camera.lookAt(new V().fromArray(view.target));
        camera.fov = view.fov + 15 * Math.max(0, 1.3 - camera.aspect);
        camera.updateProjectionMatrix();
        scene.children
          .find((o) => o.renderOrder === -5)
          ?.position.copy(camera.position);
      }
    }
    shot?.pose?.();
    stampGrass(
      dt,
      mode === "Walk" &&
        !wide &&
        !swimming &&
        !airborne &&
        liftHeight === 0 &&
        hero?.root.visible
        ? riding
          ? horse?.root
          : hero.root
        : undefined,
      riding,
    );
    city?.update(camera.position);
    if (air) {
      const seconds =
        paused || override !== null
          ? epoch + time.value
          : Date.now() / 1000 - zone;
      const launch = index === 2 && (trip >= 0 || active);
      if (!launch)
        conditions = air(
          camera.position,
          seconds,
          time.value,
          wide || mode === "Dive",
        );
      else air(camera.position, seconds, time.value, true, true);
    }
    if (car) {
      // Follow the rim curvature just for rendering. Keep the animation
      // rig and simulation in the unwrapped walking coordinate system.
      const walker = swimming
        ? surfaceRig?.root
        : index === 1 && mode === "Walk"
          ? hero?.root
          : undefined;
      const bodies = walker
        ? riding && horse
          ? [walker, horse.root]
          : [walker]
        : [];
      const poses = bodies.map(
        (body) => [body.position.clone(), body.quaternion.clone()] as const,
      );
      bodies.forEach(attach);
      vehiclePos.copy(car.position);
      vehicleRotation.copy(car.quaternion);
      reflect();
      if (wide) {
        overview.aspect = camera.aspect;
        overview.zoom = zoom;
        overview.updateProjectionMatrix();
        const elevation = T.MathUtils.clamp(0.46 + tilt, 0.07, 1.46);
        const range = Math.max(
          (1.18 * wheelDiameter) / overview.aspect,
          wheelDiameter * (0.78 + 0.45 * Math.sin(elevation)),
        );
        const orbit = range * Math.cos(elevation);
        overview.position.set(
          range * Math.sin(elevation),
          radius - orbit * Math.cos(head),
          orbit * Math.sin(head),
        );
        overview.up.set(-1, 0, 0);
        overview.lookAt(0, radius, 0);
        overview.rotateX(
          0.11 * Math.cos(elevation) * Math.min(1, overview.aspect),
        );
        const sky = scene.children.find((o) => o.renderOrder === -5)! as T.Mesh<
          T.SphereGeometry,
          T.ShaderMaterial
        >;
        sky.position.copy(overview.position);
        sky.scale.setScalar(7700);
        sky.material.uniforms.space.value = true;
        const fog = scene.fog;
        scene.fog = null;
        calls = finish(scene, overview, 3);
        scene.fog = fog;
        sky.material.uniforms.space.value = false;
        sky.scale.setScalar(1);
      } else calls = finish(scene, camera, index);
      camera.position.copy(eye);
      camera.quaternion.copy(eyeRotation);
      bodies.forEach((body, i) => {
        body.position.copy(poses[i][0]);
        body.quaternion.copy(poses[i][1]);
      });
      car.position.copy(vehiclePos);
      car.quaternion.copy(vehicleRotation);
    } else {
      calls = finish(scene, camera, index);
      camera.position.copy(eye);
      camera.quaternion.copy(eyeRotation);
    }
  }
  function loop(now: number) {
    const dt = tick
      ? T.MathUtils.clamp(
          (now - tick) / 1000,
          0,
          cruise || trip >= 0 ? 1 : 0.06,
        )
      : 0;
    tick = now;
    if (!paused && !document.hidden && !document.querySelector("dialog[open]"))
      render(dt);
    else if (!paused) quietWorld();
  }
  const touches = new Map<number, T.Vector2>();
  canvas.oncontextmenu = (e) => {
    if (index === 3 && !orbital && trip < 0) e.preventDefault();
  };
  canvas.onpointerdown = (e) => {
    cancelShot();
    if (e.pointerType === "touch")
      touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    drag = true;
    px = e.clientX;
    py = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = (e) => {
    touches.delete(e.pointerId);
    drag = touches.size > 0;
    for (const v of touches.values()) {
      px = v.x;
      py = v.y;
    }
  };
  canvas.onpointermove = (e) => {
    const touch = touches.get(e.pointerId);
    if (touch && touches.size === 2 && index === 3 && trip < 0 && !orbital) {
      const [a, b] = [...touches.values()];
      const before = a.distanceTo(b);
      panOrbit((e.clientX - touch.x) / 2, (e.clientY - touch.y) / 2);
      touch.set(e.clientX, e.clientY);
      if (before > 1) zoomOrbit(a.distanceTo(b) / before);
      return;
    }
    touch?.set(e.clientX, e.clientY);
    if (
      drag &&
      index === 3 &&
      !orbital &&
      trip < 0 &&
      (e.buttons & 6 || e.shiftKey)
    ) {
      panOrbit(e.clientX - px, e.clientY - py);
      px = e.clientX;
      py = e.clientY;
    } else if (drag && mode === "Dive") {
      head -= (e.clientX - px) * 0.004;
      tilt = T.MathUtils.clamp(tilt - (e.clientY - py) * 0.004, -1.49, 1.49);
      px = e.clientX;
      py = e.clientY;
    } else if (drag && orbital) {
      const tour = orbital.guided;
      orbital.steer(
        ((e.clientX - px) * 0.004) / zoom,
        ((e.clientY - py) * 0.004) / zoom,
      );
      px = e.clientX;
      py = e.clientY;
      if (tour) window.dispatchEvent(new Event("tourchange"));
    } else if (drag && (mode === "Yacht" || (index === 0 && mode !== "Walk"))) {
      head -= (e.clientX - px) * 0.005;
      tilt = T.MathUtils.clamp(
        tilt +
          (mode === "Drive" || mode === "Yacht" ? 1 : -1) *
            (e.clientY - py) *
            0.005,
        -0.46,
        0.74,
      );
      px = e.clientX;
      py = e.clientY;
    } else if (
      drag &&
      ((index === 3 && trip < 0) || (index === 2 && launchView))
    ) {
      azimuth -= (e.clientX - px) * 0.006;
      elevation = T.MathUtils.clamp(
        elevation + (e.clientY - py) * 0.006,
        -1.55,
        1.55,
      );
      px = e.clientX;
      py = e.clientY;
    } else if (drag) {
      camera.rotation.y -=
        (e.clientX - px) * (index === 3 ? 0.00032 / zoom : 0.004);
      camera.rotation.x = T.MathUtils.clamp(
        camera.rotation.x -
          (e.clientY - py) * (index === 3 ? 0.00032 / zoom : 0.004),
        -1.54,
        1.54,
      );
      px = e.clientX;
      py = e.clientY;
    }
  };
  window.addEventListener("blur", () => {
    stopRunning();
    keys.clear();
    if (cruise) stopCruise();
  });
  document.addEventListener("visibilitychange", () => {
    tick = 0;
    if (document.hidden) quietWorld();
  });

  return {
    // Offline camera tracks can stage the cast just before the scene is drawn.
    get filmSet() {
      return {
        scene,
        hero,
        boat: waterway?.boat,
        footing,
        diver: diving?.position,
      };
    },
    helm(view?: "Chase" | "Helm" | "Aerial") {
      if (mode !== "Yacht" || !waterway?.boat) return;
      yachtView =
        view ??
        ({ Chase: "Helm", Helm: "Aerial", Aerial: "Chase" } as const)[
          yachtView
        ];
      aerialYaw = waterway.boat.yaw;
      head = yachtView === "Helm" ? 2.53 : yachtView === "Aerial" ? 0.24 : 0.45;
      tilt = yachtView === "Aerial" ? 0 : 0.06;
      resetZoom();
      render(0);
      return yachtView;
    },
    dive() {
      const b = waterway?.boat;
      if (!b) return;
      keys.clear();
      ground();
      resetZoom();
      if (mode === "Dive") {
        mode = "Yacht";
        yachtView = "Chase";
        head = 0.44;
        tilt = 0.05;
      } else {
        const fromFoot =
          mode === "Walk" &&
          immersion(camera.position.x, camera.position.z) > 1;
        const yaw = fromFoot ? camera.rotation.y : b.yaw;
        const start = fromFoot
          ? camera.position.clone().setY(0)
          : b.pos.clone();
        b.moor(b.pos.x, b.pos.z, b.yaw);
        diving ??= bluewater();
        diving.enter(start, yaw, b.pos, b.yaw);
        head = yaw;
        tilt = -0.035;
        mode = "Dive";
      }
      render(0);
    },
    get underwater() {
      return mode === "Dive" && diving
        ? { p: diving.position.toArray(), surface: diving.surface }
        : undefined;
    },
    yacht(harbour: boolean | "arch" | "downstream" = false) {
      if (!waterway?.boat) return;
      yachtView = "Chase";
      keys.clear();
      ground();
      resetZoom();
      head = 0.44;
      tilt = 0.05;
      if (harbour === "downstream") {
        waterway.boat.moor(fairway(2940), 2940, Math.PI);
        mode = "Yacht";
        head = 0;
      } else if (harbour === "arch") {
        waterway.boat.moor(118, -1490, 0);
        mode = "Yacht";
        head = 0.22;
        tilt = 0.008;
      } else if (harbour) {
        waterway.boat.reset(true);
        mode = "Yacht";
        head = -0.49;
      } else if (mode === "Yacht") {
        const b = waterway.boat;
        const spot = landing(b.pos, b.yaw, waterway.terrain!.blocked);
        if (!spot) return;
        b.moor(b.pos.x, b.pos.z, b.yaw);
        mode = "Walk";
        camera.position.copy(spot);
        camera.position.y = human.eyes + floorHeight(spot.x, spot.z);
        // Look along the beach, favouring the direction of travel.
        const inland = Math.atan2(b.pos.x - spot.x, b.pos.z - spot.z);
        const side = Math.sin(b.yaw - inland) < 0 ? -1 : 1;
        camera.rotation.set(-0.115, inland + side * 1.31, 0, "YXZ");
      } else mode = "Yacht";
      render(0);
    },
    get sailing() {
      const b = waterway?.boat;
      return b && { speed: b.speed, yaw: b.yaw, position: b.pos.toArray() };
    },
    get canRide() {
      return canMount();
    },
    get swimming() {
      return swimming;
    },
    get riding() {
      return riding;
    },
    toggleHorse() {
      if (!horse || !canMount()) return false;
      stopRunning();
      riding = !riding;
      horse.root.visible = riding;
      canter = 0;
      if (riding && index === 0 && inGrove(camera.position)) {
        camera.position.copy(entry).add(new V(0, human.eyes, 4.5));
        camera.rotation.set(-0.095, Math.PI, 0);
      }
      if (hero) hero.root.userData.started = false;
      render(0);
      return riding;
    },
    scenicCamera() {
      if (cameraRun) {
        cancelShot();
        return false;
      }
      const id =
        index === 2 && trip < 0
          ? "stillwater"
          : mode === "Walk" &&
              site &&
              Math.hypot(
                camera.position.x - site.x,
                camera.position.z - site.z,
              ) < 6
            ? site.id
            : undefined;
      if (!id || airborne) return undefined;
      stopRunning();
      resetZoom();
      cameraRun = { id, start: time.value };
      return true;
    },
    outlook(place: (typeof outlooks)[number]) {
      if (index !== place.scene) return;
      ground();
      resetZoom();
      stopCruise();
      keys.clear();
      head = tilt = 0;
      wide = false;
      visiting = index === 0;
      mode = "Walk";
      if (car) car.visible = false;
      site = place;
      camera.position.set(
        place.x,
        human.eyes + floorHeight(place.x, place.z),
        place.z,
      );
      camera.rotation.set(place.pitch, place.yaw, 0, "YXZ");
      if (waterway?.boat) waterway.boat.moor(-966, 2040, -Math.PI / 2);
      render(0);
    },
    visitOrchard(fly = false, farm = false) {
      if (!grove || !car) return;
      ground();
      resetZoom();
      stopCruise();
      keys.clear();
      visiting = true;
      wide = false;
      head = tilt = 0;
      mode = fly ? "Fly" : "Walk";
      car.visible = fly;
      camera.position.copy(entry).add(new V(-0.61, human.eyes, 1.68));
      if (farm) camera.position.copy(pastureStart);
      camera.rotation.set(-0.07, 0, 0);
      car.position.copy(entry).add(new V(0, 8, 40));
      car.rotation.set(0, 0, 0);
      render(0);
    },
    pickApple() {
      return grove?.pick() || "";
    },
    get picked() {
      return grove?.count ?? 0;
    },
    park,
    visitCity,
    get inCity() {
      return visiting;
    },
    setCruise(upper: boolean, maximum = false) {
      if (index !== 0 || !car) return;
      if (visiting && mode === "Walk") cycle();
      if (wide) wide = false;
      if (mode !== "Fly") {
        mode = "Fly";
        head = tilt = 0;
        car.rotation.set(0, 0, 0);
        car.position.y = Math.max(12, car.position.y);
      }
      // Clear the local skyline before long-range travel.
      if (!upper && !visiting) car.position.y = Math.max(car.position.y, 90);
      cruise = maximum
        ? cruiseKmh.maximum
        : upper
          ? cruiseKmh.local
          : cruiseKmh.fast;
      tick = performance.now();
      telemetry(formatSpeed(cruise) + " · Cruise");
    },
    pilotControl(key: string) {
      if (index === 2 && trip >= 0) {
        if (key === "KeyB") {
          pilot = "hold";
          velocity = 0;
        } else if (key === "KeyE") {
          pilot = "auto";
        } else if (key === "KeyQ") {
          pilot = "reverse";
          velocity = 0;
        } else if (key === "Space" && travelDistance < ascentLength - 1200)
          pilot = "boost";
        return;
      }
      if (index !== 0 || !car) return;
      if (key === "KeyB") {
        ignition = false;
        cruise = 0;
        telemetry("");
        keys.delete("Space");
        return;
      }
      if (visiting && mode === "Walk") cycle();
      if (mode !== "Fly" || wide) {
        wide = false;
        mode = "Fly";
        head = tilt = 0;
        car.position.y = Math.max(3.2, car.position.y);
        car.rotation.set(0, 0, 0);
      }
      if (key === "Space") ignition = true;
    },
    get sweep() {
      return car?.userData.sweep;
    },
    get altitude() {
      return index === 2 ? travelDistance * climbRatio : car?.position.y;
    },
    brake() {
      ignition = false;
      if (cruise) stopCruise();
    },
    get cruise() {
      return cruise;
    },

    get duration() {
      return duration;
    },
    get travelling() {
      return trip >= 0;
    },
    changeRate() {
      timeRate = timeRate === 60 ? 1 : 60;
      return timeRate;
    },
    get orbital() {
      return orbital;
    },
    cycleView() {
      if (index === 2) {
        launchView = (launchView + 1) % 3;
        azimuth = launchView === 1 ? 1.65 : -0.29;
        elevation = launchView === 1 ? 0.03 : -0.055;
        if (!launchView) home();
        render(0);
        return;
      }
      if (!orbital) return;
      orbital.cameraMode = (orbital.cameraMode + 1) % 4;
      resetZoom();
      render(0);
    },
    launchPilot(guided = false, fromHaven = false, approach = false) {
      if (index !== 3 || trip >= 0) return;
      resetZoom();
      active = false;
      keys.clear();
      stick.x = stick.z = 0;
      if (orbital && !guided) orbital.stop();
      else orbital = new OrbitalPilot(guided, fromHaven);
      if (approach) orbital.arrivalSeconds = 0;
      tick = performance.now();
      lastFlight = time.value;
      render(0);
    },
    travel() {
      cancelShot();
      resetZoom();
      if (trip >= 0) return;
      tick = performance.now();
      launchView = 0;
      timeRate = index === 2 ? launchRate : 1;
      if (orbital) returnToPort?.();
      lastFlight = trip = time.value;
      active = false;
    },
    cloak() {
      active = !active;
      return active;
    },
    get action() {
      return index >= 4 ? rooms[index - 4][active ? 2 : 1] : "";
    },
    toggle() {
      active = !active;
      localStorage.setItem("vesper-" + index, String(active));
      if (!active) return "Reset complete";
      if (index === 4) {
        const counts = [0, 0];
        const state = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];
        for (let j = 0; j < 1024; j++)
          counts[Math.random() < state[0] ** 2 ? 0 : 1]++;
        return (
          "Bell pair · 1,024 samples · 00 × " +
          counts[0] +
          " · 11 × " +
          counts[1]
        );
      }
      if (index === 9) {
        const n = Number(localStorage.harvest || 0) + 1;
        localStorage.harvest = n;
        return "Food stores · " + n + (n === 1 ? " crate" : " crates");
      }
      return (
        result ||
        [
          "",
          "Component lifted",
          "",
          "Simulated scan active",
          "Hybrid avatar preview",
          "",
          "Circulation boosted",
          "Lights dimmed",
          "Transit simulation active",
        ][index - 4]
      );
    },
    start(i: number) {
      load(i);
      paused = false;
      tick = 0;
      render(0);
      renderer.setAnimationLoop(loop);
    },
    stop() {
      quietWorld();
      stopCruise();
      renderer.setAnimationLoop(null);
      keys.clear();
    },
    reset,
    cycle,
    keys,
    stick,
    toggleRun() {
      if (mode !== "Walk" || airborne || liftHeight > 0 || wide) return false;
      runEnabled = !runEnabled;
      autoForward =
        runEnabled &&
        !stick.x &&
        !stick.z &&
        !["KeyW", "KeyA", "KeyS", "KeyD"].some((key) => keys.has(key));
      return runEnabled;
    },
    stopRunning,
    toggleWings() {
      if (mode === "Walk" && index < 2) {
        if (riding) ground();
        airborne = !airborne;
        return airborne;
      }
      return false;
    },
    get winged() {
      return airborne || liftHeight > 0;
    },
    get deploying() {
      return airborne;
    },
    get mode() {
      return mode;
    },
    frameAt(t: number, view?: Shot, distance?: number, step = 0) {
      paused = true;
      shot = view;
      time.value = t - step;
      if (distance != null && index === 2) {
        trip = 0;
        pilot = "hold";
        travelDistance = distance;
        velocity = 2777;
        lastFlight = t;
      }
      render(step);
      return canvas.toDataURL("image/jpeg", 0.96);
    },
    freeze(t = 0) {
      paused = true;
      time.value = t;
      render(0);
      return calls;
    },
    step(seconds: number) {
      if (paused) render(seconds);
    },
    resume() {
      shot = undefined;
      paused = false;
    },

    get weather() {
      return conditions;
    },
    get wide() {
      return wide;
    },
    panorama(overview = false) {
      resetZoom();
      stopCruise();
      if (index !== 0 || !car) return;
      visiting = false;
      car.visible = true;
      wide = overview;
      mode = "Fly";
      head = tilt = 0;
      car.position.set(-86, 108, 168);
      car.rotation.set(0, -0.347, 0);
      render(0);
    },
    get position() {
      return camera.position.toArray();
    },
  };
}
