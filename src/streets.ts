import { bakes } from "./workshop";
import { T, rng } from "./kit";

// Low, continuous cross-sections for the civilian fleet. Local +Z is forward.
export function commuter(profile: number[][]) {
  const sides = 16,
    vertices: number[] = [],
    index: number[] = [];
  for (const [z, w, y, h] of profile) {
    const base = vertices.length / 3;
    for (let j = 0; j < sides; j++) {
      const a = (2 * Math.PI * j) / sides;
      const bevel = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 0.68);
      vertices.push(w * bevel(Math.sin(a)), y + h * bevel(Math.cos(a)), z);
      if (base) {
        const left = base + j,
          right = base + ((j + 1) % sides);
        index.push(
          left - sides,
          left,
          right,
          right,
          right - sides,
          left - sides,
        );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
export const bodyProfile = [
  [-2.52, 0.04, 0.02, 0.04],
  [-2.49, 0.76, 0.01, 0.16],
  [-2.18, 0.99, 0, 0.245],
  [-1.3, 1.04, 0, 0.29],
  [0.33, 1.01, 0.01, 0.27],
  [1.54, 0.97, -0.03, 0.23],
  [2.29, 0.84, -0.08, 0.14],
  [2.55, 0.53, -0.11, 0.065],
  [2.56, 0.02, -0.11, 0.01],
];
export const glassProfile = [
  [-2.24, 0.07, 0.13, 0.03],
  [-1.84, 0.69, 0.19, 0.13],
  [-1.21, 0.84, 0.25, 0.29],
  [-0.63, 0.87, 0.29, 0.42],
  [0.15, 0.86, 0.29, 0.41],
  [0.83, 0.811, 0.26, 0.31],
  [1.66, 0.62, 0.17, 0.11],
  [1.85, 0.15, 0.12, 0.038],
];

// Instanced branch cards, cut from clusters of individually shaded leaves.
export function branches() {
  if (bakes.canopy)
    return new T.MeshBasicMaterial({
      map: bakes.canopy,
      alphaTest: 0.36,
      alphaToCoverage: true,
      side: T.DoubleSide,
    });
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!,
    r = rng(891);
  ctx.lineCap = "round";
  ctx.translate(256, 500);
  ctx.scale(0.615, 0.83);
  ctx.translate(-256, -500);
  function grow(x: number, y: number, a: number, len: number, n: number) {
    const xx = x + Math.sin(a) * len,
      yy = y - Math.cos(a) * len;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(xx, yy);
    ctx.strokeStyle = "#5d5145";
    ctx.lineWidth = Math.max(1, n * n * 0.39);
    ctx.stroke();
    if (n > 0) {
      grow(xx, yy, a - 0.18 - r() * 0.56, len * (0.58 + r() * 0.23), n - 1);
      grow(xx, yy, a + 0.24 + r() * 0.46, len * (0.56 + r() * 0.26), n - 1);
      if (n > 2) grow(xx, yy, a + 0.26 - r() * 0.53, len * 0.76, n - 1);
    } else
      for (let j = 0; j < 11; j++) {
        const u = xx + (r() - 0.5) * 57,
          v = yy + (r() - 0.5) * 51;
        const bright = Math.round(9 + (1 - v / 512) * 18 + r() * 33);
        ctx.fillStyle = `hsl(${101 + r() * 47},${28 + r() * 39}%,${bright}%)`;
        ctx.beginPath();
        ctx.ellipse(
          u,
          v,
          2 + r() * 3,
          6 + r() * 9,
          a + r() * 2 - 1,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
  }
  for (const a of [-1.1, -0.7, -0.32, 0.09, 0.46, 0.83, 1.13])
    grow(256, 500, a, 83 + Math.cos(a) * 48, 5);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({
    map,
    transparent: false,
    alphaTest: 0.38,
    side: T.DoubleSide,
  });
}

export function contact() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#030815f0");
  g.addColorStop(0.53, "#030814a4");
  g.addColorStop(1, "#02091300");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  });
}
