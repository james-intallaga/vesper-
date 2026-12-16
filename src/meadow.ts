import { halfX, halfZ } from "./court";
import { climate, moistureShader } from "./climate";
import { surfacePass } from "./surfaces";
import { trailAt } from "./aurelia";
import { range, summit } from "./valley";
import { plaza, solstice } from "./square";
import { contact } from "./streets";
import { rockGates, grazers } from "./headlands";
import { coastSurfaces } from "./littoral";
import { shoreline, archipelago } from "./harbour";
import { launch } from "./yacht";
import { wake } from "./wake";
import { woodland } from "./littoral";
import { channelEdge } from "./river";
import { breeze, thin } from "./wind";
import { waveShader } from "./river";
import { blade, grassMaterial, seedHeads, tuft, wildflowers } from "./blades";
import { createCity, pavement } from "./city";
import { human, spokeRadius } from "./dimensions";
import { stations } from "./routes";
import { flare } from "./finish";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  T,
  Obj,
  V,
  group,
  mesh,
  batch,
  lit,
  glow,
  time,
  noise,
  tube,
  ball,
  box,
  cyl,
  rng,
} from "./kit";
import {
  attach,
  wrap,
  bendInstances,
  curve,
  habitat,
  halfWidth,
  circumference,
  radius,
} from "./habitat";
import { vehicle } from "./hull";
import { channel, surface, riverside, shore, rippleMap } from "./river";
import { farmland } from "./farm";
export const lane = (z: number) => 19 - 14 * Math.sin(z * 0.032 + 0.89);
// Return through the eastern grasslands. The final and first tangents meet.
const route = new T.CatmullRomCurve3(
  [
    ...Array.from({ length: 418 }, (_, j) => new V(lane(47 - j), 0, 47 - j)),
    ...Array.from({ length: 120 }, (_, j) => {
      const a = ((j + 1) * Math.PI) / 120,
        r = (92 - lane(-370)) / 2;
      return new V(92 - r - r * Math.cos(a), 0, -370 - r * Math.sin(a));
    }),
    ...Array.from({ length: 417 }, (_, j) => new V(92, 0, j - 369)),
    ...Array.from({ length: 137 }, (_, j) => {
      const a = ((j + 1) * Math.PI) / 138,
        r = (92 - lane(47)) / 2;
      return new V(92 - r + r * Math.cos(a), 0, 47 + r * Math.sin(a));
    }),
  ],
  true,
);
export function roadPose(distance: number) {
  const d = T.MathUtils.euclideanModulo(distance + 47, route.points.length),
    u = d / route.points.length;
  const pos = route.getPoint(u),
    tangent = route.getTangent(u);
  return { pos, angle: Math.atan2(-tangent.x, -tangent.z) };
}
export function plant(
  p: Obj,
  x: number,
  z: number,
  size: number,
  seed: number,
) {
  const g = group(p, x, 0, z);
  g.scale.setScalar(size);
  const rand = rng(seed);
  const stem = lit(0xf5d6a1),
    edge = glow(0xffd48c);
  const leaf = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: time },
    vertexShader: `
 ${breeze}
 varying vec2 u;uniform float t;void main(){u=uv;vec3 q=position;q.y+=.096*breeze((modelMatrix*vec4(q,1.)).xz,t)*sin(uv.x*3.14159)*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader: `
 varying vec2 u;uniform float t;${noise}
 void main(){float x=abs(u.x-.5)*2.,y=u.y;
 float a=y*7.-x*1.55-.29*x*x+.056*sin(x*7.+y*12.)+.17*fb(u*13.);
 float marbling=fb(u*47.);
 float cells=abs(fract(17.*y+marbling*1.5+.18*sin(38.*x))-.5);
 float veins=1.-smoothstep(.008,.045,abs(fract(a)-.5));
 float small=1.-smoothstep(.01,.1,abs(fract(a*4.+fb(u*13.)*2.)-.5));
 vec3 c=mix(vec3(.56,.73,.19),vec3(.03,.39,.49),x);
 c=mix(c,vec3(.24,.36,.82),smoothstep(.5,.97,y));c*=.6+.55*marbling;
 c+=vec3(.6,.34,.08)*smoothstep(.57,.88,marbling)+vec3(.28,.08,.32)*smoothstep(.46,.75,fb(u*6.));
 c+=vec3(.37,.28,.18)*exp(-cells*28.);
 c+=vec3(.76,.33,.15)*exp(-abs(y-.93)*28.);
 c+=vec3(.92,.72,.32)*(veins*.53+small*.14+exp(-x*30.)+smoothstep(.965,1.,x));

 gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.1)),1.);}`,
  });
  for (let j = 0; j < 4; j++) {
    const l = group(g);
    l.rotation.y = j * 1.65 + rand();
    const h = j === 0 ? human.treeStem : 2.65 + rand() * 1.7,
      b = j === 0 ? 0.35 : 1.55;
    tube(
      l,
      stem,
      [
        new V(),
        new V(0.07, h * 0.42, 0),
        new V(b * 0.45, h * 0.8, 0),
        new V(b, h, 0),
      ],
      0.075,
    );
    const geo = new T.PlaneGeometry(1, 1, 40, 28),
      pos = geo.attributes.position,
      uv = geo.attributes.uv;
    const side = [[], []] as T.Vector3[][];
    for (let i = 0; i < pos.count; i++) {
      const a = uv.getX(i) * 2 - 1,
        t = uv.getY(i),
        w = Math.sin(t * Math.PI) ** 0.63;
      const v = new V(
        b + 3.3 * t,
        h + t * 1.2 + 0.24 * Math.sin(t * 4) - a * a * w * 0.58,
        2.1 * w * a,
      );
      pos.setXYZ(i, v.x, v.y, v.z);
      if (Math.abs(a) === 1) side[a === 1 ? 1 : 0].push(v);
    }
    mesh(l, geo, leaf);
    side.forEach((s) => tube(l, edge, s, 0.012));
    for (let k = 0; k < 3; k++) {
      const v = side[0][6 + k * 5];
      const pearl = new T.MeshPhysicalMaterial({
        color: 0x9fcfed,
        metalness: 0.31,
        clearcoat: 1,
        roughness: 0.055,
        transparent: true,
        opacity: 0.81,
      });
      const drop = ball(l, pearl, v.x, v.y - 0.06, v.z, 0.031 + 0.029 * rand());
      drop.scale.y *= 1.4;
      ball(l, glow(0xffe5ab), v.x + 0.013, v.y - 0.09, v.z + 0.034, 0.012);
    }
  }
}
export function meadow(scene: T.Scene, river: boolean) {
  const p = group(scene);
  const reflection = new T.WebGLRenderTarget(1024, 576);
  const reflectedCamera = new T.PerspectiveCamera();
  const projection = new T.Matrix4();
  const foliage = group(p);
  const rand = rng(521);
  scene.fog = new T.FogExp2(
    river ? 0x8795ab : 0x6289a8,
    river ? 0.00034 : 0.00055,
  );
  const scans = river ? coastSurfaces() : null;
  let square: ReturnType<typeof solstice> | undefined;
  const coast = river ? shoreline() : null;
  const floor = new T.ShaderMaterial({
    uniforms: {
      ...scans?.beach,
      ...climate,
      coastMap: { value: coast },
      broad: { value: river },
      oldTown: { value: false },
      altitude: { value: 0 },
      t: time,
      projection: { value: projection },
      mirror: { value: reflection.texture },
      waves: { value: rippleMap() },
    },
    vertexShader: `attribute float arc;varying vec3 v;varying vec2 groundCoord;void main(){groundCoord=vec2(position.x,arc);v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec2 groundCoord;varying vec3 v;uniform float altitude,t;uniform bool broad,oldTown;uniform vec3 wakeArea;uniform vec2 trackOrigin; uniform vec4 launchWash;uniform bool flowEnabled;uniform sampler2D flowMap;uniform vec2 flowOrigin;uniform sampler2D sand,sandN,shingle,shingleN;uniform sampler2D trackMap,coastMap,disturbance,mirror,waves;uniform mat4 projection;${noise}${waveShader}
 uniform vec3 sunAxis; uniform float daylight,overcast,sunPower;
 ${moistureShader}
 void main(){vec2 q=groundCoord;float d=length(v-cameraPosition);
 if(oldTown && all(lessThan(abs(q-vec2(2640.,80.)),vec2(225.9))))discard;
 ${channel}
 float span=${(circumference / 6).toFixed(5)};
 float crossing=abs(mod(q.y,span)-span*.5);
 float spur=${spokeRadius.toFixed(4)};
 course=mix(-1.23*spur,course,smoothstep(spur,spur*2.8,crossing));
 if(broad)course=198.+74.*sin(z*.0031)+23.*sin(z*.0062);
 float r=abs(q.x-course);
 vec3 grass=mix(vec3(.14,.22,.065),vec3(.85,.74,.33),.9*fb(q*vec2(.22,.54))+.23*n(q*9.));
 grass+=.095*n(q*vec2(100.,10.));
 ${surface}
 float farSide=smoothstep(62.,340.,d);
 float track=abs(abs(q.x)-130.-5.*sin(.053968*q.y));
 vec3 field=mix(vec3(.035,.16,.19),vec3(.75,.82,.36),fb(q*vec2(.13,.039)));
 field=mix(water,field,shoreMix);
 if(!broad)field=mix(vec3(.16,.14,.16),field,smoothstep(1.8,2.,track));
 if(!broad)field+=vec3(1.,.58,.18)*exp(-abs(track-1.6)*5.);
 c=mix(c,field,farSide*(broad?shoreMix:1.));
 vec2 km=q*.001;
 float basin=fb(km*vec2(.12,.062));
 vec3 land=mix(vec3(.034,.17,.14),vec3(.83,.79,.35),basin);
 land+=.16*fb(km*vec2(1.,.54))*(1.-smoothstep(.45,2.,length(fwidth(km))));
 float riverKm=abs(km.x-11.*sin(km.y*.086)-3.4*sin(km.y*.33)-course*.001);
 if(!broad)land=mix(vec3(.14,.40,.56),land,smoothstep(.42,.74,riverKm));
 float grid=fb(km*.49);
 float city=smoothstep(.56,.67,grid)*smoothstep(.38,.56,basin)*(1.-smoothstep(.4,2.,length(fwidth(km))));
 if(!broad)land=mix(land,vec3(.22,.25,.29)+vec3(1.,.6,.22)*step(.61,n(km*3.)),city);
 c=mix(c,land,smoothstep(570.,4300.,d)*(broad?shoreMix:1.));
 ${river ? "" : pavement}
 // Wind carries broken shade across the band and open water.
 if(d<5000.){
   vec2 weather=(q-vec2(3.1,1.34)*t)*.004;
   weather+=.32*vec2(n(weather*1.7+t*.014),n(weather*1.8-t*.012));
   c*=1.-.19*smoothstep(.58,.78,fb(weather))*(1.-smoothstep(2500.,5000.,d));
 }
 float haze=mix(.12,.68,smoothstep(70.,5000.,d))*(1.-smoothstep(90000.,350000.,d));
 haze*=1.-.82*smoothstep(1000.,7000.,altitude);
 haze*=.35+.65*smoothstep(.62,1.,max(abs(q.x)/32000.,abs(q.y)/28000.));
 c=mix(c,vec3(.26,.43,.60),haze*smoothstep(30.,430.,d));
 if(broad){
   vec3 dir=normalize(v-cameraPosition);
   float gold=sunPower*exp(-length(dir-sunAxis)*2.45);
   vec3 fogColor=mix(vec3(.57,.70,.90),vec3(1.,.735,.59),gold);
   c=mix(c,fogColor,smoothstep(1200.,11800.,d)*(.97-.62*smoothstep(1350.,7200.,altitude)));
 }else c=mix(c,vec3(.033,.059,.13),smoothstep(3400.,9500.,d)*(1.-smoothstep(1200.,3400.,altitude)));
 c*=mix(vec3(.34,.42,.58),vec3(1.),daylight)*(1.-overcast*.33);
 gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.1)),1.);}`,
  });
  // Subdivide the central district separately so kilometre-wide triangles
  // cannot cover the elevated road through depth interpolation error.
  const cross = [
    -halfWidth,
    -1500,
    -200,
    -40,
    -10,
    0,
    10,
    20,
    40,
    80,
    120,
    200,
    1500,
    halfWidth,
  ];
  const ground = new T.PlaneGeometry(
    halfWidth * 2,
    circumference,
    cross.length - 1,
    8192,
  );
  ground.rotateX(-Math.PI / 2);
  const arc = new Float32Array(ground.attributes.position.count);
  for (let i = 0; i < arc.length; i++) {
    const j = Math.floor(i / cross.length) - 4096;
    const z =
      Math.sign(j) *
      (Math.abs(j) <= 3000
        ? Math.abs(j) * 4
        : 12000 + ((Math.abs(j) - 3000) * (circumference / 2 - 12000)) / 1096);
    ground.attributes.position.setXYZ(i, cross[i % cross.length], 0, z);
    arc[i] = z;
  }
  ground.setAttribute("arc", new T.BufferAttribute(arc, 1));
  const ripples = wake(scene, floor),
    boat = river ? launch(scene) : undefined;
  let canopyUpdate: (p: T.Vector3) => void;
  if (river) {
    const groves: number[][] = [],
      seed = rng(3724);
    for (let i = 0; i < 12500; i++) {
      const x = seed() * 1150 - 410,
        z = seed() * 3780 - 590,
        d = channelEdge(x, z);
      if (
        d < 19 ||
        summit(x, z) > 0.1 ||
        (x < -180 && Math.abs(z - 2040) < 85) ||
        (Math.abs(z) < 104 && x < 62) ||
        Math.cos(0.042 * x + 0.011 * z) + Math.sin(0.067 * z) < -0.58
      )
        continue;
      groves.push([x, 0, z, 3 + seed() ** 1.5 * 10]);
    }
    range(scene, scans!, groves);
    canopyUpdate = woodland(scene, groves, summit);
  } else {
    const groves: number[][] = [
        [-47, 0, -19, 5.4],
        [-55.75, 0, -14.5, 4.7],
      ],
      random = rng(80371);
    for (const [cx, cz] of [
      [-48, -43],
      [-76, 41],
      [-153, -70],
      [-244, -127],
      [-186, -160],
      [-66, -216],
      [-75, 166],
      [164, -80],
    ]) {
      for (let i = 0; i < 23; i++) {
        const x = cx + random() * 59 - 29,
          z = cz + random() * 44 - 22;
        if (
          shore(x, z) < 6 ||
          Math.abs(x - lane(z)) < 16 ||
          (Math.abs(x + 209) < 25 && Math.abs(z + 119) < 28) ||
          (x > -42 && x < 21 && Math.abs(z) < 39)
        )
          continue;
        if (groves.some(([u, , v]) => Math.hypot(u - x, v - z) < 7)) continue;
        groves.push([x, 0, z, 3.7 + random() * 3.3]);
      }
    }
    // Extend the orchard shelterbelt toward the city boundary, with a
    // winding open riding corridor along the old farm track.
    for (let i = 0; i < 1450; i++) {
      const x = -474 + random() * 252,
        z = -274 + random() * 277;
      if (
        Math.abs(z + 128 + 10 * Math.sin((x + 264) * 0.044)) < 6 ||
        Math.hypot(x + 264, z + 128) < 11 ||
        (x > -234 && z > -148 && z < -91) ||
        Math.sin(0.057 * z + 0.032 * x) + Math.sin(0.061 * x) < -0.77
      )
        continue;
      groves.push([x, 0, z, 4 + random() * 8]);
    }
    // Cluster woodland in glades, preserving a clear ride from the
    // orchard through the forest and a broad north-south meadow.
    for (let i = 0; i < 9700; i++) {
      const x = -472 + random() * 940,
        z = -787 + random() * 1574;
      if (
        Math.abs(z) < 235 ||
        Math.abs(x) < 42 ||
        Math.abs(x - 92) < 15 ||
        Math.abs(x - lane(z)) < 21 ||
        Math.abs(Math.abs(x) - 130) < 13
      )
        continue;
      const cover =
        Math.cos(x * 0.029 + z * 0.018) +
        Math.sin(z * 0.031) +
        0.7 * Math.cos(x * 0.057 - z * 0.034);
      if (cover < -0.15 || Math.abs(x + 286 + 49 * Math.sin(z * 0.017)) < 10)
        continue;
      groves.push([x, 0, z, 5 + random() ** 1.5 * 14]);
    }
    for (const side of [-1, 1])
      for (let j = 0; j < 104; j++) {
        const x = plaza.x + side * (halfX + 25 + random() * 37),
          z = plaza.z + (j % 2 ? 1 : -1) * (14 + random() * 139);
        groves.push([x, 0, z, 4 + random() * 8]);
      }
    // Frame the rear promenades and leave the corner approaches clear.
    for (const side of [-1, 1])
      for (const setback of [39, 57])
        for (let j = -10; j <= 10; j++) {
          if (!j) continue;
          groves.push([
            plaza.x + j * 12,
            0,
            plaza.z + side * (halfZ + setback),
            8 + random() * 4,
          ]);
        }
    const shade = contact();
    shade.opacity = 0.62;
    bendInstances(
      batch(scene, new T.PlaneGeometry(1, 1), shade, groves.length, (o, i) => {
        const [x, , z, w] = groves[i];
        o.position.set(x + 0.6, 0.036, z);
        o.rotation.x = -Math.PI / 2;
        o.scale.set(w * 1.65, w * 1.2, 1);
      }),
    );
    canopyUpdate = woodland(scene, groves, () => 0);
  }
  const detailShore = scans ? archipelago(scene, scans) : undefined;
  if (river) rockGates(scene);
  const grazersUpdate = detailShore
    ? grazers(scene, detailShore.ground)
    : undefined;
  const water = mesh(scene, curve(ground), floor);
  const blades = blade(),
    grass = grassMaterial();
  const field = batch(p, blades, grass, 224000, (o) => {
    let x, z;
    do {
      x = rand() * 41 - 21;
      z = rand() * 36 - 23;
    } while (
      (river ? channelEdge : shore)(x, z) < 0.26 ||
      (!river && Math.abs(x - lane(z)) < human.roadWidth * 0.57)
    );
    o.position.set(x, 0, z);
    o.rotation.y = rand() * Math.PI * 2;
    o.scale.y =
      human.grassMin + rand() ** 2 * (human.grassMax - human.grassMin);
  });
  thin(field, 6, 64);
  if (!river) {
    const rows = route.points.length * 5;
    const surface = new T.PlaneGeometry(human.roadWidth, 1, 1, rows);
    const p0 = surface.attributes.position;
    const rail = [[], []] as T.Vector3[][];
    const lights: T.Vector3[] = [];
    for (let j = 0; j <= rows; j++) {
      const { pos, angle } = roadPose(j / 5 - 47);
      for (const side of [0, 1]) {
        const v = pos
          .clone()
          .add(
            new V((human.roadWidth / 2) * (2 * side - 1), 0, 0).applyAxisAngle(
              new V(0, 1, 0),
              angle,
            ),
          );
        p0.setXYZ(j * 2 + side, v.x, 0.09, v.z);
        if (
          !(
            side === 1 &&
            stations.some((st) => Math.abs(st.z - v.z) < 1.33 && v.x < 50)
          )
        ) {
          rail[side].push(new V(v.x, 0.34, v.z));
          if (j % 4 === 0) lights.push(v);
        } else rail[side].push(new V(v.x, -0.04, v.z));
      }
    }
    surface.computeVertexNormals();
    const asphalt = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: `varying vec2 q; varying vec3 v;void main(){q=uv;v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q;varying vec3 v;${noise}
 void main(){
 float edge=min(q.x,1.-q.x);float a=fb(v.xz*vec2(23.,.82));
 vec3 c=mix(vec3(.045,.036,.044),vec3(.23,.13,.092),a);
 c+=vec3(.25,.112,.056)*exp(-abs(edge-.29)*16.)*a;
 c+=vec3(.84,.48,.16)*(1.-smoothstep(.0005,.004,abs(edge-.078)));
 c*=.52+.48*smoothstep(0.,.14,edge);
 c+=.014*hash(gl_FragCoord.xy);
 gl_FragColor=vec4(c,1.);}`,
    });
    mesh(scene, curve(surface), asphalt);
    rail.forEach((line) => {
      curve(tube(scene, lit(0x604634), line, 0.086).geometry);
      curve(
        tube(
          scene,
          glow(0xffaf5a),
          line.map((v) => v.clone().add(new V(0, 0.08, 0))),
          0.012,
        ).geometry,
      );
    });
    batch(
      p,
      new T.BoxGeometry(0.084, 0.29, 0.093),
      lit(0x4d453a),
      lights.length,
      (o, i) => o.position.copy(lights[i]).setY(0.19),
    );
    batch(
      p,
      new T.BoxGeometry(0.11, 0.04, 0.14),
      glow(0xffca68),
      lights.length,
      (o, i) => o.position.copy(lights[i]).setY(0.432),
    );
  }
  if (!river)
    for (const [index, station] of stations.entries()) {
      const { title, z } = station,
        x = lane(z) + human.entranceOffset;
      const port = group(p, x, 0, z),
        ceramic = lit(0xffedcf, 0.5),
        frame = lit(0x48404a, 0.8),
        sign = glow(0xffb248);
      // The entry pavilion connects to a full-size circular laboratory behind it.
      const lab = group(port, 13, 0, 0);
      cyl(lab, frame, 0, 0.24, 0, 9.45, 9.6, 0.48);
      cyl(
        lab,
        lit(0x375268, 0.56, 0.18),
        0,
        3.48,
        0,
        human.roomRadius + 0.2,
        human.roomRadius + 0.2,
        human.floorHeight,
      );
      cyl(lab, ceramic, 0, 6.62, 0, 8.6, 9.82, 0.58);
      cyl(lab, sign, 0, 6.28, 0, 9.45, 9.45, 0.096);
      ball(lab, ceramic, 0, 6.84, 0, 8.45, 1.1, 8.45);
      batch(lab, new T.BoxGeometry(0.23, 5.94, 0.42), ceramic, 32, (o, j) => {
        const a = (j * Math.PI) / 16;
        o.position.set(9.21 * Math.sin(a), 3.38, 9.21 * Math.cos(a));
        o.rotation.y = a;
      });
      box(port, frame, 3.81, 1.66, 0, 2.52, 2.9, 3);
      cyl(port, frame, 0, 0.29, 0, 4.38, 4.63, 0.58);
      cyl(port, lit(0x25485c, 0.69, 0.14), 0, 1.58, 0, 3.52, 3.38, 2.34);
      cyl(port, ceramic, 0, 2.84, 0, 3.24, 4.23, 0.55);
      cyl(port, sign, 0, 2.53, 0, 4.18, 4.14, 0.062);
      ball(port, ceramic, 0, 3, 0, 3.12, 0.4 + 0.41 * (index % 4), 3.12);
      for (let j = 0; j < 3; j++)
        cyl(
          port,
          ceramic,
          0.74 + j * 0.79,
          3.1,
          0,
          0.06,
          0.61,
          3.28 + ((index + j) % 4),
        );
      box(port, frame, -5.2, 0.094, 0, 4.4, 0.16, 2.1);
      const theme = glow(
        [
          0x85dfff, 0xff9646, 0x9b94fb, 0x58e6ca, 0x619dff, 0xb5dc7c, 0xffab45,
          0xffc382, 0xefcc89,
        ][index],
      );
      batch(port, new T.BoxGeometry(0.065, 1.8, 0.064), ceramic, 24, (o, j) => {
        const a = (j * Math.PI) / 12;
        o.position.set(3.46 * Math.cos(a), 1.6, 3.46 * Math.sin(a));
      });
      for (const h of [0.68, 2.46]) {
        const band = mesh(
          port,
          new T.TorusGeometry(3.51, 0.038, 5, 64),
          theme,
          0,
          h,
          0,
        );
        band.rotation.x = Math.PI / 2;
      }
      for (const sign of [-1, 1]) {
        box(port, ceramic, -3.64, 1.39, sign * 1, 0.53, 2.45, 0.24);
        box(port, theme, -3.92, 1.39, sign * 1, 0.024, 2.47, 0.064);
        box(port, frame, -3.62, 1.19, sign * 0.49, 0.04, 2, 0.93);
      }
      for (let k = 0; k < 4; k++)
        box(
          port,
          ceramic,
          -4.21 - k * 0.41,
          0.29 - 0.043 * k,
          0,
          0.42,
          0.32,
          1.98,
        );
      for (let k = 0; k < 5; k++)
        box(
          port,
          frame,
          -0.23 * k,
          2.8 + k * 0.062,
          0,
          8.4 - k * 0.68,
          0.04,
          1.1,
        );

      for (const d of [-1, 1]) box(port, sign, -5.2, 0.22, d, 4.4, 0.026, 0.04);
      const panel = document.createElement("canvas");
      panel.width = 512;
      panel.height = 128;
      const c = panel.getContext("2d")!;
      c.fillStyle = "#172536";
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = "#ffca85";
      c.font = "bold 50px Arial";
      c.fillText("0" + (index + 1), 18, 83);
      c.fillStyle = "white";
      c.fillText(title, 113, 83);
      const map = new T.CanvasTexture(panel);
      map.colorSpace = T.SRGBColorSpace;
      const board = mesh(
        port,
        new T.PlaneGeometry(3.88, 0.94),
        new T.MeshBasicMaterial({ map }),
        -4.62,
        2.87,
        0.04,
      );
      board.rotation.y = -1.41;
      flare(port, -3.85, 2.43, 0, 0xffad50, 1.4);
    }
  const car = vehicle(scene, true);
  car.position.set(lane(-10), 2.15, -10);
  car.rotation.set(0.03, 0.79, -0.045);
  const ring = habitat(scene, river);
  const city = river ? undefined : createCity(scene);
  const sites = [
    [-8.1, 3.25, 1.47],
    [-21, -16, 1.03],
    [-32, -22, 0.83],
    [-35, -40, 0.92],
    [-9, -42, 0.54],
    [-13, -19, 0.17],
    [-4.15, 4.4, 0.34],
    [-3, 5.4, 0.34],
    [-12, -2, 0.22],
  ];
  for (let i = 0; i < 5; i++)
    sites.push([rand() * 140 - 70, -35 - rand() * 70, 0.6 + rand()]);
  sites.forEach(
    ([x, z, s], i) =>
      (!river || channelEdge(x, z) > 1) && plant(foliage, x, z, s, i + 10),
  );
  batch(p, new T.SphereGeometry(1, 6, 4), glow(0xffecb0), 2800, (o) => {
    const x = rand() * 41 - 21,
      z = rand() * 38 - 28;
    o.position.set(
      x,
      Math.abs(x - lane(z)) < human.roadWidth * 0.56 ||
        (river ? channelEdge : shore)(x, z) < 0.75
        ? -1
        : rand() * 0.27,
      z,
    );
    o.scale.setScalar(0.006 + rand() * 0.019);
  });
  // Fine stalks with pearl seed heads along the banks.
  for (const [x, z] of river
    ? [
        [-9.2, 0.2],
        [-10.15, -1.4],
        [-4.8, 0.62],
      ]
    : [
        [-3.62, 3.55],
        [-2.78, 4.07],
        [-5.17, 2.52],
        [0.35, 3.89],
      ]) {
    for (let j = 0; j < 12; j++) {
      const h = 0.49 + rand() * 0.82,
        dx = (rand() - 0.5) * 0.79,
        dz = (rand() - 0.5) * 0.62;
      tube(
        foliage,
        lit(0xe4ad5d),
        [
          new V(x, 0.04, z),
          new V(x + dx * 0.25, h * 0.67, z + dz * 0.26),
          new V(x + dx, h, z + dz),
        ],
        0.008,
      );
      const bead = ball(
        foliage,
        new T.MeshPhysicalMaterial({
          color: 0xffe0bf,
          metalness: 0.55,
          roughness: 0.085,
          clearcoat: 1,
        }),
        x + dx,
        h,
        z + dz,
        0.036 + rand() * 0.039,
      );
      if (j % 3 === 0)
        flare(p, x + dx, h + 0.02, z + dz + 0.058, 0xffdb89, 0.42);
    }
  }
  if (!river)
    thin(
      batch(p, blades, grass, 107000, (o) => {
        let x, z;
        do {
          z = rand() * 96 - 116;
          x = lane(z) + rand() * 27 - 13.5;
        } while (
          Math.abs(x - lane(z)) < human.roadWidth * 0.57 ||
          (river ? channelEdge : shore)(x, z) < 0.26
        );
        o.position.set(x, 0, z);
        o.scale.y = human.grassMin + rand() * (human.grassMax - human.grassMin);
        o.rotation.y = rand() * Math.PI * 2;
      }),
      8,
      80,
    );
  const white = lit(0xfff3da);
  for (const x of river ? [] : [-108, -65, 132, 168]) {
    const z = -95 - rand() * 27;
    for (let i = 0; i < 11; i++) {
      const h = 1 + rand() ** 4 * 9;
      cyl(p, white, x + rand() * 12, h / 2, z + rand() * 6, 0.06, 0.6, h);
    }
    ball(p, white, x, 0, z, 5, 2.1, 5);
  }

  if (river) {
    plant(foliage, -11.15, -2.6, 0.76, 92);
    plant(foliage, -10.2, -0.82, 0.25, 222);
    plant(foliage, 0.3, -9.6, 0.96, 46);
    plant(foliage, -9.32, 1.47, 0.17, 321);
    plant(foliage, -8.96, 1.88, 0.12, 322);
    plant(foliage, -10.11, -1.05, 0.25, 323);
  }
  // Bake the fixed plant transforms into one batch per material.
  foliage.updateMatrixWorld(true);
  const batches = new Map<
    string,
    { material: T.Material; parts: T.BufferGeometry[] }
  >();
  foliage.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const key = o.material.type + o.material.color?.getHexString();
    if (!batches.has(key))
      batches.set(key, { material: o.material, parts: [] });
    batches.get(key)!.parts.push(o.geometry.applyMatrix4(o.matrixWorld));
  });
  foliage.clear();
  for (const { parts, material } of batches.values()) {
    mesh(foliage, mergeGeometries(parts), material);
  }
  for (const obj of p.children) {
    if (obj === foliage) {
      for (const part of obj.children) curve((part as T.Mesh).geometry);
    } else if (obj instanceof T.InstancedMesh) bendInstances(obj);
    else attach(obj);
  }
  const populateGrass = grassland(scene, river, detailShore?.ground);
  const banks = riverside(scene, river);
  const farm = farmland(scene, floor);
  const shadow = mesh(
    scene,
    new T.PlaneGeometry(5.86 * 1.5, human.carLength * 1.18),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.06,.04,.025,.62*(1.-smoothstep(.03,.5,length(v-.5))));}`,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = !river;
  function reflect(
    renderer: T.WebGLRenderer,
    cam: T.PerspectiveCamera,
    visitor?: T.Vector3,
  ) {
    if (!river) {
      // Centimetre-deep trim across the plaza needs more precision than
      // the close camera used elsewhere. Ease out beyond the old town.
      const distance = Math.hypot(
        cam.position.x - plaza.x,
        cam.position.z - plaza.z,
      );
      const near = T.MathUtils.lerp(
        0.58,
        0.04,
        T.MathUtils.smoothstep(distance, 200, 360),
      );
      if (cam.near !== near) {
        cam.near = near;
        cam.updateProjectionMatrix();
      }
    } else {
      // Preserve depth resolution at grazing angles and from overhead.
      const heightAboveLand =
        cam.position.y -
        (detailShore?.ground(cam.position.x, cam.position.z) ?? 0);
      const near = T.MathUtils.clamp(heightAboveLand * 0.048, 0.065, 9);
      if (cam.near !== near) {
        cam.near = near;
        cam.updateProjectionMatrix();
      }
    }
    foliage.visible = cam.position.lengthSq() < 1600 * 1600;
    if (
      !river &&
      !square &&
      Math.hypot(cam.position.x - plaza.x, cam.position.z - plaza.z) < 2300
    ) {
      square = solstice(
        scene,
        reflection.texture,
        projection,
        floor.uniforms.waves.value,
      );
      surfacePass(scene);
    }
    square?.update(cam.position);
    floor.uniforms.oldTown.value = !!square?.ground.parent?.visible;
    canopyUpdate(cam.position);
    detailShore?.update(cam.position);
    grazersUpdate?.(cam.position);
    populateGrass(cam.position, water.visible);
    banks.visible = water.visible && cam.position.length() < 360;
    farm.update(cam.position, time.value, water.visible, renderer, visitor);
    const angle = -cam.position.z / radius;
    const normal = new V(0, Math.cos(angle), Math.sin(angle));
    const altitude = cam.position.y;
    floor.uniforms.altitude.value = altitude;
    attach(cam);
    scene.children
      .find((o) => o.renderOrder === -5)
      ?.position.copy(cam.position);
    shadow.visible = !river && car.visible && car.position.y < 12;
    shadow.position.copy(car.position);
    shadow.position.y = 0.25;
    shadow.rotation.set(-Math.PI / 2, 0, car.rotation.y);
    attach(shadow);
    attach(car);
    if (
      altitude > 180 ||
      (!river &&
        (Math.abs(cam.position.x) > 580 || Math.abs(cam.position.z) > 920) &&
        altitude >= 12 &&
        !square?.water.visible)
    )
      return;
    reflectedCamera.copy(cam);
    reflectedCamera.position.addScaledVector(
      normal,
      -2 * (altitude - (square?.water.visible ? 0.2867 : 0)),
    );
    const direction = cam.getWorldDirection(new V());
    direction.reflect(normal);
    reflectedCamera.up
      .set(0, 1, 0)
      .applyQuaternion(cam.quaternion)
      .reflect(normal);
    reflectedCamera.lookAt(direction.add(reflectedCamera.position));
    reflectedCamera.updateMatrixWorld();
    projection.multiplyMatrices(
      reflectedCamera.projectionMatrix,
      reflectedCamera.matrixWorldInverse,
    );
    const showGround = water.visible;
    const detail = ripples.gridMesh.visible;
    ripples.gridMesh.visible = false;
    water.visible = field.visible = false;
    const basinVisible = square?.water.visible;
    if (square) square.water.visible = square.ground.visible = false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, reflectedCamera);
    renderer.setRenderTarget(null);
    if (square) {
      square.water.visible = !!basinVisible;
      square.ground.visible = true;
    }
    ripples.gridMesh.visible = detail;
    water.visible = showGround;
    field.visible = true;
  }
  return {
    car,
    boat,
    terrain: detailShore,
    ripples,
    ring,
    city,
    water,
    reflect,
    dispose: () => {
      floor.uniforms.waves.value.dispose();
      scans?.dispose();
      coast?.dispose();
      ripples.dispose();
      square?.dispose();
      reflection.dispose();
      farm.dispose();
    },
  };
}

// Stream stable patches between the authored meadows. Reuse one slot per
// grid residue so crossing a cell boundary only reseeds the incoming edge.
function grassland(scene: T.Scene, river: boolean, ground = summit) {
  const size = 13,
    capacity = 23100;
  const root = group(scene),
    mat = grassMaterial(),
    geo = tuft();
  mat.vertexShader = mat.vertexShader.replace(
    "float angle=min",
    `
    if(position.z>0.)bend-=facing*(.79+seed*.74);
    float angle=min`,
  );

  const temp = new T.Object3D();
  const plume = seedHeads(),
    flowers = wildflowers();
  const cells = Array.from({ length: 9 }, () => {
    const stems = new T.InstancedMesh(plume.g, plume.mat, 660);
    stems.count = 0;
    const blooms = new T.InstancedMesh(flowers.g, flowers.mat, 240);
    blooms.count = 0;
    root.add(stems, blooms);
    const m = new T.InstancedMesh(geo, mat, capacity);
    m.count = 0;
    root.add(m);
    return { m, stems, blooms, x: Infinity, z: Infinity };
  });
  return (p: T.Vector3, show: boolean) => {
    root.visible =
      show &&
      (river
        ? p.z > -12280 &&
          p.z < 3780 &&
          Math.abs(p.x) < 3500 &&
          p.y - ground(p.x, p.z) < 32 &&
          p.y < 533
        : p.y < 42 && Math.abs(p.x) < 502 && Math.abs(p.z) < 822);
    if (!root.visible) return;
    const x0 = Math.floor(p.x / size),
      z0 = Math.floor(p.z / size);
    for (let i = x0 - 1; i <= x0 + 1; i++)
      for (let j = z0 - 1; j <= z0 + 1; j++) {
        const cell = cells[(((i % 3) + 3) % 3) * 3 + (((j % 3) + 3) % 3)];
        if (i === cell.x && j === cell.z) continue;
        cell.x = i;
        cell.z = j;
        const { stems, blooms } = cell;
        blooms.count = 0;
        stems.count = 0;
        const m = cell.m,
          random = rng(Math.imul(i, 73856093) ^ Math.imul(j, 19349663));
        m.count = 0;
        const heights = river
          ? Array.from({ length: size + 1 }, (_, u) =>
              Array.from({ length: size + 1 }, (_, v) =>
                ground(i * size + u, j * size + v),
              ),
            )
          : undefined;
        for (let k = 0; k < capacity; k++) {
          const x = (i + random()) * size,
            z = (j + random()) * size;
          if (
            (!river && (Math.abs(x) > 480 || Math.abs(z) > 800)) ||
            (x > -21 && x < 20 && z > -23 && z < 13) ||
            (x > -44 && x < -9 && z > -24 && z < 11) ||
            (x > -218 && x < -200 && z > -113 && z < -93) ||
            Math.abs(Math.abs(x) - 130 - 5 * Math.sin(0.053968 * z)) < 2.1
          )
            continue;
          if (!river) {
            if (
              z > -370 &&
              z < 47 &&
              (Math.abs(x - lane(z)) < (z > -116 && z < -20 ? 13.5 : 5.7) ||
                Math.abs(x - 92) < 5.7)
            )
              continue;
            const end = z > 47 ? 47 : -370;
            if (
              (z > 47 || z < -370) &&
              Math.abs(
                Math.hypot(x - (lane(end) + 92) / 2, z - end) -
                  (92 - lane(end)) / 2,
              ) < 5.7
            )
              continue;
          }
          if (
            river
              ? channelEdge(x, z) < 0.25 ||
                (trailAt(x, z)?.distance ?? 99) <
                  2.9 + 0.63 * Math.sin(x * 1.4 + z * 0.73) + random() * 0.57
              : Math.abs(x) < 41 && shore(x, z) < 0.25
          )
            continue;
          let h = 0;
          if (heights) {
            const u = x - i * size,
              v = z - j * size,
              a = Math.floor(u),
              b = Math.floor(v),
              lerp = T.MathUtils.lerp;
            if (Math.abs(heights[a][b] - heights[a + 1][b + 1]) > 1.25)
              continue;
            h = lerp(
              lerp(heights[a][b], heights[a + 1][b], u - a),
              lerp(heights[a][b + 1], heights[a + 1][b + 1], u - a),
              v - b,
            );
          }
          if (river && Math.abs(x + 1800) < 1600 && z > 360) h = summit(x, z);
          temp.position.set(x, h - 0.018, z);
          temp.rotation.set(0, random() * 6.283, 0);
          temp.scale.set(1, 0.098 + 0.228 * random() ** 1.65, 1);
          attach(temp);
          temp.updateMatrix();
          m.setMatrixAt(m.count++, temp.matrix);
          if (
            blooms.count < 240 &&
            k % 18 === 0 &&
            Math.sin(0.95 * x + Math.sin(z * 2)) +
              Math.cos(z * 1.23 - x * 0.4) >
              1.38
          ) {
            temp.scale.y = 0.32 + 0.08 * Math.sin(k);
            temp.updateMatrix();
            blooms.setMatrixAt(blooms.count++, temp.matrix);
          }
          if (
            stems.count < 660 &&
            k % 14 === 0 &&
            Math.sin(x * 1.34 + Math.cos(z)) +
              0.85 * Math.sin(0.51 * z - x * 0.27) >
              0.48
          ) {
            temp.scale.y = 0.25 + 0.26 * random();
            temp.updateMatrix();
            stems.setMatrixAt(stems.count++, temp.matrix);
          }
        }
        blooms.instanceMatrix.needsUpdate = true;
        blooms.computeBoundingSphere();
        stems.instanceMatrix.needsUpdate = true;
        stems.computeBoundingSphere();
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
      }
  };
}
