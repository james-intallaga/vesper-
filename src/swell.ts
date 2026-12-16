// Angular wave vectors (rad/m), amplitudes (m) and initial phase.
// Deep water dispersion. The same components drive surface and hull.
const sea = [
  [0.067, 0.104, 0.425, 0.29],
  [-0.146, 0.077, 0.24, 4.23],
  [0.26, -0.15, 0.226, 1.9],
  [0.12, 0.49, 0.134, 3.3],
  [0.73, -0.33, 0.066, 0],
  [-0.53, 0.94, 0.028, 5.1],
  [1.57, 0.56, 0.019, 2],
  [0.85, -2.3, 0.011, 4],
].map(([x, z, a, p]) => ({
  x,
  z,
  a,
  p,
  w: Math.sqrt(9.81 * Math.hypot(x, z)),
}));
export function elevation(x: number, z: number, t: number) {
  let y = 0;
  for (const k of sea) y += k.a * Math.sin(k.x * x + k.z * z + k.p - k.w * t);
  const f = Math.max(0, Math.min(1, (-z - 480) / 580));
  return y * (0.32 + 0.68 * f * f * (3 - 2 * f));
}
export const swellShader = `
vec3 swell(vec2 q,float timeNow){
 vec3 wave=vec3(0.);
 ${sea
   .map(
     ({ x, z, a, p, w }) => `{
 vec2 k=vec2(${x},${z});
 float phase=dot(k,q)+${p.toFixed(2)}-${w.toFixed(6)}*timeNow;
 wave+=${a}*vec3(-k*cos(phase),sin(phase));
 }`,
   )
   .join("\n")}
 return wave*(.32+.68*smoothstep(480.,1060.,-q.y));
}`;
