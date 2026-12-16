import { mount } from "./workshop";
import { plant } from "./meadow";
import { anatomy, outfit, lake } from "./interior";
import { airframe, flare } from "./finish";
import {
  T,
  V,
  Obj,
  lit,
  glow,
  mesh,
  box,
  group,
  tube,
  cyl,
  ball,
  batch,
  rng,
} from "./kit";
import { habitat } from "./habitat";
import { wheel } from "./hull";
import { rooms } from "./routes";
export function room(scene: T.Scene, id: number) {
  const g = group(scene),
    rand = rng(141),
    silver = lit(0x96aabd, 0.77, 0.24),
    white = airframe(0xe8f1f8, 0.26, 0.39),
    dark = airframe(0x212d3a, 0.69, 0.31),
    blue = glow(0x63dcff),
    green = lit(0x5ac598);
  const fittings = outfit(g, id, rooms[id][0]);
  const amber = fittings.light;
  const lamp = new T.PointLight(id === 7 ? 0xffcc9b : 0xd2eeff, 48, 18);
  lamp.position.set(-3, 4, 2);
  g.add(lamp);
  const aqua = new T.PointLight(0x40caff, id === 7 ? 0 : 13, 9);
  aqua.position.set(2, 2, -1);
  g.add(aqua);
  const ring = (p: Obj, y: number, r: number, m: T.Material, t = 0.034) => {
    const a = mesh(p, new T.TorusGeometry(r, t, 8, 90), m, 0, y, 0);
    a.rotation.x = Math.PI / 2;
    return a;
  };
  if (id !== 8) {
    habitat(scene);
    lake(g, id);
  }
  const unit = group(g, 0, 0, -1);
  if (id !== 7) {
    cyl(unit, dark, 0, 0.094, 0, 1.89, 1.77, 0.18);
    ring(unit, 0.137, 1.91, amber, 0.032);
    cyl(unit, white, 0, 0.259, 0, 2.43, 1.9, 0.179);
    cyl(unit, dark, 0, 0.389, 0, 2.41, 2.43, 0.093);
    ring(unit, 0.42, 2.4, amber);
    ring(unit, 0.44, 2.12, silver);
  }
  let animate = (t: number, on: boolean) => {};
  let result = "";
  if (id === 0) {
    const rods = group(unit, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const r = 0.55 + i * 0.13,
        y = 1.08 + i * 0.59;
      cyl(rods, silver, 0, y, 0, r, r, 0.12);
      ring(rods, y, r, amber, 0.016);
    }
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12;
      tube(
        rods,
        j % 4 ? silver : blue,
        Array.from({ length: 22 }, (_, i) => {
          const y = i * 0.17,
            r = 0.52 + y * 0.21;
          return new V(
            Math.sin(a + y * 0.23) * r,
            y + 1.1,
            Math.cos(a + y * 0.23) * r,
          );
        }),
        0.025,
      );
    }
    for (let j = 0; j < 92; j++) {
      const a = (j * Math.PI) / 46;
      const points = Array.from({ length: 14 }, (_, i) => {
        const y = 1.05 + i * 0.309,
          rad = 0.48 + i * 0.058 + 0.055 * Math.sin(i * 1.48);
        return new V(
          Math.sin(a + 0.14 * Math.cos(y)) * rad,
          y,
          Math.cos(a + 0.14 * Math.cos(y)) * rad,
        );
      });
      tube(rods, j % 3 ? silver : dark, points, 0.009);
    }
    for (let i = 0; i < 7; i++) {
      const r = 0.55 + i * 0.13,
        y = 1.08 + i * 0.59;
      ring(rods, y - 0.074, r - 0.065, silver, 0.024);
      batch(
        rods,
        new T.CylinderGeometry(0.023, 0.023, 0.085, 6),
        dark,
        36,
        (o, k) =>
          o.position.set(
            (r - 0.06) * Math.cos(k * 0.1745),
            y + 0.079,
            (r - 0.06) * Math.sin(k * 0.1745),
          ),
      );
    }
    cyl(unit, dark, 0, 5.5, 0, 1.8, 1.48, 0.83);
    ring(unit, 5.1, 1.52, amber);
    flare(unit, 0, 0.78, 0.22, 0x57ccff, 2);
    const q = ball(unit, blue, 0, 0.78, 0, 0.18);
    animate = (t, on) => {
      q.scale.setScalar(on ? 0.23 + 0.05 * Math.sin(t * 5) : 0.12);
      rods.rotation.y = on ? t * 0.33 : 0;
    };
  } else if (id === 1) {
    const arm = group(unit, -0.8, 0.6, 0);
    cyl(arm, white, 0, 0.6, 0, 0.22, 0.46, 1.2);
    ball(arm, silver, 0, 1.2, 0, 0.39);
    const fore = group(arm, 0, 1.2, 0);
    box(fore, white, 1, 0.1, 0, 2, 0.36, 0.4);
    ball(fore, dark, 2, 0.1, 0, 0.34);
    const wrist = group(fore, 2, 0, 0);
    cyl(wrist, silver, 0, -0.4, 0, 0.12, 0.18, 0.85);
    for (const s of [-1, 1])
      box(wrist, white, s * 0.28, -0.99, 0, 0.085, 0.5, 0.26);
    for (let i = 0; i < 6; i++) {
      tube(
        fore,
        i % 3 ? dark : silver,
        [
          new V(0, 0.21, i * 0.05 - 0.13),
          new V(0.4, 0.67, i * 0.05 - 0.13),
          new V(1.55, 0.57, i * 0.05 - 0.13),
          new V(2, 0.25, i * 0.05 - 0.13),
        ],
        0.022,
      );
    }
    for (const x of [0, 2]) {
      cyl(fore, silver, x, 0.09, 0.35, 0.26, 0.26, 0.12).rotation.x =
        Math.PI / 2;
      cyl(fore, blue, x, 0.09, 0.42, 0.14, 0.14, 0.02).rotation.x = Math.PI / 2;
    }
    const part = box(wrist, blue, 0, -1.1, 0, 0.45, 0.45, 0.45);
    animate = (t, on) => {
      fore.rotation.z +=
        ((on ? 0.85 + 0.086 * Math.sin(t) : 0) - fore.rotation.z) * 0.085;
      wrist.rotation.z = -fore.rotation.z;
      part.rotation.y = t;
    };
  } else if (id === 2) {
    const blocked = new Set([
        3, 10, 17, 24, 37, 36, 22, 29, 16, 19, 26, 33, 40,
      ]),
      queue = [[0]],
      seen = new Set([0]);
    let path: number[] = [];
    while (queue.length) {
      const route = queue.shift()!,
        n = route.at(-1)!;
      if (n === 48) {
        path = route;
        break;
      }
      for (const m of [n + 1, n + 7, n - 1, n - 7])
        if (
          m >= 0 &&
          m < 49 &&
          !seen.has(m) &&
          !blocked.has(m) &&
          Math.abs((n % 7) - (m % 7)) <= 1
        ) {
          seen.add(m);
          queue.push([...route, m]);
        }
    }
    const grid = group(unit, 0, 2.62, 0);
    const pane = new T.MeshPhysicalMaterial({
      color: 0x102341,
      transparent: true,
      opacity: 0.74,
      roughness: 0.13,
      metalness: 0.44,
      depthWrite: false,
    });
    const point = (i: number) =>
      new V(
        (i % 7) * 0.504 - 1.512,
        1.512 - Math.floor(i / 7) * 0.504,
        0.06 + 0.111 * Math.pow(((i % 7) - 3) / 2, 2),
      );
    grid.rotation.x = -0.095;
    for (const sign of [-1, 1]) {
      fittings.panel(grid, white, sign * 1.96, 0, 0.28, 0.138, 3.84, 0.228);
      fittings.panel(grid, amber, sign * 1.932, 0, 0.394, 0.027, 3.61, 0.016);
    }
    for (let j = 0; j < 7; j++) {
      tube(grid, silver, [point(j), point(42 + j)], 0.008);
      tube(
        grid,
        silver,
        Array.from({ length: 7 }, (_, k) => point(7 * j + k)),
        0.008,
      );
    }
    for (let i = 0; i < 49; i++) {
      const { x, y, z } = point(i);
      const tile = fittings.panel(
        grid,
        blocked.has(i) ? silver : pane,
        x,
        y,
        z,
        0.456,
        0.456,
        0.069,
        0.034,
      );
      tile.rotation.y = -((i % 7) - 3) * 0.102;
      if (!blocked.has(i))
        ball(
          grid,
          i === 0 || i === 48 ? amber : blue,
          x,
          y,
          z + 0.079,
          i === 0 || i === 48 ? 0.091 : 0.021,
        );
    }
    const trace = group(grid);
    for (let j = 1; j < path.length; j++) {
      const a = point(path[j - 1]),
        b = point(path[j]);
      a.z += 0.139;
      b.z += 0.139;
      tube(trace, amber, [a, b], 0.039);
      ball(trace, blue, b.x, b.y, b.z, 0.068);
    }
    animate = (_, on) => {
      trace.visible = on;
    };
    result = path.length - 1 + " steps · shortest route";
  } else if (id === 3 || id === 4) {
    const avatar = group(unit, 0, 1, 0);
    anatomy(avatar);
    const scan = ring(avatar, 1.5, 0.93, blue);
    const nerves = group(avatar);
    ball(nerves, amber, 0, 2.986, 0, 0.125, 0.109, 0.145);
    cyl(nerves, amber, 0, 1.79, 0, 0.032, 0.023, 1.82);
    for (const s of [-1, 1])
      tube(
        nerves,
        amber,
        [new V(0, 2.25, 0), new V(0.4 * s, 2.2, 0), new V(0.65 * s, 1.18, 0)],
        0.022,
      );
    for (const s of [-1, 1]) {
      tube(
        nerves,
        amber,
        [
          new V(0, 1.52, 0),
          new V(0.17 * s, 1.16, 0),
          new V(0.18 * s, 0.61, 0.02),
          new V(0.18 * s, 0, 0),
        ],
        0.012,
      );
      for (let i = 0; i < 12; i++) {
        const y = 1.68 + i * 0.054;
        tube(
          nerves,
          amber,
          [
            new V(0, y, 0),
            new V(0.13 * s, y - 0.026, 0.087),
            new V(0.22 * s, y - 0.092, 0.112),
          ],
          0.005,
        );
      }
    }
    if (id === 4) {
      for (let i = 0; i < 3; i++) {
        const arc = mesh(
          unit,
          new T.TorusGeometry(1.83 + i * 0.084, 0.028, 8, 104, 4.29),
          i === 1 ? amber : silver,
          0,
          2.57,
          -0.43,
        );
        arc.rotation.z = -0.57;
      }
      for (const sign of [-1, 1]) {
        fittings.panel(
          unit,
          white,
          sign * 1.53,
          1.104,
          -0.41,
          0.273,
          1.327,
          0.391,
        );
        fittings.panel(
          unit,
          amber,
          sign * 1.53,
          1.123,
          -0.21,
          0.046,
          0.883,
          0.024,
        );
      }
    }
    if (id === 3) {
      avatar.rotation.set(-Math.PI / 2, 0, Math.PI / 2, "XZY");
      avatar.position.set(1.47, 1.35, 0);
      mount(unit, "Scanner", fittings.materials);
      // The gantry slides along the patient's longitudinal axis.
      for (const [radius, mat, depth] of [
        [1.03, white, 0.122],
        [0.916, amber, 0.021],
        [1.135, silver, 0.035],
      ] as const) {
        const hoop = ring(scan, 0, radius, mat, depth);
        hoop.rotation.x = 0;
      }
      for (const x of [-1.94, 1.94]) {
        fittings.panel(unit, white, x, 1.125, 0, 0.28, 0.43, 1.19);
        fittings.panel(unit, amber, x, 1.32, 0, 0.23, 0.072, 0.76);
      }
    }
    animate = (t, on) => {
      nerves.visible = on;
      scan.visible = id === 3 || on;
      scan.position.y = on ? 1.55 + 1.41 * Math.sin(t * 1.7) : 2.81;
      if (id === 4) avatar.rotation.y = Math.sin(t * 0.7) * 0.35;
    };
  } else if (id === 5) {
    const garden = group(unit, 0, 0.44, 0);
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i * 2.2) * 1.25,
        z = Math.cos(i * 2.2) * 1.19;
      plant(garden, x, z, 0.32 + rand() * 0.32, i + 6);
      cyl(unit, silver, x, 0.51, z, 0.52, 0.39, 0.19);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ball(
          garden,
          amber,
          x + 0.24 * Math.cos(a),
          0.44 + rand() * 0.44,
          z + 0.24 * Math.sin(a),
          0.056,
          0.087,
          0.056,
        );
      }
    }
    animate = (t, on) => {
      garden.scale.y = on ? 1 + 0.025 * Math.sin(t) : 0.46;
    };
  } else if (id === 6) {
    for (let j = 0; j < 7; j++) {
      const a = (j * Math.PI) / 3.5,
        x = 1.65 * Math.cos(a),
        z = 1.65 * Math.sin(a);
      cyl(
        unit,
        new T.MeshStandardMaterial({
          color: j % 2 ? 0x22ffaa : 0x22ccee,
          transparent: true,
          opacity: 0.53,
        }),
        x,
        2.08,
        z,
        0.31,
        0.31,
        3.15,
      );
      for (const y of [0.6, 3.6]) cyl(unit, silver, x, y, z, 0.37, 0.37, 0.22);
    }
    const bubbles = batch(
      unit,
      new T.SphereGeometry(1, 6, 5),
      blue,
      315,
      (o, i) => {
        const a = (i * Math.PI) / 3.5;
        o.position.set(
          1.65 * Math.cos(a) + rand() * 0.35 - 0.175,
          0.66 + rand() * 2.37,
          1.65 * Math.sin(a) + rand() * 0.35 - 0.175,
        );
        o.scale.setScalar(0.005 + 0.024 * rand());
      },
    );
    const rotor = group(unit, 0, 2, 0);
    for (let j = 0; j < 12; j++)
      ring(rotor, j * 0.16 - 0.9, 1.01, amber).rotation.x += j * 0.07;
    animate = (t, on) => {
      bubbles.position.y = 0.21 + 0.195 * Math.sin(t * (on ? 4 : 0.71));
      rotor.rotation.y = t * (on ? 2 : 0.35);
      aqua.intensity = on ? 84 : 27;
    };
  } else if (id === 7) {
    const nest = mount(unit, "Nest", {
      ...fittings.materials,
      rubber: lit(0x435975, 0.04, 0.78),
      glass: lit(0x809bb3, 0.02, 0.63),
      copper: silver,
    });
    unit.rotation.y = -0.36;
    unit.position.set(-0.91, 0, -0.59);
    const halo = new T.PointLight(0xff9c54, 11, 3.2);
    halo.position.set(0, 0.21, 1.28);
    nest.add(halo);
    for (const s of [-1, 1]) {
      const rest = group(unit, s * 1.65, 0, -0.44);
      rest.rotation.y = -s * 0.42;
      fittings.panel(rest, white, 0, 0.821, 0, 0.69, 0.146, 0.81, 0.073);
      fittings.panel(rest, dark, 0, 0.902, 0, 0.54, 0.034, 0.654);
      for (let j = 0; j < 4; j++)
        fittings.panel(
          rest,
          j === 0 ? amber : silver,
          s * 0.062,
          0.923,
          -0.121 + j * 0.077,
          0.226,
          0.012,
          0.021,
        );
    }
    animate = (t, on) => {
      halo.intensity = on ? 1.4 : 12;
      lamp.intensity = on ? 1 : 39;
      aqua.intensity = on ? 1 : 16;
      scene.environmentIntensity = on ? 0.11 : 0.64;
      fittings.power(on ? 0.14 : 1);
      amber.color.setHex(on ? 0x588db5 : 0xffc383);
      scene.children.forEach((o) => {
        if (o instanceof T.Light) o.intensity = on ? 0.09 : 1.61;
      });
    };
  } else {
    const wake = batch(
      scene,
      new T.BoxGeometry(0.025, 0.025, 1),
      blue,
      1260,
      (o) => {
        o.position.set(
          rand() * 245 - 122,
          rand() * 110 - 55,
          -rand() * 300 - 18,
        );
        o.scale.z = 1 + rand() * 6;
      },
    );
    const model = wheel(unit);
    model.base.scale.setScalar(0.185);
    model.base.position.y = 2;
    model.base.rotation.x = 1;
    animate = (t, on) => {
      model.rim.rotation.z = t * (on ? 0.6 : 0.08);

      wake.visible = on;
      wake.position.z = (t * 36) % 110;
    };
  }
  const poses = [
    [1.9, 2.68, 6.77],
    [-2.6, 2.95, 5.38],
    [0, 2.98, 5.74],
    [2.17, 2.17, 5.28],
    [-1.23, 2.65, 5.16],
    [1.67, 1.95, 4.51],
    [2.88, 2.81, 5.36],
    [1.92, 1.92, 4.43],
    [0, 2.37, 5.05],
  ];
  return { animate, result, pose: poses[id], dispose: fittings.dispose };
}
