import { cafeX, halfX, halfZ } from "./court";
import { seat } from "./terrace";
import { oldTown, squareBlocked, plaza as squareLot } from "./square";
import { variety, canopyTint, closeTrees, forkedTrunk } from "./canopy";
import { planter } from "./blades";
import { leafy } from "./wind";
import { bakes, parts, suitesGLSL, mount } from "./workshop";
import { crowd, type Pedestrian } from "./pedestrians";
import { landmarks, civicLots } from "./landmarks";
import {
  bodyProfile,
  glassProfile,
  commuter,
  branches,
  contact,
} from "./streets";
import { T, rng, time } from "./kit";
import { attach, radius } from "./habitat";

import { districts, block, urban } from "./districts";
// Coordinates in metres, shared with the survey grid used for the building lots.
export const pavement = `
if(abs(q.x)<32000.&&abs(q.y)<28000.&&(abs(q.x)>480.||abs(q.y)>800.)){
 vec3 countryside=c;
 vec2 st=abs(mod(q+80.,160.)-80.);
 float a=min(st.x,st.y),b=max(st.x,st.y);
 float grain=hash(floor(q*87.));
 float fine=1.-smoothstep(54.,260.,d);
 vec2 rainfall=moisture(q);
 float wet=rainfall.x*(.46+.54*smoothstep(.27,.64,fb(q*.49)));
 float grit=grain*.055+.038*n(q*6.3);
 vec3 asphalt=vec3(.062,.078,.106)+grit+.027*n(q*.42);
 asphalt*=.83+.17*smoothstep(.025,.29,abs(fract(a/4.6)-.57));
 vec3 stone=mix(vec3(.195,.224,.246),vec3(.34,.365,.38),hash(floor(q*vec2(.7,1.4))))+grit;
 vec2 seam=fract(q*vec2(.7,1.4));
 stone*=1.-.43*fine*step(min(seam.x,seam.y),.014);
 float radiusCorner=length(max(vec2(0.),vec2(14.)-st));
 if(a<10.||radiusCorner>4.){
  float mark=0.;
  if(b>16.){
   if(abs(a-4.7)<.075 && mod(b,7.)<3. || abs(a-9.2)<.095) mark=1.;
   if(abs(a-.24)<.057)asphalt+=vec3(.76,.52,.16)*fine;
   if(a>9.52)asphalt*=.49+.35*step(.12,fract(b*.55));
   if(abs(a-9.42)<.04&&mod(b,.48)<.22)asphalt+=vec3(.95,.74,.33);
  } else if(b>11.&&b<15.&&fract(a*.84)<.51||abs(b-15.8)<.15)mark=1.;
  c=mix(asphalt,vec3(.68,.71,.7),fine*mark*(.59+.33*grain));
 }else{
  c=stone;
  if(radiusCorner>3.66)c=vec3(.54,.57,.55);
  if(a>11.&&a<11.33&&b<15.)c=vec3(.88,.65,.21)*(.6+.4*step(.1,fract(b*6.)));
  if(a>17.)c*=.68;
  if(a>20.)c=mix(c,vec3(.059,.172,.124)+.18*n(q*.16),smoothstep(20.,24.,a));
 }
 // Project the reflected skyline onto damp asphalt. Vary roughness at
 // pavement scale and suppress the reflection under the building plots.
 c*=1.-.32*wet;
 if(wet>.001&&altitude<12.&&d<175.&&clip.w>0.){
 vec2 jitter=(vec2(n(q*3.2),n(q*3.)*.72+.28*grain)-.5)*vec2(.004,.022);
 float rough=mix(.95,.18,wet)*(a<10.?1.:1.24);
 jitter=jitter*rough+rainfall.y*.009*impact(q)*(1.-smoothstep(6.,18.,d));
 vec2 tap=vec2(.0022,.008)*rough;
 vec3 mirrorCity=pow((texture2D(mirror,uv+jitter).rgb+texture2D(mirror,uv+jitter+tap).rgb+texture2D(mirror,uv+jitter-tap).rgb)*.33333,vec3(.4545));
 float grazing=1.-abs(dot(normalize(v-cameraPosition),normalize(vec3(0.,${radius.toFixed(3)}-v.y,-v.z))));
 float waterF=.022+.978*pow(grazing,5.);
 float sheen=(.061+.16*wet+.66*waterF)*wet;
 sheen*=smoothstep(0.,.025,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 c=sqrt(mix(c*c,mirrorCity*mirrorCity,sheen*(1.-smoothstep(60.,175.,d))*(a<10.?.93:.44)*(1.-smoothstep(8.,12.,altitude))));
 }
 c+=vec3(1.,.615,.26)*.13*exp(-length(vec2(a-13.,b-56.))*.24);
 c*=1.-.36*exp(-abs(a-20.)*.35);
 // Across the whole 100 km band, preserve arterial roads, green corridors
 // and roofs when individual lots subtend less than a pixel.
 float distantGrid=smoothstep(2100.,6900.,d);
 vec2 macro=abs(mod(q+640.,1280.)-640.);
 float highway=min(macro.x,macro.y);
 float broad=max(1.,length(fwidth(q)));
 vec3 roof=vec3(.145,.206,.269)+.18*hash(floor(q/55.));
 float canopy=n(q*.00056)+.24*n(q*.002);
 roof=mix(roof,vec3(.062,.225,.166)+.14*n(q*.0024),smoothstep(.6,.72,canopy));
 float neighbourhood=fb(km*.58+vec2(17.,4.));
 float routePower=.17+.83*smoothstep(.29,.68,neighbourhood);
 float roadLight=(.15+.85*smoothstep(.32,.72,n(km*.34)))*routePower*(1.-smoothstep(14.,26.+broad*.46,highway))*(.27+.73*smoothstep(1200.,4800.,altitude));
 roof*=.91+.22*n(q*.00016);
 roof+=vec3(.86,.51,.19)*roadLight*(.44+.56*hash(floor(q/78.)))*min(1.,55./broad);
 roof+=vec3(.23,.36,.46)*(1.-smoothstep(7.,45.+broad,a))*.26;
 vec2 districtEdge=abs(km)/vec2(32.,28.);
 // Keep commercial centres readable from high flight, where individual
 // lit windows, green roofs and platforms cover fractions of a pixel.
 float centreKm=min(length(km-vec2(3.2,0.)),min(length(km-vec2(-12.8,-9.6)),length(km-vec2(11.2,12.8))));
 float hubs=exp(-.29*centreKm)+.54*smoothstep(.52,.75,neighbourhood);
 float islands=hash(floor(q/vec2(47.,64.)));
 vec3 night=mix(vec3(.52,.75,1.),vec3(1.,.57,.22),smoothstep(.38,.66,n(km*2.)));
 roof+=night*hubs*(.17+.41*smoothstep(.61,.88,islands))*smoothstep(720.,3100.,altitude);
 float green=smoothstep(.72,1.,max(districtEdge.x,districtEdge.y));
 roof=mix(roof,land,green*(.28+.72*smoothstep(.3,.6,canopy)));
 c=mix(c,roof,distantGrid);
 float avenue=1.-smoothstep(6.,22.,highway);
 float air=smoothstep(18.,340.,altitude);
 float avenueLight=exp(-abs(a-7.)/(3.3+broad*.18));
 float run=(.32+.68*hash(floor(q/11.)))*routePower;
 float localGlow=1.-smoothstep(13.,74.,broad);
 run*=localGlow;
 c+=vec3(.05,.064,.083)*smoothstep(.39,.73,neighbourhood)*air;
 c*=1.-air*.4;
 c+=mix(vec3(.49,.69,.95),vec3(1.,.52,.16),.48+.52*avenue)*air*(.25+.7*avenue)*avenueLight*run;
 c+=vec3(1.,.48,.154)*air*.21*localGlow*routePower*exp(-.106*a)*(.3+.7*n(q*.19));
 c+=vec3(1.,.64,.26)*.31*localGlow*exp(-length(st-vec2(12.))*.29);
 // Let the three centres grow into the plains instead of exposing the streaming boundary.
 float aerial=smoothstep(2700.,9400.,altitude);
 float fringe=centreKm+6.8*(fb(km*.31)-.45)+2.2*(fb(km*.94)-.46);
 float settlement=(1.-smoothstep(7.,15.4,fringe))*(1.-smoothstep(.79,1.,max(districtEdge.x,districtEdge.y)));
 c+=vec3(1.,.57,.21)*.36*exp(-centreKm*.31)*aerial;
 float valley=1.-smoothstep(.34,1.18,riverKm);
 c=mix(c,countryside,max(1.-settlement,valley*.88)*aerial);
}`;

function glass(heights: T.DataTexture, origin: T.Vector2) {
  return new T.ShaderMaterial({
    uniforms: {
      altitude: { value: 0 },
      heights: { value: heights },
      origin: { value: origin },
      suites: { value: bakes.suites ?? null },
      furnished: { value: !!bakes.suites },
      visibility: { value: 6500 },
      district: { value: 0 },
    },
    vertexShader: `
 varying vec3 world,N,local,size;
 varying float seed; varying vec2 blockCenter;
 uniform float altitude;
 void main(){
 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 local=(position+vec3(.5))*size;
 vec3 meshPoint=position;
 #ifdef USE_INSTANCING_COLOR
 // The facade batches carry a signed fade distance in metres in the
 // otherwise unused red channel. Negative values denote regional proxies.
 float cutoff=instanceColor.r;
 float range=length(instanceMatrix[3].xz-cameraPosition.xz);
 float coverage=cutoff>0.?1.-smoothstep(cutoff-975.,cutoff,range)
   :smoothstep(-cutoff,-cutoff+1400.,range)*smoothstep(1350.,2250.,altitude);
 meshPoint.y=(meshPoint.y+.5)*coverage-.5;
 if(coverage<=.001)meshPoint=vec3(0.,-.5,0.);
 #endif
 world=(instanceMatrix*vec4(meshPoint,1.)).xyz;
 N=normalize(mat3(instanceMatrix)*(normal/size));
 blockCenter=instanceMatrix[3].xz;
 seed=fract(dot(instanceMatrix[3].xz,vec2(.07831,.03583)));
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
    fragmentShader: `
 varying vec3 world,N,local,size;varying float seed; varying vec2 blockCenter;
 ${suitesGLSL}
 uniform float visibility,district;
 uniform sampler2D heights;
 uniform vec2 origin;
 float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){
 vec3 ray=world-cameraPosition;
 float dist=length(ray);
 vec3 dir=normalize(ray),norm=normalize(N),R=reflect(dir,norm);
 vec2 centre=local.xz/size.xz-.5;
 float angle=atan(centre.y,centre.x);
 float u=angle*.25*(size.x+size.z);
 float rise=local.y/size.y;
 // A mix of occupied office blocks and quieter residential streets.
 float activity=h(floor(blockCenter/480.)+district);
 float occupancy=.48+.84*activity;
 float family=floor(seed*5.);
 vec2 panel=vec2(u/(1.48+.22*family),local.y/(size.y<8.?6.2:3.65));
 vec2 tile=floor(panel),f=fract(panel);
 float suite=h(floor(tile/vec2(3.,1.))+floor(seed*97.));
 float sun=max(0.,dot(norm,normalize(vec3(-.94,.26,.25))));
 vec3 sky=mix(vec3(.012,.026,.052),vec3(.121,.238,.34),smoothstep(-.16,.6,R.y));
 sky+=vec3(.28,.115,.046)*sun*pow(1.-abs(R.y),3.);
 // Trace nearby glazing against the actual streamed lots, in unwrapped metres.
 float fresnel=.043+.957*pow(1.-clamp(abs(dot(dir,norm)),0.,1.),5.);
 if(dist<590. && abs(norm.y)<.8){
   const float r=${radius.toFixed(3)};
   float theta=atan(world.z,r-world.y);
   vec3 start=vec3(world.x,r-length(vec2(world.z,r-world.y)),theta*r);
   vec3 bounce=vec3(R.x,R.y*cos(theta)-R.z*sin(theta),R.z*cos(theta)+R.y*sin(theta));
   float stepLength=10./max(length(bounce.xz),.14);
   vec3 env=sky;
   for(int i=0;i<20;i++){
     vec3 hit=start+bounce*((float(i)+.82)*stepLength);
     if(hit.y<0.){env=vec3(.026,.036,.054);break;}
     float roof=texture2D(heights,(hit.xz-origin)/2048.+.5).r*765.;
     if(hit.y>roof)continue;
     vec2 pane=vec2(dot(hit.xz,vec2(-norm.z,norm.x))/2.,hit.y/3.7);
     float litOffice=step(.74,h(floor(pane/vec2(2.,1.))))*step(.22,fract(pane.y))*step(.1,fract(pane.x));
     env=vec3(.034,.058,.098)*(.59+.62*hit.y/max(roof,1.))+vec3(.49,.31,.17)*litOffice;
     break;
   }
   sky=mix(sky,env,1.-smoothstep(335.,590.,dist));
 }
 vec3 enamel=district<.5?vec3(.44,.74,1.):district<1.5?vec3(.33,.82,.69):vec3(1.,.64,.43);
 vec3 c=sky*(.16+.69*seed)*enamel+suite*.005;
 c*=.59+.41*smoothstep(0.,60.,local.y);
 vec3 frame=mix(vec3(.024,.047,.081),vec3(.65,.73,.84),seed*seed)+sun*.038;
 vec3 warm=mix(vec3(1.,.395,.084),vec3(1.,.81,.51),suite);
 vec3 light=seed<.36?vec3(.39,.78,1.):warm;
 if(abs(N.y)>.8){
 c=frame*.21;
 vec2 inset=min(local.xz,size.xz-local.xz);
 if(min(inset.x,inset.y)<1.2)c=frame*.62;
 else {
   vec2 roof=local.xz-2.;
   vec2 panelUV=fract(roof/vec2(2.1,3.8));
   vec2 cell=abs(panelUV-.5);
   vec2 aa=fwidth(roof);
   float sharp=1.-smoothstep(.35,2.5,max(aa.x,aa.y));
   c*=.68+.24*h(floor(roof/5.));
   if(seed>.55&&inset.x>2.&&inset.y>2.){
     vec3 solar=vec3(.024,.058,.096)*(.74+.44*h(floor(roof/vec2(2.1,3.8))));
     solar+=sharp*(.08*step(.465,max(cell.x,cell.y))+.023*step(.9,fract(panelUV.y*9.)));
     c=mix(c,solar,.81);
   } else if(seed<.34 && inset.x>3.&&inset.y>3.){
     float fan=length(fract(roof/5.)-.5);
     c*=.76+.22*step(.3,fan);
     c+=sharp*(.075*step(.24,fan)*step(fan,.28)+.039*step(.68,fract(roof.x*3.)));
   }
 }
 }else{
 float lit=step(.38+.46*h(vec2(seed,floor(tile.y/2.))),suite)*step(.11,h(tile+seed));
 vec3 window=c;
 // Trace through the glazing to the first rear wall, partition or ceiling.
 if(dist<850.){
 vec3 view=vec3(dot(dir.xz,vec2(-norm.z,norm.x))*.65,dir.y*.36,abs(dot(dir,norm))*.17)+.00001;
 vec3 cell=vec3(fract(panel.x/3.),f.y,0.);
 vec3 hits=(step(vec3(0.),view)-cell)/view;
 float reach=min(hits.z,min(hits.x,hits.y));
 vec3 room=cell+reach*view;
 float inside=.13+.31*room.y;
 if(reach==hits.y)inside=room.y>.5?.49:.06;
 if(reach==hits.x)inside=.12+.15*room.y;
 if(room.y>.978&&fract(room.z*4.)<.11&&fract(room.x*3.)>.12)inside=1.69;
 if(room.y<.4&&fract(room.x*8.)<.53)inside*=.16;
 if(suite>.89&&f.y>.43)inside*=.45+.25*step(.24,fract(f.y*16.));
 if(size.y<8.){
 if(room.z>.98&&room.y<.72&&room.y>.12){
  float shelves=step(.9,fract(room.y*9.));
  inside*=.4+.51*step(.18,fract(room.x*16.))+shelves*.85;
 }
 if(f.y<.58&&abs(fract(panel.x/3.)-.5)<.075)inside*=.24;
 lit=.87+.43*step(.22,suite);
 light=mix(warm,vec3(.55,.84,1.),step(.61,seed));
 inside*=.9+.28*step(.6,fract(room.x*7.));
 if(room.y<.56&&room.z>.76)inside*=.32+.42*step(.81,fract(room.y*10.));
 }
 if(furnished&&dist<460.){
    vec3 furniture=interiorView(panel/vec2(3.,1.),view.xy*vec2(.41,.54),seed,size.y<8.);
    float angle=abs(dot(dir,norm));
    float depthMix=(1.-smoothstep(185.,460.,dist))*(.32+.64*angle);
    vec3 lighting=mix(light*inside, furniture*mix(light,vec3(1.),.51)*1.23,depthMix);
    window+=lighting*(lit+.052);
    window=mix(window,sky*1.36,.17+.79*fresnel);
 }else window+=lit*light*inside;
 }else window+=lit*light*.21;
 if(size.y<8.){
 if(f.y<.08||f.y>.89)window*=.23;
 if(f.y>.84&&f.y<.856)window=light*1.9;
 if(f.y<.36&&f.y>.354)window+=light*.28;
 if(f.x<.06)window=vec3(.014,.018,.023);
 if(f.y<.6&&abs(fract(panel.x/3.)-.5)<.005)window=light*.35;
 }else if(f.y<.14||f.y>.96) window=c*.34;
 if(f.x<.045||f.y<.022)window=frame*.49;
 if(family==2.&&mod(tile.x,3.)<.5&&f.x<.24)window=frame;
 if(family==4.&&f.y<.29)window=frame*.65;
 if(family==3.&&f.x<.2)window=mix(vec3(.5,.51,.52),frame,.37);
 if(family==1.&&mod(tile.y,9.)<.5&&f.y<.32)window=frame;
 if(size.y>20.){
   // A continuous pale brise-soleil with a recessed luminous lower edge.
   float trail=local.y+.83*sin(angle*2.+seed*9.+rise*6.);
   float ledge=fract(trail/(seed>.57?7.3:14.6));
   vec3 ceramic=vec3(.54,.65,.74)*(.48+.34*sun+.16*abs(norm.x));
   if(ledge<.103)window=mix(window,ceramic,.87);
   if(ledge<.019)window=vec3(.57,.84,1.)*.76;
   float rib=abs(fract(angle*.95492966+rise*(seed-.5)*1.53)-.5);
   if(seed>.44&&rib<.032)window=ceramic*.94;
   if(size.y-local.y<1.)window=ceramic;
 }
 if(size.y-local.y<.32)window=light*.86;
 // Seals, tinted glazing batches, and rain deposits at each lower gasket.
 float clear=1.-smoothstep(48.,215.,dist);
 float seal=exp(-abs(f.y-.139)*45.);
 float runs=h(vec2(floor(panel.x*78.),tile.y));
 window*=1.+clear*(.094*(h(tile)-.5)-.22*seal*(.44+.56*runs));
 window+=vec3(.069,.086,.108)*clear*step(.972,f.x)*(.4+.6*suite);
 float floorLit=h(vec2(floor(panel.y),seed));
 float cluster=h(floor(panel/vec2(4.,3.))+floor(seed*157.));
 float stripe=smoothstep(.28,.83,cluster)*(.19+.81*floorLit);
 float density=max(fwidth(panel.x),fwidth(panel.y));
 stripe=mix(stripe,.17+.23*seed,smoothstep(.9,4.,density));
 c=mix(window,c*.71+light*(.013+.23*stripe)*occupancy,smoothstep(.27,1.,dist/2300.));
 if(size.y-local.y<1.3&&seed<.19)c+=light*.38;
 if(size.y>24.&&seed>.84&&mod(tile.y,10.)==0.&&f.y<.19)c+=vec3(.35,.62,.92)*.69;
 }
 c*=.56+.44*smoothstep(0.,21.,local.y)+.35*step(size.y,8.);
 c=mix(c,vec3(.043,.074,.123),1.-exp(-pow(dist/visibility,1.35)));
 c=mix(c,vec3(.002,.004,.012),smoothstep(3500.,9600.,dist)*(1.-smoothstep(8800.,14800.,visibility)));
 gl_FragColor=vec4(c,1.);
 }`,
  });
}

export function createCity(scene: T.Scene) {
  const grove = [
    [0, -7, 1.17],
    [-33, 20, 0.79],
    [32, 23, 0.87],
  ];
  const squares = districts.map(({ x, z }) => {
    const plaza = new T.Group();
    plaza.position.set(x + 80, 0.24, z - 80);
    attach(plaza);
    scene.add(plaza);
    for (const [u, v, s] of grove) {
      const tree = mount(plaza, "Pavilion");
      tree.position.set(u, 0, v);
      tree.scale.setScalar(s);
    }
    return plaza;
  });
  // A texel covers eight metres. Heights use three metres per level.
  const field = new Uint8Array(256 * 256);
  const heights = new T.DataTexture(field, 256, 256, T.RedFormat);
  const origin = new T.Vector2();
  const facade = glass(heights, origin);
  facade.addEventListener("dispose", () => heights.dispose());
  function raster(x: number, z: number, w: number, d: number, h: number) {
    const px = (x - origin.x) / 8 + 128,
      pz = (z - origin.y) / 8 + 128;
    const halfX = w / 16,
      halfZ = d / 16;
    for (
      let j = Math.max(0, Math.round(pz - halfZ));
      j < Math.min(256, Math.round(pz + halfZ));
      j++
    ) {
      field.fill(
        Math.min(255, Math.ceil(h / 3)),
        j * 256 + Math.max(0, Math.round(px - halfX)),
        j * 256 + Math.min(256, Math.round(px + halfX)),
      );
    }
  }
  const revealTowers = landmarks(scene);
  const reserves = new Map(civicLots.map((l) => [l.x * 100000 + l.z, l]));
  const cube = new T.BoxGeometry();
  const solid = new T.MeshStandardMaterial({
    roughness: 0.61,
    metalness: 0.42,
  });
  const luminous = new T.MeshBasicMaterial();
  const pen = new T.Object3D(),
    tint = new T.Color();
  const batches: T.InstancedMesh[] = [];
  function pool(geo: T.BufferGeometry, mat: T.Material, capacity: number) {
    const m = new T.InstancedMesh(geo, mat, capacity);
    m.count = 0;
    m.frustumCulled = false;
    scene.add(m);
    batches.push(m);
    return Object.assign(
      (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        color?: number,
        angle = 0,
        pitch = 0,
      ) => {
        if (m.count >= capacity) throw Error("City instance budget exceeded");
        pen.position.set(x, y, z);
        pen.rotation.set(pitch, angle, 0, "YXZ");
        pen.scale.set(w, h, d);
        attach(pen);
        pen.updateMatrix();
        m.setMatrixAt(m.count, pen.matrix);
        if (color !== undefined)
          m.setColorAt(
            m.count,
            mat === facade ? tint.setRGB(color, 0, 0) : tint.setHex(color),
          );
        m.count++;
      },
      { mesh: m },
    );
  }

  const profiles = [0, 1, 2, 3].map(
    (i) =>
      parts("Facade" + i)[0]?.geometry ??
      new T.CylinderGeometry(0.48, 0.5, 1, 24),
  );
  const towers = profiles.map((g, i) => pool(g, facade, i === 0 ? 5400 : 1800));
  const ledge = pool(profiles[0], solid, 8800);
  const edgeLight = pool(profiles[0], luminous, 5400);
  // Low-poly curved silhouettes hold beyond the glazed foreground blocks.
  const middle = profiles.map((g, i) =>
    pool(parts("Mid" + i)[0]?.geometry ?? g, facade, 6000),
  );
  const far = profiles.map((g, i) =>
    pool(parts("Far" + i)[0]?.geometry ?? g, facade, 16000),
  );
  const hardware = pool(cube, solid, 24000);
  const glazing = pool(
    cube,
    new T.MeshStandardMaterial({
      color: 0x243b47,
      roughness: 0.14,
      metalness: 0.63,
      emissive: 0x10191e,
    }),
    4800,
  );
  const trim = pool(cube, solid, 26000),
    lamp = pool(cube, luminous, 16000);
  const leaf = pool(
    new T.PlaneGeometry(1, 1, 1, 3),
    leafy(branches(), "card"),
    22000,
  );
  const beds = planter(),
    plantBed = pool(beds.geo, beds.mat, 1024);
  const flat = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const shadow = pool(flat, contact(), 5500);
  const trunks = pool(forkedTrunk(), solid, 5000);
  // Lettering is drawn once per district, then instanced on the tower fronts.
  function marquee(title: string, secondary: string, color: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 192;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#091823";
    ctx.fillRect(0, 0, 1024, 192);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1024, 6);
    ctx.fillRect(0, 185, 1024, 7);
    ctx.beginPath();
    ctx.arc(102, 97, 54, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(102, 97, 77, 20, -0.68, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.font = "bold 80px sans-serif";
    ctx.fillText(title, 212, 101, 770);
    ctx.fillStyle = "#d3e6f3";
    ctx.font = "40px sans-serif";
    ctx.fillText(secondary, 216, 156, 760);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return pool(cube, new T.MeshBasicMaterial({ map }), 1200);
  }
  const signs = [
    marquee("M E R I D I A N", "NORTH   /   FINANCIAL DISTRICT", "#80eaff"),
    marquee("O R C H I D", "PARK   /   BOTANICAL CAMPUS", "#62ffd6"),
    marquee("WESTHAVEN", "CENTRAL   /   GRAND AVENUE", "#ffd684"),
    marquee("A U R A", "GALLERY    +    COFFEE", "#ffc498"),
    marquee("T R A N S I T", "CITY LINE    /    01", "#cccbff"),
  ];
  const halo = pool(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 st;void main(){
 vec4 centre=viewMatrix*instanceMatrix[3];
 centre.xy+=position.xy*length(instanceMatrix[0].xyz);
 st=uv-.5;gl_Position=projectionMatrix*centre;}`,
      fragmentShader: `varying vec2 st;void main(){
 float r=length(st);
 float a=.69*exp(-r*10.)+.93*exp(-r*38.)+.26*exp(-abs(st.y)*112.-abs(st.x)*11.);
 gl_FragColor=vec4(1.,.66,.29,a);}`,
    }),
    2200,
  );
  const districtSigns = [
    marquee(
      "01    M E R I D I A N",
      "CITY LOOP     /     NORTHBOUND",
      "#b4f1ff",
    ),
    marquee("02    O R C H I D", "GARDENS     /     SOUTHBOUND", "#b9ffdf"),
    marquee("03    W E S T", "CENTRAL     /     EASTBOUND", "#ffd990"),
  ];
  const pedestrians: Pedestrian[] = [];
  function walker(x: number, z: number, k: number) {
    if (Math.abs(k) % 7 === 3)
      pair(
        x,
        z,
        k,
        Math.abs(x - Math.round(x / 160) * 160) > 19 ? Math.PI / 2 : 0,
      );
    else pedestrians.push({ x, z, k });
  }
  function pair(x: number, z: number, k: number, yaw: number) {
    for (const d of [-1, 1])
      pedestrians.push({
        x: x + d * 0.71 * Math.sin(yaw),
        z: z + d * 0.71 * Math.cos(yaw),
        k: k + (d > 0 ? 5 : 0),
        face: yaw + (d > 0 ? Math.PI : 0),
        conversation: d,
      });
  }
  const groveMeshes = ["Arbor0", "Arbor1", "Acacia"].map((species) =>
    parts(species).map((m) => {
      const material = m.material.clone() as T.MeshStandardMaterial;
      material.metalness = 0;
      material.side = T.DoubleSide;
      if (m.geometry.hasAttribute("uv")) {
        material.roughness = 0.39;
        material.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying vec2 bladeUV;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n bladeUV=uv;",
            );
          shader.fragmentShader =
            "varying vec2 bladeUV;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              `
          #include <color_fragment>
          float mid=abs(bladeUV.x-.5)*2.;
          float t=bladeUV.y;
          float vein=t*16.-mid*(3.2+.94*t)+.4*mid*mid;
          float fine=1.-smoothstep(.06,.4,fwidth(vein));
          float threads=(1.-smoothstep(.012,.094,abs(fract(vein)-.5)))*fine;
          float ridge=exp(-mid*39.);
          float edge=smoothstep(.944,1.,mid);
          diffuseColor.rgb*=mix(.26,1.16,smoothstep(.06,.87,t))*(.92+.08*cos(vein*6.283));
          diffuseColor.rgb+=vec3(.136,.105,.018)*(threads*.37+ridge+.48*edge);
          // Warm transmitted light from the low sun, attenuated at the midrib.
          vec3 leafNormal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
          vec3 key=normalize(mat3(viewMatrix)*vec3(-.94,.26,.25));
          float transmission=pow(max(0.,-dot(leafNormal,key)),1.6);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.6,.94,.39)*transmission*(1.-.8*ridge)*(.43+.57*t);
          totalEmissiveRadiance+=vec3(.009,.027,.019)*edge;`,
            );
        };
      }
      if (m.geometry.hasAttribute("uv")) leafy(material, "city");
      return pool(m.geometry, material, 440);
    }),
  );
  const dynamicStart = batches.length;
  const stride = crowd(scene);
  const signalPositions: { x: number; z: number }[] = [];

  const signals = pool(cube, luminous, 1500);
  const paint = new T.MeshStandardMaterial({ metalness: 0.8, roughness: 0.27 });
  const passenger = pool(commuter(bodyProfile), paint, 3400);
  const canopy = pool(
    commuter(glassProfile),
    new T.MeshStandardMaterial({ metalness: 0.78, roughness: 0.12 }),
    1000,
  );
  const lights = pool(cube, luminous, 9800);
  const shade = pool(flat, contact(), 1000);
  const footprints = new Map<
    number,
    { x: number; z: number; w: number; d: number; h: number }[]
  >();
  const key = (i: number, j: number) => i * 1024 + j;
  const routes: {
    x: number;
    z: number;
    dir: number;
    side: boolean;
    phase: number;
  }[] = [];
  const steel = 0x9cabb9,
    white = 0xe2e5e0,
    ink = 0x24384c,
    cyan = 0x84efff,
    gold = 0xffce81;
  const maples = closeTrees(scene);
  function tree(x: number, z: number, s: number) {
    const hash = Math.abs(Math.sin(x * 12.34 + z * 27.93) * 512.472) % 1;
    const k = variety(x, z);
    if (k < 2) {
      const tree = [x, 0, z, s * 0.65];
      maples.add(tree);
      maples.proxy(tree, leaf.mesh, leaf.mesh.count, 3);
      maples.proxy(tree, trunks.mesh, trunks.mesh.count, 1);
    }
    const smallLeaves = hash < 0.26;
    const arbor = groveMeshes[smallLeaves ? 2 : hash > 0.61 ? 1 : 0];
    if (k >= 2 && arbor.length && Math.hypot(x - anchorX, z - anchorZ) < 245) {
      shadow(x, 0.074, z, s * 1.17, 1, s * 1.12);
      const h =
        s *
        (1.12 + 0.19 * Math.sin(x * 27 + z * 18)) *
        (smallLeaves ? 0.181 : 1);
      const spread = h * (0.97 + 0.22 * Math.cos(x * 19 - z * 31));
      for (const draw of arbor)
        draw(
          x,
          0,
          z,
          spread,
          h,
          spread,
          hash > 0.62 ? 0xffefcd : 0xdcfff4,
          hash * 37,
        );
      return;
    }
    const kind = k;
    trunks(x, 0, z, s * 0.65, s * 0.65, s * 0.65, 0x453733, x);
    shadow(x, 0.072, z, s * 0.98, 1, s * 0.96);
    for (let k = 0; k < 3; k++) {
      const a = k * 1.047 + x;
      leaf(
        x,
        s * 0.81,
        z,
        s * (1.23 + 0.21 * Math.sin(z + x)),
        s * (1.045 + 0.15 * Math.sin(z - x)),
        1,
        kind < 2
          ? canopyTint(kind).multiplyScalar(0.5).getHex()
          : [0x9bbccf, 0xdee6d4, 0xffe1bf][k],
        a,
      );
    }
  }
  function street(x: number, z: number, zone: number) {
    // Transit shelter with slatted canopy, route board and recessed bench.
    if (Math.sin(x + z) > 0.06) {
      const u = x - 65,
        v = z - 10;
      for (const dz of [-4.2, 4.2])
        trim(u, 1.67, v + dz, 0.17, 3.34, 0.19, steel);
      for (let k = 0; k < 8; k++)
        trim(u - 1.1 + 0.32 * k, 3.42, v, 0.235, 0.12, 9.6, ink);
      lamp(u - 1, 3.29, v, 0.065, 0.066, 9.5, gold);
      trim(u, 0.53, v, 1.07, 0.15, 6.3, 0x935531);
      trim(u + 0.48, 0.92, v, 0.14, 0.72, 6.3, ink);
      for (const dz of [-2.33, 2.33])
        trim(u, 0.27, v + dz, 0.84, 0.54, 0.18, steel);
      signs[4](u - 0.72, 2.61, v, 6.12, 1.15, 0.18, undefined, Math.PI / 2);
      shadow(u, 0.07, v, 6, 1, 13);
      for (const dz of [-1.36, 0.94])
        pedestrians.push({
          x: u - 0.05,
          z: v + dz,
          k: Math.round(x + 2 * z + 3 * dz),
          chair: -1,
          face: -Math.PI / 2,
        });
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const u = x + s * 68,
          v = z + 55 + j * 2.12;
        trim(u, 0.48, v, 0.18, 0.96, 0.18, ink);
        lamp(u, 0.8, v, 0.188, 0.066, 0.188, gold);
      }
    }
    if (x === districts[zone].x - 80 && z === districts[zone].z + 80) {
      const px = x + 64,
        pz = z - 62;
      trim(px, 2.64, pz, 0.14, 5.28, 0.14, ink);
      trim(px - 2.38, 4.6, pz, 5.26, 1.16, 0.19, ink);
      districtSigns[zone](px - 2.38, 4.6, pz, 5.18, 0.98, 0.23);
      lamp(px - 2.38, 5.27, pz, 5.28, 0.034, 0.26, cyan);
      for (let k = 0; k < 4; k++)
        walker(px + 2.13 - k * 0.58, pz + 5 + Math.sin(k * 3.42) * 2, k);
      for (let j = 0; j < 4; j++)
        trim(
          px - 1.3,
          0.42 + j * 0.084,
          pz + 1.63 - j * 0.23,
          4.25,
          0.081,
          0.212,
          0x926549,
        );
      trim(px - 1.3, 0.24, pz + 1.2, 3.69, 0.48, 0.84, ink);
    }
    for (let k = 0; k < 5; k++) {
      const t = (k - 2) * 23 + 6 * Math.sin(x * 0.11 + z * 1.2 + k);
      walker(
        x - (Math.sin(x + z) > 0.06 ? 67.9 : 65.2) + (k % 3) * 0.88,
        z + t,
        Math.floor(3 * x + z + k * 13),
      );
      walker(x + t, z + 65 + (k % 2) * 1.28, Math.floor(x - z + k * 17));
    }
    for (let k = 0; k < 8; k++) {
      const offset = Math.sin(x + z * 0.14 + k * 37) * 53;
      walker(x + 64 + (k % 3), z + offset, Math.floor(x + z + k));
      walker(x + offset, z - 65, Math.floor(z - k));
    }
    if (zone === 1)
      for (let i = -2; i <= 2; i++) {
        tree(x + i * 23, z + 62, 12);
        tree(x - 62, z + i * 23, 14);
      }

    for (const side of [false, true])
      for (const sign of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          const u = x + (side ? k * 24 : sign * 67),
            v = z + (side ? sign * 67 : k * 24);
          if (k % 2 === 0) {
            trim(u, 0.18, v, 3.12, 0.36, 3.12, ink);
            trim(u, 0.363, v, 2.86, 0.016, 2.86, 0x423c29);
            plantBed(u, 0.37, v, 1, 1, 1);
            tree(u, v, 7 + Math.cos(v + x) * 1.6);
          } else {
            trim(u, 4, v, 0.16, 8, 0.16, ink);
            const dx = side ? 0 : sign,
              dz = side ? sign : 0;
            halo(u + dx * 2, 7.73, v + dz * 2, 7.2, 1, 1);
            trim(
              u + dx,
              8,
              v + dz,
              side ? 0.34 : 2.3,
              0.28,
              side ? 2.3 : 0.34,
              steel,
            );
            lamp(
              u + dx,
              7.84,
              v + dz,
              side ? 0.28 : 2.2,
              0.1,
              side ? 2.2 : 0.28,
              0xfff3ce,
            );
            trim(
              u - dx * 0.2,
              4.6,
              v - dz * 0.2,
              side ? 1.3 : 0.1,
              3,
              side ? 0.1 : 1.3,
              sign > 0 ? 0x10698a : 0xd45837,
            );
            lamp(
              u - dx * 0.28,
              5.65,
              v - dz * 0.28,
              side ? 1.1 : 0.1,
              0.12,
              side ? 0.1 : 1.1,
              cyan,
            );
          }
        }
        if (sign > 0)
          for (const dir of [-1, 1])
            routes.push({
              x,
              z,
              dir,
              side,
              phase: Math.sin((side ? z : x) + dir) * 65,
            });
      }
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const u = x + i * 68,
          v = z + j * 68;
        trim(u, 2.65, v, 0.15, 5.3, 0.15, ink);
        trim(u, 4.67, v, 0.53, 1.43, 0.53, 0x0a141e);
        trim(u, 5.45, v, 0.81, 0.11, 0.81, ink);
        halo(u, 5.66, v, 4.4, 1, 1);
        lamp(u, 5.565, v, 0.44, 0.1, 0.44, 0xffeedc);
        for (const k of [-1, 0, 1])
          trim(u, 4.67 + k * 0.435, v, 0.69, 0.34, 0.69, 0x172330);
        signalPositions.push({ x: u, z: v });
      }
  }
  function build(i: number, j: number, range: number, query = false) {
    const x = (i + 0.5) * block,
      z = (j + 0.5) * block;
    if (!urban(x, z)) return;
    if (oldTown(x, z)) {
      if (x !== squareLot.x || z !== squareLot.z) return;
      if (!query && !high && range < 540) {
        for (const side of [-1, 1]) {
          for (let v = -6; v <= 6; v++) {
            if (!v) continue;
            tree(x + side * (halfX + 27), z + v * 14, 8 + Math.sin(v));
          }
          for (let row = -4; row <= 4; row++) {
            if (Math.abs(row) < 2) continue;
            for (let k = 0; k < 4; k++) {
              const place = seat(row, k);
              if (place.occupied)
                pedestrians.push({
                  x: x + side * cafeX + place.dx,
                  z: z + 5.2 * row + 1 + place.dz,
                  k: 100 + row * 7 + side * 23 + k,
                  face: place.a + Math.PI,
                  chair: place.r,
                });
            }
          }
          for (let j = -2; j <= 2; j++)
            pair(
              x + j * 48 + side * 3,
              z + side * (8 + 21 * Math.abs(j) + Math.sin(j * 13)),
              j + side * 15,
              0.51 + j * 0.85,
            );
          for (let i = 0; i < 76; i++)
            pedestrians.push({
              x: x + Math.sin(i * 3.75) * (halfX - 27),
              z: z + side * (24 + (halfZ - 34) * Math.sin(i * 6.87) ** 2),
              k: i + 42 * (side > 0 ? 1 : 0),
            });
        }
      }
      return;
    }
    const rand = rng(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 9579);
    rand();
    rand();
    let zone = 0,
      closest = Infinity;
    districts.forEach((p, k) => {
      const distance = Math.hypot(x - p.x, z - p.z);
      if (distance < closest) {
        closest = distance;
        zone = k;
      }
    });
    const near = range < 540,
      mid = range < 1750;
    const station = districts[zone];
    const landmark = reserves.get(x * 100000 + z);
    const core = Math.exp(-closest / 1800);
    const cluster = Math.pow(
      0.5 + 0.25 * Math.sin(x * 0.0013) + 0.25 * Math.cos(z * 0.0015),
      4,
    );
    const plaza =
      zone === 1 &&
      Math.abs(x - station.x) < 240 &&
      z < station.z &&
      z > station.z - 320;
    const park = plaza || rand() < (zone === 1 ? 0.19 : 0.085);
    const lotsHere: {
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
    }[] = [];
    if (near || query) footprints.set(key(i, j), lotsHere);
    if (near && !query && !high) street(x, z, zone);
    if (landmark) {
      if (!query && range < 940) raster(x, z, 87, 80, landmark.h);
      lotsHere.push({ x, z, w: 47, d: 44, h: landmark.h * 1.08 });
      if (near && !query && !high) {
        for (const side of [-1, 1])
          for (let t = -3; t <= 3; t++) {
            tree(x + t * 15, z + side * 54, 9);
            tree(x + side * 56, z + t * 15, 11);
          }
      }
      return;
    }
    if (x === station.x + 80 && z === station.z - 80) {
      for (const [u, v, s] of grove)
        lotsHere.push({
          x: x + u,
          z: z + v,
          w: 3.7 * s,
          d: 3.7 * s,
          h: 29 * s,
        });
      if (near && !query && !high) {
        trim(x, 0.12, z, 117, 0.24, 118, 0x43505a);
        for (let j = -4; j <= 4; j++) {
          lamp(x + j * 13, 0.25, z, 0.087, 0.04, 117, 0xffbe68);
          for (const side of [-1, 1]) {
            tree(x + j * 13, z + side * 51, 7);
            tree(x + side * 51, z + j * 13, 8);
          }
          walker(x + j * 8, z + Math.sin(j) * 44, j);
          trim(x + j * 13, 1.7, z + 49, 0.12, 3.4, 0.12, ink);
          lamp(x + j * 13, 3.5, z + 49, 0.26, 0.5, 0.26, gold);
          halo(x + j * 13, 3.65, z + 49, 5, 1, 1);
        }
      }
      return;
    }
    if (park) {
      if (!query && range < 980 && !high) {
        for (let k = 0; k < 19; k++)
          tree(x + rand() * 100 - 50, z + rand() * 100 - 50, 8 + rand() * 13);
        if (plaza) {
          trim(x, 0.87, z, 88, 1.74, 3, white);
          lamp(x, 1.77, z, 88, 0.1, 2.8, cyan);
          for (const side of [-1, 1]) {
            trim(x + side * 35, 9, z, 1, 18, 1, white);
            trim(x + side * 35, 18, z, 29, 1, 28, white);
          }
        }
      }
      return;
    }
    const density = zone === 2 ? 1.2 : zone === 1 ? 0.68 : 1;
    const parcel = Math.abs(Math.sin(i * 133.83 + j * 159.47) * 275.76) % 1;
    const wide = parcel < 0.21;
    const deep = parcel > 0.82;
    const lots = wide || deep ? 2 : 4;
    const residential = parcel > 0.57 && parcel < 0.77;
    const setback = core > 0.42 && parcel > 0.79 ? 0.46 : 1;
    for (let k = 0; k < lots; k++) {
      const u = x + (wide ? 0 : k % 2 ? 30 : -30),
        v = z + (deep ? 0 : k < (wide ? 1 : 2) ? -30 : 30);
      const w = (wide ? 72 : residential ? 22 : 31) + rand() * (wide ? 32 : 19),
        d = (deep ? 69 : residential ? 22 : 31) + rand() * (deep ? 34 : 19);
      const rawHeight =
        7 +
        3.8 *
          Math.ceil(
            2 +
              rand() * 6 +
              (core * 57 + cluster * 31) *
                Math.pow(rand(), 2) *
                density *
                setback,
          );
      const height = Math.min(
        rawHeight,
        17 + 0.116 * Math.hypot(u - squareLot.x, v - squareLot.z),
      );
      const accent = rand() > 0.5 ? cyan : gold;
      // Stagger retirement using a stable parcel key. Keep a guard band
      // for the distance the camera can travel before the next stream update.
      const rank =
        Math.abs(Math.sin(i * 117.13 + j * 81.83 + k * 21.38) * 1345.33) % 1;
      const cutoff =
        height > 80
          ? 7350 + rank * 1130
          : height < 48 && k % 2
            ? 2750 + rank * 1280
            : 4000 + rank * 4360;
      if (range > cutoff + 620) continue;
      if (near || query)
        lotsHere.push({ x: u, z: v, w: w / 2 + 2, d: d / 2 + 2, h: height });
      if (query) continue;
      if (range < 940) raster(u, v, w * 0.92, d * 0.92, height);
      const podium = lots === 2 && height > 48;
      const base = mid ? (podium ? 16 : 6) : 0;
      // Enclosed pedestrian galleries between paired retail podiums.
      if (near && lots === 4 && k === 0 && (i - j) % 4 === 0) {
        const z0 = z - 30;
        trim(x, 10, z0, 55, 0.56, 6, steel);
        trim(x, 14, z0, 55, 0.42, 6, ink);
        for (const side of [-1, 1]) {
          lamp(x, 10.32, z0 + side * 3, 55, 0.089, 0.07, gold);
          for (let a = -7; a <= 7; a++)
            trim(x + a * 3.6, 12, z0 + side * 2.91, 0.11, 3.96, 0.17, ink);
        }
      }
      if (mid) {
        towers[0](u, 2.95, v, w + 4, 6.1, d + 4);
        ledge(u, 6, v, w + 5, 0.65, d + 5, white);
        edgeLight(u, 5.61, v, w + 4.3, 0.14, d + 4.3, accent);
      }
      if (podium && mid) {
        towers[0](u, 11, v, w + 3, 10, d + 3);
        ledge(u, 16, v, w + 5, 0.68, d + 5, white);
        edgeLight(u, 15.56, v, w + 4, 0.157, d + 4, accent);
      }
      const width = podium ? 0.86 : 1;
      const family =
        height < 29 || residential
          ? 0
          : 1 + (Math.abs(i + 2 * j + k + zone) % 3);
      const form = mid
        ? towers[family]
        : range < 3750
          ? middle[family]
          : far[family];
      form(
        u,
        (height + base) / 2,
        v,
        width * w,
        height - base,
        width * d,
        mid ? undefined : cutoff,
      );
      if (mid) {
        const roof = width * [0.91, 0.55, 0.61, 0.62][family];
        ledge(u, height + 0.29, v, roof * w, 0.66, roof * d, white);
        ledge(u, height + 0.91, v, roof * w * 0.75, 1.1, roof * d * 0.71, ink);
        if (height > 75)
          edgeLight(
            u,
            height + 0.706,
            v,
            w * roof * 0.81,
            0.095,
            d * roof * 0.78,
            accent,
          );
        if (height > 154 && family === 1) {
          const mast = height * 0.083;
          trim(u, height + mast / 2, v, 0.62, mast, 0.62, white);
          lamp(u, height + mast, v, 0.95, 0.95, 0.95, 0xff7958);
        }
      }
      if (near && !high) {
        const board = signs[k === 1 || k === 2 ? zone : 3 + (k % 2)];
        for (const s of [-1, 1]) {
          const ex = u + s * (w / 2 + 2.26),
            ez = v + s * (d / 2 + 2.26);
          for (let l = -1; l <= 1; l++) {
            trim(ex, 2.96, v + l * d * 0.207, 0.61, 5.92, 0.53, ink);
            trim(u + l * w * 0.207, 2.96, ez, 0.53, 5.92, 0.61, ink);
            lamp(
              ex + s * 0.321,
              2.74,
              v + l * d * 0.207,
              0.04,
              4.88,
              0.043,
              0xffcf8a,
            );
            lamp(
              u + l * w * 0.207,
              2.74,
              ez + s * 0.321,
              0.043,
              4.88,
              0.04,
              0xffcf8a,
            );
          }
        }

        const sx = k % 2 ? 1 : -1,
          sz = k < 2 ? -1 : 1;
        if ((i + j + k) % 2 === 0)
          board(u, 7.9, v + sz * (d / 2 + 2.3), 15, 2.8, 0.58);
        if ((i - j + k) % 2 === 0)
          board(
            u + sx * (w / 2 + 2.3),
            7.9,
            v,
            15,
            2.8,
            0.58,
            undefined,
            Math.PI / 2,
          );
        for (const sign of [-1, 1]) {
          const ex = u + sign * (w / 2 + 2.1),
            ez = v + sign * (d / 2 + 2.1);
          if (range < 245) {
            for (const side of [0, 1]) {
              const place = (
                x: number,
                y: number,
                z: number,
                w: number,
                h: number,
                d: number,
                c?: number,
              ) => {
                const draw = c === undefined ? glazing : hardware;
                if (side) draw(ex + sign * z, y, v + x, d, h, w, c);
                else draw(u + x, y, ez + sign * z, w, h, d, c);
              };
              for (const a of [-1, 1]) {
                place(a * 0.64, 1.45, 0.175, 1.23, 2.82, 0.04);
                place(a * 1.86, 1.45, 0.175, 1.05, 2.82, 0.04);
                place(a * 1.29, 1.46, 0.23, 0.083, 2.92, 0.16, steel);
                place(a * 0.12, 1.26, 0.29, 0.034, 1.34, 0.065, 0xc79c60);
              }
              place(0, 2.96, 0.25, 4.84, 0.13, 0.21, steel);
              place(0, 0.046, 0.36, 5.1, 0.092, 0.85, 0x696965);
              place(0, 3.82, 1.2, 7.8, 0.055, 2.45, 0x70513a);
            }
          }
          trim(ex, 1.9, v, 0.3, 3.8, 5, ink);
          trim(u, 1.9, ez, 5, 3.8, 0.3, ink);
          lamp(ex + sign * 0.18, 3.6, v, 0.09, 0.24, 4.7, gold);
          lamp(u, 3.6, ez + sign * 0.18, 4.7, 0.24, 0.09, gold);
          trim(ex + sign, 4, v, 3, 0.34, 8, steel);
          trim(u, 4, ez + sign, 8, 0.34, 3, steel);
        }
      }
    }
  }
  let anchorX = Infinity,
    anchorZ = Infinity,
    high = false;
  function update(p: T.Vector3) {
    revealTowers(p);
    facade.uniforms.altitude.value = p.y;
    facade.uniforms.visibility.value = 5200 + Math.min(24000, p.y * 3);
    let distance = Infinity;
    districts.forEach(({ x, z }, i) => {
      const d = Math.hypot(x - p.x, z - p.z);
      squares[i].visible = d < 2700;
      if (d < distance) {
        distance = d;
        facade.uniforms.district.value = i;
      }
    });

    if (
      high !== p.y > 1350 ||
      Math.abs(anchorX - p.x) > 200 ||
      Math.abs(anchorZ - p.z) > 200
    ) {
      high = p.y > 1350;
      anchorX = Math.round(p.x / block) * block;
      anchorZ = Math.round(p.z / block) * block;
      origin.set(anchorX, anchorZ);
      field.fill(0);
      heights.needsUpdate = true;
      footprints.clear();
      maples.clear();
      routes.length = signalPositions.length = pedestrians.length = 0;
      for (const m of batches) m.count = 0;
      for (let i = -58; i < 58; i++)
        for (let j = -58; j < 58; j++) {
          const r = Math.hypot(i + 0.5, j + 0.5) * block;
          if (r < 9200) build(anchorX / block + i, anchorZ / block + j, r);
        }
      // Distant district silhouettes beyond the individual street grid.
      if (high)
        for (let i = -200; i < 200; i += 3)
          for (let j = -175; j < 175; j += 3) {
            const x = (i + 0.5) * block,
              z = (j + 0.5) * block;
            if (
              !urban(x, z) ||
              oldTown(x, z) ||
              Math.hypot(x - anchorX, z - anchorZ) < 7200
            )
              continue;
            const rand = rng(
              Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 9579,
            );
            const h = 30 + rand() * rand() * 158;
            if (h < 55) continue;
            const style = Math.floor(rand() * 4);
            const size = 32 + rand() * 43;
            far[style](
              x + rand() * 210,
              h / 2,
              z + rand() * 210,
              size,
              h,
              size * (0.71 + rand() * 0.62),
              -8350,
            );
          }
      for (const m of batches) {
        m.visible = true;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    maples.update(p);
    moveFleet(p);
  }
  function moveFleet(eye: T.Vector3) {
    const fleet = batches.slice(dynamicStart);
    stride(pedestrians, eye);
    if (!routes.length) return;
    for (const m of fleet) m.count = 0;

    const cycle = T.MathUtils.euclideanModulo(time.value + 3, 10);
    for (const { x, z } of signalPositions) {
      const east = cycle < 5,
        amber = cycle % 5 > 4.38;
      for (const side of [false, true]) {
        const next = side === east ? (amber ? 0 : -1) : 1;
        signals(
          x,
          4.67 + next * 0.435,
          z,
          side ? 0.71 : 0.263,
          0.25,
          side ? 0.263 : 0.71,
          next === 1 ? 0xff3920 : next === 0 ? gold : 0x55f8ae,
        );
      }
    }
    for (const { x, z, side, dir, phase } of routes) {
      const angle = side ? (dir * Math.PI) / 2 : dir > 0 ? 0 : Math.PI;
      const dx = side ? dir : 0,
        dz = side ? 0 : dir;
      for (let lane = 0; lane < 3; lane++) {
        // Each avenue passes the stop line halfway through its own green phase.
        const meters =
          lane === 2
            ? time.value * 36 + phase + (side ? 0 : 80)
            : time.value * 16 + (side ? 0 : 80) + lane * 15 + phase * 0.17;
        const run = (T.MathUtils.euclideanModulo(meters, 160) - 80) * dir;
        const offset = [2.7, 6.75, 1.6][lane];
        const u = x + (side ? run : 80 + dir * offset),
          v = z + (side ? 80 - dir * offset : run);
        const elevated = lane === 2;
        const transit = lane === 1 && Math.abs(phase) < 28;
        const height =
          (elevated ? 24 + 9 * dir + (side ? 0 : 4) : 1.03) +
          Math.sin(time.value * 1.4 + phase) * 0.072;
        const length = transit
          ? 1.64
          : elevated
            ? 1.35
            : 0.95 + 0.077 * Math.cos(phase);
        const width = transit ? 1.23 : elevated ? 1.36 : 1;
        const color = transit
          ? 0x398e9b
          : [0x9eb4c8, 0x434e61, 0xbb7248, 0x728093, 0xb8b9be][
              Math.floor(Math.abs(phase + lane)) % 5
            ];
        passenger(u, height, v, width, 1, length, color, angle);
        canopy(
          u,
          height,
          v,
          width,
          transit ? 1.78 : 1,
          length,
          0x091625,
          angle,
        );
        passenger(
          u,
          height - 0.215,
          v,
          width * 0.96,
          0.81,
          length * 0.96,
          ink,
          angle,
        );
        if (!elevated)
          shade(u, 0.085, v, 3.6 * width, 1, 7.8 * length, undefined, angle);
        for (const s of [-1, 1]) {
          const wing = s * width * 0.765;
          const sill = s * width * 0.966;
          lights(
            u + dz * sill,
            height - 0.143,
            v - dx * sill,
            0.039,
            0.028,
            2.63 * length,
            transit ? gold : cyan,
            angle,
          );
          if (!elevated)
            for (const end of [-1, 1]) {
              const corner = s * width * 0.76;
              const cx = u + dz * corner + dx * end * 1.82 * length,
                cz = v - dx * corner + dz * end * 1.82 * length;
              lights(cx, height - 0.283, cz, 0.21, 0.059, 0.64, cyan, angle);
            }

          passenger(
            u + dz * wing - dx * length,
            height + 0.25,
            v - dx * wing - dz * length,
            0.088,
            0.28,
            0.37,
            0x283242,
            angle,
          );
          lights(
            u + dz * wing - dx * length * 1.8,
            height + 0.25,
            v - dx * wing - dz * length * 1.8,
            0.088,
            0.048,
            0.39,
            0xff5928,
            angle,
          );
          if (elevated) {
            const fin = wing * 1.53;
            passenger(
              u + dz * fin - dx * length,
              height + 0.11,
              v - dx * fin - dz * length,
              0.38,
              0.44,
              0.62,
              0x8b9caa,
              angle + s * 0.4,
            );
            lights(
              u + dz * fin - dx * length * 1.92,
              height + 0.09,
              v - dx * fin - dz * length * 1.92,
              0.33,
              0.11,
              0.09,
              cyan,
              angle,
            );
          }
          const advance = (s === 1 ? 2.54 : -2.51) * length,
            sideways = s * 0.978 * width;
          lights(
            u + dx * advance,
            height + (s > 0 ? -0.1 : 0),
            v + dz * advance,
            1.22 * width,
            0.067,
            0.068,
            s > 0 ? 0xe0ffff : 0xff3524,
            angle,
          );
          lights(
            u + dz * sideways,
            height - 0.1,
            v - dx * sideways,
            0.055,
            0.047,
            2.6 * length,
            transit ? gold : cyan,
            angle,
          );
          passenger(
            u + dz * sideways - dx * 0.46,
            height - 0.04,
            v - dx * sideways - dz * 0.46,
            0.17,
            0.52,
            0.52,
            color,
            angle,
          );
          lights(
            u + dz * sideways - dx * 1.76,
            height - 0.046,
            v - dx * sideways - dz * 1.76,
            0.21,
            0.095,
            0.18,
            0xff5633,
            angle,
          );
        }
      }
    }
    for (const m of fleet) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  function blocked(p: T.Vector3, pad = 0) {
    if (oldTown(p.x, p.z)) return squareBlocked(p.x, p.y, p.z, pad);
    if (p.y > 720 || !urban(p.x, p.z)) return false;
    const i = Math.floor(p.x / block),
      j = Math.floor(p.z / block);
    if (!footprints.has(key(i, j))) build(i, j, 0, true);
    return !!footprints
      .get(key(i, j))
      ?.some(
        (o) =>
          Math.abs(p.x - o.x) < o.w + pad &&
          Math.abs(p.z - o.z) < o.d + pad &&
          p.y < o.h + 4 + pad,
      );
  }
  return { update, blocked };
}
