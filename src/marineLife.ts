import { T, V, time, noise } from "./kit";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const species = {
  turtle: ["green-sea-turtle", 2.34],
  manatee: ["manatee", 1.62],
  dolphin: ["bottlenose-dolphin", 4.85],
  humpback: ["humpback-whale", 1.13],
  orca: ["orca", 2.05],
} as const;
export type Species = keyof typeof species;
type Body = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
const library = new Map<Species, Body>();
let loading: Promise<void> | undefined;
export function loadMarine() {
  return (loading ??= Promise.all(
    (Object.keys(species) as Species[]).map(async (kind) => {
      const model = await new GLTFLoader().loadAsync(
        "/models/marine/" + species[kind][0] + ".glb",
      );
      const m = model.scene.children[0] as Body;
      const g = m.geometry;
      g.center();
      const span = g.boundingBox!.getSize(new V()).z;
      g.scale(1 / span, 1 / span, 1 / span);
      g.rotateY(Math.PI / 2);
      // Neutralise the bend in the posed source meshes before animation.
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i);
        const rest =
          kind === "humpback"
            ? 0.385 * x + 0.023
            : kind === "dolphin"
              ? 0.064 - 0.326 * Math.pow(Math.max(0, -x + 0.056) / 0.556, 1.66)
              : kind === "orca"
                ? -0.09
                : kind === "manatee"
                  ? 0.025
                  : 0;
        const thickness =
          kind === "dolphin"
            ? 0.7
            : kind === "humpback"
              ? 0.78
              : kind === "manatee"
                ? 0.86
                : 1;
        p.setY(i, (y - rest) * thickness);
        if (kind === "dolphin")
          p.setZ(
            i,
            p.getZ(i) * (0.96 - 0.23 * T.MathUtils.smoothstep(x, 0.382, 0.465)),
          );
      }
      g.computeVertexNormals();
      g.computeBoundingSphere();
      for (const map of [
        m.material.map,
        m.material.normalMap,
        m.material.roughnessMap,
      ])
        if (map) map.anisotropy = 8;
      library.set(kind, m);
    }),
  )
    .then(() => {})
    .catch((e) => {
      loading = undefined;
      console.warn("Marine model unavailable", e);
    }));
}
const scales = `
// Jitter the keratin plates on a staggered grid. The edge is the
// difference between the two closest cell distances.
vec2 plates(vec2 q,float jitter){
 vec2 best=vec2(10.);float seed=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec2 cell=floor(q)+vec2(float(i),float(j));
  vec2 delta=cell+.5+vec2(.42*mod(cell.y,2.),0.)+jitter*(vec2(hash(cell),hash(cell+18.))-.5)-q;
  float d=dot(delta,delta);
  if(d<best.x){best.y=best.x;best.x=d;seed=hash(cell+7.);}
  else best.y=min(best.y,d);
 }
 return vec2(sqrt(best.y)-sqrt(best.x),seed);
}
`;
const carapace = `
 vec3 P=localBody;
 vec2 st=P.xz+vec2(.23,.68)*P.y;
 float shell=(1.-smoothstep(.93,1.05,length((P.xz+vec2(.048,0.))/vec2(.43,.3))))*smoothstep(-.044,.0,P.y);
 float limb=max(smoothstep(.296,.369,P.x),smoothstep(.256,.33,abs(P.z)));
 vec2 scute=plates(P.xz*vec2(7.6,9.)+.49+fb(st*34.)*.13,.14);
 vec2 scaleCell=plates(st*39.+P.y*vec2(0.,36.),.59);
 float veins=fb(st*48.)*.48+fb(st*134.)*.31+.24*scute.y;
 vec3 amber=mix(vec3(.047,.034,.012),vec3(.51,.294,.057),smoothstep(.19,.77,veins));
 amber*=.41+.59*smoothstep(.013,.058,scute.x);
 diffuseColor.rgb=mix(diffuseColor.rgb,amber,shell*.82);
 vec3 scaleTint=mix(vec3(.073,.065,.035),vec3(.29,.23,.094),scaleCell.y);
 scaleTint=mix(vec3(.67,.55,.29),scaleTint,smoothstep(.013,.14,scaleCell.x));
 diffuseColor.rgb=mix(diffuseColor.rgb,scaleTint,.79*limb*smoothstep(-.128,-.004,P.y));
 float iris=length(vec2(P.x-.447,P.y-.021)*vec2(78.,86.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.006,.004),(1.-smoothstep(.76,1.,iris))*smoothstep(.025,.044,abs(P.z)));
`;
export function swimmerModel(kind: Species, seed: number) {
  const root = new T.Group();
  root.name = kind;
  function add() {
    const body = library.get(kind);
    if (!body) return;
    const m = body.clone();
    const material = (m.material = body.material.clone());
    material.metalness = 0;
    material.roughness = 0.74;
    material.customProgramCacheKey = () => kind + "-motion";
    material.onBeforeCompile = (s) => {
      s.uniforms.clock = time;
      s.uniforms.offset = { value: seed * 1.883 };
      s.vertexShader =
        `uniform float clock,offset;
      varying vec3 waterPos,localBody;
      vec3 swim(vec3 p){
        float wave=clock*${species[kind][1].toFixed(2)}+offset;
        float glide=.28+.72*smoothstep(-.84,.28,sin(.53*clock+offset));
        float side=abs(p.z);
        ${
          kind === "turtle"
            ? `
        float paddle=smoothstep(.161,.347,side)*smoothstep(.053,.171,p.x)*(1.-smoothstep(-.062,.018,p.y));
        float kick=sin(wave+.29*sign(p.z)-2.7*side);
        float angle=glide*(kick*.89-.28)*paddle;
        vec2 arm=vec2(side-.157,p.y+.042);
        arm=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*arm;
        p.z=sign(p.z)*(arm.x+.157);
        p.y=arm.y-.042;
        p.x+=.128*cos(wave-1.3*side)*paddle*glide;
        p.y+=.041*sin(wave*.58+sign(p.z))*smoothstep(.32,.46,-p.x);
        p.y+=.014*sin(wave*.31)*smoothstep(.29,.48,p.x);
        `
            : `
        float tail=smoothstep(.0,.52,-p.x);
        float bend=wave+3.7*p.x;
        p.y+=tail*glide*(.089*sin(bend)-.022*sin(bend+.9)*smoothstep(.37,.48,-p.x));
        p.x+=.017*tail*glide*(1.-cos(2.*bend));
        p.z+=.031*tail*sin(.49*wave+3.*p.x);
        float fin=smoothstep(${kind === "manatee" ? ".128,.208" : ".095,.184"},side)*smoothstep(-.08,.11,p.x);
        p.y+=.035*fin*sin(.67*wave+sign(p.z)*.52);
        p.x+=.024*fin*cos(.67*wave);
        `
        }
        return p;
      }\n` +
        s.vertexShader
          .replace(
            "#include <begin_vertex>",
            `vec3 transformed=swim(position);
      localBody=position;waterPos=(modelMatrix*vec4(transformed,1.)).xyz;`,
          )
          .replace(
            "#include <beginnormal_vertex>",
            `
      #include <beginnormal_vertex>
      vec3 tangentA=normalize(cross(normal,abs(normal.y)>.88?vec3(1.,0.,0.):vec3(0.,1.,0.)));
      vec3 tangentB=cross(normal,tangentA);
      vec3 basePos=swim(position);
      objectNormal=normalize(cross(swim(position+.001*tangentA)-basePos,swim(position+.001*tangentB)-basePos));`,
          );
      s.fragmentShader =
        noise +
        (kind === "turtle" ? scales : "") +
        "uniform float clock; varying vec3 waterPos,localBody;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      ${
        kind === "turtle"
          ? carapace
          : `
      vec3 P=localBody;
      float pore=fb((P.xy+P.z*vec2(.43,.94))*153.);
      diffuseColor.rgb*=.84+.31*pore;
      ${
        kind === "manatee"
          ? `
      float folds=sin(314.*(P.x+.15*P.y)+5.*fb(P.xy*37.));
      diffuseColor.rgb*=1.-.19*smoothstep(.48,1.,folds)*smoothstep(.23,.38,P.x);
      float eyeSpot=length(vec2(P.x-.394,P.y-.094)*vec2(95.,105.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.004,.003),(1.-smoothstep(.76,1.16,eyeSpot))*smoothstep(.032,.066,abs(P.z)));
      `
          : ""
      }`
      }
      vec2 q=waterPos.xz+waterPos.y*vec2(.38,.75);
      float sun=abs(sin(q.x*3.4+clock+sin(q.y*2.3))+cos(q.y*4.7-clock*.7)+.43*cos(7.*q.x+q.y));
      diffuseColor.rgb*=vec3(.79,.96,1.)*(.86+.47*pow(max(0.,1.-sun),5.)*exp(.08*waterPos.y));`,
        );
    };
    root.add(m);
  }
  if (library.has(kind)) add();
  else void loadMarine().then(add);
  return root;
}
