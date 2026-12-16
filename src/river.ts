import { tributary, streams, lipGL } from "./valley";
import { breeze, thin } from "./wind";
import { swellShader } from "./swell";
import { coastDistance, lakeEdge } from "./harbour";
import { T, V, mesh, batch, lit, rng, group, time } from "./kit";
import { curve, bendInstances } from "./habitat";
const { sin, cos, abs } = Math;
export const course = (z: number) =>
  T.MathUtils.lerp(
    -6.4 +
      3.6 * sin(0.155 * z + 0.17) +
      1.25 * sin(0.33 * z - 0.85) +
      0.31 * cos(0.79 * z),
    19 * sin(z * 0.036458) + 9 * cos(z * 0.093347) + 8 * sin(z * 0.016043),
    T.MathUtils.smoothstep(abs(z), 31, 125),
  );
function width(z: number, s: number) {
  return (
    2.56 +
    0.59 * sin(z * 0.19 + 0.6) +
    0.31 * cos(0.47 * z + s) +
    0.17 * sin(z * 1.24 + s * 2) +
    0.067 * sin(3.71 * z + s) +
    0.033 * sin(8.1 * z)
  );
}
export function shore(x: number, z: number) {
  const a = x - course(z);
  return abs(a) - width(z, Math.sign(a));
}
export const fairway = (z: number) =>
  198 + 74 * sin(z * 0.0031) + 23 * sin(z * 0.0062);
export const beam = (z: number, s: number) =>
  180 +
  22 * sin(z * 0.0048) +
  8 * sin(z * 0.011 + s) +
  1.8 * sin(z * 0.039 + s);
export const channelEdge = (x: number, z: number) => {
  const d = Math.abs(x - fairway(z)) - beam(z, Math.sign(x - fairway(z)));
  return z >= -450
    ? Math.min(d, tributary(x, z))
    : T.MathUtils.lerp(
        d,
        coastDistance(x, z),
        T.MathUtils.smoothstep(-z, 450, 570),
      );
};
export const channel = `
 float z=q.y;
 float course=mix(-6.4+3.6*sin(.155*z+.17)+1.25*sin(.33*z-.85)+.31*cos(.79*z),
 19.*sin(z*.036458)+9.*cos(z*.093347)+8.*sin(z*.016043),smoothstep(31.,125.,abs(z)));
`;
export const surface = `
 float s=sign(q.x-course);
 float bank=2.56+.59*sin(z*.19+.6)+.31*cos(.47*z+s)+.17*sin(z*1.24+s*2.)+.067*sin(3.71*z+s)+.033*sin(8.1*z);
 if(broad)bank=180.+22.*sin(z*.0048)+8.*sin(z*.011+s)+1.8*sin(z*.039+s);
 float edge=r-bank;
 ${lakeEdge}
 ${streams}
 vec3 sediment=vec3(.23,.189,.145);
 float wash=0.;
 if(broad&&abs(edge)<8.){
   float apron=1.-smoothstep(1.,5.,abs(edge));
   float wave=swell(q,t).z;
   wash=apron*(wave*2.1+.09*sin(t*2.6+.44*q.x-.62*q.y));
   edge-=wash;
   float rock=smoothstep(.39,.98,n(q*.34)+.4*n(q*1.6)+.18*sin(q.y*.154));
   vec2 sandUV=q*.26,gravelUV=q*.52;
   vec3 bumps=mix(texture2D(sandN,sandUV).xyz,texture2D(shingleN,gravelUV).xyz,rock)*2.-1.;
   vec3 base=mix(texture2D(sand,sandUV).rgb,texture2D(shingle,gravelUV).rgb,rock);
   sediment=sqrt(max(base,vec3(0.)))*(.94+.14*dot(bumps,vec3(.4,.72,.2)));
 }
 float f=n(q*vec2(.26,.57));
 vec2 plot=abs(q-vec2(-37.32,-5.95))-vec2(6.34,13.54);
 float furrow=cos((q.x+31.5)*8.055+.18*n(q*4.));
 float planting=1.-smoothstep(-.21,.25,max(plot.x,plot.y)+.38*(f-.5));
 grass=mix(grass,vec3(.29,.207,.103)*(.62+.57*n(q*31.)-.15*furrow),planting);
 float fetch=fb(q*vec2(.003,.013)+t*.016);
 vec3 distantWater=mix(vec3(.083,.21,.295),vec3(.24,.414,.49),fetch);
 distantWater+=vec3(.06,.115,.088)*(1.-smoothstep(1.,43.,abs(edge)));vec3 water=distantWater;
 vec4 clip=projection*vec4(v,1.);
 vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
 if(edge<.18 && d<1600.){
   float depth=smoothstep(-.045,1.88,-edge+.27*(f-.5));
   vec2 flow=vec2(q.x-course,z);
   float speed=.094+.39*depth+.052*(f-.5);
   vec2 slope=waveSlope(q,flow,speed,depth);
   vec2 wu=(q-wakeArea.xy)/wakeArea.z;
   vec3 wake=texture2D(disturbance,wu).rgb;
   float influence=1.-smoothstep(.36,.49,max(abs(wu.x-.5),abs(wu.y-.5)));
   vec2 force=(wake.xy-128./255.)*influence;
   float gust=smoothstep(.52,.88,n(q*.054+vec2(-.33,.089)*t));
   slope=slope*(1.+1.38*gust)+force*2.5;
   float ripple=.5+slope.x;
   float crosswave=.5+slope.y;
   vec2 swellNormal=vec2(0.);
   if(broad){
     swellNormal=swell(q,t).xy*depth;
     vec2 chop=texture2D(waves,q*.024+vec2(.021,-.017)*t).rg-.5;
     slope+=chop*(.37+.64*gust)+swellNormal*3.34;
   }
   vec2 path=vec2(0.);
   vec2 st=(q-trackOrigin)/256.;
   if(broad && max(abs(st.x-.5),abs(st.y-.5))<.5){
     float a=max(abs(st.x-.5),abs(st.y-.5));
     vec2 swirls=vec2(n(q*.24+t*.15),n(q*.69-t*.16))-.5;
     path=texture2D(trackMap,st+(swirls*1.65+slope*.68)/256.).rg*(1.-smoothstep(.39,.49,a));
     slope+=path.x*(.2+.85*swirls);
   }
   vec2 local=(q-flowOrigin)/46.08;
   vec4 fluid=vec4(0.);
   float nearWeight=0.;
   if(flowEnabled && all(lessThan(abs(local-.5),vec2(.5)))){
     nearWeight=1.-smoothstep(.32,.46,max(abs(local.x-.5),abs(local.y-.5)));
     fluid=texture2D(flowMap,local);
     vec2 px=vec2(1./384.,0.);
     vec2 grad=vec2(texture2D(flowMap,local+px).a-texture2D(flowMap,local-px).a,
                    texture2D(flowMap,local+px.yx).a-texture2D(flowMap,local-px.yx).a)/.24;
     slope-=grad*vec2(3.45,5.15);
     slope+=fluid.b*(texture2D(waves,q*.19-fluid.xy*.018).rg-.5)*1.7;
   }
   vec3 normal=normalize(vec3(.29*slope.x,1.,.194*slope.y));
   vec3 eye=normalize(cameraPosition-v);
   float fresnel=.08+.92*pow(1.-clamp(dot(eye,normal),0.,1.),4.);

   uv+=slope*vec2(.042,.124)*(.22+.78*depth);
   float rim=smoothstep(0.,.095,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
   vec3 reflected=pow(max(texture2D(mirror,clamp(uv,.002,.998)).rgb,vec3(0.)),vec3(.4545));
   float valid=(1.-smoothstep(110.,179.,altitude))*rim*(1.-smoothstep(218.,950.,d));
   vec3 horizon=mix(vec3(.075,.157,.242),vec3(.44,.515,.609),fresnel);
   reflected=mix(horizon,reflected,valid);
   float gravel=.65*n(q*32.+slope*1.2)+.35*n(q*69.+slope*2.);
 float refractLight=pow(max(0.,1.-abs(2.*crosswave-1.+.43*(ripple-.5))),8.);
 gravel+=.55*refractLight;
   vec3 bed=mix(vec3(.24,.195,.13),vec3(.69,.57,.38),.46*f+.54*gravel);
   if(broad)bed=sediment*(.61+.44*gravel);
   water=mix(bed,vec3(.022,.176,.202)+vec3(.022,.074,.072)*fetch+.044*ripple,depth);
   water=mix(water,reflected,.23+.73*fresnel);
   float glint=max(0.,dot(reflect(-eye,normal),sunAxis));
   water+=sunPower*vec3(1.,.79,.50)*(pow(glint,1130.)*2.8+.32*pow(glint,105.));
   float froth=n(q*3.4+t*.48)+.46*n(q*12.-t*.8);
   float crest=gust*smoothstep(.38,.65,length(slope))*smoothstep(.68,.98,froth);
   float rough=wake.b*influence*(.67+.48*n(q*8.+slope*.36+t*.14));
   float bubbles=smoothstep(.12,.83,(rough+length(force)*.72)*(.14+froth*.83)+crest);
   float lace=n(q*17.+slope+t*.3);
   path.x*=1.-.94*(1.-smoothstep(4.5,13.,distance(q,launchWash.xy)))*nearWeight;
   path.y*=1.-.79*nearWeight;
   float aerated=rough*.58+.3*length(force)+path.y*.72+path.x*.44;
   bubbles=max(bubbles,smoothstep(.19,.98,(path.x+.64*path.y)*(.18+froth+.18*lace)));
   water=mix(water,vec3(.16,.54,.55),smoothstep(.018,.61,aerated)*.78);
   water=mix(water,vec3(.91,.965,1.),bubbles*(.55+.39*lace));
   if(broad)water=mix(water,vec3(.88,.94,.94),exp(-abs(edge+.14+.1*ripple)*6.)*clamp(.34+wash+.45*froth,0.,.94));
   if(broad && abs(z-1326.)<863. && q.x< -706.){
     float along=z/3.-680.;
     float lip=${lipGL("along")};
     vec2 fan=vec2(q.x/3.+370.-lip-29.,along);
     water=mix(water,vec3(.012,.35,.29)+reflected*.35,.57*depth);
     float boil=fb(fan*.31-vec2(t*.61,t*.09)+slope);
     float impact=abs(fan.x)+6.*(boil-.5)+1.5*froth;
     water=mix(water,vec3(.08,.46,.49),.7*(1.-smoothstep(7.,41.,impact)));
     float foam=(1.-smoothstep(4.,34.,impact))*smoothstep(.22,.88,boil+.35*froth);
     foam+=exp(-impact*.059)*.27*sin(impact*2.-5.*t+3.*froth);
     water=mix(water,vec3(.79,.97,1.),clamp(foam,0.,1.));
   }
   // Separate rolling shoulders at the chines from two straight prop washes.
   // The short near field fades into the stationary trail during turns.
   if(fluid.b>.002){
     vec2 adv=q-.105*fluid.xy;
     float eddy=fb(adv*2.9+vec2(.52,-.38)*t+slope*.46);
     float film=fluid.b*(.28+1.34*eddy+.4*lace);
     float fleck=smoothstep(.28,.91,film+.23*abs(fluid.a));
     water=mix(water,vec3(.14,.46,.49),smoothstep(.015,.54,film)*.76);
     water=mix(water,vec3(.91,.97,1.)*(.73+.27*lace),fleck);
   }
   if(!flowEnabled && launchWash.w>.2 && distance(launchWash.xy,q)<30.){
     vec2 offset=q-launchWash.xy, axis=vec2(sin(launchWash.z),cos(launchWash.z));
     float aft=dot(offset,axis),across=abs(dot(offset,vec2(axis.y,-axis.x)));
     float run=launchWash.w, fast=clamp(run/83.333,0.,1.);
     float drive=smoothstep(.4,17.,run)*.71+.29*fast;
     float planing=smoothstep(7.,28.,run);
     float back=aft+2.55-planing*(3.56+1.12*fast);
     float tumble=fb(q*1.35-axis*t*2.9)-.5;
     float spray=across+(.74+.079*max(0.,back))*tumble+.45*(froth-.7);
     float span=max(0.,back);
     float fan=1.25+(.23+.15*fast)*span+.35*sin(span*1.4-t*3.9)*smoothstep(0.,4.,span);
     float spread=.12+(.54+fast*.54)*sqrt(span);
     float side=1.-smoothstep(.22,1.,abs(spray-fan)/spread);
     side*=smoothstep(-.86,.68,back+.66*tumble)*(1.-smoothstep(5.,16.+7.*fast,back));
     float behind=aft-4.38;
     float exhaust=abs(across+.32*tumble+.13*(froth-.7)-.91-.025*behind);
     float jets=(1.-smoothstep(.18,.53+.03*max(0.,behind),exhaust))
       *smoothstep(-.43,.52,behind)*(1.-smoothstep(6.,21.,behind));
     float channel=smoothstep(.32,.74,exhaust)*(1.-smoothstep(.9,1.37,exhaust));
     float foam=max(side,jets)*drive;
     water*=1.-channel*.37*drive*smoothstep(.1,3.,behind)*(1.-smoothstep(7.,19.,behind));
     water=mix(water,vec3(.32,.78,.82),smoothstep(.01,.54,foam)*.74);
     water=mix(water,vec3(.82,.89,.93),smoothstep(.035,.86,foam*(.43+.68*froth+.88*tumble))*(.62+.28*lace+.1*froth));
     water=mix(water,vec3(.96,.99,1.),smoothstep(.09,.78,jets*drive)*(.59+.19*lace));
   }
   water+=.16*exp(-abs(edge+.115+.06*ripple)*38.)*crosswave;
   water=mix(water,distantWater,smoothstep(720.,1590.,d));
 }
 float shoreMix=smoothstep(-.045,.035,edge+.046*(n(q*9.)-.5));
 vec3 c=mix(water,mix(vec3(.235,.18,.11)+.13*n(q*23.),grass,smoothstep(.05,.58,edge)),shoreMix);
 if(broad&&edge<7.){
   vec3 damp=sediment*mix(.53,1.06,smoothstep(.04,1.24,edge+wash+.17*n(q*4.)));
   c=mix(c,mix(water,damp,shoreMix),1.-smoothstep(1.5,4.4,edge+n(q*.67)));
 }
`;
export function riverside(parent: T.Object3D, broad = false) {
  const center = broad ? fairway : course,
    half = broad ? beam : width;
  const root = group(parent),
    rand = rng(4985);
  for (const side of [-1, 1]) {
    const g = new T.PlaneGeometry(1, 1, 7, 1050);
    const col = [],
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = side > 0 ? i % 8 : 7 - (i % 8),
        z = -87 + Math.floor(i / 8) * 0.12;
      const x =
        center(z) +
        side *
          (half(z, side) +
            [-0.074, 0.016, 0.103, 0.235, 0.38, 0.64, 1, 1.35][k]);
      const amp =
        (0.155 +
          0.062 * sin(z * 1.07 + side) +
          0.032 * cos(3.4 * z) +
          rand() * 0.048) *
        T.MathUtils.smoothstep(Math.min(39 - z, z + 87), 0, 5);
      const y = [
        -0.016,
        0.009,
        0.28 * amp,
        0.68 * amp,
        amp,
        amp * 0.8,
        amp * 0.31,
        -0.014,
      ][k];
      p.setXYZ(i, x, y, z);
      const c = new T.Color(
        [
          0x463324, 0x654631, 0x846546, 0xa5875b, 0x788239, 0x92a343, 0xabb052,
          0xa3a546,
        ][k],
      ).multiplyScalar(0.63 + rand() * 0.52);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    mesh(
      root,
      curve(g),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.91,
        side: T.DoubleSide,
      }),
    );
  }
  const stones = new T.IcosahedronGeometry(1, 1);
  const p = stones.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = new V().fromBufferAttribute(p, i);
    a.multiplyScalar(1 + 0.14 * sin(a.x * 7 + a.y * 3) + 0.084 * cos(a.z * 8));
    p.setXYZ(i, a.x, a.y, a.z);
  }
  stones.computeVertexNormals();
  const patch = Array.from({ length: 103 }, () => ({
    z: rand() * 84 - 60,
    s: rand() < 0.5 ? -1 : 1,
  }));
  const rocks = batch(root, stones, lit(0xffffff, 0, 0.67), 2500, (o, i) => {
    const { s, z: c } = patch[i % patch.length],
      z = c + rand() * 1.85;
    const size = 0.017 + rand() ** 5 * 0.25;
    o.position.set(
      center(z) + s * (half(z, s) + rand() * 0.44 - 0.4),
      0.012,
      z,
    );
    o.scale.set(
      size,
      size * (0.31 + rand() * 0.45),
      size * (0.53 + rand() * 0.74),
    );
    o.rotation.set(rand() * 0.4, rand() * 6, 0.1);
  });
  for (let i = 0; i < rocks.count; i++)
    rocks.setColorAt(
      i,
      new T.Color().setHSL(
        0.072 + rand() * 0.04,
        0.08 + rand() * 0.18,
        0.04 + rand() * 0.21,
      ),
    );
  bendInstances(rocks);
  // Reedmace grows in scattered groups just inside the waterline.
  const heads = new T.CapsuleGeometry(0.017, 0.149, 3, 6);
  const stalk = new T.CylinderGeometry(0.004, 0.007, 1, 5);
  const reeds = Array.from({ length: 340 }, (_, i) => {
    const patchAt = patch[(i % 31) * 3],
      z = patchAt.z + rand() * 1.26,
      s = patchAt.s;
    const x = center(z) + s * (half(z, s) + rand() * 0.19 - 0.16);
    return { x, z, h: 0.55 + rand() * 0.51, lean: rand() * 0.32 - 0.16 };
  });
  for (const top of [true, false]) {
    const cluster = batch(
      root,
      top ? heads : stalk,
      lit(top ? 0x643b23 : 0x798336, 0, 0.79),
      reeds.length,
      (o, i) => {
        const { x, z, h, lean } = reeds[i],
          r = top ? h : h * 0.5;
        o.position.set(x - r * Math.sin(lean), r * Math.cos(lean), z);
        o.rotation.z = lean;
        o.scale.set(1, top ? 0.89 : h, 1);
      },
    );
    bendInstances(cluster);
  }
  const reed = new T.PlaneGeometry(0.021, 1, 1, 4);
  const rp = reed.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const h = rp.getY(i) + 0.5;
    rp.setXYZ(i, rp.getX(i) * (1 - 0.97 * h), h, 0.29 * h * h);
  }
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.79,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.clock = time;
    shader.vertexShader =
      breeze +
      "uniform float clock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n transformed.x+=.09*position.y*position.y*breeze(instanceMatrix[3].xz,clock);",
      );
  };
  const rush = batch(root, reed, mat, 17500, (o, i) => {
    const { s, z: c } = patch[(i * 7) % patch.length],
      z = c + rand() * 2.45;
    o.position.set(center(z) + s * (half(z, s) + rand() * 0.68 - 0.055), 0, z);
    o.scale.set(1, 0.16 + rand() * 0.53, 0.4 + rand());
    o.rotation.set(rand() * 0.85, rand() * 6, 0);
  });
  for (let i = 0; i < rush.count; i++)
    rush.setColorAt(
      i,
      new T.Color().setHSL(0.17 + rand() * 0.075, 0.49, 0.038 + rand() * 0.16),
    );
  bendInstances(rush);
  thin(rush, 18, 175);
  return root;
}

// Periodic slopes from a directional wave spectrum. Integer frequencies
// keep both components seamless across tile boundaries and mip levels.
export function rippleMap() {
  const size = 256,
    rand = rng(814),
    pixels = new Uint8Array(size * size * 4);
  const slopes = new Float32Array(size * size * 2);
  for (let j = 0; j < 72; j++) {
    const rate = 3 + rand() ** 2 * 44;
    const kx = Math.round(rate * (rand() - 0.5) * 1.6),
      ky = Math.round(rate);
    const phase = rand() * 6.283;
    const table = Array.from(
      { length: size },
      (_, i) =>
        (Math.sin((i * Math.PI * 2) / size + phase) * 0.088) /
        Math.hypot(kx, ky),
    );
    for (let z = 0, i = 0; z < size; z++)
      for (let x = 0; x < size; x++) {
        const v = table[(x * kx + z * ky) & 255];
        slopes[i++] += v * kx;
        slopes[i++] += v * ky;
      }
  }
  for (let i = 0; i < size * size; i++) {
    for (let a = 0; a < 2; a++)
      pixels[4 * i + a] = T.MathUtils.clamp(
        128 + slopes[i * 2 + a] * 118,
        0,
        255,
      );
    pixels[4 * i + 3] = 255;
  }
  const map = new T.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const waveShader = `
${swellShader}
 vec2 waveSlope(vec2 q,vec2 flow,float speed,float depth){
   // Crossfade two half-cycle offsets so shear never accumulates at bends.
   float phase=fract(t*.32);
   vec2 shift=vec2(.056*sin(q.y*1.65+t*.53),-speed)*3.125;
   vec2 a=flow+shift*(phase-.5);
   vec2 b=flow+shift*(fract(phase+.5)-.5);
   vec2 slope=mix(texture2D(waves,a*.33).rg,texture2D(waves,b*.33+.35).rg,abs(2.*phase-1.))-.5;
   vec2 capillary=texture2D(waves,q*mat2(.85,.46,-.46,.85)+vec2(.052,-.115)*t).rg-.5;
   slope=(slope+.47*capillary)*(.34+.82*depth);
return slope;
 }`;
