import { noise } from "./noise";
import * as T from "three";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import atlas from "world-atlas/land-110m.json";

import { earthRadius, metresPerUnit } from "./dimensions";
// World-space centre and radius shared by the planet, airglow and metal reflections.
export const earthView = {
  value: new T.Vector4(0, 0, 0, earthRadius / metresPerUnit),
};
export const earthAxis = { value: new T.Vector3() };
export function orbitalEarth(
  centre: T.Vector3,
  axis: T.Vector3,
  clock: { value: number },
) {
  earthView.value.set(
    centre.x,
    centre.y,
    centre.z,
    earthRadius / metresPerUnit,
  );
  earthAxis.value.copy(axis);
  const globe = new T.Mesh(
    new T.SphereGeometry(earthView.value.w, 256, 160),
    new T.ShaderMaterial({
      uniforms: {
        geography: { value: geography() },
        earthView,
        earthAxis,
        t: clock,
      },
      vertexShader: `varying vec3 world;void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec3 world;uniform float t;uniform vec4 earthView;
  ${noise}
  ${planetShader}
  void main(){
    vec3 normal=normalize(world-earthView.xyz);
    vec3 ray=normalize(world-cameraPosition);
    vec3 rgb=groundColor(normal,ray,earthAxis,orbitSun(earthAxis));
    gl_FragColor=vec4(pow(max(rgb,vec3(0.)),vec3(2.2)),1.);
  }`,
    }),
  );
  globe.name = "Earth";
  globe.position.copy(centre);
  return globe;
}
// Rasterize Natural Earth vectors once. Red is land, green is settlement density.
let mask: T.CanvasTexture | undefined;
export function geography() {
  if (mask) return mask;
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 2048, 1024);
  const topology = atlas as unknown as Topology<{ land: GeometryCollection }>;
  const land = feature(topology, topology.objects.land);
  ctx.setTransform(2048 / 360, 0, 0, -1024 / 180, 1024, 512);
  ctx.fillStyle = "red";
  for (const { geometry } of land.features) {
    if (geometry.type !== "MultiPolygon") continue;
    for (const polygon of geometry.coordinates) {
      // Unwrap islands crossing the date line before closing their paths.
      // Otherwise Fiji leaves a narrow stripe across the South Atlantic.
      const paths = polygon.map((ring) => {
        let last = ring[0][0];
        return ring.map(([lon, lat]) => {
          last = lon + 360 * Math.round((last - lon) / 360);
          return [last, lat];
        });
      });
      for (const offset of [-360, 0, 360]) {
        ctx.beginPath();
        for (const ring of paths) {
          ring.forEach(([x, y], i) =>
            i ? ctx.lineTo(x + offset, y) : ctx.moveTo(x + offset, y),
          );
          ctx.closePath();
        }
        ctx.fill("evenodd");
      }
    }
  }
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, r] of [
    [0, 51, 5],
    [2, 48, 5],
    [8, 51, 6],
    [12, 42, 5],
    [19, 50, 7],
    [29, 41, 5],
    [38, 56, 4],
    [31, 30, 4],
    [30, 23, 2],
    [3, 6, 5],
    [28, -26, 4],
    [46, 25, 3],
    [55, 25, 4],
    [73, 19, 6],
    [77, 28, 7],
    [88, 23, 7],
    [116, 40, 8],
    [121, 31, 9],
    [139, 35, 5],
    [151, -34, 4],
    [-74, 41, 6],
    [-90, 40, 6],
    [-46, -23, 5],
    [-58, -35, 4],
  ]) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "#00ff00");
    grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  mask = new T.CanvasTexture(canvas);
  mask.wrapS = T.RepeatWrapping;
  return mask;
}

// Ray-sphere intersection in sky directions. The silhouette is independent
// of screen aspect and is occluded naturally by the rim and foreground.
export const planetShader = `
uniform sampler2D geography;
uniform vec3 earthAxis;
// Keep the orbit exhibit's independent light rig. The habitat sky passes
// its simulated world-space Sun to both the surface and atmosphere.
vec3 orbitSun(vec3 axis){
  vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
  return normalize(-east*.91+cross(east,axis)*.63-axis*.45);
}
vec3 groundColor(vec3 normal,vec3 ray,vec3 axis,vec3 sunDir){
  vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 north=cross(east,axis);
  float limbSun=clamp(.45+dot(normal,sunDir),.08,1.);
  vec3 globe=vec3(dot(normal,east),dot(normal,north),-dot(normal,axis));
  float tilt=.19;
  globe.yz=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*globe.yz;
  float latitude=asin(clamp(globe.y,-1.,1.));
  vec2 ll=vec2(atan(globe.x,globe.z)+.43+t*.00007292,latitude);
  vec2 uv=ll/vec2(6.283185,3.141593)+.5;
  vec2 map=texture2D(geography,uv).rg;
  float sun=dot(normal,sunDir);
  float day=smoothstep(-.15,.22,sun);
  float terrain=fb(ll*13.+fb(ll*6.)*3.);
  float desert=smoothstep(.22,.42,abs(latitude))*(1.-smoothstep(.48,.69,abs(latitude)));
  vec3 soil=mix(vec3(.075,.24,.16),vec3(.46,.54,.26),terrain);
  soil=mix(soil,vec3(.95,.73,.43),desert*(.4+.65*terrain));
  soil+=.12*(fb(ll*82.)-.45);
  vec3 sea=mix(vec3(.012,.12,.36),vec3(.026,.4,.67),terrain*.73);
  sea+=vec3(.62,.87,1.)*pow(max(dot(reflect(-sunDir,normal),-ray),0.),72.)*.54;
  vec3 surface=mix(sea,soil,map.r);
  surface=mix(surface,vec3(.83,.96,1.),smoothstep(1.12,1.33,abs(latitude)+terrain*.2));
  vec3 lit=surface*(.078+.98*sqrt(max(0.,sun)))+vec3(.01,.04,.10);
  float footprint=length(fwidth(ll)*154.);
  float points=mix(smoothstep(.53,.65,n(ll*154.)),.28,smoothstep(.32,1.4,footprint));
  float lights=map.r*map.g*points*(1.-day);
  lit+=lights*vec3(1.,.65,.24);
  float edge=1.-max(0.,dot(normal,-ray));
  lit+=vec3(.12,.48,1.)*pow(edge,2.)*(.36+.86*day);
  lit+=vec3(.78,.97,1.)*pow(edge,6.)*limbSun;
  return lit;
}
vec3 planet(vec3 sky,vec3 ray,vec3 centre,float angularRadius,vec3 sunDir){
  vec3 axis=normalize(centre);
  float facing=dot(ray,axis);
  float radius=sin(angularRadius);
  float distanceToAxis=length(cross(ray,axis))/radius;
  float aa=max(.0001,fwidth(distanceToAxis));
  if(facing<0. || distanceToAxis>1.18)return sky;
  float gap=max(0.,distanceToAxis-1.);
  vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
  float limbSun=clamp(.45+dot(normalize(ray-axis*facing+east*.00001),sunDir),.08,1.);
  sky+=vec3(.14,.58,1.)*limbSun*(.62*exp(-gap*114.)+.21*exp(-gap*24.));
  if(distanceToAxis>1.+aa)return sky;
  vec3 normal=normalize(ray*(facing-radius*sqrt(max(0.,1.-distanceToAxis*distanceToAxis)))-axis);
  return mix(groundColor(normal,ray,axis,sunDir),sky,smoothstep(1.-aa,1.+aa,distanceToAxis));
}
vec3 earthLight(vec3 offset,float radius,vec3 ray,bool reflectSurface){
 float along=dot(offset,ray);
 if(along<0.)return vec3(0.);
 vec3 transverse=ray*along-offset;
 float gap=length(transverse)/radius;
 if(gap>1.15)return vec3(0.);
 if(reflectSurface && gap<1.){
   vec3 normal=transverse/radius-ray*sqrt(max(0.,1.-gap*gap));
   return groundColor(normal,ray,earthAxis,orbitSun(earthAxis));
 }
 float h=max(0.,gap-1.);
 return vec3(.14,.56,.98)*(.52*exp(-h*114.)+.12*exp(-h*29.));
}
`;
