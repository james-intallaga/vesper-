import { T, V } from "./kit";

// Inertial guide curves in the moving mount frame. Segment lengths are
// constrained after each substep. Only the roots are attached to the rig.
export class Lock {
  nodes: T.Vector3[];
  previous: T.Vector3[];
  private anchor = new V();
  private last = NaN;
  constructor(
    private n: number,
    private length: number,
    private seed: number,
  ) {
    this.nodes = Array.from({ length: n + 1 }, () => new V());
    this.previous = this.nodes.map(() => new V());
  }
  step(
    root: T.Vector3,
    t: number,
    wind: number,
    kind: "mane" | "tail" | "rider",
    side: number,
  ) {
    const dt = t - this.last,
      reset = !(dt >= 0 && dt < 0.135);
    this.last = t;
    const tail = kind === "tail",
      rider = kind === "rider";
    const n = this.n,
      ds = this.length / n;
    const steps = reset ? 1 : Math.max(1, Math.ceil(dt * 120 - 1e-6));
    const h = reset ? 1 / 120 : dt / steps;
    const damp = Math.exp(-h * (tail ? 11 : 13));
    const q = this.nodes,
      old = this.previous;
    const drive = new V(),
      delta = new V(),
      base = new V();
    for (let m = 1; m <= steps; m++) {
      const ts = t - (steps - m) * h;
      const carry = delta
        .subVectors(root, this.anchor)
        .multiplyScalar(1 / steps);
      if (!reset)
        for (let i = 1; i <= n; i++) {
          const follow =
            (tail ? 0.81 : rider ? 0.79 : 0.84) * (1 - (0.19 * i) / n);
          q[i].addScaledVector(carry, follow);
          old[i].addScaledVector(carry, follow);
        }
      q[0].copy(this.anchor).lerp(root, reset ? 1 : m / steps);
      for (let i = 1; i <= n; i++) {
        const u = i / n,
          lag = ts * 5.1 - this.length * u * 6.4;
        const gust =
          Math.sin(lag + this.seed) +
          0.57 * Math.sin(ts * 8.7 - 4 * u + this.seed * 1.6) +
          0.31 * Math.sin(ts * 15.7 - 9 * u - this.seed);
        const lift = tail
          ? 0.37 * Math.exp(-u * 6)
          : rider
            ? -0.28 * Math.exp(-u * 6)
            : 1.31 * Math.exp(-u * 5);
        const gravity = tail ? 1.03 : rider ? 0.7 : 0.86;
        drive.set(
          side * (tail ? 0.06 : rider ? 0.16 : 0.92 * Math.exp(-u * 2.75)) +
            0.17 * gust * wind +
            0.08 * Math.sin(3.2 * ts - 5 * u + this.seed),
          lift -
            gravity * (1 - 0.66 * wind) +
            wind *
              (0.22 * gust +
                0.17 * Math.sin(4.2 * ts - 7 * u + 0.6 * this.seed)),
          -(tail ? 0.29 : rider ? 0.22 : 0.13) - wind * (1.08 + 0.16 * gust),
        );
        drive.normalize();
        if (reset) {
          q[i].copy(q[i - 1]).addScaledVector(drive, ds);
          old[i].copy(q[i]);
          continue;
        }
        if (!h) continue;
        delta.subVectors(q[i], old[i]).multiplyScalar(damp);
        old[i].copy(q[i]);
        base.copy(q[i - 1]).addScaledVector(drive, ds);
        // Stiffness decreases toward the ends. Gusts and gravity bend free tips.
        q[i]
          .add(delta)
          .addScaledVector(
            base.sub(old[i]),
            h * h * (250 + 1080 * (1 - u) ** 3),
          );
        q[i].addScaledVector(drive, h * h * (9 + wind * 32));
      }
      for (let it = 0; it < 5; it++) {
        for (let i = n; i >= 1; i--) {
          delta.subVectors(q[i], q[i - 1]);
          const err = 1 - ds / Math.max(1e-6, delta.length());
          if (i > 1) q[i - 1].addScaledVector(delta, 0.5 * err);
          q[i].addScaledVector(delta, (i === 1 ? -1 : -0.5) * err);
        }
      }
      for (let i = 1; i <= n; i++) {
        delta.subVectors(q[i], q[i - 1]);
        if (wind > 0.02)
          delta.z = Math.min(
            -ds * wind * (tail ? 0.72 : rider ? 0.66 : 0.42),
            delta.z,
          );
        delta.setLength(ds);
        q[i].copy(q[i - 1]).add(delta);
        if (kind === "mane") {
          const clearance = Math.min(0.158, (i / n) * 0.47) * (1 - 0.56 * wind);
          q[i].x = side * Math.max(clearance, side * q[i].x);
        }
        if (tail) q[i].z = Math.min(q[i].z, root.z - 0.14 * Math.min(1, i / 3));
      }
    }
    this.anchor.copy(root);
    return q;
  }
}
