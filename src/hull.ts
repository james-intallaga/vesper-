import { skinWheel } from "./ringwork";
import { mount } from "./workshop";
import {
  axialCorrection,
  metresPerUnit,
  berthRadius,
  berthDepth,
  dockScale,
} from "./dimensions";
import {
  airframe,
  alloy,
  hullPalette,
  coupe,
  livingBelt,
  flare,
} from "./finish";
export const vehicle = coupe;
// Keep orbital translations in wheel units. Scale the 10 m mesh exactly once.
export function orbitalShuttle(parent: Obj) {
  const craft = vehicle(parent, true);
  craft.scale.divideScalar(metresPerUnit);
  return craft;
}
import { T, batch, mesh, Obj, group, glow, box } from "./kit";
export function wheel(p: Obj, inside = false, orbit = false) {
  const base = group(p),
    rim = group(base),
    hub = group(base);
  rim.scale.z = axialCorrection;
  const iron = alloy(hullPalette.steel, 0.64),
    silver = alloy(hullPalette.silver, 0.57),
    gold = glow(0xffcf97),
    blue = glow(0x9ae8ff);
  const belt = livingBelt(rim);
  belt.visible = !inside;
  skinWheel(rim, hub, orbit);
  hub.name = "Engineering • maintenance only";
  // A stationary transfer collar outside the spinning plates keeps the
  // passenger apron fixed in the launch frame throughout an approach.
  const station = group(base, 0, -berthRadius, berthDepth);
  station.name = "Rim terminal";
  // Tapered backing behind the fixed collar. The rotor runs in a recessed slot.
  const cowl = mesh(
    base,
    new T.LatheGeometry(
      [
        new T.Vector2(10.338, 1.57),
        new T.Vector2(10.371, 1.544),
        new T.Vector2(10.388, 1.49),
        new T.Vector2(10.426, 1.39),
        new T.Vector2(10.472, 1.33),
        new T.Vector2(10.495, 1.24),
        new T.Vector2(10.51, 1.108),
      ].map((pt) => new T.Vector2(pt.x - 0.029, pt.y - 0.006)),
      576,
    ),
    iron,
  );
  cowl.rotation.x = Math.PI / 2;
  silver.side = T.DoubleSide;
  const railBody = mesh(
    base,
    new T.RingGeometry(berthRadius - 0.088, berthRadius + 0.088, 576),
    iron,
    0,
    0,
    1.568,
  );
  railBody.material.side = T.DoubleSide;
  batch(base, new T.BoxGeometry(0.012, 0.16, 0.031), iron, 384, (o, i) => {
    const a = (Math.PI * i) / 192;
    o.position.set(
      -berthRadius * Math.sin(a),
      berthRadius * Math.cos(a),
      1.576,
    );
    o.rotation.z = a;
  });
  for (const r of [berthRadius - 0.092, berthRadius + 0.092]) {
    mesh(base, new T.TorusGeometry(r, 0.021, 6, 576), silver, 0, 0, 1.556);
    mesh(base, new T.TorusGeometry(r, 0.007, 6, 576), gold, 0, 0, 1.579);
  }
  const surround = airframe(0x738599, 0.52, 0.37);
  box(station, surround, 0, 0, -0.044, 0.49, 0.28, 0.082);
  // Progressively finer window decks and pressure barriers around the apron.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const r = 0.012 * 1.45 ** k;
      box(
        station,
        k % 2 ? silver : iron,
        s * r,
        0,
        -0.00195,
        r * 0.29,
        0.187,
        0.002,
      );
      box(
        station,
        k % 3 ? gold : blue,
        s * r,
        0,
        -0.00083,
        r * 0.021,
        0.181,
        0.00025,
      );
      box(station, iron, 0, s * r * 0.5, -0.00191, r * 1.72, r * 0.068, 0.002);
    }
  }
  for (const s of [-1, 1]) {
    box(station, silver, 0, s * 0.119, -0.021, 0.55, 0.04, 0.05);
    box(station, blue, 0, s * 0.1, 0.003, 0.46, 0.005, 0.005);
    box(station, iron, 0.233 * s, 0, -0.016, 0.06, 0.204, 0.039);
  }
  // The airlock is joined to the station by a transfer core and lateral galleries.
  box(station, iron, 0, 0, -0.00163, 0.013, 0.008, 0.003);
  for (const s of [-1, 1]) {
    box(station, silver, s * 0.004, 0, 0.000053, 0.0049, 0.007, 0.00015);
    for (let j = -7; j <= 7; j++) {
      box(
        station,
        j % 3 ? gold : blue,
        s * 0.004,
        j * 0.00041,
        0.000135,
        0.00386,
        0.000038,
        0.000027,
      );
    }
  }
  const berth = group(base);
  berth.name = "Passenger airlock";
  berth.scale.setScalar(dockScale / metresPerUnit);
  berth.position.copy(station.position);
  mount(berth, "Terminal");
  box(berth, iron, 0, -0.1, 0.086, 3.71, 2.19, 1.53);
  for (const side of [-1, 1]) {
    box(berth, silver, side * 1.21, -1.49, 2.23, 0.124, 0.106, 3.14);
    box(berth, iron, side * 1.21, -1.33, 2.29, 0.13, 0.31, 2.78);
  }
  // Enclosed passenger corridor joins the face of the station overhead.
  box(berth, surround, 0, 0.94, 0.84, 2.42, 1.45, 0.61);
  for (const side of [-1, 1]) {
    box(berth, iron, side * 1.042, 1.85, 0.8, 0.39, 3.1, 0.44);
    box(berth, blue, side * 0.958, 1.82, 1.034, 0.022, 3.05, 0.034);
    box(berth, silver, side * 1.43, -0.29, 2.34, 0.18, 1.71, 2.94);
    for (let i = 0; i < 9; i++) {
      box(
        berth,
        iron,
        side * 1.316,
        -0.29,
        1.39 + i * 0.274,
        0.058,
        1.61,
        0.059,
      );
      box(
        berth,
        i % 3 === 1 ? gold : blue,
        side * 1.277,
        -0.46,
        1.39 + i * 0.274,
        0.019,
        0.81,
        0.019,
      );
    }
  }
  box(berth, iron, 0, -1.13, 2.36, 2.54, 0.11, 2.73);
  for (const side of [-1, 1]) {
    box(berth, silver, side * 1.24, -1.08, 2.36, 0.09, 0.17, 2.77);
    box(berth, blue, side * 1.2, -0.98, 2.36, 0.034, 0.026, 2.76);
    box(berth, iron, side * 1.2, -0.46, 1.86, 0.16, 1.26, 0.26);
    for (let j = 0; j < 8; j++)
      box(berth, gold, side * 0.88, -1.06, 1.71 + j * 0.26, 0.17, 0.02, 0.048);
    flare(berth, side * 1.21, -0.96, 3.74, 0x54caff, 0.45);
  }
  box(berth, iron, 0, 0.23, 1.86, 2.58, 0.16, 0.29);
  box(berth, gold, 0, 0.22, 2.01, 2.2, 0.038, 0.035);
  return { base, rim, hub, berth, belt };
}
