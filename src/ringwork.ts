import { geography, planetShader, earthView, earthAxis } from "./planet";
import { bakes, mount, parts } from "./workshop";
import {
  T,
  time,
  V,
  group,
  mesh,
  batch,
  glow,
  box,
  cyl,
  tube,
  noise,
  rng,
} from "./kit";
import { weld } from "./assembly";
import { hull } from "./dimensions";
import { flare } from "./finish";
const tau = Math.PI * 2;

// Silver under cool reflected skylight with a grazing amber key from port.
function finish(color: number, plated: boolean, orbit: boolean) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      earthView,
      earthAxis,
      geography: { value: orbit ? geography() : null },
      t: time,
      base: { value: new T.Color(color) },
      plates: { value: plated },
      relief: { value: bakes.plating ?? null },
      detailed: { value: plated && !!bakes.plating },
    },
    vertexShader: `
 varying vec3 wp,wn;varying vec2 st;
 void main(){
 vec4 p=vec4(position,1.);
 vec3 N=normal;
 #ifdef USE_INSTANCING
 p=instanceMatrix*p;
 mat3 axes=mat3(instanceMatrix);
 N=axes*(N/max(vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])),vec3(1.e-16)));
 #endif
 wp=(modelMatrix*p).xyz;
 wn=normalize(transpose(mat3(viewMatrix))*normalMatrix*N);
 st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
    fragmentShader: `
 varying vec3 wp,wn;varying vec2 st;
 uniform vec3 base;uniform bool plates,detailed;uniform sampler2D relief;
 ${noise}
 ${orbit ? "uniform float t;uniform vec4 earthView;" + planetShader : ""}
 void main(){
 vec3 V=normalize(cameraPosition-wp),N=normalize(wn);
 if(dot(N,V)<0.)N=-N;
 vec3 bevel=vec3(.502,.502,.76);
 if(detailed){
   bevel=texture2D(relief,st*vec2(.68,.55)+vec2(.11,.28)).rgb;
   vec3 x=dFdx(wp),y=dFdy(wp);
   vec2 a=dFdx(st),b=dFdy(st);
   vec3 U=normalize(x*b.y-y*a.y+vec3(1e-9));
   vec3 W=normalize(y*a.x-x*b.x+vec3(1e-9));
   N=normalize(N+.96*sign(a.x*b.y-a.y*b.x)*(U*(bevel.r-.502)+W*(bevel.g-.502)));
 }
 vec3 L=normalize(vec3(-1.,.29,-.24));
 float light=max(0.,dot(N,L));
 vec3 reflected=reflect(-V,N);
 float spec=max(0.,dot(reflected,L));
 float fres=pow(1.-max(0.,dot(N,V)),3.);
 float roughness=plates?clamp(.21+.17*(1.-bevel.b)+.045*hash(floor(st)),.17,.43):.31;
 float env=smoothstep(-.55,.85,reflected.y);
 vec3 col=base*(mix(vec3(.18,.164,.17),vec3(.51,.52,.61),env)+vec3(1.,.46,.21)*light*.71);
 col+=vec3(1.,.43,.17)*(.68*pow(spec,7.)+(1.12/roughness)*pow(spec,6./(roughness*roughness))+.075*pow(light,3.));
 col+=vec3(.15,.19,.32)*pow(max(0.,reflected.y),6.)*.41;
 col+=fres*(.042+vec3(.97,.46,.24)*light*.88);
 ${
   orbit
     ? `
 // The same moving Earth and angular extent as the orbital sky.
 vec3 earth=earthLight(earthView.xyz-wp,earthView.w,reflected,true);
 vec3 coat=mix(vec3(.055),base,plates?.18:.61);
 col+=earth*vec3(.68,.57,.69)*mix(coat,vec3(1.),fres)*(1.-roughness);
 `
     : ""
 }
 if(plates){
 vec2 grid=st;
 vec2 f=fract(grid);vec2 edge=min(f,1.-f);
 vec2 aa=min(fwidth(grid),vec2(.16));
 float seam=min(smoothstep(.001,.013+aa.x*.5,edge.x),smoothstep(.002,.024+aa.y*.42,edge.y));
 float paint=hash(floor(grid));
 col*=(.75+paint*.29)*(.27+.96*bevel.b);
 col*=.27+.73*seam;
 float rim=1.-smoothstep(0.,.018+aa.x,abs(f.x-.024));
 col+=rim*.048;
 vec2 hatch=abs(f-vec2(.62,.54))-vec2(.22,.27);
 float sd=max(hatch.x,hatch.y);
 if(paint>.58)col*=.72+.28*smoothstep(0.,.025,abs(sd));
 if(paint>.945&&f.y<.38&&f.y>.16&&f.x>.22&&f.x<.74)col*=.22+.4*step(.59,fract(f.x*21.));
 if(edge.x<.057&&edge.y<.085)col*=.48;
 col*=.96+.06*n(grid*vec2(69.,124.));
 }
 gl_FragColor=vec4(col,1.);
 }`,
  });
}

// A revolved profile with independently controlled structural and cladding radii.
function band(
  parent: T.Group,
  mat: T.Material,
  profile: number[][],
  count = 512,
  repeats = 96,
  rows = 2,
) {
  const geo = new T.PlaneGeometry(1, 1, count, profile.length - 1);
  profile.forEach(([r, z], j) => {
    for (let i = 0; i <= count; i++) {
      const a = (i * tau) / count,
        k = j * (count + 1) + i;
      // Alternate raised shoulder armour with lowered equipment trays.
      const cell = ((i / count) * 24 + 0.5) % 1,
        inset = Math.max(0, 0.5 - Math.abs(cell - 0.5));
      const cut =
        r > 9.7 && r < 10.5 && Math.abs(z) > 1.217
          ? Math.max(0, 1 - inset * 4.5)
          : 0;
      const radius = r + cut * Math.max(0, (10.48 - r) * 0.58);
      geo.attributes.position.setXYZ(
        k,
        radius * Math.cos(a),
        radius * Math.sin(a),
        z,
      );
      geo.attributes.uv.setXY(
        k,
        (i * repeats) / count,
        (rows * j) / (profile.length - 1),
      );
    }
  });
  geo.computeVertexNormals();
  return mesh(parent, geo, mat);
}
export function skinWheel(rim: T.Group, hub: T.Group, orbit = false) {
  const metal = (color: number, plated = false) => finish(color, plated, orbit);
  const pearl = metal(0xebeef7, true),
    white = metal(0xf5f4ec),
    silver = metal(0x9aa4b4),
    steel = metal(0x525567, true),
    dark = metal(0x171c29),
    copper = metal(0xa46c43);
  const amber = glow(0xffac53),
    ember = glow(0xff6024),
    blue = glow(0x67c7ff);
  const bayLight = new T.ShaderMaterial({
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st; void main(){
 vec2 p=st*2.-1.;
 float ray=exp(-2.7*length(vec2(p.x*1.6,(p.y+.55)*.71)));
 float panel=step(.94,fract(st.x*13.));
 vec3 c=vec3(1.,.32,.056)*(.076+ray*1.81+panel*.046);
 c+=vec3(1.,.47,.16)*step(.53,fract(st.x*15.))*step(.79,st.y)*.46;
 gl_FragColor=vec4(c,1.);
 }`,
  });
  const rng1 = rng(317),
    frame = group(rim);
  const rail = (p: T.Group, r: number, z: number, w: number, m: T.Material) =>
    mesh(p, new T.TorusGeometry(r, w, 7, r > 5 ? 384 : 96), m, 0, 0, z);
  function windows(
    p: T.Group,
    r: number,
    z: number,
    n: number,
    height: number,
    depth: number,
  ) {
    batch(p, new T.BoxGeometry(), amber, n, (o, i) => {
      const a = (i * tau) / n;
      o.position.set(Math.cos(a) * r, Math.sin(a) * r, z);
      o.rotation.z = a + Math.PI / 2;
      o.scale.set(
        ((r * tau) / n) * (rng1() < 0.19 ? 0.02 : 0.37 + rng1() * 0.52),
        height,
        depth,
      );
    });
  }
  // Repeat the two counter-facing rows of radiused, shiplapped panels.
  const porcelain = metal(0xf5f3f1, true),
    platinum = metal(0x8291a1);
  // The collar shares the stationary terminal frame, independent of the rotor.
  for (const part of parts("Collar")) {
    const channel = part.name.split("_")[1];
    batch(
      rim.parent!,
      part.geometry,
      channel === "ceramic"
        ? porcelain
        : channel === "amber"
          ? amber
          : platinum,
      84,
      (o, i) => {
        o.rotation.z = (tau * i) / 84;
      },
    );
  }
  for (const row of ["Shoulder", "Crown"]) {
    // Omit the lower course across each bay, including its chamfered returns.
    const sectors = Array.from({ length: 192 }, (_, i) => i).filter(
      (i) =>
        row === "Crown" ||
        Math.abs(Math.sin(3 * ((tau * i) / 96 - 0.17))) > 0.37,
    );
    for (const part of parts(row)) {
      const channel = part.name.split("_")[1];
      batch(
        rim,
        part.geometry,
        channel === "ceramic"
          ? porcelain
          : channel === "amber"
            ? amber
            : platinum,
        sectors.length,
        (o, i) => {
          const sector = sectors[i];
          o.rotation.set(
            0,
            sector >= 96 ? Math.PI : 0,
            (tau * (sector % 96)) / 96,
            "ZXY",
          );
        },
      );
    }
  }
  // Segmented shoulder plates step back at work bays and expose dark channels.
  for (const s of [-1, 1]) {
    const side = (m: T.Material, pts: number[][], rows = 2) =>
      band(
        frame,
        m,
        pts.map(([r, z]) => [r, s * z]),
        576,
        108,
        rows,
      );
    side(dark, [
      [hull.ground, 1.242],
      [9.92, 1.237],
      [10.49, 1.01],
      [10.89, 0.65],
      [11.07, 0.32],
      [11.077, 0],
    ]);
    side(
      steel,
      [
        [8.83, 1.25],
        [8.98, 1.27],
        [9.06, 1.28],
        [9.21, 1.25],
      ],
      1,
    );
    side(
      silver,
      [
        [9.28, 1.251],
        [9.35, 1.304],
        [9.47, 1.288],
        [9.51, 1.244],
      ],
      1,
    );
    side(
      dark,
      [
        [9.84, 1.242],
        [9.91, 1.302],
        [10.08, 1.285],
        [10.29, 1.23],
        [10.45, 1.157],
        [10.62, 1.03],
        [10.72, 0.9],
        [10.77, 0.79],
      ],
      2,
    );
    side(
      steel,
      [
        [10.77, 0.794],
        [10.85, 0.684],
        [10.98, 0.46],
        [11.06, 0.267],
      ],
      1,
    );
    side(
      pearl,
      [
        [11.018, 0.45],
        [11.09, 0.304],
        [11.104, 0.19],
        [11.105, 0.115],
      ],
      1,
    );
    for (const [r, z, w, m] of [
      [8.815, 1.252, 0.041, silver],
      [9.045, 1.287, 0.018, copper],
      [9.236, 1.251, 0.02, silver],
      [9.56, 1.25, 0.023, steel],
      [9.83, 1.254, 0.033, dark],
      [10.78, 0.807, 0.024, silver],
      [10.945, 0.565, 0.038, dark],
      [11.08, 0.1, 0.035, silver],
    ] as const)
      rail(frame, r, s * z, w, m);
    for (const [r, z, n, w] of [
      [8.91, 1.277, 520, 0.013],
      [9.16, 1.28, 796, 0.022],
      [9.649, 1.25, 816, 0.027],
      [9.754, 1.25, 816, 0.022],
      [10.93, 0.645, 930, 0.025],
      [11.095, 0.044, 680, 0.023],
    ])
      windows(rim, r, s * z, n, w, 0.026);
    batch(rim, new T.BoxGeometry(0.073, 0.32, 0.082), dark, 144, (o, i) => {
      const a = (tau * i) / 144;
      o.position.set(9.673 * Math.cos(a), 9.673 * Math.sin(a), s * 1.258);
      o.rotation.z = a + Math.PI / 2;
    });
    batch(rim, new T.BoxGeometry(0.026, 0.66, 0.047), silver, 288, (o, i) => {
      const a = (tau * i) / 288;
      o.position.set(9.16 * Math.cos(a), 9.16 * Math.sin(a), s * 1.28);
      o.rotation.z = a + Math.PI / 2;
    });
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36;
      const g = group(frame);
      g.rotation.z = a;
      if (i % 3 === 1) {
        box(g, dark, 0, 9.68, s * 1.27, 0.84, 0.34, 0.14);
        for (let j = -3; j <= 3; j++)
          box(
            g,
            silver,
            j * 0.099,
            9.68,
            s * 1.366,
            0.032,
            0.28,
            0.044,
          ).rotation.z = -0.32;
      }
      if (i % 3 === 0) {
        const stripe = [
          new V(0, 9.95, s * 1.349),
          new V(0, 10.39, s * 1.237),
          new V(0, 10.68, s * 1.017),
          new V(0, 10.806, s * 0.749),
        ];
        tube(g, copper, stripe, 0.027);
      }
      const h = 0.08 + 0.29 * rng1();
      box(g, steel, 0, 10.65, s * (0.981 + h / 2), 0.024, 0.038, h);
      box(g, ember, 0, 10.65, s * (0.981 + h), 0.041, 0.041, 0.04);
      if (s < 0 && i % 2 === 0)
        flare(
          rim,
          -10.65 * Math.sin(a),
          10.65 * Math.cos(a),
          s * (0.981 + h),
          0xff4a11,
          0.29,
          1.12,
        );
    }
  }
  // Recessed docking mouths with successively smaller octagonal reveal frames.
  function bay(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    scale: number,
  ) {
    const p = group(parent, x, y, z);
    p.scale.setScalar(scale);
    mount(p, "Dock", {
      ceramic: white,
      pewter: silver,
      graphite: dark,
      copper,
      amber,
      ice: blue,
    });
    const shape = (w: number, h: number) => {
      const path = new T.Shape(),
        cut = Math.min(0.16, h * 0.66);
      path.moveTo(-w + cut, -h);
      for (const [x, y] of [
        [w - cut, -h],
        [w, -h + cut],
        [w, h - cut],
        [w - cut, h],
        [-w + cut, h],
        [-w, h - cut],
        [-w, -h + cut],
      ])
        path.lineTo(x, y);
      path.closePath();
      return path;
    };
    for (const [r, offset, mat] of [
      [1, 0, steel],
      [0.924, 0.067, white],
      [0.876, 0.055, dark],
      [0.79, 0.032, copper],
      [0.746, 0.004, dark],
    ] as const) {
      const path = shape(1.22 * r, 0.474 * r);
      path.holes.push(shape(1.22 * r - 0.094, 0.474 * r - 0.056));
      mesh(
        p,
        new T.ExtrudeGeometry(path, {
          depth: 0.106,
          bevelSegments: 1,
          bevelSize: 0.012,
          bevelThickness: 0.012,
        }),
        mat,
        0,
        0,
        offset,
      );
    }
    box(p, dark, 0, 0, 0.016, 2.24, 0.756, 0.026);
    mesh(p, new T.PlaneGeometry(1.77, 0.599), bayLight, 0, 0, 0.062);
    for (const a of [-1, 1]) {
      box(p, amber, a * 0.449, -0.211, 0.119, 0.614, 0.027, 0.041);
      box(p, copper, a * 0.592, -0.01, 0.088, 0.033, 0.452, 0.042).rotation.z =
        -a * 0.44;
    }
    for (const s of [-1, 1]) {
      box(p, copper, 0, s * 0.266, 0.068, 1.72, 0.049, 0.06);
      for (let k = -5; k <= 5; k++) {
        box(p, amber, k * 0.146, s * 0.229, 0.09, 0.085, 0.023, 0.023);
        box(p, silver, k * 0.146, s * 0.32, 0.108, 0.054, 0.105, 0.06);
      }
      box(p, ember, s * 0.766, 0, 0.07, 0.033, 0.332, 0.029);
    }
    for (let i = -2; i <= 2; i++)
      box(p, steel, i * 0.236, -0.145, 0.124, 0.19, 0.094, 0.105);
  }
  for (let i = 0; i < 6; i++) {
    const p = group(frame);
    p.rotation.z = (i * tau) / 6;
    const port = group(p);
    port.rotation.z = 0.17;
    // Transverse saddles tie all four roots to the armoured rim rails.
    for (const s of [-1, 1]) {
      const saddle = Array.from({ length: 29 }, (_, j) => {
        const t = j / 28,
          x = s * (0.13 + 1.23 * t);
        return new V(x, Math.sqrt(8.79 ** 2 - x * x) - 0.056, 0.16 + 1.095 * t);
      });
      tube(p, silver, saddle, 0.083);
      tube(
        p,
        amber,
        saddle.map((v) => new V(v.x, v.y - 0.079, v.z)),
        0.013,
      );
      tube(
        p,
        white,
        saddle.map((v) => new V(v.x, v.y, -v.z)),
        0.057,
      );
    }

    bay(port, 0, 9.69, 1.305, 1.12);
    const a = p.rotation.z + 0.17;
    flare(
      rim,
      -Math.sin(a) * 9.64,
      Math.cos(a) * 9.64,
      1.61,
      0xff8226,
      1.48,
      0.32,
    );
    const back = group(port);
    back.rotation.y = Math.PI;
    bay(back, 0, 9.69, 1.305, 1.12);
    // Curved truss flanges split around open slots at both ends.
    // The rotating root captures the outer rails and both forward forks.
    const joint = group(p, 0, 0, 0.046);
    joint.scale.z = 0.77;
    cyl(joint, dark, 0, 1.56, 0, 0.535, 0.56, 0.24);
    cyl(joint, silver, 0, 1.654, 0, 0.52, 0.545, 0.085);
    cyl(joint, copper, 0, 1.706, 0, 0.48, 0.49, 0.036);
    cyl(joint, white, 0, 1.818, 0, 0.354, 0.497, 0.198);
    cyl(joint, steel, 0, 1.956, 0, 0.322, 0.352, 0.083);
    cyl(joint, silver, 0, 2.007, 0, 0.305, 0.333, 0.03);
    for (let j = 0; j < 18; j++) {
      const key = group(joint);
      key.rotation.y = (tau * j) / 18;
      box(key, dark, 0, 1.61, 0.542, 0.068, 0.079, 0.027);
      box(key, j % 3 ? steel : amber, 0, 1.61, 0.558, 0.041, 0.024, 0.009);
      box(key, copper, 0, 1.95, 0.341, 0.027, 0.048, 0.016);
    }
    const spine = new T.PlaneGeometry(1, 1, 24, 84);
    const width = (t: number) =>
      0.098 + 0.265 * (1 - t) ** 10 + 0.526 * t ** 18;
    for (let k = 0; k <= 84; k++)
      for (let j = 0; j <= 24; j++) {
        const t = k / 84,
          a = (j * tau) / 24;
        spine.attributes.position.setXYZ(
          k * 25 + j,
          width(t) * Math.cos(a),
          1.45 + 7.37 * t,
          (0.102 + 0.18 * (1 - t) ** 8 + 0.16 * t ** 12) * Math.sin(a),
        );
        spine.attributes.uv.setXY(k * 25 + j, j / 6, t * 13);
      }
    spine.computeVertexNormals();
    mesh(p, spine, steel);
    for (const s of [-1, 1]) {
      const points = (factor: number, z: number) =>
        Array.from({ length: 45 }, (_, j) => {
          const t = j / 44;
          return new V(
            s * factor * (width(t) + 0.114 * (1 - t) ** 5 + 0.36 * t ** 9),
            1.46 + t * 7.34,
            z,
          );
        });
      tube(p, white, points(1, -0.028), 0.068);
      tube(p, pearl, points(0.74, 0.073), 0.045);
      tube(p, copper, points(0.59, 0.111), 0.012);
      tube(p, silver, points(0.88, 0.064), 0.041);
      tube(p, copper, points(0.7, 0.092), 0.014);
      tube(
        p,
        white,
        [
          new V(s * 0.106, 7.45, 0.02),
          new V(s * 0.22, 8.14, 0.11),
          new V(s * 0.5, 8.54, 0.48),
          new V(s * 1.02, 8.74, 0.94),
        ],
        0.045,
      );
      const fork = [
        new V(s * 0.093, 3.48, 0.064),
        new V(s * 0.146, 2.55, 0.156),
        new V(s * 0.272, 1.86, 0.302),
        new V(s * 0.322, 1.63, 0.264),
      ];
      tube(p, white, fork, 0.041);
      tube(
        p,
        amber,
        [
          new V(s * 0.156, 2.16, 0.174),
          new V(s * 0.208, 1.94, 0.212),
          new V(s * 0.25, 1.76, 0.26),
        ],
        0.012,
      );
      tube(
        p,
        amber,
        [
          new V(s * 0.149, 7.75, 0.142),
          new V(s * 0.286, 8.31, 0.32),
          new V(s * 0.601, 8.57, 0.604),
        ],
        0.014,
      );
      tube(
        p,
        silver,
        [
          new V(s * 0.093, 7.1, -0.02),
          new V(s * 0.19, 8.16, -0.19),
          new V(s * 0.54, 8.55, -0.63),
          new V(s * 0.97, 8.77, -0.95),
        ],
        0.053,
      );
      for (let j = 0; j < 6; j++)
        box(
          p,
          silver,
          s * (0.11 + j * 0.021),
          2.92 - j * 0.193,
          0.068,
          0.044,
          0.045,
          0.08,
        ).rotation.z = -s * 0.55;
    }
    for (let k = 0; k < 48; k++)
      box(
        p,
        amber,
        0,
        1.72 + k * 0.144,
        0.11 + 0.18 * (1 - k / 48) ** 8 + 0.16 * (k / 48) ** 12,
        0.019,
        k % 5 ? 0.078 : 0.028,
        0.018,
      );
  }
  weld(frame);
  const core = group(hub);
  function course(
    r: number,
    z: number,
    h: number,
    m: T.Material,
    shrink = 0.04,
  ) {
    band(
      core,
      m,
      [
        [r - shrink, z - h / 2],
        [r, z - h * 0.33],
        [r, z + h * 0.33],
        [r - shrink, z + h / 2],
      ],
      160,
      32,
      1,
    );
  }
  band(
    core,
    dark,
    [
      [1.05, -1.19],
      [1.1, -0.73],
      [1.38, -0.47],
      [1.428, 0.35],
      [1.46, 0.632],
      [1.07, 1.22],
    ],
    160,
    32,
    1,
  );
  band(
    core,
    pearl,
    [
      [1.53, 0.576],
      [1.531, 0.698],
      [1.432, 0.94],
      [1.322, 1.16],
      [1.21, 1.21],
    ],
    160,
    24,
    2,
  );
  band(
    core,
    silver,
    [
      [1.42, -0.39],
      [1.34, -0.565],
      [1.206, -0.627],
      [1.194, -0.73],
    ],
    160,
    24,
    1,
  );
  band(
    core,
    pearl,
    [
      [1.22, -1.102],
      [1.19, -1.228],
      [1.06, -1.31],
      [0.885, -1.388],
    ],
    160,
    26,
    1,
  );
  rail(core, 1.2, -1.153, 0.044, white);
  rail(core, 1.4, 0.949, 0.021, copper);
  rail(core, 1.23, 1.212, 0.025, dark);
  rail(core, 1.44, -0.344, 0.036, copper);
  course(1.46, -0.108, 0.87, pearl);
  course(1.61, 0.39, 0.5, steel);
  course(1.66, 0.25, 0.34, pearl);
  course(1.6, 0.57, 0.21, dark);

  course(1.17, 1.21, 0.13, steel);
  course(1.08, -0.89, 0.64, steel);
  course(1.124, -1.17, 0.16, white);
  course(0.92, -1.31, 0.22, pearl);
  for (const [z, r] of [
    [-1.18, 1.12],
    [-0.68, 1.145],
    [-0.41, 1.481],
    [0.047, 1.54],
    [0.413, 1.64],
    [0.668, 1.53],
    [1.203, 1.17],
  ])
    rail(core, r, z, 0.028, silver);
  for (const [z, r] of [
    [-0.59, 1.302],
    [0.056, 1.568],
    [0.5, 1.619],
    [0.61, 1.6],
    [1.113, 1.314],
  ])
    windows(hub, r, z, 168, 0.028, 0.027);
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40,
      p = group(core);
    p.rotation.z = a;
    box(p, dark, 0, 1.135, -0.907, 0.17, 0.035, 0.4);
    box(p, white, 0.092, 1.164, -0.893, 0.028, 0.043, 0.49).rotation.x = -0.12;
    if (i % 3 === 1) {
      box(p, steel, 0, 1.47, -0.16, 0.19, 0.068, 0.29);
      box(p, silver, 0, 1.518, -0.2, 0.16, 0.033, 0.06);
    }
    if (i % 2 === 0) {
      box(p, silver, 0, 1.41, 0.94, 0.044, 0.039, 0.478).rotation.x = 0.41;
      box(p, dark, 0, 1.651, 0.31, 0.034, 0.04, 0.242);
    }
    if (i % 3 === 0) box(p, amber, 0, 1.166, -0.805, 0.128, 0.014, 0.027);
    if (i % 2 === 0) {
      const h = i === 0 ? 1.18 : 0.19 + rng1() ** 3 * 0.74;
      box(p, steel, 0, 0.836, -1.39 - h * 0.23, 0.062, 0.061, 0.465 * h);
      box(p, silver, 0, 0.836, -1.39 - h * 0.5, 0.019, 0.019, h);
      box(p, ember, 0, 0.836, -1.39 - h, 0.038, 0.038, 0.04);
      box(p, silver, 0, 1.526, 0.656, 0.091, 0.144, 0.086);
    }
  }
  for (const [z, r] of [
    [1.256, 1.146],
    [-1.414, 0.889],
  ])
    cyl(core, steel, 0, 0, z, r, r, 0.056).rotation.x = Math.PI / 2;
  const port = group(core);
  port.rotation.set(-1.2, 0, -0.81, "ZXY");
  port.position.set(1.05, 1.002, 0.96);
  bay(port, 0, 0, 0, 0.52);
  flare(hub, 1.12, 1.101, 1.07, 0xff8323, 1.47, 0.71);
  for (let k = 0; k < 4; k++) {
    const a = -0.448 + (k * tau) / 4,
      x = 0.665 * Math.cos(a),
      y = 0.665 * Math.sin(a),
      jet = group(core, x, y, 1.33);
    courseJet(jet);
    flare(hub, x, y, 1.91, 0x2f9fff, 1.24, 1.28);
    const plume = mesh(
      hub,
      new T.CylinderGeometry(0.021, 0.124, 0.92, 20, 1, true),
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;void main(){gl_FragColor=vec4(.14,.51,1.,pow(1.-v.y,3.)*.44);}`,
      }),
      x,
      y,
      2.35,
    );
    plume.rotation.x = Math.PI / 2;
  }
  function courseJet(jet: T.Group) {
    mount(jet, "Relay", {
      ceramic: white,
      pewter: silver,
      graphite: dark,
      copper,
      amber,
      ice: blue,
    });
    for (const [r, z, h, m] of [
      [0.321, 0.2, 0.46, steel],
      [0.374, 0.392, 0.086, silver],
      [0.34, 0.48, 0.11, dark],
      [0.267, 0.532, 0.021, blue],
      [0.213, 0.549, 0.019, dark],
      [0.079, 0.56, 0.021, blue],
    ] as const)
      cyl(jet, m, 0, 0, z, r, r * 0.94, h).rotation.x = Math.PI / 2;
    for (let k = 0; k < 12; k++) {
      const p = group(jet);
      p.rotation.z = (k * tau) / 12;
      box(p, silver, 0, 0.312, 0.165, 0.073, 0.047, 0.275);
    }
  }
  weld(core);
}
