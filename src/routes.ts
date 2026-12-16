import { human } from "./dimensions";
export const rooms = [
  ["Genesis", "Run quantum circuit", "Reset circuit"],
  ["Robotics", "Lift component", "Release component"],
  ["AI studio", "Find a path", "Reset simulation"],
  ["Serenity", "Begin scan", "End scan"],
  ["Ascension", "Preview upgrade", "Restore avatar"],
  ["Eden", "Grow and harvest", "Replant"],
  ["Life support", "Boost circulation", "Normal circulation"],
  ["Haven", "Dim lights", "Restore lighting"],
  ["Command", "Engage transit", "Hold orbit"],
];

export const stations = rooms.map(([title], i) => ({
  title,
  id: i + 4,
  z: -22 - i * human.stationPitch,
}));
export const descriptions = [
  "Flight, grasslands and the ring road",
  "The Aster River · Harbour Lake",
  "Earth · Stillwater Lane at dusk",
  "Outer rim passenger terminal",
  "Quantum computing",
  "Robotic manipulation",
  "Route planning",
  "Restoration chamber",
  "Hybrid avatar lab",
  "Food garden",
  "Water and air circulation",
  "Lakeside retreat",
  "Remote navigation from the rim",
];
