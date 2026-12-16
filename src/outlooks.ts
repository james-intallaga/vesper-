// Positions and headings are in the playable local frame, before ring curvature.
export const outlooks = [
  {
    id: "solstice",
    name: "Solstice Square",
    detail: "Meridian · Grand-Place · Guild houses",
    scene: 0,
    x: 2554,
    z: 138,
    yaw: -0.58,
    pitch: 0.19,
  },
  {
    id: "veil",
    name: "Silverveil Falls",
    detail: "Mount Aurelia · Stand beside the spray",
    scene: 1,
    x: -696,
    z: 2046,
    yaw: 1.0,
    pitch: 0.29,
  },
  {
    id: "larch",
    name: "Larch Pass",
    detail: "5.22 km to the lookout · J to ride",
    scene: 1,
    x: -576,
    z: 2355,
    yaw: -2.966,
    pitch: -0.15,
  },
  {
    id: "aurelia",
    name: "Mount Aurelia",
    detail: "669 m lookout · Spread your wings",
    scene: 1,
    x: -1269,
    z: 2262,
    yaw: 2.17,
    pitch: 0.15,
  },
  {
    id: "forks",
    name: "Willow Forks",
    detail: "Fern Creek and Lark Creek · Ride the island",
    scene: 1,
    x: -384,
    z: 2043,
    yaw: 1.38,
    pitch: 0.15,
  },
  {
    id: "wood",
    name: "Amberwood",
    detail: "Maple walk · West of the orchard",
    scene: 0,
    x: -264,
    z: -128,
    yaw: -1.45,
    pitch: 0.06,
  },
];

// Quadratic dolly tracks in metres. The subject stays in the scene while
// only the rendering camera leaves the player controller.
type Track = [number[], number[], number[], number[], number[], number, number];
const tracks: Record<string, Track> = {
  stillwater: [
    [1, 1, 22],
    [5, 3.4, 27],
    [29, 27, 76],
    [-2, 0.65, 11],
    [-3, 4, 7],
    55,
    64,
  ],
  solstice: [
    [2548, 1.5, 95],
    [2630, 84, 146],
    [2700, 232, 263],
    [2560, 3.3, 79],
    [2640, 10, 68],
    64,
    76,
  ],
  veil: [
    [-691, 6.2, 2046],
    [-440, 213, 1950],
    [237, 628, 1436],
    [-1013, 122, 1810],
    [-1073, 159, 1320],
    63,
    65,
  ],
  forks: [
    [-348, 9.0, 2046],
    [-141, 129.0, 2016],
    [370, 760, 1690],
    [-600, 54.0, 2022],
    [-920, 186, 2058],
    58,
    64,
  ],
  larch: [
    [-577, 6.9, 2350],
    [-315, 234.0, 2505],
    [-135, 933.0, 3165],
    [-571, 8, 2382],
    [-1149, 414.0, 2565],
    62,
    66,
  ],
  aurelia: [
    [-1281, 678.0, 2271],
    [-1278, 708.0, 2223],
    [-274, 797.0, 2333],
    [-1860, 924, 1970],
    [-1910, 694, 1750],
    63,
    69,
  ],
  wood: [
    [-270, 1.32, -131],
    [-312, 19, -146],
    [-400, 98, -387],
    [-263, 1, -128],
    [-251, 12, -157],
    49,
    60,
  ],
};
export function scenicFrame(id: string, phase: number) {
  const [a, b, c, d, e, start, end] = tracks[id];
  const t = phase * phase * (3 - 2 * phase),
    r = 1 - t;
  // Raise the gaze over the spire as the crane leaves the basin.
  const lift = id === "solstice" ? 4 * r * t : 0;
  return {
    eye: a.map((x, i) => r * r * x + 2 * t * r * b[i] + t * t * c[i]),
    target: d.map((x, i) => r * x + t * e[i] + (i === 1 ? 18 * lift : 0)),
    fov: start * r + end * t + 13 * lift,
  };
}
