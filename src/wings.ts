import { T, group, mesh, lit } from "./kit";
// Folding solar sails, with each vane pivoting at the shoulder rail.
export function plumage(root: T.Group) {
  const harness = group(root, 0, 1.28, -0.18);
  const enamel = lit(0xf8e6c8, 0.45, 0.33),
    copper = lit(0xd89a55, 0.68, 0.24),
    solar = lit(0x277890, 0.54, 0.23);
  const foil = new T.SphereGeometry(1, 18, 10);
  const panels = [1, -1].map((side) => {
    const base = group(harness);
    base.scale.x = side;
    const vanes = Array.from({ length: 12 }, (_, i) => {
      const hinge = group(
        base,
        i * 0.071,
        0.06 * Math.sin(i * 0.26),
        -0.012 * i,
      );
      const length = 1.25 + 0.46 * Math.sin(i * 0.21);
      const blade = mesh(
        hinge,
        foil,
        i === 11 ? copper : i % 3 === 0 ? solar : enamel,
        length * 0.47,
        0,
        0,
      );
      blade.scale.set(length * 0.53, 0.14, 0.034);
      return hinge;
    });
    return { base, vanes };
  });
  return (t: number, spread: number, boost: number) => {
    harness.visible = spread > 0.001;
    harness.scale.setScalar(Math.max(0.001, spread));
    for (const { base, vanes } of panels) {
      base.rotation.set(
        0.42,
        0.22 + boost * 0.87,
        0.3 + 0.32 * (1 - boost) * Math.sin(4 * t),
      );
      vanes.forEach(
        (h, i) =>
          (h.rotation.z =
            (i - 10) * 0.117 * spread + 0.04 * Math.sin(4 * t + 0.23 * i)),
      );
    }
  };
}
