import { transom } from "./yachtDimensions";
import { T } from "./kit";

// Far wake, sampled in stationary metre coordinates. Each station retains
// the transverse direction and speed at the time it left the transom.
export function trail() {
  const N = 256,
    texels = new Uint8Array(N * N * 4);
  const texture = new T.DataTexture(texels, N, N);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  const origin = new T.Vector2(1e6, 1e6);
  const samples: {
    x: number;
    z: number;
    c: number;
    s: number;
    t: number;
    power: number;
  }[] = [];
  let stamp = -1;
  function clear() {
    samples.length = 0;
    stamp = -1;
    origin.set(1e6, 1e6);
  }
  function step(p: T.Vector3, t: number, yaw: number, speed: number) {
    if (t < stamp || t - stamp > 0.9) clear();
    if (t - stamp < Math.min(0.052, 1.35 / Math.max(1, speed))) return;
    stamp = t;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    if (speed > 2) {
      const prev = samples[samples.length - 1];
      const x = p.x + transom * s,
        z = p.z + transom * c;
      if (prev && t - prev.t < 0.21) {
        const distance = Math.hypot(x - prev.x, z - prev.z);
        // Fill gaps left between updates at planing speed.
        if (distance < 18)
          for (let d = 1.4; d < distance - 0.3; d += 1.4) {
            const f = d / distance;
            samples.push({
              x: prev.x + (x - prev.x) * f,
              z: prev.z + (z - prev.z) * f,
              c: prev.c + (c - prev.c) * f,
              s: prev.s + (s - prev.s) * f,
              t: prev.t + (t - prev.t) * f,
              power: prev.power,
            });
          }
      }
      samples.push({
        x: p.x + transom * s,
        z: p.z + transom * c,
        c,
        s,
        t,
        power:
          Math.min(1, speed / 18) * 0.39 +
          0.61 * Math.min(1, speed / (300 / 3.6)),
      });
    }
    while (samples.length && t - samples[0].t > 9) samples.shift();
    const x0 = Math.floor(p.x) - 128,
      z0 = Math.floor(p.z) - 128;
    origin.set(x0, z0);
    texels.fill(0);
    for (const a of samples) {
      if (Math.abs(a.x - p.x) > 190 || Math.abs(a.z - p.z) > 190) continue;
      const age = t - a.t,
        r =
          1.85 +
          age *
            (1.8 + 4.7 * a.power + 12 * a.power ** 3) *
            (1 - 0.49 * Math.exp(-age * 2.3)),
        w = 0.63 + 1.02 * a.power + age * (0.29 + 0.66 * a.power);
      const energy =
        255 *
        a.power *
        Math.min(1, 0.37 * a.power + age * (1.55 + 7 * a.power)) *
        Math.pow(1 - age / 9, 1.6);
      for (let d = -r - w * 3; d <= r + w * 3; d += 0.68) {
        const k = (Math.abs(d) - r) / w;
        const crest = energy * Math.exp(-k * k * 1.8);
        const turbulence =
          energy *
          (0.31 * Math.exp((-d * d) / (r * r * 0.65)) +
            0.82 *
              Math.exp(
                -(
                  ((Math.abs(d) - (0.96 + 0.34 * age)) / (0.49 + 0.54 * age)) **
                  2
                ),
              ));
        const x = Math.floor(a.x + a.c * d) - x0,
          z = Math.floor(a.z - a.s * d) - z0;
        if (x < 2 || z < 2 || x >= N - 2 || z >= N - 2) continue;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const o = ((z + j) * N + x + i) * 4;
            texels[o] = Math.max(texels[o], crest);
            texels[o + 1] = Math.max(texels[o + 1], turbulence);
          }
      }
    }
    texture.needsUpdate = true;
  }
  return { texture, origin, clear, step };
}
