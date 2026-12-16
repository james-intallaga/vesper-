import { halfX, halfZ } from "./court";
import { T } from "./kit";

// Orthographic depth atlas of the four street fronts, 8 cm per sample.
// Record how far the ornament projects out of the masonry. A short
// horizon search can then shade the stone beneath real sills and eaves.
export function facadeRelief() {
  const width = 3840,
    height = 512,
    scale = 12;
  const data = new Uint8Array(width * height * 4);
  function add(m: T.Matrix4) {
    const e = m.elements,
      x = e[12],
      y = e[13],
      z = e[14];
    if (y < 0 || y > 40) return;
    const end = Math.abs(x) > halfX - 5 && Math.abs(z) < halfZ + 1;
    const d = (end ? halfX : halfZ) - Math.abs(end ? x : z);
    if (d < -4 || d > 3) return;
    const channel = end ? (x > 0 ? 2 : 3) : z > 0 ? 0 : 1;
    const dim = (axis: number) =>
      0.5 * (Math.abs(e[axis]) + Math.abs(e[axis + 4]) + Math.abs(e[axis + 8]));
    const along = end ? z : x,
      span = dim(end ? 2 : 0),
      high = dim(1);
    const edge = d + dim(end ? 0 : 2);
    if (edge < 0.045 || edge > 3.4) return;
    const u0 = Math.max(0, Math.round((along - span + 160) * scale)),
      u1 = Math.min(width, Math.round((along + span + 160) * scale));
    const v0 = Math.max(0, Math.round((y - high) * scale)),
      v1 = Math.min(height, Math.round((y + high) * scale));
    const depth = Math.round(edge * 72);
    for (let j = v0; j < v1; j++)
      for (let i = u0; i < u1; i++) {
        const k = 4 * (j * width + i) + channel;
        data[k] = Math.max(depth, data[k]);
      }
  }
  const map = new T.DataTexture(data, width, height, T.RGBAFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return { map, add };
}
export const facadeShader = `
uniform sampler2D streetDepth;
float reliefAt(vec2 uv,vec4 channel,float depth,float span){
 return smoothstep(.062,span,dot(texture2D(streetDepth,uv),channel)*3.54167-depth);
}
float arcadeShade(vec3 f){
 bool endWall=abs(f.x)>${halfX - 5}.&&abs(f.z)<${halfZ + 1}.;
 float d=endWall?${halfX}.-abs(f.x):${halfZ}.-abs(f.z);
 if(abs(d)>3.25||f.y>39.)return 1.;
 vec4 dir=endWall?vec4(0.,0.,step(0.,f.x),step(f.x,0.)):vec4(step(0.,f.z),step(f.z,0.),0.,0.);
 vec2 unit=vec2(12./3840.,12./512.);
 vec2 uv=vec2((endWall?f.z:f.x)+160.,f.y)*unit;
 float top=reliefAt(uv+vec2(0.,unit.y*.17),dir,d,.24);
 float shade=top*.31+.17*reliefAt(uv+vec2(0.,unit.y*.48),dir,d,.55);
 shade+=.13*reliefAt(uv+vec2(unit.x*.21,0.),dir,d,.33);
 shade+=.13*reliefAt(uv-vec2(unit.x*.21,0.),dir,d,.33);
 shade+=.16*reliefAt(uv-vec2(0.,unit.y*.33),dir,d,.45);
 return 1.-.81*shade;
}
`;
