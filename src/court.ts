// Local metres from the centre to each building line. The end walls run
// the full depth. Four corner passages connect to the surrounding city.
export const plaza = { x: 2640, z: 80 },
  halfX = 144,
  halfZ = 88,
  corner = 9;
export const cafeX = halfX - 5,
  lampX = halfX - 10,
  fountainX = -88;
export const hallSites = [
  { x: 9, z: -halfZ, width: 63, depth: 18 },
  { x: 5, z: halfZ, width: 34, depth: 13 },
];
const { PI, abs, hypot } = Math;
const north = hallSites[0],
  south = hallSites[1];
const end = halfX - corner;
// Each list sets the individual roof heights along one continuous street.
function row(
  start: number,
  stop: number,
  z: number,
  heights: number[],
  first: number,
) {
  return {
    x: (start + stop) / 2,
    z,
    angle: z > 0 ? PI : 0,
    width: stop - start,
    heights,
    first,
  };
}
export const fronts = [
  {
    x: halfX,
    z: 0,
    angle: -PI / 2,
    width: 2 * halfZ,
    heights: [
      26, 27, 23, 23, 24, 29, 22, 25, 31, 26, 24, 21, 27, 25, 23, 28, 24, 26,
    ],
    first: 1,
  },
  row(
    -end,
    north.x - north.width / 2,
    north.z,
    [22, 24, 27, 21, 26, 28, 19, 23, 26, 24, 22, 29],
    8,
  ),
  {
    x: -halfX,
    z: 0,
    angle: PI / 2,
    width: 2 * halfZ,
    heights: [
      25, 23, 28, 26, 22, 19, 19, 19, 19, 19, 19, 19, 23, 26, 29, 24, 21, 25,
    ],
    first: 14,
  },
  row(
    -end,
    south.x - south.width / 2,
    south.z,
    [23, 24, 27, 21, 24, 25, 22, 26, 28, 23, 25, 21, 27],
    21,
  ),
  row(
    south.x + south.width / 2,
    end,
    south.z,
    [21, 22, 23, 21, 24, 27, 23, 25, 22, 21, 28, 24],
    29,
  ),
  row(
    north.x + north.width / 2,
    end,
    north.z,
    [24, 26, 21, 29, 24, 23, 27, 25, 22, 26],
    36,
  ),
];
export function squareBlocked(x: number, y: number, z: number, pad: number) {
  x -= plaza.x;
  z -= plaza.z;
  if (y < 5 + pad && hypot(x - fountainX, z - 5) < 6.52 + pad) return true;
  if (y < 97 + pad && abs(x - 5.9) < 4.7 + pad && abs(z + halfZ + 1) < 5 + pad)
    return true;
  if (y >= 42 + pad) return false;
  if (abs(x) < end + pad && abs(z) >= halfZ - 1 - pad) {
    const hall = z > 0 ? south : north;
    const depth = abs(x - hall.x) < hall.width / 2 + pad ? hall.depth : 13;
    return abs(z) < halfZ + depth + pad;
  }
  return (
    abs(z) < halfZ + pad &&
    abs(x) >= halfX - 1 - pad &&
    abs(x) < halfX + 13 + pad
  );
}
