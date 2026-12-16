import { tracks } from "./footprints";
import { breeze } from "./wind";
import { T, time } from "./kit";

// Blade intersections remain fixed at the root. Each successive section
// turns further downwind without stretching the blade at the tip.
export function blade() {
  const g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -1, 0, 0, 1, 0, 0, -0.92, 0.38, 0, 0.92, 0.38, 0, -0.57, 0.73, 0, 0.57,
        0.73, 0, 0, 1, 0,
      ],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  return g;
}

// A smaller lateral tiller fills the gaps between established clumps.
export function tuft() {
  const g = blade(),
    pos = Array.from(g.attributes.position.array);
  for (let i = 0; i < 7; i++)
    pos.push(pos[3 * i] * 0.72, pos[3 * i + 1] * 0.78, 1);
  const first = Array.from(g.index!.array);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex([...first, ...first.map((i) => i + 7)]);
  return g;
}

export function grassMaterial(
  shade = "float underHerd(vec3 p){return 0.;}",
  uniforms: Record<string, T.IUniform> = {},
) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...uniforms, ...tracks, t: time },
    vertexShader: `uniform float t,trackSize; uniform sampler2D trackMap; uniform vec2 trackMin;
 varying vec3 tint;
 ${shade}
 ${breeze}
 void main(){
 mat4 bladeWorld=modelMatrix*instanceMatrix;
 vec3 root=bladeWorld[3].xyz;
 float h=position.y;
 float seed=fract(52.982*fract(dot(root.xz,vec2(12.145,5.372))));
 // Clumps share prevailing lean, maturity and wind phase.
 vec2 q=root.xz;
 float clump=.5+.25*sin(q.x*5.5+sin(q.y*7.4))+.25*cos(q.y*4.3-q.x*3.8);
 float patchiness=.5+.25*sin(q.x*.76+sin(q.y*1.7))+.25*sin(q.y*.72-q.x*.43);
 float len=.73*length(bladeWorld[1].xyz)*(.65+.51*patchiness+.47*clump);
 vec2 side=normalize(bladeWorld[0].xz);
 vec2 facing=vec2(-side.y,side.x);
 float gust=breeze(q,t);
 float flutter=sin(t*4.8+q.x*3.3-q.y*2.7+seed*2.);
 vec2 bend=facing*(.24+.78*seed)+vec2(.88,.38)*(.28+.49*gust+.075*flutter)+vec2(clump-.5,patchiness-.5)*.86;
 float angle=min(2.24,length(bend)*1.38)*h;
 vec2 arc=bend/max(.001,length(bend))*sin(angle*.5);
 vec3 p=root;
 // A circular arc preserves length as the leading edge folds over.
 float chord=len*h*(1.-.041*angle*angle);
 vec3 eye=normalize(cameraPosition-root);
 vec2 edge=side+.38*h*vec2(-side.y,side.x)*flutter;
 vec2 projected=vec2(eye.z,-eye.x);
 edge+=projected*sign(dot(projected,edge))*.32;
 p.xz+=chord*arc+edge*position.x*(.006+.006*seed);
 p.y+=chord*cos(angle*.5);
 vec2 cell=(q-trackMin)/trackSize;
 vec3 force=vec3(0.);
 if(all(lessThan(abs(cell-.5),vec2(.5)))){
    force=(texture2D(trackMap,cell).xyz*255.-128.)/127.;
    p.xz+=force.xy*len*h*h*.72;
    p.y=root.y+(p.y-root.y)*(1.+.86*force.z*h);
 }
 vec3 light=normalize(vec3(-.88,.33,.36));
 float sun=pow(max(0.,dot(eye,-light)),4.);
 vec3 normal=normalize(vec3(facing.x,.23+angle,facing.y));
 float glint=pow(abs(dot(normal,normalize(light+eye))),16.)*.24;
 float dry=smoothstep(.64,1.18,seed*.28+patchiness*.82+clump*.2);
 vec3 base=mix(vec3(.12,.18,.056),vec3(.31,.25,.108),dry);
 vec3 tip=mix(vec3(.42,.59,.19),vec3(.89,.75,.39),dry);
 tint=mix(base,tip,pow(h,.77))*(.81+.16*patchiness+.11*gust+.13*facing.x+.29*sun);
 tint=mix(tint,vec3(.52,.67,.45)*(.37+.63*h),smoothstep(.74,.96,clump)*seed*.72);
 tint*=1.+force.z*.28;
 tint+=vec3(.95,.84,.49)*h*(glint+.048*(1.-abs(position.x)));
 tint*=1.-.51*underHerd(root);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `varying vec3 tint;void main(){gl_FragColor=vec4(pow(max(tint,vec3(.001)),vec3(1.78)),1.);}`,
  });
}

// One planter is a single instanced unit, keeping the street draw count
// independent of the number of ornamental grasses in the district.
export function planter() {
  const base = blade(),
    positions: number[] = [],
    roots: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < 286; j++) {
    const a = j * 2.399963,
      radius = 0.35 + 0.98 * Math.sqrt((j + 0.5) / 286);
    const x = Math.cos(a) * radius,
      z = Math.sin(a) * radius;
    for (let i = 0; i < 7; i++) {
      positions.push(
        base.attributes.position.getX(i) * 1.72,
        base.attributes.position.getY(i),
        0,
      );
      roots.push(x, z, 0.127 + 0.17 * (0.5 + 0.5 * Math.sin(j * 73.2)), a);
    }
    for (const n of base.index!.array) indices.push(n + 7 * j);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("cluster", new T.Float32BufferAttribute(roots, 4));
  geo.setIndex(indices);
  const mat = grassMaterial();
  mat.vertexShader =
    "attribute vec4 cluster;\n" +
    mat.vertexShader.replace(
      "vec3 root=bladeWorld[3].xyz;",
      `
 vec3 root=(bladeWorld*vec4(cluster.x,0.,cluster.y,1.)).xyz;
 bladeWorld[0].xz=vec2(cos(cluster.w),sin(cluster.w));
 bladeWorld[1].xyz*=cluster.z;`,
    );
  return { geo, mat };
}

// A sparse second instanced pass for flowering stems. Each plume has
// two ranks of spikelets and a tapered shaft. The blade shader bends
// the whole seed head in the same wind field as its neighbours.
export function seedHeads() {
  const g = new T.BufferGeometry(),
    vertices: number[] = [],
    indices: number[] = [];
  for (const a of [0, Math.PI / 2]) {
    const point = (x: number, h: number) =>
      vertices.push(x * Math.cos(a), h, x * Math.sin(a));
    const start = vertices.length / 3;
    for (let j = 0; j <= 8; j++) {
      point(-0.28, j / 8);
      point(0.28, j / 8);
      const k = start + j * 2;
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    for (let j = 0; j < 13; j++) {
      const h = 0.73 + 0.019 * j,
        s = j % 2 ? -1 : 1,
        k = vertices.length / 3;
      point(0, h);
      point(1.5 * s * (1 - j * 0.049), h + 0.039);
      point(0, h + 0.033);
      indices.push(k, k + 1, k + 2);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  const mat = grassMaterial();
  mat.vertexShader = mat.vertexShader
    .replace(
      "float angle=min(2.24,length(bend)*1.38)",
      "float angle=min(1.1,length(bend)*.57)",
    )
    .replace("edge*position.x", "(edge*position.x+facing*position.z)")
    .replace(
      "tint*=1.-.51",
      "tint=mix(tint,vec3(.83,.7,.38)*(.7+.36*seed),smoothstep(.72,.76,h));tint*=1.-.51",
    );
  return { g, mat };
}

// One crossed stem, six cupped petals and a raised pollen disk.
export function wildflowers() {
  const g = new T.BufferGeometry(),
    points: number[] = [],
    idx: number[] = [];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i <= 6; i++) {
      const n = points.length / 3;
      for (const s of [-0.17, 0.17]) points.push(j ? s : 0, i / 6, j ? 0 : s);
      if (i) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  for (let j = 0; j < 6; j++) {
    const a = (Math.PI * j) / 3,
      n = points.length / 3;
    for (const [r, w, h] of [
      [0, 0, 1],
      [1.6, -0.82, 1.014],
      [2.5, -0.53, 1.04],
      [2.7, 0, 1.045],
      [2.5, 0.53, 1.04],
      [1.6, 0.82, 1.014],
    ]) {
      points.push(
        r * Math.cos(a) - w * Math.sin(a),
        h,
        r * Math.sin(a) + w * Math.cos(a),
      );
    }
    for (let k = 1; k < 5; k++) idx.push(n, n + k, n + k + 1);
    points.push(
      0,
      1.035,
      0,
      0.8 * Math.cos(a),
      1.01,
      0.8 * Math.sin(a),
      0.8 * Math.cos(a + Math.PI / 3),
      1.01,
      0.8 * Math.sin(a + Math.PI / 3),
    );
    idx.push(n + 6, n + 7, n + 8);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(idx);
  const mat = grassMaterial();
  mat.vertexShader = mat.vertexShader
    .replace("edge*position.x", "(side*position.x+facing*position.z)")
    .replace("min(2.24,length(bend)*1.38)", "min(.86,length(bend)*.49)")
    .replace(
      "tint*=1.-.51",
      `
 if(h>=1.){
 vec3 petal=patchiness>.68?vec3(.68,.61,.98):seed>.8?vec3(.99,.33,.21):vec3(1.,.97,.84);
 tint=length(position.xz)<1.?vec3(.99,.64,.16):petal;
 }
 tint*=1.-.51`,
    );
  return { g, mat };
}
