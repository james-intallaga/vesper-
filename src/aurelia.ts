import { T, V } from "./kit";

// Survey the centre line in horizontal metres. A uniform rise per metre
// keeps the hairpins at the same riding grade as the traverses.
const line = new T.CatmullRomCurve3(
  [
    [-192, 785],
    [-183, 835],
    [-186, 915],
    [-174, 1006],
    [-183, 1053],
    [-202, 1069],
    [-224, 1044],
    [-240, 968],
    [-229, 888],
    [-238, 836],
    [-259, 816],
    [-281, 842],
    [-289, 916],
    [-282, 990],
    [-292, 1070],
    [-319, 1103],
    [-344, 1083],
    [-352, 1005],
    [-336, 930],
    [-343, 850],
    [-366, 818],
    [-389, 837],
    [-404, 927],
    [-395, 994],
    [-418, 1035],
    [-450, 1018],
    [-462, 941],
    [-447, 871],
    [-445, 815],
    [-426, 756],
  ].map(([x, z]) => new V(x, 0, z)),
);
line.arcLengthDivisions = 2400;
export const valleyScale = 3;
export const routeLength = line.getLength() * valleyScale;
const survey = line.getSpacedPoints(Math.ceil(routeLength / valleyScale / 3));
const cells = new Map<number, number[]>();
const key = (x: number, z: number) =>
  Math.floor(x / 16) * 1000 + Math.floor(z / 16);
survey.forEach((p, i) => {
  const u = i / (survey.length - 1);
  p.y = 1.2 + 221.8 * (u - (0.008 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI));
  if (!i) return;
  for (let j = -2; j <= 2; j++)
    for (let k = -2; k <= 2; k++) {
      const id = key(p.x + 16 * j, p.z + 16 * k);
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id)!.push(i);
    }
});
export function surveyTrail(x: number, z: number) {
  const cell = cells.get(key(x, z));
  if (!cell) return;
  let d2 = 28 * 28,
    h = 0;
  for (const i of cell) {
    const a = survey[i - 1],
      b = survey[i];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const u = T.MathUtils.clamp(
      ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz),
      0,
      1,
    );
    const r = (x - a.x - u * dx) ** 2 + (z - a.z - u * dz) ** 2;
    if (r < d2) {
      d2 = r;
      h = a.y + u * (b.y - a.y);
    }
  }
  if (h) return { distance: Math.sqrt(d2), height: h };
}

// Broader contour field around the trail. Blend nearby traverses instead
// of cutting a separate deep trench around every bend.
const contours = survey.filter((_, i) => i % 6 === 0);
export function shoulderHeight(x: number, z: number, base: number) {
  if (x < -568 || x > -79 || z < 650 || z > 1210) return base;
  let w = 0,
    h = 0;
  for (const p of contours) {
    const r = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (r > 110 ** 2) continue;
    const weight = (1 - r / 110 ** 2) ** 6;
    w += weight;
    h += p.y * weight;
  }
  return w
    ? T.MathUtils.lerp(base, h / w, T.MathUtils.smoothstep(w, 0.002, 0.84))
    : base;
}

export const bridlePath = survey.map((p) =>
  p.clone().multiplyScalar(valleyScale),
);
export function trailAt(x: number, z: number) {
  const t = surveyTrail(x / valleyScale, z / valleyScale);
  if (t)
    return {
      distance: t.distance * valleyScale,
      height: t.height * valleyScale,
    };
}
