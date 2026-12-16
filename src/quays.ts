import { forkedTrunk } from "./canopy";
import { viaduct } from "./crossings";
import { skyline, truss } from "./waterfront";
import { T, V, batch, lit, glow, box, tube, group, rng } from "./kit";
import { attach, bendInstances } from "./habitat";
import { branches } from "./streets";
import { leafy } from "./wind";
import { fairway, beam } from "./river";

export function quays(scene: T.Scene) {
  const rand = rng(327),
    steel = lit(0xc2d5dd, 0.43, 0.32),
    lights = glow(0xffbe69);
  const edge = (z: number, s: number) => fairway(z) + s * beam(z, s);
  const sites: number[][] = [];
  for (let s of [-1, 1])
    for (let i = -13; i <= 79; i++) {
      const z = i * 40 + rand() * 12;
      if (Math.sin(z * 0.009 + s * 2) < -0.25) continue;
      if ([-425, 610, 1980, 2810].some((b) => Math.abs(z - b) < 28)) continue;
      const h = 23 + rand() ** 2 * 118 + 60 * Math.max(0, Math.cos(0.013 * z));
      sites.push([edge(z, s) + s * (87 + rand() * 66), z, h, 22 + rand() * 16]);
    }
  for (let i = 0; i < 55; i++) {
    const x = 465 + rand() * 393,
      z = -620 - rand() * 701;
    if (sites.some(([a, b]) => Math.hypot(a - x, b - z) < 48)) continue;
    sites.push([x, z, 45 + rand() ** 2 * 217, 21 + rand() * 23]);
  }
  skyline(scene, sites);
  const bank = batch(
    scene,
    new T.BoxGeometry(),
    lit(0x9a927f, 0, 0.85),
    700,
    (o, i) => {
      const s = i % 2 ? 1 : -1,
        z = Math.floor(i / 2) * 10 - 490;
      o.position.set(edge(z, s) + s * 14, 0.025, z);
      o.scale.set(14, 0.065, 12.4);
      o.rotation.y = Math.atan((edge(z + 1, s) - edge(z - 1, s)) * 0.5);
    },
  );
  bendInstances(bank);
  for (let j = 0; j < 4; j++) {
    const trees = batch(
      scene,
      j ? new T.PlaneGeometry(1, 1, 1, 3) : forkedTrunk(),
      j ? leafy(branches(), "card") : lit(0x715849, 0, 0.87),
      728,
      (o, i) => {
        const s = i % 2 ? 1 : -1,
          z = Math.floor(i / 2) * 9.5 - 490,
          h = 5 + 2 * Math.sin(i * 7.7);
        o.position.set(
          edge(z, s) +
            s * (16 + 4 * Math.sin(i * 11)) +
            (j ? 1.9 * Math.cos(i + j * 2) : 0),
          j ? h + 0.25 * j : 0,
          z + (j ? 1.86 * Math.sin(i + j * 2) : 0),
        );
        o.scale.set(j ? 8 : 6, j ? 7 : h + 0.9, j ? 1 : 6);
        o.rotation.y = i + j * 1.047;
      },
    );
    bendInstances(trees);
  }
  const lamps = batch(
    scene,
    new T.SphereGeometry(1, 6, 4),
    lights,
    576,
    (o, i) => {
      const s = i % 2 ? 1 : -1,
        z = Math.floor(i / 2) * 12 - 490;
      o.position.set(edge(z, s) + s * 7.1, 0.59, z);
      o.scale.set(0.2, 0.18, 0.7);
    },
  );
  bendInstances(lamps);
  for (const z of [-425, 610, 1980, 2810]) {
    const bridge = group(scene, fairway(z), 0, z);
    attach(bridge);
    const span = beam(z, 1) + 48;
    viaduct(bridge, span, z === -425);
    for (const s of [-1, 1]) {
      const arch = Array.from(
        { length: 37 },
        (_, i) =>
          new V(
            span * (i / 18 - 1),
            22 +
              (z === -425 ? 52 : z === 610 ? 38 : 65) *
                Math.sin((Math.PI * i) / 36),
            s * 7,
          ),
      );
      truss(bridge, arch, s);
      tube(bridge, lit(0x414e59, 0.53, 0.38), arch, 1.48);
      tube(
        bridge,
        lights,
        arch.map((a) => a.clone().add(new V(0, 1.57, 0))),
        0.21,
      );
      for (const a of arch.slice(1, -1))
        for (const offset of [-0.42, 0.42])
          box(
            bridge,
            steel,
            a.x + offset,
            (22 + a.y) / 2,
            a.z,
            0.15,
            a.y - 22,
            0.15,
          );
    }
  }
}
