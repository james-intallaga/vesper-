export const districts = [
  {
    name: "Meridian",
    x: 3200,
    z: 0,
    detail: "Shanghai · glass towers and sky gardens",
  },
  {
    name: "Orchid Park",
    x: -12800,
    z: -9600,
    detail: "Shenzhen · research campuses and gardens",
  },
  {
    name: "Westhaven",
    x: 11200,
    z: 12800,
    detail: "New York · stepped towers and avenues",
  },
];
export const block = 160;
export function urban(x: number, z: number) {
  return (
    Math.abs(x) < 32000 &&
    Math.abs(z) < 28000 &&
    (Math.abs(x) > 480 || Math.abs(z) > 800)
  );
}
