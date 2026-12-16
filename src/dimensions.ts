// All playable distances are metres. Only the hull modeller uses design units.
export const wheelDiameter = 1_000_000;
export const habitatWidth = 100_000;
export const hull = { outer: 11.08 + 0.035, ground: 8.79, breadth: 2.5 };
export const metresPerUnit = wheelDiameter / (2 * hull.outer);
export const axialCorrection = habitatWidth / (hull.breadth * metresPerUnit);
export const radius = hull.ground * metresPerUnit;
export const halfWidth = habitatWidth / 2;
export const circumference = 2 * Math.PI * radius;
export const spin = Math.sqrt(9.80665 / radius);
export const spokeRadius = 0.56 * metresPerUnit;
// Local vertical above the Earth launch site. The berth is below the hub.
export const earthRadius = 6371000;
export const orbitHeight = 480_000;
// Fixed passenger rail just beyond the rotating shoulder. The centre is
// 124 km downrange from the launch site, well away from the shuttle lane.
export const berthDepth = 1.66;
export const berthRadius = 10.25;
export const hubRun = 124_000;
export const dockScale = 7;
export const dockTarget = [0, -0.82, 2.75] as const;
export const launchHeight = 1.15;
export const human = {
  eyes: 1.7,
  carLength: 10,
  carWidth: 4.2,
  carHeight: 2.3,
  grassMin: 0.05,
  grassMax: 0.28,
  treeStem: 5,
  houseWidth: 7.6,
  houseDepth: 8.55,
  roomRadius: 9,
  floorHeight: 6,
  roadWidth: 10,
  entranceOffset: 12.5,
  stationPitch: 40,
};
