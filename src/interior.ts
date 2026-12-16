import { rippleMap, waveShader } from "./river";
import {
  T,
  V,
  Obj,
  group,
  ball,
  cyl,
  mesh,
  tube,
  lit,
  glow,
  rng,
  batch,
  noise,
  time,
} from "./kit";
import { curve, bendInstances, halfWidth, circumference } from "./habitat";
import { mount, parts } from "./workshop";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function readout(title: string, seed: number, secondary = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 576;
  const c = canvas.getContext("2d")!,
    rand = rng(seed + 140 + (secondary ? 83 : 0));
  const labels = [
    "QUBIT ARRAY",
    "MANIPULATOR",
    "PATH SEARCH",
    "BIOSCAN",
    "NEURAL MAP",
    "HYDROPONICS",
    "CIRCULATION",
    "CIRCADIAN",
    "ORBITAL TRACK",
  ];
  const accent = [
    "#73dcff",
    "#ffbb79",
    "#afafff",
    "#71ffe5",
    "#c6a2ff",
    "#bbff87",
    "#54ebef",
    "#ffd29d",
    "#91dfff",
  ][seed];
  const shade = c.createLinearGradient(0, 0, 820, 506);
  shade.addColorStop(0, "#16344c");
  shade.addColorStop(1, "#050e1c");
  c.fillStyle = shade;
  c.fillRect(0, 0, 1024, 576);
  const text = (
    s: string,
    x: number,
    y: number,
    px = 23,
    color = "#daefff",
  ) => {
    c.fillStyle = color;
    c.font = "500 " + px + "px monospace";
    c.fillText(s, x, y);
  };
  text(title.toUpperCase(), 42, 64, 35);
  text(
    secondary ? "02  /  TELEMETRY" : "01  /  " + labels[seed],
    620,
    60,
    24,
    accent,
  );
  c.fillStyle = accent;
  c.fillRect(41, 90, 944, 2);
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 17; j++)
      c.fillRect(44 + i * 24, 121 + j * 24, 1.5, 1.5);
  if (secondary) {
    for (let k = 0; k < 3; k++) {
      const y = 193 + k * 137;
      c.strokeStyle = k === 0 ? accent : "#9fc5eb";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 540; i++) {
        const v =
          seed === 3
            ? Math.sin(i * 0.087) * Math.pow(Math.abs(Math.sin(i * 0.024)), 19)
            : Math.sin(i * (0.033 + seed * 0.003) + k) * Math.cos(i * 0.016);
        c.lineTo(42 + i, y + v * 48 + rand() * 4);
      }
      c.stroke();
    }
  } else {
    c.save();
    c.translate(303, 318);
    for (let i = 0; i < 100; i++) {
      c.rotate(Math.PI / 50);
      c.fillStyle = i % 5 ? "#428193" : accent;
      c.fillRect(0, 176, 2, i % 5 ? 6 : 17);
    }
    for (let j = 0; j < 9; j++) {
      c.beginPath();
      c.strokeStyle = j % 3 ? accent : "#4687af";
      c.lineWidth = j === 7 ? 6 : 2;
      const a = j * 0.38 + seed * 0.69;
      c.ellipse(
        0,
        0,
        64 + j * 12,
        seed === 8 ? 57 : 38 + 9 * j,
        a,
        a * 0.3,
        a * 0.3 + Math.PI * (1.02 + rand() * 0.93),
      );
      c.stroke();
    }
    c.fillStyle = accent;
    c.beginPath();
    c.arc(0, 0, 14, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  for (let j = 0; j < 4; j++) {
    const y = 156 + j * 97;
    text("SYS  0" + (j + 1), 621, y, 20, "#9abacf");
    for (let k = 0; k < 27; k++) {
      c.fillStyle = k < 14 + rand() * 12 ? accent : "#264256";
      c.fillRect(621 + k * 13, y + 15, 9, 14);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}
export function outfit(g: Obj, id: number, title: string) {
  const retreat = id === 7,
    garden = id === 5;
  const pigment = [
    0x82d9ff, 0xffaa63, 0x949aff, 0x55ffda, 0xb5a1ff, 0xb6ff92, 0x54f4ff,
    0xffbb77, 0x72cfff,
  ][id];
  const ceramic = new T.MeshPhysicalMaterial({
    color: 0xe5edf5,
    metalness: 0.26,
    roughness: 0.29,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const titanium = lit(0x889cae, 0.8, 0.26),
    graphite = lit(0x192636, 0.62, 0.34),
    glass = lit(0x092236, 0.54, 0.12);
  const light = glow(pigment),
    diffuser = glow(0xe6fbff);
  const materials = {
    ceramic,
    pewter: titanium,
    ice: light,
    graphite,
    glass,
    white: lit(0xf1f7fc, 0.03, 0.68),
  };
  const floor = new Reflector(new T.CircleGeometry(9, 192), {
    textureWidth: 768,
    textureHeight: 480,
    multisample: 0,
    shader: {
      uniforms: {
        color: { value: null },
        textureMatrix: { value: null },
        tDiffuse: { value: null },
        power: { value: 1 },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 proj;varying vec3 wp;
 void main(){wp=(modelMatrix*vec4(position,1.)).xyz;proj=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float power;varying vec4 proj;varying vec3 wp;
 ${noise}
 void main(){
 vec2 p=wp.xz;float r=length(p);
 vec2 uv=proj.xy/proj.w;
 float gaze=clamp(1.-abs(normalize(cameraPosition-wp).y),0.,1.);
 vec2 fuzz=vec2(.002,.009)*(.25+gaze);
 vec3 mirrored=texture2D(tDiffuse,uv).rgb*.2;
 for(int i=0;i<8;i++){
 float a=.785398*float(i);mirrored+=texture2D(tDiffuse,uv+fuzz*vec2(cos(a),sin(a))).rgb*.1;
 }
 vec3 c=vec3(.116,.15,.192)*(.84+.17*n(p*23.)+.044*hash(p));
 c*=.47+.53*smoothstep(2.1,4.25,length(p+vec2(0.,1.)));
 c+=vec3(.18,.23,.26)*exp(-abs(r-7.85)*2.);
 float panel=abs(fract(atan(p.y,p.x)*1.909859+.5)-.5)*r;
 float join=min(abs(r-5.92),min(abs(r-7.53),panel));
 c*=.61+.39*smoothstep(.002,.009+fwidth(r)*.34,join);
 gl_FragColor=vec4(c*power+min(mirrored,vec3(2.))*(.094+.194*gaze*gaze),1.);
 }`,
    },
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.008;
  g.add(floor);
  // Swept sill and soffit with recessed luminous returns.
  function band(m: T.Material, points: number[][]) {
    const a = new T.LatheGeometry(
      points.map(([x, y]) => new T.Vector2(x, y)),
      192,
    );
    m.side = T.DoubleSide;
    return mesh(g, a, m);
  }
  function strip(m: T.Material, r: number, y: number, t = 0.016) {
    const o = mesh(g, new T.TorusGeometry(r, t, 8, 192), m, 0, y, 0);
    o.rotation.x = Math.PI / 2;
  }
  band(ceramic, [
    [7.65, 0.012],
    [7.72, 0.13],
    [7.99, 0.22],
    [8.29, 0.28],
    [8.53, 0.44],
    [8.64, 0.68],
    [8.91, 0.68],
  ]);
  band(graphite, [
    [8.58, 0.47],
    [8.59, 0.63],
    [8.8, 0.67],
  ]);
  strip(light, 7.84, 0.187, 0.024);
  strip(diffuser, 8.6, 0.653, 0.022);
  band(ceramic, [
    [8.79, 4.92],
    [8.56, 4.88],
    [8.31, 4.95],
    [7.95, 5.23],
    [7.29, 5.44],
    [6.28, 5.53],
    [5.78, 5.71],
  ]);
  band(graphite, [
    [5.8, 5.71],
    [5.63, 5.8],
    [4.92, 5.8],
    [4.8, 5.7],
  ]);
  band(diffuser, [
    [5.5, 5.78],
    [5.19, 5.78],
  ]);
  band(ceramic, [
    [4.85, 5.68],
    [4.52, 5.55],
    [3.47, 5.5],
    [3.12, 5.61],
    [2.87, 5.91],
  ]);
  strip(light, 4.84, 5.68, 0.036);
  strip(light, 8.44, 4.899, 0.052);
  strip(titanium, 3.09, 5.64, 0.064);
  strip(diffuser, 3.05, 5.68, 0.039);
  cyl(g, graphite, 0, 6.045, 0, 9, 9, 0.1);
  for (let i = 0; i < 8; i++) {
    const bay = group(g);
    bay.rotation.y = ((i + 0.5) * Math.PI) / 4;
    // Keep the lake-facing window continuous across the centre.
    const path = [
      new V(0, 0.24, -7.94),
      new V(0, 0.54, -8.45),
      new V(0, 1.27, -8.68),
      new V(0, 3.91, -8.68),
      new V(0, 4.82, -8.38),
      new V(0, 5.45, -7.78),
      new V(0, 6.03, -6.21),
    ];
    tube(bay, ceramic, path, 0.123);
    tube(
      bay,
      graphite,
      path.map((v) => v.clone().add(new V(0, -0.032, 0.102))),
      0.058,
    );
    for (const sign of [-1, 1]) {
      tube(
        bay,
        titanium,
        path.map((v, k) =>
          v
            .clone()
            .add(
              new V(
                sign * (0.113 + 0.26 * Math.pow(Math.abs(k - 3) / 3, 4)),
                0,
                0,
              ),
            ),
        ),
        0.035,
      );
    }
  }
  const panel = (
    p: Obj,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.095,
  ) => mesh(p, new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
  // Rear pressure door with a luminous reveal and a recessed split.
  panel(g, ceramic, 0, 2.79, 8.05, 4.86, 5.59, 0.81, 0.39);
  panel(g, graphite, 0, 1.96, 7.59, 3.61, 4.13, 0.21);
  for (const sign of [-1, 1]) {
    panel(g, titanium, sign * 0.815, 1.87, 7.48, 1.61, 3.71, 0.16);
    panel(g, light, sign * 1.69, 1.96, 7.41, 0.037, 3.51, 0.032);
  }

  for (const sign of [-1, 1]) {
    const data = readout(title, id, sign > 0 && !retreat);
    const bay = group(g, sign * 4.81, 0, -4.02);
    bay.rotation.y = -sign * 0.79;
    if (retreat || garden) {
      const pot = group(g, sign * 5.68, 0, -3.45);
      cyl(pot, graphite, 0, 0.112, 0, 0.85, 0.73, 0.21);
      cyl(pot, light, 0, 0.23, 0, 0.87, 0.846, 0.034);
      cyl(pot, ceramic, 0, 0.54, 0, 1.05, 0.852, 0.59);
      cyl(pot, glass, 0, 0.851, 0, 1.015, 1.015, 0.052);
      const tree = mount(pot, sign < 0 ? "Arbor0" : "Arbor1");
      tree.position.y = 0.86;
      tree.scale.setScalar(garden ? 3.74 : 2.84);
      tree.rotation.y = sign * 1.32;
      const key = new T.PointLight(0x8df7ee, 8, 4);
      key.position.set(0, 1.28, 0.83);
      pot.add(key);
      if (garden || sign < 0) continue;
      bay.position.set(3.26, 0, -2.67);
      bay.rotation.y = -0.51;
    }
    mount(bay, "Console", materials);
    const face = group(bay, 0, retreat ? 1.62 : 2.08, -0.22);
    face.rotation.x = -0.13;
    const w = retreat ? 1.87 : 3.12,
      h = w * 0.5625;
    panel(face, graphite, 0, 0, -0.076, w + 0.1, h + 0.1, 0.125, 0.058);
    panel(face, light, 0, -h / 2 - 0.047, 0, w * 0.63, 0.017, 0.018);
    mesh(face, new T.PlaneGeometry(w, h), data);
    const pad = mesh(
      bay,
      new T.PlaneGeometry(1.14, 0.543),
      data,
      0,
      1.151,
      0.072,
    );
    pad.rotation.x = -Math.PI / 2;
    for (let j = 0; j < 7; j++)
      panel(
        bay,
        j === 0 ? light : titanium,
        0.72 + j * 0.083,
        1.155,
        0.173,
        0.051,
        0.009,
        0.145,
      );
    if (!retreat) {
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 0.48;
        panel(bay, titanium, x, 2.78, -1.36, 0.44, 5.61, 0.35, 0.17);
        panel(
          bay,
          j === 1 ? light : graphite,
          x,
          3.93,
          -1.179,
          0.052,
          1.81,
          0.021,
        );
      }
    }
  }
  return {
    materials,
    light,
    panel,
    dispose: () => floor.getRenderTarget().dispose(),
    power: (value: number) => {
      (floor.material as T.ShaderMaterial).uniforms.power.value = value;
    },
  };
}
export function lake(g: Obj, id: number) {
  const pool = new T.PlaneGeometry(2 * halfWidth, circumference, 1, 16384);
  pool.rotateX(-Math.PI / 2);
  curve(pool);
  const waves = rippleMap();
  pool.addEventListener("dispose", () => waves.dispose());
  const rand = rng(237);
  mesh(
    g,
    pool,
    new T.ShaderMaterial({
      uniforms: {
        waves: { value: waves },
        t: time,
        night: { value: id === 7 },
      },
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;uniform float t;uniform bool night;uniform sampler2D waves;${noise}${waveShader}
 void main(){vec2 p=v.xz;vec2 slope=waveSlope(p,p,.122,.76);
 vec3 normal=normalize(vec3(.26*slope.x,1.,.21*slope.y));
 vec3 sight=normalize(cameraPosition-v);
 float reflection=pow(1.-clamp(dot(sight,normal),0.,1.),5.);
 float f=clamp(.51+slope.y+.29*slope.x,0.,1.);
 p+=slope*.23;
 vec3 col=mix(vec3(.005,.036,.07),vec3(.026,.084,.138),f);
 col+=vec3(.31,.59,.92)*pow(n(vec2(atan(p.x,p.y)*122.+f*.6,0.)),5.)*smoothstep(.45,.73,f);
 col+=reflection*vec3(.044,.084,.18)+vec3(.86,.64,.41)*pow(max(0.,dot(reflect(-sight,normal),normalize(vec3(-.49,.23,-.84)))),850.);
 float islands=smoothstep(42.,72.,length(p))*smoothstep(.35,.54,fb(p*.063));
 col=mix(col,vec3(.009,.021,.049)*(.63+fb(p)),islands);
 gl_FragColor=vec4(col*(night?.46:1.),1.);}`,
    }),
    0,
    -0.28,
    0,
  );
  // The shoreline is far enough away to leave the foreground water clear.
  const skyline = new T.ShaderMaterial({
    vertexShader: `varying vec3 p;varying float seed;varying vec3 nrm;
  void main(){vec4 pt=instanceMatrix*vec4(position,1.);
  p=pt.xyz;nrm=normal;seed=fract(dot(instanceMatrix[3].xz,vec2(.125,.723)));
  gl_Position=projectionMatrix*modelViewMatrix*pt;}`,
    fragmentShader: `varying vec3 p;varying float seed;varying vec3 nrm;${noise}
  void main(){
    vec2 pane=vec2((p.x+p.z*.63)*.36,p.y*.274);
    vec2 cell=floor(pane);vec2 f=fract(pane);
    float b=hash(cell+seed);
    vec3 c=mix(vec3(.006,.015,.042),vec3(.045,.087,.142),abs(nrm.x));
    c+=step(.49+seed*.28,b)*step(.14,f.x)*step(.21,f.y)*mix(vec3(.21,.61,.97),vec3(.98,.54,.18),hash(cell.yx))*(b-.3);
    c+=vec3(.29,.49,.82)*step(.944,fract(pane.y*.247));
    c+=vec3(.055,.095,.154)*smoothstep(150.,620.,length(p));
    gl_FragColor=vec4(c,1.);}`,
  });
  for (let j = 0; j < 4; j++) {
    const geo = parts("Mid" + j)[0].geometry;
    bendInstances(
      batch(g, geo, skyline, 94, (o, i) => {
        const a = i * 2.399 + j * 1.27,
          r = 241 + rand() * 382;
        const district = Math.pow(0.5 + 0.5 * Math.sin(6 * a + 0.27 * id), 4);
        const height = 6 + rand() * 25 + district * (16 + rand() ** 3 * 133);
        o.position.set(Math.cos(a) * r, height / 2 - 0.7, Math.sin(a) * r);
        o.scale.set(12 + rand() * 18, height, 12 + rand() * 22);
        o.rotation.y = a;
      }),
    );
  }
  bendInstances(
    batch(g, new T.SphereGeometry(1, 5, 4), glow(0xffc484), 1050, (o, i) => {
      const a = i * 2.399,
        r = 171 + rand() * 64;
      o.position.set(Math.cos(a) * r, 0.57 + rand() * 0.92, Math.sin(a) * r);
      o.scale.set(0.26 + rand() * 0.46, 0.21, 0.37);
    }),
  );
}
export function anatomy(avatar: Obj) {
  const hologram = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { t: time },
    vertexShader: `varying vec3 norm,dir;varying vec2 coord;void main(){vec4 v=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;dir=-v.xyz;coord=uv;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 norm,dir;varying vec2 coord;uniform float t;void main(){float edge=1.-abs(dot(normalize(norm),normalize(dir)));
 float lines=pow(max(0.,cos(gl_FragCoord.y*1.25-t*2.)),12.);
 float lattice=pow(abs(cos(coord.x*75.4)),23.);
 gl_FragColor=vec4(.17,.55,1.,.12+.8*edge*edge+.18*lines+.14*lattice);}`,
  });
  // Section centre, height, forward offset, side radius, front radius
  function form(rows: number[][]) {
    const geo = new T.PlaneGeometry(1, 1, 32, rows.length - 1),
      a = geo.attributes.position;
    rows.forEach(([x, y, z, w, h], i) => {
      for (let j = 0; j <= 32; j++) {
        const phi = (j * Math.PI) / 16;
        a.setXYZ(i * 33 + j, x + Math.sin(phi) * w, y, z + Math.cos(phi) * h);
      }
    });
    geo.computeVertexNormals();
    mesh(avatar, geo, hologram);
  }
  form([
    [0, 1.28, 0, 0.09, 0.08],
    [0, 1.36, 0, 0.27, 0.16],
    [0, 1.55, 0, 0.321, 0.207],
    [0, 1.74, 0, 0.25, 0.162],
    [0, 1.88, 0, 0.249, 0.171],
    [0, 2.14, 0.02, 0.324, 0.203],
    [0, 2.29, 0.024, 0.361, 0.207],
    [0, 2.41, 0, 0.37, 0.145],
    [0, 2.5, 0, 0.135, 0.117],
    [0, 2.7, 0.02, 0.105, 0.113],
  ]);
  form([
    [0, 2.63, 0.117, 0.04, 0.061],
    [0, 2.68, 0.069, 0.125, 0.145],
    [0, 2.82, 0.04, 0.163, 0.183],
    [0, 2.94, 0.021, 0.179, 0.208],
    [0, 3.06, 0, 0.163, 0.176],
    [0, 3.13, 0, 0.11, 0.113],
    [0, 3.16, 0, 0.001, 0.001],
  ]);
  ball(avatar, hologram, 0, 2.815, 0.217, 0.032, 0.056, 0.04);
  for (const s of [-1, 1]) {
    const side = (rows: number[][]) =>
      form(rows.map(([x, ...v]) => [x * s, ...v]));
    side([
      [0.182, -0.15, 0.044, 0.081, 0.09],
      [0.182, 0.03, 0, 0.062, 0.081],
      [0.177, 0.38, -0.042, 0.096, 0.109],
      [0.174, 0.608, 0.011, 0.084, 0.089],
      [0.171, 0.715, 0.036, 0.098, 0.117],
      [0.16, 1.13, 0, 0.142, 0.156],
      [0.161, 1.45, 0, 0.146, 0.167],
    ]);
    side([
      [0.18, -0.18, 0.1, 0.081, 0.209],
      [0.18, -0.104, 0.09, 0.09, 0.18],
      [0.18, -0.04, 0, 0.064, 0.082],
    ]);
    side([
      [0.633, 1.139, 0.16, 0.044, 0.075],
      [0.61, 1.327, 0.11, 0.047, 0.061],
      [0.544, 1.621, 0.025, 0.081, 0.097],
      [0.517, 1.791, 0, 0.071, 0.089],
      [0.45, 2.065, 0, 0.102, 0.119],
      [0.396, 2.303, 0, 0.12, 0.14],
      [0.345, 2.403, 0, 0.077, 0.074],
    ]);
    for (let j = 0; j < 4; j++)
      ball(
        avatar,
        hologram,
        0.65 * s,
        1.08 - 0.012 * Math.sin(j),
        0.113 + j * 0.032,
        0.019,
        0.089,
        0.018,
      );
    ball(avatar, hologram, 0.61 * s, 1.176, 0.238, 0.023, 0.082, 0.019);
  }
}
