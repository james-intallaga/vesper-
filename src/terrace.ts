import * as T from "three";
export function seat(i: number, k: number) {
  const a = (k * Math.PI) / 2 + 0.13 * Math.sin(i * 8 + k),
    r = 1.054 + 0.036 * Math.cos(i + k);
  return {
    a,
    r,
    dx: r * Math.sin(a),
    dz: r * Math.cos(a),
    occupied: k === 0 || (k === 2 && i !== -3) || (k === 1 && i === 4),
  };
}
export const turned = (profile: number[][]) =>
  new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    40,
  );
export const bent = (r: number, ...points: number[][]) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))),
    22,
    r,
    8,
  );
export function espresso() {
  const cup = new T.Group(),
    china = new T.MeshStandardMaterial({ color: 0xf7ece0, roughness: 0.23 });
  cup.add(
    new T.Mesh(
      turned([
        [0, -0.048],
        [0.032, -0.048],
        [0.034, -0.041],
        [0.045, -0.027],
        [0.052, 0.041],
        [0.05, 0.045],
        [0.046, 0.042],
        [0.043, 0.026],
        [0, 0.023],
      ]),
      china,
    ),
    new T.Mesh(
      bent(
        0.006,
        [-0.044, 0.029, 0],
        [-0.072, 0.025, 0],
        [-0.075, 0.001, 0],
        [-0.042, -0.021, 0],
      ),
      china,
    ),
    new T.Mesh(
      new T.CylinderGeometry(0.045, 0.04, 0.002, 30).translate(0, 0.031, 0),
      new T.MeshStandardMaterial({ color: 0x582b12, roughness: 0.15 }),
    ),
  );
  return cup;
}
