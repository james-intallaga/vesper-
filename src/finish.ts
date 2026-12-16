import { bakes, mount } from "./workshop";
import { hull, human } from "./dimensions";
import {
  T,
  Obj,
  mesh,
  group,
  time,
  glow,
  V,
  noise,
  lit,
  ball,
  tube,
} from "./kit";

// Radial falloff for landing lights and high-intensity engine exhaust.
export function flare(
  p: Obj,
  x: number,
  y: number,
  z: number,
  color: number,
  size: number,
  power = 0.7,
) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { tint: { value: new T.Color(color) }, power: { value: power } },
    vertexShader: `varying vec2 v;void main(){v=uv-.5;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*center;}`,
    fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float power;void main(){float r=length(v);gl_FragColor=vec4(tint,(1.-smoothstep(.34,.5,r))*power*(exp(-r*12.)+0.16*exp(-r*6.)+.35*exp(-abs(v.y)*155.-abs(v.x)*9.)));}`,
  });
  return mesh(p, new T.PlaneGeometry(size, size), mat, x, y, z);
}

// Diffuse skylight on ceramic and brushed aluminium stays cool at dusk.
// Preserve reflected highlights and leave the navigation lights untinted.
export const hullPalette = {
  ceramic: 0xf7fbff,
  silver: 0xc6d1db,
  steel: 0x8795a4,
  seam: 0x45576b,
};
export function alloy(color: number, metal = 0.5, roughness = 0.29) {
  const m = lit(color, metal, roughness);
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = neutralHull(shader.fragmentShader);
  };
  return m;
}
function neutralHull(source: string) {
  return source.replace(
    "#include <opaque_fragment>",
    `
    vec3 reflectedHull=max(outgoingLight-totalEmissiveRadiance,vec3(0.));
    float value=dot(reflectedHull,vec3(.2126,.7152,.0722));
    vec3 silver=mix(vec3(value)*vec3(.91,.99,1.08),reflectedHull,.24);
    outgoingLight = silver*.84 + diffuseColor.rgb*vec3(.17,.21,.26) + totalEmissiveRadiance;
    #include <opaque_fragment>`,
  );
}
// Fine ceramic plates, clamps, access panels and optical fibres in cylindrical UV space.
export function panels(light = false) {
  const m = lit(
    light ? hullPalette.ceramic : hullPalette.silver,
    light ? 0.24 : 0.54,
    light ? 0.34 : 0.24,
  );
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec2 panel;\n" +
      s.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\npanel=uv;",
      );
    s.fragmentShader =
      "varying vec2 panel;\n" +
      noise +
      "\n" +
      neutralHull(s.fragmentShader).replace(
        "#include <color_fragment>",
        `
 vec2 p=panel*vec2(144.,18.);
 vec2 cell=floor(p),edge=abs(fract(p)-.5);float randomPanel=hash(cell);
 vec2 line=smoothstep(vec2(.461,.43),vec2(.5),edge);
 diffuseColor.rgb*= (.82+.20*randomPanel)*(1.-.58*max(line.x,line.y));
 if(randomPanel>.91 || abs(panel.y-.5)<.042){
 diffuseColor.rgb*=.24+.46*n(p*23.);
 vec2 uv=p*vec2(7.,3.);
 float led=step(.68,hash(floor(uv)))*(1.-smoothstep(.2,.42,abs(fract(uv.x)-.5)))*(1.-smoothstep(.06,.25,abs(fract(uv.y)-.5)));
 totalEmissiveRadiance+=vec3(1.,.52,.19)*led*1.32;
 }
 diffuseColor.rgb+=.022*n(p*62.);`,
      );
  };
  return m;
}
export function livingBelt(p: Obj) {
  const inner = new T.CylinderGeometry(
    hull.ground,
    hull.ground,
    hull.breadth,
    512,
    1,
    true,
  );
  const fields = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec2 coords;void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coords;${noise}
 void main(){vec2 u=coords*vec2(10.,1.);
 float a=fb(u*vec2(4.,9.)),b=fb(u*74.);
 float channel=u.y-.46-.154*sin(u.x*6.283)-.069*sin(u.x*16.965)-.17*(fb(u*vec2(6.,5.))-.5); float river=abs(channel);
 vec3 c=mix(vec3(.06,.13,.12),vec3(.75,.65,.23),a*b*2.);
 c=mix(vec3(.31,.45,.57)+vec3(.44,.2,.06)*fb(u*vec2(7.,51.)),c,smoothstep(.018,.033,river));float town=smoothstep(.5,.64,a);
 c=mix(c,vec3(.085,.094,.108),town);
 float road=abs(u.y-.7-.1*sin(u.x*4.+a));
 c+=vec3(1.,.55,.19)*(exp(-road*260.)+.64*step(.78,n(u*330.))*town);
 c*=.92+.27*sin(u.x*.7);
 c+=vec3(.38,.255,.096)*smoothstep(.23,.86,a);
 // Cultivated strips and feeder roads resolve only on close flyovers.
 vec2 plots=u*vec2(246.,88.);
 float fine=1.-smoothstep(.21,1.75,length(fwidth(plots)));
 vec2 bounds=abs(fract(plots)-.5);
 float margin=max(bounds.x,bounds.y);
 float crop=hash(floor(plots));
 float furrow=sin((plots.x+plots.y*.13)*33.);
 c*=1.+fine*smoothstep(.04,.12,river)*(.24*(crop-.49)-.16*smoothstep(.45,.49,margin)+.031*furrow);
 c+=town*vec3(.41,.48,.52)*fine*step(.85,hash(floor(plots*4.)));
 float shade=abs(fract(coords.x*6.+.5)-.5);
 c*=.56+.44*smoothstep(.017,.03,shade);
 c+=vec3(.45,.19,.043)*pow(abs(coords.y-.5)*2.,3.);
 c+=vec3(.085,.09,.135);
 gl_FragColor=vec4(pow(c,vec3(1.65)),1.);}`,
  });
  const belt = mesh(p, inner, fields);
  belt.rotation.x = Math.PI / 2;
  mesh(
    belt,
    new T.CylinderGeometry(8.38, 8.38, 2.5, 384, 1, true),
    new T.MeshPhysicalMaterial({
      color: 0x62bdf2,
      metalness: 0.48,
      roughness: 0.16,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.115,
      depthWrite: false,
    }),
  );
  return belt;
}
// Each closed section shares its vertices all the way around. This keeps the
// reflection continuous across the top of the glass and over the shoulders.
type Section = [number, number, number, number, number, number?];
function shell(
  parent: Obj,
  mat: T.Material,
  rows: Section[],
  exponent = 0.9,
  span = 0,
) {
  const count = 64,
    steps = (rows.length - 1) * 10;
  const curves = Array.from(
    { length: 5 },
    (_, j) =>
      new T.SplineCurve(
        rows.map((row) => new T.Vector2(row[0], row[j + 1] ?? 0)),
      ),
  );
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const [width, height, rise, drop, offset] = curves.map((c) =>
      c.getPoint(i / steps),
    );
    for (let j = 0; j < count; j++) {
      const a = (j * Math.PI * 2) / count,
        x = Math.sin(a),
        y = Math.cos(a);
      const side =
        width.y * Math.sign(x) * Math.pow(Math.abs(x), exponent) + offset.y;
      const up = height.y + y * (y > 0 ? rise.y : drop.y);
      if (span) vertices.push(span * width.x, up, side);
      else vertices.push(side, up, width.x);
      if (i) {
        const A = (i - 1) * count + j,
          B = (i - 1) * count + ((j + 1) % count);
        if (span === 1) indices.push(A, B, A + count, B, B + count, A + count);
        else indices.push(A, A + count, B, B, A + count, B + count);
      }
    }
  }
  for (let j = 1; j < count - 1; j++) {
    const k = steps * count;
    if (span === 1) indices.push(0, j + 1, j, k, k + j, k + j + 1);
    else indices.push(0, j, j + 1, k, k + j + 1, k + j);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return mesh(parent, geo, mat);
}
// Brushed titanium in object coordinates so the grain stays attached as panels pivot.
export function airframe(color: number, metal: number, roughness: number) {
  const m = alloy(color, metal, roughness);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.relief = { value: bakes.plating ?? null };
    shader.uniforms.usePlate = { value: !!bakes.plating };
    shader.vertexShader =
      "varying vec3 skinPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n skinPoint=position;",
      );
    shader.fragmentShader =
      "uniform sampler2D relief;uniform bool usePlate;varying vec3 skinPoint;\n" +
      neutralHull(shader.fragmentShader)
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 vec2 surface=vec2(abs(skinPoint.x)+skinPoint.y*.38,skinPoint.z);
 vec2 coord=surface*vec2(1.85,.87);
 coord.y+=coord.x*.18;
 coord.x+=.21*floor(coord.y);
 vec2 edge=abs(fract(coord+.5)-.5);
 float seam=min(edge.x,edge.y);
 float pixel=max(length(fwidth(surface)),.0001);
 float line=1.-smoothstep(.002,.006+pixel*.52,seam);
 float rivet=1.-smoothstep(.004,.008+pixel*.28,length(vec2(edge.x-.028,abs(fract(coord.y*6.+.5)-.5)*.166)));
 float panel=fract(sin(dot(floor(coord),vec2(17.23,46.83)))*4129.41);
 float brush=fract(sin(dot(floor(surface*vec2(1400.,63.)),vec2(15.8,73.2)))*1697.63);
 float textureFade=1.-smoothstep(.018,.08,pixel);
 vec3 detailMap=usePlate?texture2D(relief,surface*vec2(.48,.39)+.127).rgb:vec3(.5,.5,.76);
 diffuseColor.rgb*=.38+.82*detailMap.b;
 diffuseColor.rgb*=.83+.19*panel+.12*(brush-.5)*textureFade;
 diffuseColor.rgb*=1.-(.65*line+.38*rivet)*textureFade;
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+.36*(.76-detailMap.b)+.087*(brush-.5)+.075*panel,.13,.88);`,
        );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `
    #include <normal_fragment_maps>
    vec3 across=dFdx(vViewPosition),along=dFdy(vViewPosition);
    vec2 a=dFdx(surface),b=dFdy(surface);
    vec3 U=normalize(across*b.y-along*a.y+vec3(.000000001));
    vec3 V=normalize(along*a.x-across*b.x+vec3(.000000001));
    normal=normalize(normal-sign(a.x*b.y-a.y*b.x)*.92*(U*(detailMap.r-.502)+V*(detailMap.g-.502)));`,
    );
  };
  return m;
}
// Blender-built orbital tender. The outboard foils slide aft into the drive shoulders.
function tender(p: Obj) {
  const g = group(p);
  const canopy = new T.MeshPhysicalMaterial({
    color: 0x071927,
    metalness: 0.56,
    roughness: 0.091,
    clearcoat: 1,
    clearcoatRoughness: 0.074,
  });
  const paints = {
    ceramic: airframe(0xc9c8bf, 0.49, 0.317),
    pewter: airframe(0x78838a, 0.74, 0.329),
    graphite: lit(0x21272d, 0.78, 0.39),
    rubber: lit(0x0e1016, 0.36, 0.49),
    copper: lit(0xcb6323, 0.51, 0.351),
    glass: canopy,
    amber: glow(0xff863c),
    white: glow(0xf7fdff),
    ice: glow(0x99e7ff),
  };
  const spine = mount(g, "Tender", paints);
  const foils = [mount(g, "FoilL", paints), mount(g, "FoilR", paints)];
  const lights: ReturnType<typeof flare>[] = [];
  for (const side of [-1, 1]) {
    lights.push(flare(g, side * 1.549, 0.863, 4.401, 0x62caff, 1.66, 1));
    lights.push(flare(g, side * 0.762, 0.003, 3.849, 0x9cecff, 1.14, 0.6));
    flare(g, side * 1.14, 0.02, -2.28, 0xf6faff, 0.58, 0.38);
  }
  const size = vehicleBounds(g);
  g.scale.set(
    5.86 / size.x,
    human.carHeight / size.y,
    human.carLength / size.z,
  );
  g.userData.hood = spine.children.find((c) => c.name.endsWith("_glass"));
  const streams = [-1, 1].map((side) => {
    const plume = new T.Mesh(
      new T.CylinderGeometry(0.025, 0.215, 1, 24, 1, true),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 vUV;void main(){float h=1.-vUV.y;float glow=h*h*(.8+.18*cos(vUV.y*33.));gl_FragColor=vec4(mix(vec3(.13,.49,1.),vec3(.75,1.,1.),pow(h,6.)),glow);}`,
      }),
    );
    plume.rotation.x = Math.PI / 2;
    plume.position.set(side * 1.549, 0.863, 4.401);
    g.add(plume);
    return plume;
  });
  let sweep = 0;
  g.userData.configure = (kmh: number, dt: number) => {
    sweep = T.MathUtils.damp(
      sweep,
      T.MathUtils.smoothstep(kmh, 900, 1800),
      3.4,
      dt,
    );
    g.userData.sweep = sweep;
    streams.forEach((o) => {
      o.visible = kmh > 5;
      o.scale.y = 0.28 + 4.6 * T.MathUtils.smoothstep(kmh, 0, 5200);
      o.position.z = 4.401 + o.scale.y / 2;
    });
    foils.forEach((foil, i) => {
      foil.position.z = 0.279 * sweep;
      foil.rotation.y = (i === 0 ? 1 : -1) * 0.072 * sweep;
      foil.rotation.z = (i === 0 ? -1 : 1) * 0.037 * sweep;
    });
    lights.forEach(
      (o, i) =>
        ((o.material as T.ShaderMaterial).uniforms.power.value =
          (i % 2 ? 0.27 : 0.34) + sweep * 1.33),
    );
  };
  g.userData.configure(0, 0);
  return g;
}
export function coupe(p: Obj, shuttle: boolean) {
  if (shuttle) return tender(p);
  const g = group(p);
  const pearl = new T.MeshPhysicalMaterial({
    color: 0xe4edf2,
    metalness: 0.45,
    roughness: 0.238,
    clearcoat: 0.64,
    clearcoatRoughness: 0.13,
  });
  const silver = lit(0x798d9a, 0.81, 0.235),
    inset = lit(0x0b111b, 0.62, 0.24);
  const glass = new T.MeshPhysicalMaterial({
    color: 0x071927,
    metalness: 0.66,
    roughness: 0.083,
    clearcoat: 1,
    clearcoatRoughness: 0.056,
    envMapIntensity: 1.08,
  });
  const ice = glow(0x85eeff);
  const engines: T.Mesh[] = [];
  const actuators: ((amount: number) => void)[] = [];
  // Continuous pearl shell over a recessed dark keel.
  shell(
    g,
    inset,
    [
      [-5.05, 0.032, 0.01, 0.03, 0.035],
      [-4.3, 0.61, 0.03, 0.1, 0.21],
      [-2.65, 1.06, 0.026, 0.16, 0.45],
      [-0.4, 1.44, -0.02, 0.22, 0.66],
      [1.52, 1.65, 0.01, 0.34, 0.56],
      [3.16, 1.46, 0.094, 0.25, 0.32],
      [3.88, 0.69, 0.16, 0.115, 0.13],
      [3.96, 0.08, 0.16, 0.016, 0.022],
    ],
    0.72,
  );
  shell(
    g,
    pearl,
    [
      [-5.56, 0.008, 0.074, 0.008, 0.009],
      [-5.34, 0.306, 0.082, 0.073, 0.052],
      [-4.45, 0.695, 0.099, 0.164, 0.092],
      [-3.11, 1.021, 0.122, 0.285, 0.126],
      [-1.2, 1.355, 0.157, 0.45, 0.164],
      [0.54, 1.797, 0.19, 0.523, 0.186],
      [2.21, 1.923, 0.236, 0.492, 0.197],
      [3.37, 1.594, 0.244, 0.297, 0.132],
      [3.841, 0.831, 0.244, 0.107, 0.071],
      [3.919, 0.038, 0.244, 0.01, 0.01],
    ],
    0.79,
  );
  // One flush piece of tinted glass, from the nose to the aft deck.
  const hood = shell(
    g,
    glass,
    [
      [-4.49, 0.01, 0.195, 0.014, 0.012],
      [-4.12, 0.357, 0.226, 0.136, 0.056],
      [-3.28, 0.695, 0.293, 0.423, 0.113],
      [-2.12, 0.973, 0.378, 0.79, 0.156],
      [-0.88, 1.074, 0.464, 0.989, 0.206],
      [0.26, 1.048, 0.534, 0.951, 0.239],
      [1.32, 0.896, 0.56, 0.711, 0.235],
      [2.29, 0.593, 0.548, 0.357, 0.172],
      [2.99, 0.251, 0.535, 0.086, 0.073],
      [3.22, 0.012, 0.492, 0.011, 0.012],
    ],
    0.97,
  );
  hood.name = "Monolithic canopy";
  for (const s of [-1, 1]) {
    const line = (m: T.Material, r: number, pts: number[][]) =>
      tube(
        g,
        m,
        pts.map(([x, y, z]) => new V(x * s, y, z)),
        r,
      );
    // The chine runs back from the tip and rolls up around the drives.
    const pod = group(g, s * 1.38, 0.015, 0);
    shell(
      pod,
      pearl,
      [
        [-3.61, 0.017, 0.154, 0.014, 0.01, -s * 0.63],
        [-2.68, 0.153, 0.228, 0.094, 0.05, -s * 0.467],
        [-1.17, 0.267, 0.278, 0.197, 0.098, -s * 0.265],
        [0.42, 0.402, 0.321, 0.291, 0.214, -s * 0.078],
        [2.07, 0.551, 0.344, 0.402, 0.358, s * 0.004],
        [3.38, 0.567, 0.287, 0.36, 0.36, s * 0.038],
        [4.034, 0.515, 0.19, 0.246, 0.271, s * 0.014],
        [4.244, 0.438, 0.154, 0.18, 0.218],
      ],
      0.78,
    );
    line(ice, 0.014, [
      [0.238, 0.089, -5.38],
      [0.536, 0.104, -4.91],
      [0.774, 0.129, -4.15],
      [0.954, 0.143, -3.42],
    ]);
    line(silver, 0.019, [
      [0.995, 0.158, -3.21],
      [1.285, 0.236, -1.68],
      [1.582, 0.299, -0.39],
      [1.892, 0.341, 0.64],
      [1.968, 0.337, 1.92],
    ]);
    // A curved, variable-span foil retracts under the shoulder at speed.
    const wing = group(g, s * 1.41, 0.168, 0.11);
    shell(
      wing,
      pearl,
      [
        [-0.41, 2.147, 0.012, 0.16, 0.111, 1.198],
        [0.01, 2.235, 0.019, 0.176, 0.124, 1.322],
        [0.38, 1.784, 0.086, 0.164, 0.119, 1.602],
        [0.95, 1.074, 0.16, 0.117, 0.088, 2.038],
        [1.393, 0.636, 0.23, 0.079, 0.054, 2.522],
        [1.639, 0.362, 0.359, 0.051, 0.039, 2.968],
        [1.764, 0.144, 0.55, 0.033, 0.021, 3.334],
        [1.822, 0.006, 0.679, 0.005, 0.004, 3.549],
      ],
      0.93,
      s,
    );
    shell(
      wing,
      inset,
      [
        [0.28, 0.077, 0.084, 0.043, 0.08, 3.399],
        [0.62, 0.067, 0.111, 0.031, 0.044, 3.212],
        [0.99, 0.06, 0.163, 0.019, 0.034, 3.102],
        [1.39, 0.033, 0.226, 0.014, 0.024, 3.158],
        [1.61, 0.004, 0.34, 0.004, 0.004, 3.278],
      ],
      1,
      s,
    );
    const nav = s < 0 ? 0xff694a : 0x68ffec;
    tube(
      wing,
      glow(nav),
      [
        new V(s * 1.629, 0.35, 3.297),
        new V(s * 1.735, 0.496, 3.435),
        new V(s * 1.813, 0.66, 3.543),
      ],
      0.012,
    );
    flare(wing, s * 1.797, 0.629, 3.526, nav, 0.33, 0.24);
    const throat = group(pod, 0, 0.14, 4.01);
    // Layered oval exhaust apertures share a single flowing outer lip.
    shell(
      throat,
      silver,
      [
        [-0.12, 0.474, 0.038, 0.229, 0.24],
        [0.084, 0.506, 0.014, 0.226, 0.24],
        [0.274, 0.459, 0, 0.192, 0.193],
        [0.298, 0.438, 0, 0.175, 0.175],
      ],
      0.74,
    );
    shell(
      throat,
      inset,
      [
        [0.27, 0.443, 0, 0.177, 0.177],
        [0.329, 0.433, 0, 0.166, 0.166],
        [0.34, 0.419, 0, 0.154, 0.154],
      ],
      0.74,
    );
    shell(
      throat,
      ice,
      [
        [0.341, 0.363, 0, 0.092, 0.092],
        [0.351, 0.361, 0, 0.091, 0.091],
      ],
      0.77,
    );
    shell(
      throat,
      inset,
      [
        [0.352, 0.316, 0, 0.061, 0.061],
        [0.36, 0.305, 0, 0.052, 0.052],
      ],
      0.77,
    );
    // Axial falloff fades the ion wake before it reaches the chase camera.
    const plasma = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { power: { value: 0 }, t: time },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform float power,t;void main(){
      float u=st.y;
      float knots=pow(.5+.5*cos(31.*sqrt(u+.03)-.5*sin(t*8.)),4.);
      float pulse=.87+.13*sin(u*88.-t*39.);
      vec3 col=mix(vec3(.052,.36,1.),vec3(.69,.966,1.),exp(-u*12.));
      gl_FragColor=vec4(col,power*pulse*(.47+.21*knots)*pow(1.-u,2.4));}`,
    });
    const jet = mesh(
      pod,
      new T.CylinderGeometry(0.025, 0.32, 1, 32, 1, true),
      plasma,
      0,
      0.14,
      4.45,
    );
    jet.rotation.x = Math.PI / 2;
    jet.scale.z = 0.54;
    actuators.push((amount) => {
      jet.visible = amount > 0.001;
      plasma.uniforms.power.value = amount;
      jet.scale.y = amount * 4.65;
      jet.position.z = 4.37 + jet.scale.y * 0.5;
    });
    engines.push(flare(throat, 0, 0, 0.39, 0x52cfff, 1.37, 0.39));
    actuators.push((amount) => {
      wing.rotation.y = -s * 0.304 * amount;
      wing.scale.x = 1 - 0.216 * amount;
      wing.scale.y = 1 - 0.45 * amount;
      throat.scale.y = 1 - 0.16 * amount;
    });
    for (const z of [-1.72, 2.21]) {
      const x = s * (z < 0 ? 0.73 : 1.19);
      ball(g, inset, x, -0.361, z, 0.349, 0.149, 0.604);
      ball(g, ice, x, -0.462, z, 0.194, 0.059, 0.378);
      engines.push(flare(g, x, -0.51, z, 0x4ecbff, 1.82, 0.83));
    }
    line(ice, 0.014, [
      [0, 0.186, 3.957],
      [0.426, 0.195, 3.934],
      [0.758, 0.199, 3.87],
      [1.114, 0.188, 3.749],
    ]);
  }
  const size = vehicleBounds(g);
  g.scale.set(
    (shuttle ? 5.86 : human.carWidth) / size.x,
    human.carHeight / size.y,
    human.carLength / size.z,
  );
  g.userData.hood = hood;
  let sweep = 0;
  g.userData.configure = (kmh: number, dt: number) => {
    const target = T.MathUtils.smoothstep(kmh, 900, 1800);
    sweep = T.MathUtils.damp(sweep, target, 3.4, dt);
    g.userData.sweep = sweep;
    for (const move of actuators) move(sweep);
    engines.forEach((lamp, i) => {
      (lamp.material as T.ShaderMaterial).uniforms.power.value =
        i % 3 === 0 ? 0.43 + 1.05 * sweep : 0.44 * (1 - sweep);
    });
  };
  g.userData.configure(0, 0);
  return g;
}

export function vehicleBounds(model: T.Group) {
  model.updateWorldMatrix(true, true);
  const bounds = new T.Box3();
  model.traverse((part) => {
    if (part instanceof T.Mesh && !part.material.isShaderMaterial)
      bounds.expandByObject(part, true);
  });
  return bounds.getSize(new V());
}
