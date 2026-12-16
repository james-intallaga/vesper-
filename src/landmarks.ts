import { bakes, parts, suitesGLSL } from "./workshop";
import { weld } from "./assembly";
import { T, mesh, group, box, glow, lit, tube, V, noise } from "./kit";
import { attach } from "./habitat";
import { districts, block } from "./districts";

// Eight reserved civic lots around each downtown, measured in survey blocks.
const lots = [
  [0, -2, 618],
  [-2, -3, 358],
  [2, -5, 425],
  [-6, 1, 218],
  [4, 3, 280],
  [2, 4, 405],
  [-1, 7, 256],
  [7, -4, 351],
];
export const civicLots = districts.flatMap(({ x, z }, zone) =>
  lots.map(([i, j, h], n) => ({
    x: x + (i + 0.5) * block,
    z: z + (j + 0.5) * block,
    h: Math.round(h * [1, 0.83, 0.91][zone]),
    style: (n + zone * 3) % 8,
    zone,
  })),
);
function landmarkMaterial() {
  return new T.ShaderMaterial({
    uniforms: {
      suites: { value: bakes.suites ?? null },
      furnished: { value: !!bakes.suites },
    },
    side: T.DoubleSide,
    vertexShader: `
 varying vec2 st;
 varying vec3 nrm,wp;
 void main(){
 st=uv;
 nrm=normalize(mat3(modelMatrix)*normal);
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
    fragmentShader: `
 varying vec2 st;
 varying vec3 nrm,wp;
 ${noise}
 ${suitesGLSL}
 void main(){
 float d=distance(cameraPosition,wp);
 vec2 panel=vec2(st.x*104.,st.y);
 vec2 f=fract(panel);float level=floor(st.y);
 float suite=hash(vec2(floor(panel.x*.27),level));
 float office=step(.4,suite)*step(.16,hash(floor(panel)));
 float side=.5+.5*dot(normalize(nrm),normalize(vec3(-.68,.33,.68)));
 vec3 lit=mix(vec3(1.,.53,.21),vec3(.69,.9,1.),suite);
 vec3 glass=vec3(.031,.063,.092)*(.3+side)+lit*office*(.11+.37*f.y);
 if(furnished&&d<460.){
 vec3 V=normalize(cameraPosition-wp);
 vec2 sight=vec2(dot(V.xz,vec2(-nrm.z,nrm.x)),V.y);
 vec3 view=interiorView(panel/vec2(4.,1.),-sight*.19,.33,false);
 glass=mix(glass,vec3(.022,.043,.077)+(.085+office)*view*lit,1.-smoothstep(225.,460.,d));
 glass+=vec3(.044,.073,.114)*pow(1.-abs(dot(V,normalize(nrm))),3.);
 }
 float weather=(1.-smoothstep(70.,335.,d))*(.049*n(panel*vec2(64.,7.))+.15*exp(-abs(f.y-.19)*34.));
 glass*=1.-weather;
 float aa=smoothstep(450.,2200.,d);
 glass=mix(glass,vec3(.071,.128,.174)+lit*(.04+.12*office),aa);
 if(f.x<.048||f.y<.18)glass*=.26;
 vec3 white=vec3(.79,.88,.98)*(.13+.89*side*side);
 white*=1.-weather+.045*(hash(floor(panel))-.5);
 float rib=abs(fract(st.x*8.+.5)-.5);
 vec3 c=mix(glass,white,1.-smoothstep(.046,.061,rib));
 if(f.y>.89)c=mix(c,white,.7);
 c=mix(c,white,.13*aa);
 if(mod(level,14.)<.5)c=mix(white,vec3(.94,.66,.33),step(.8,f.y));
 c=mix(c,vec3(.095,.157,.24),smoothstep(300.,6200.,d)*.9);
 gl_FragColor=vec4(c,1.);
 }`,
  });
}
export function landmarks(scene: T.Scene) {
  const shell = landmarkMaterial();
  const porcelain = lit(0xc7cfd4, 0.48, 0.31),
    steel = lit(0x526679, 0.6),
    ice = glow(0xcff7ff),
    amber = glow(0xffc176);
  const buildings = civicLots.map(({ x, z, h, style, zone }) => {
    const g = group(scene, x, 0, z);
    attach(g);
    const line = zone === 2 ? amber : ice;
    const split = style === 3 || style === 6;
    const floors = Math.floor((h - 13) / 4);
    for (const sign of split ? [-1, 1] : [0]) {
      const point = (t: number, a: number, pad = 0) => {
        const taper = [0.54, 0.29, 0.47, 0.28, 0.21, 0.68, 0.28, 0.42][style];
        let r = (split ? 19 : 43) * (1 - t * taper);
        if (style === 1 || style === 4) r *= 1 + 0.096 * Math.sin(15 * t);
        if (style === 2) r *= 1 - 0.183 * t + 0.072 * Math.sin(t * 6.28);
        if (style === 7) r *= 1 - 0.26 * Math.sin(Math.PI * t);
        const twist = [1.77, 0.17, 0, 0.59, -1.08, 0.12, 0, 0.63][style] * t;
        const pow = style === 1 || style === 5 ? 1 : 0.76;
        const corner = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), pow);
        const u = (r + pad) * corner(Math.cos(a)),
          v = (r + pad) * corner(Math.sin(a)) * (split ? 1.6 : 0.84);
        const slant =
          style === 0 || style === 7 ? Math.cos(a) * (h * 0.077) * t ** 6 : 0;
        return new V(
          sign * (23 + 6 * Math.sin(5 * t)) +
            u * Math.cos(twist) -
            v * Math.sin(twist),
          13 + (h - 13) * t + slant,
          u * Math.sin(twist) + v * Math.cos(twist),
        );
      };
      const geo = new T.PlaneGeometry(1, 1, 64, 64);
      for (let i = 0; i <= 64; i++)
        for (let j = 0; j <= 64; j++) {
          const p = point(i / 64, (j * Math.PI) / 32);
          const k = i * 65 + j;
          geo.attributes.position.setXYZ(k, p.x, p.y, p.z);
          geo.attributes.uv.setXY(k, j / 64, (i / 64) * floors);
        }
      geo.computeVertexNormals();
      mesh(g, geo, shell);
      const edge = (t: number, pad: number) =>
        Array.from({ length: 65 }, (_, j) => point(t, (j * Math.PI) / 32, pad));
      for (const j of [0, 2, 4, 6]) {
        const rail = Array.from({ length: 33 }, (_, i) =>
          point(i / 32, (j * Math.PI) / 4, 1.1),
        );
        tube(g, porcelain, rail, 1.46);
        tube(
          g,
          line,
          Array.from({ length: 33 }, (_, i) =>
            point(i / 32, (j * Math.PI) / 4, 2.53),
          ),
          0.28,
        );
      }
      for (const t of [0.012, 0.96, 1]) tube(g, porcelain, edge(t, 0.55), 1.8);
      tube(g, line, edge(0.978, 1.4), 0.82);
      const cap = edge(1, 0),
        center = new V(sign * (23 + 6 * Math.sin(5)), h, 0);
      const roof = new T.BufferGeometry().setFromPoints(
        cap.slice(1).flatMap((p, k) => [center, p, cap[k]]),
      );
      roof.computeVertexNormals();
      mesh(g, roof, steel);
    }
    if (style === 1 || style === 5 || style === 2) {
      box(g, steel, 0, h + 13, 0, 1.35, 26, 1.35);
      box(g, line, 0, h + 26, 0, 1.47, 1.7, 1.47);
    }
    if (split)
      for (const t of style === 3 ? [0.56, 0.94] : [0.31, 0.74]) {
        mesh(
          g,
          new T.CylinderGeometry(0.5, 0.47, 1, 30),
          porcelain,
          0,
          t * h,
          0,
        ).scale.set(61, 10, 24);
        mesh(
          g,
          new T.CylinderGeometry(0.5, 0.5, 1, 30),
          line,
          0,
          t * h + 2,
          0,
        ).scale.set(61, 1, 24.5);
      }
    const footprint =
      parts("Facade0")[0]?.geometry ?? new T.CylinderGeometry(0.5, 0.5, 1, 32);
    const lobby = mesh(g, footprint, lit(0x274258, 0.69, 0.19), 0, 6, 0);
    lobby.scale.set(92, 14, 86);
    lobby.name = "Atrium";
    for (let j = 0; j < 28; j++) {
      const a = (j * Math.PI) / 14;
      const corner = (x: number) => Math.sign(x) * Math.abs(x) ** 0.47;
      const x = corner(Math.cos(a)),
        z = corner(Math.sin(a));
      tube(
        g,
        porcelain,
        [
          new V(x * 46, 0, z * 43),
          new V(x * 46.5, 8, z * 43.5),
          new V(x * 50, 12, z * 47),
        ],
        0.42,
      );
    }
    mesh(g, footprint, porcelain, 0, 12.2, 0).scale.set(103, 2.2, 96);
    mesh(g, footprint, line, 0, 10.95, 0).scale.set(102, 0.38, 95);
    mesh(g, footprint, porcelain, 0, 14.1, 0).scale.set(98, 0.67, 91);
    weld(g);
    return { g, x, z };
  });
  return (eye: T.Vector3) => {
    for (const { g, x, z } of buildings)
      g.visible = Math.hypot(eye.x - x, eye.z - z) < 8500;
  };
}
