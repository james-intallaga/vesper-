import { T, time } from "./kit";

// Phase is sampled in habitat metres so neighbouring crowns and blades
// move together. The smaller oscillation travels along individual leaves.
export const breeze = `
float breeze(vec2 p,float seconds){
 vec2 q=p-vec2(3.1,1.34)*seconds;
 float front=sin(dot(q,vec2(.084,.038))+1.2*sin(q.y*.067+seconds*.19));
 float eddy=sin(dot(q,vec2(.35,.196))+.95*sin(q.y*.28-.23*seconds));
 return .58*front+.29*eddy+.13*sin(p.x*1.12+p.y*.62-2.85*seconds);
}`;
export function leafy<M extends T.Material>(
  mat: M,
  kind: "orchard" | "city" | "card" | "rim",
) {
  const prev = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + "-wind-" + kind;
  mat.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    s.uniforms.windClock = time;
    const deform = {
      orchard: `float flex=smoothstep(.0,1.,uv.x);
 transformed.z+=.116*flex*(gust+.48*sin(windClock*4.1+phase));
 transformed.y+=.084*flex*gust;`,
      city: `float flex=smoothstep(.0,1.,uv.y);
 transformed.y+=.013*flex*(gust+.42*sin(windClock*3.9+phase));
 transformed.x+=.009*flex*gust;`,
      card: `transformed.x+=.027*uv.y*uv.y*gust;`,
      rim: `transformed.y+=.12*uv.y*uv.y*(gust+.22*sin(phase+windClock*4.));`,
    }[kind];
    s.vertexShader =
      "uniform float windClock;\n" +
      breeze +
      "\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 #ifdef USE_INSTANCING
 vec3 pivot=(modelMatrix*instanceMatrix[3]).xyz;
 float gust=0.;
 if(distance(cameraPosition,pivot)<450.){
 gust=breeze(pivot.xz,windClock);
 float phase=dot(pivot.xz,vec2(4.5,6.2))+position.x*2.;
 ${deform}
 }
 #endif`,
      );
  };
  return mat;
}

// Use only for uniformly scattered batches, so each prefix samples the
// whole patch. Source transforms stay resident and never need re-upload.
export function thin(
  m: T.InstancedMesh,
  near: number,
  far: number,
  minimum = 0,
) {
  const full = m.count;
  m.computeBoundingSphere();
  const sphere = new T.Sphere();
  m.onBeforeRender = (_, __, camera) => {
    sphere.copy(m.boundingSphere!).applyMatrix4(m.matrixWorld);
    const d = sphere.distanceToPoint(camera.position);
    const f = 1 - T.MathUtils.smoothstep(d, near, far);
    m.count = Math.ceil(full * (minimum + (1 - minimum) * f * f));
  };
  return m;
}
