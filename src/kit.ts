import { climate } from "./climate";
import { noise } from "./noise";
export { noise };
import { geography, planetShader, earthView, earthAxis } from "./planet";
import * as T from "three";
export { T };
export type Obj = T.Object3D;
export const V = T.Vector3,
  time = { value: 0 };
export function rng(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function group(parent: Obj, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export const lit = (color: number, metalness = 0.18, roughness = 0.4) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
export const glow = (color: number) => new T.MeshBasicMaterial({ color });
export function mesh(
  parent: Obj,
  geo: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function box(
  p: Obj,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
}
export function ball(
  p: Obj,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) {
  const s = mesh(p, new T.SphereGeometry(1, 32, 20), m, x, y, z);
  s.scale.set(w, h, d);
  return s;
}
export function cyl(
  p: Obj,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
) {
  return mesh(p, new T.CylinderGeometry(a, b, h, 48), m, x, y, z);
}
export function tube(p: Obj, m: T.Material, pts: T.Vector3[], r: number) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts),
      Math.max(20, pts.length * 2),
      r,
      7,
    ),
    m,
  );
}
export function batch(
  p: Obj,
  geo: T.BufferGeometry,
  mat: T.Material,
  count: number,
  set: (o: Obj, i: number) => void,
) {
  const b = new T.InstancedMesh(geo, mat, count),
    o = new T.Object3D();
  for (let i = 0; i < count; i++) {
    set(o, i);
    o.updateMatrix();
    b.setMatrixAt(i, o.matrix);
  }
  p.add(b);
  return b;
}
// NASA Scientific Visualization Studio, CGI Moon Kit, LRO WAC mosaic.
// https://svs.gsfc.nasa.gov/4720/
let moonMap: T.Texture | undefined;
export function sky(p: Obj, sceneIndex: number) {
  moonMap ??= new T.TextureLoader().load("/models/lroc_color_2k.jpg");
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      t: time,
      day: { value: false },
      altitude: { value: 0 },
      space: { value: false },
      earthside: { value: sceneIndex === 2 },
      orbit: { value: sceneIndex === 3 },
      earthView,
      earthAxis,
      geography: { value: geography() },
      lunarAtlas: { value: moonMap },
      ...climate,
    },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 v;uniform float t,altitude;uniform bool day,space,earthside,orbit;uniform vec4 earthView;
      ${noise}
      ${planetShader}
      uniform sampler2D lunarAtlas;
      uniform vec3 skyUp,sunAxis,moonAxis;
      uniform float daylight,horizonDip,overcast,sunPower;
      vec3 moon(vec3 c,vec3 d){
        vec3 axis=moonAxis;
        float along=dot(axis,d);
        if(along<.98)return c;
        vec3 east=normalize(cross(axis,skyUp));
        vec3 north=cross(east,axis);
        vec2 p=vec2(dot(d,east),dot(d,north))/.00452;
        float r=length(p);
        float aa=max(.0001,fwidth(r));
        c+=smoothstep(-.00452,.00452,dot(axis,skyUp)+sin(horizonDip))*vec3(.063,.081,.116)*exp(-3.8*max(0.,r-1.));
        if(r>1.+aa)return c;
        vec3 N=normalize(vec3(p,sqrt(max(0.,1.-r*r))));
        vec2 uv=vec2(.5+atan(N.x,N.z)/6.283185,.5+asin(N.y)/3.141593);
        vec3 rock=texture2D(lunarAtlas,uv).rgb;
        float phase=dot(N,vec3(dot(sunAxis,east),dot(sunAxis,north),-dot(sunAxis,axis)));
        vec3 light=vec3(1.,.988,.94)*pow(max(phase,0.),.41)*1.22;
        vec3 disc=rock*(light+vec3(.12,.16,.23))+.043;
        return mix(c,mix(disc,c,smoothstep(1.-aa,1.+aa,r)),(1.-.57*daylight)*smoothstep(-.00045,.00045,dot(d,skyUp)+sin(horizonDip)));
      }
      vec3 stars(vec2 p,float density){
        vec2 cell=floor(p);
        float bright=hash(cell);
        vec2 delta=fract(p)-.2-.6*vec2(hash(cell+3.),hash(cell+12.));
        float size=max(.065,fwidth(p.x)*.37);
        return mix(vec3(.59,.78,1.),vec3(1.,.87,.73),hash(cell-1.))*
        smoothstep(density,1.,bright)*exp(-dot(delta,delta)/(size*size));
      }
      void main(){
        vec3 d=normalize(v);
        vec2 uv=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
        vec3 c=vec3(.009,.017,.046)+vec3(.022,.042,.085)*pow(1.-abs(d.y),3.);
        vec2 starMap=abs(d.y)>.86?d.xz:uv;
        c+=stars(starMap*121.,.95)+.64*stars(starMap*277.,.972);
        if(earthside && (day||altitude>1500.)){
          vec3 starsOnly=c;
          float h=max(0.,d.y);
          vec3 dusk=mix(vec3(1.,.54,.29),vec3(.24,.19,.37),smoothstep(0.,.22,h));
          c=mix(dusk,c,smoothstep(.07,.52,h));
          float s=length(d-normalize(vec3(-.18,.028,-1.)));
          c+=vec3(1.,.53,.19)*.06/(s+.022);
          float high=smoothstep(1500.,80000.,altitude);
          float depression=sqrt(1.-pow(6371000./(6371000.+altitude),2.));
          float horizon=d.y+depression;
          c=mix(c,starsOnly,high);
          if(horizon<0.){
            float a=6371000.+altitude;
            float range=a*(-d.y-sqrt(max(0.,d.y*d.y-depression*depression)));
            vec2 ground=(cameraPosition.xz+d.xz*max(range,0.))*.00001;
            float land=fb(ground*3.+2.*fb(ground*7.));
            vec3 water=vec3(.018,.13,.29)+vec3(.13,.29,.39)*fb(ground*11.);
            vec3 earth=mix(water,vec3(.085,.17,.21)+.13*fb(ground*30.),smoothstep(.45,.47,land));
            vec2 grid=ground*340.;
            float lanes=exp(-min(abs(fract(grid.x)-.5),abs(fract(grid.y)-.5))*14.);
            float streets=smoothstep(.57,.74,fb(ground*24.))*smoothstep(.46,.49,land)*(.26+.6*lanes+.34*n(ground*820.));
            earth+=vec3(.85,.45,.15)*streets;
            c=mix(earth,vec3(.32,.53,.81),exp(horizon*10.)*.86);
            // Shallow-angle glints below the setting sun on the home coast.
            if(altitude<5000.){
              vec2 sea=vec2(uv.x*38.,log(max(.001,-d.y))*16.);
              float swell=fb(sea*vec2(.38,1.1)+vec2(0.,t*.21));
              float breakers=n(sea*vec2(2.,4.)+swell*4.);
              float gold=exp(-abs(uv.x+.178+(swell-.5)*.18)*17.);
              vec3 duskSea=mix(vec3(.047,.094,.156),vec3(.49,.364,.337),swell);
              duskSea+=vec3(1.,.51,.15)*gold*(.39+1.05*smoothstep(.43,.97,breakers));
              c=mix(c,duskSea,(1.-smoothstep(15.,5000.,altitude))*(1.-.56*exp(horizon*103.)));
            }
          }
          c+=vec3(.11,.44,.96)*exp(-abs(horizon)*78.)*high;
          c+=vec3(.97,.59,.19)*exp(-abs(horizon)*260.)*high*.56;
          if(day)c=mix(vec3(.78,.9,1.),vec3(.1,.38,.78),smoothstep(-.07,.48,h));
        } else if(space) {
          c=planet(c,d,vec3(-.95,.68,-.32),.44,sunAxis);
        } else if(orbit) {
          float key=distance(d,normalize(vec3(-.167,.061,-1.)));
          c+=vec3(.84,.32,.092)*.008/(key+.004);
          c+=earthLight(earthView.xyz-cameraPosition,earthView.w,d,false);
        } else {
          float horizon=dot(d,skyUp)+sin(horizonDip);
          float h=max(horizon,0.);
          float dist=length(d-sunAxis);
          float twilight=exp(-abs(dot(sunAxis,skyUp)+sin(horizonDip))*8.);
          float gold=exp(-dist*2.25)*twilight;
          vec3 zenith=mix(vec3(.007,.016,.04),vec3(.11,.36,.69),daylight);
          vec3 edge=mix(vec3(.055,.091,.155),vec3(.72,.84,.93),daylight);
          edge=mix(edge,vec3(1.,.45,.18),min(1.,twilight*.26+gold));
          c=c*(1.-daylight)+mix(zenith,edge,exp(-h*4.7));
          c+=vec3(1.,.68,.35)*(.009+.016*twilight)/(dist+.016)*sunPower;
          c+=vec3(1.,.91,.73)*(1.-smoothstep(.0041,.0052,dist))*smoothstep(-.00045,.00045,horizon);
          c=moon(c,d);
          if(!earthside)c=planet(c,d,vec3(.46,.307,-1.),.163,sunAxis);
          c=mix(c,vec3(.43,.49,.57)*(.22+.78*daylight),overcast*.87);
          // High ice filaments above a shallow bank of convective cloud.
          // Integrate from far to near so ridges overlap at grazing angles.
          if(${sceneIndex <= 2 ? "true" : "false"} && abs(d.y)>.023 && !space){
            float high=(655.-cameraPosition.y)/d.y;
            if(high>0. && high<7800.){
              vec2 p=(cameraPosition.xz+high*d.xz-vec2(5.,2.2)*t)*.002;
              p.y+=.38*n(p*1.3);
              float ice=fb(p*vec2(.84,2.72));
              c=mix(c,vec3(.86,.91,1.)*(.21+.79*daylight),
                smoothstep(.54,.84,ice)*.28*(1.-smoothstep(3300.,7800.,high)));
            }
            float begin=max(0.,((d.y>0.?282.:406.)-cameraPosition.y)/d.y);
            float end=min(7200.,((d.y>0.?406.:282.)-cameraPosition.y)/d.y);
            if(end>begin){
              vec3 base=mix(vec3(.074,.097,.15),vec3(.45,.55,.69),daylight);
              vec3 crest=mix(vec3(.17,.205,.27),vec3(.99,.99,1.),daylight);
              crest=mix(crest,vec3(1.,.63,.39),twilight*(.28+.6*exp(-dist)));
              // Filter frequencies smaller than the horizontal distance
              // between samples. Keep fine erosion on the projected face
              // to avoid repeated contours on low-angle sightlines.
              float stepWidth=length(d.xz)*(end-begin)*.000285;
              vec2 surface=(cameraPosition.xz+mix(begin,end,.38)*d.xz-vec2(3.1,1.34)*t)*.00285;
              float erosion=.085*(n(surface*17.)-.5)+.043*(n(surface*43.)-.5);
              float offset=.5+.52*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
              for(int j=0;j<10;j++){
                float path=mix(end,begin,(float(j)+offset)*.1);
                vec3 q=cameraPosition+d*path;
                float level=(q.y-282.)/124.;
                vec2 p=(q.xz-vec2(3.1,1.34)*t)*.00285;
                vec2 warp=vec2(n(p*2.3+level*.24),n(p*2.5-level*.25));
                p+=.26*warp-level*vec2(.081,.034);
                float bulk=n(p);
                float billow=n(p*3.25+level*.62);
                float density=.66*bulk+.34*billow-.536+.19*overcast
                     -.34*level*level-.16*exp(-level*16.);
                if(density<-.09)continue;
                float curl=n(p*8.2-level);
                float wisp=.5+erosion*6.;
                density+=.13*(curl-.5)*(1.-smoothstep(.018,.085,stepWidth))+erosion;
                float opacity=smoothstep(-.014,.104,density)*(1.-smoothstep(3700.,7200.,path));
                float facing=bulk-n(p+sunAxis.xz*.16);
                float sunlit=clamp(.19+level*.89+facing*2.2-.62*density+.34*(curl-.5)+.16*(wisp-.5),0.,1.);
                vec3 litCloud=mix(base,crest,sunlit)*(1.-.32*overcast);
                litCloud+=vec3(1.,.86,.69)*exp(-dist*3.)*sunPower*.27*(1.-opacity);
                c=mix(c,litCloud,opacity*.61);
              }
            }
          }
        }
        c+=(hash(gl_FragCoord.xy)-.5)*.008;
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
      }`,
  });
  const dome = mesh(p, new T.SphereGeometry(1200, 48, 32), mat);
  dome.renderOrder = -5;
  return dome;
}
export function environment() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d")!,
    gradient = c.createLinearGradient(0, 0, 0, 512);
  ["#546699", "#bdc2dd", "#fff0bc", "#322431", "#695254", "#13141e"].forEach(
    (v, i) => gradient.addColorStop([0, 0.38, 0.49, 0.51, 0.68, 1][i], v),
  );
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1024, 512);
  const rand = rng(21);
  for (let i = 0; i < 150; i++) {
    c.fillStyle = i % 2 ? "#fff4d5" : "#ef903e";
    c.fillRect(rand() * 1024, 250 + rand() * 32, rand() * 7, rand() * 2);
  }
  const map = new T.CanvasTexture(canvas);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
