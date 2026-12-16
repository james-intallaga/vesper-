import { cafeX, plaza } from "./court";
import * as T from "three";
import { earthRadius, radius } from "./dimensions";
const { sin, cos, PI, asin, acos, max, min } = Math;
const smooth = T.MathUtils.smoothstep;
export const drySeconds = 10800,
  period = 14400;
const day = 86400,
  tau = 2 * PI;

// A projected sky in the rotating habitat. Equinoctial sun and inclined
// lunar orbit in equatorial coordinates. +X east, +Y up, -Z north.
export function skyAt(
  seconds: number,
  altitude: number,
  latitude = (46 * PI) / 180,
) {
  const h = tau * (seconds / day - 0.5);
  const elongation = (tau * seconds) / (29.53059 * day) + 2.18;
  const inclination = 0.0898 * sin((tau * seconds) / (27.21222 * day));
  const local = (angle: number, dec: number) =>
    new T.Vector3(
      -cos(dec) * sin(angle),
      sin(latitude) * sin(dec) + cos(latitude) * cos(dec) * cos(angle),
      sin(latitude) * cos(dec) * cos(angle) - cos(latitude) * sin(dec),
    );
  const sun = local(h, 0),
    moon = local(h - elongation, inclination);
  const dip = acos(earthRadius / (earthRadius + max(0, altitude)));
  const solar = asin(sun.y) + dip,
    lunar = asin(moon.y) + dip;
  const dayLight = smooth(solar, -0.105, 0.17);
  const phase = (1 - sun.dot(moon)) * 0.5;
  return { sun, moon, dip, solar, lunar, dayLight, phase };
}

// Each four-hour front has a warped arrival time in metres of habitat.
// The integral of a parabolic pulse is 3u²-2u³. Retain the larger
// remaining film across the current and previous front, even off screen.
function frontAt(x: number, z: number, slot: number) {
  const a = ((slot % 4096) + 4096) % 4096;
  return (
    7200 +
    3410 * sin(0.00142 * x + 0.00057 * z + a * 2.71) +
    1660 * cos(0.00237 * z - 0.00077 * x + a * 1.49) +
    540 * sin(0.0041 * x + 0.0037 * z - a * 0.93)
  );
}
// A dry front can pass a neighbourhood without resetting its drying timer.
function humidity(x: number, z: number, slot: number) {
  const a = ((slot % 4096) + 4096) % 4096;
  return 1 - smooth(cos(0.001 * x + 0.0013 * z + a * 2.4), 0.32, 0.83);
}
export function stormAt(x: number, z: number, seconds: number) {
  const slot = Math.floor(seconds / period),
    elapsed = seconds - period * slot;
  const age = elapsed - frontAt(x, z, slot);
  const previous = elapsed + period - frontAt(x, z, slot - 1);
  const film = (t: number) =>
    smooth(t, -540, 540) * max(0, 1 - max(t - 540, 0) / drySeconds);
  const strength = humidity(x, z, slot);
  return {
    rain: strength * max(0, 1 - (age / 540) ** 2),
    cloud: (0.25 + 0.75 * strength) * (1 - smooth(Math.abs(age), 370, 1120)),
    wet: max(strength * film(age), humidity(x, z, slot - 1) * film(previous)),
    age,
  };
}
export function weatherAt(x: number, z: number, y: number, seconds: number) {
  const sky = skyAt(seconds, y),
    storm = stormAt(x, z, seconds);
  const temp = 3.35 + 2.4 * sky.dayLight - 1.4 * storm.cloud - 0.0065 * y;
  const solid = 1 - smooth(temp, -0.35, 1.4);
  return {
    ...sky,
    ...storm,
    temp,
    snow: solid * storm.rain,
    rain: storm.rain * (1 - solid),
  };
}
export const climate = {
  frontTime: { value: new T.Vector2() },
  sunAxis: { value: new T.Vector3() },
  moonAxis: { value: new T.Vector3() },
  skyUp: { value: new T.Vector3(0, 1, 0) },
  horizonDip: { value: 0 },
  daylight: { value: 1 },
  overcast: { value: 0 },
  sunPower: { value: 1 },
};
export const moistureShader = `
uniform vec2 frontTime;
// Randomly phased drop impacts. A circular capillary wave expands from
// each impact and decays before it reaches the boundary of its cell.
vec2 impact(vec2 p){
 vec2 grid=p*3.7,cell=floor(grid);
 float id=fract(sin(dot(mod(cell,193.),vec2(4.71,19.7)))*1743.4);
 float life=fract(frontTime.x*2.1+id*43.);
 vec2 delta=fract(grid)-.5+.23*vec2(id-.5,fract(id*23.)-.5);
 float d=length(delta);
 float wave=1.-smoothstep(.01,.06,abs(d-life*.37));
 return delta/max(.01,d)*wave*(1.-life);
}
float arrival(vec2 p,float a){
 return 7200.+3410.*sin(dot(p,vec2(.00142,.00057))+a*2.71)
 +1660.*cos(dot(p,vec2(-.00077,.00237))+a*1.49)
 +540.*sin(dot(p,vec2(.0041,.0037))-a*.93);
}
float waterFilm(float age){
 return smoothstep(-540.,540.,age)*max(0.,1.-max(age-540.,0.)/10800.);
}
float humidity(vec2 p,float a){
 return 1.-smoothstep(.32,.83,cos(dot(p,vec2(.001,.0013))+a*2.4));
}
vec2 moisture(vec2 p){
 float age=frontTime.x-arrival(p,frontTime.y);
 float prior=mod(frontTime.y+4095.,4096.);
 float old=frontTime.x+14400.-arrival(p,prior);
 float strength=humidity(p,frontTime.y);
 return vec2(max(strength*waterFilm(age),humidity(p,prior)*waterFilm(old)),strength*max(0.,1.-age*age/291600.));
}
`;
export function atmosphere(
  scene: T.Scene,
  sun: T.DirectionalLight,
  fill: T.HemisphereLight,
  earth: boolean,
) {
  const moon = new T.DirectionalLight(0x9ebfff, 0);
  scene.add(moon);
  const particles = new T.InstancedBufferGeometry();
  particles.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  );
  particles.setIndex([0, 1, 2, 1, 3, 2]);
  const seeds = new Float32Array(4 * 8500);
  for (let i = 0; i < seeds.length; i++)
    seeds[i] =
      ((Math.imul(i + 19, 1664525) ^ Math.imul(i * i + 37, 1103515245)) >>> 0) /
      4294967296;
  particles.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 4));
  const uniforms = {
    clock: { value: 0 },
    solid: { value: 0 },
    amount: { value: 0 },
    origin: { value: new T.Vector3() },
    ...climate,
  };
  const showers = new T.Mesh(
    particles,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms,
      vertexShader: `attribute vec4 seed;uniform float clock,solid,amount;
    uniform vec3 origin,skyUp;varying vec2 uvDrop;varying float visibility;
    void main(){
      float flake=step(seed.w,solid);
      float speed=mix(6.+seed.x*4.,.63+seed.y*.75,flake);
      vec3 vel=vec3(1.64,-speed,.68);
      vec3 wind=vec3(.46,.0,.25)*sin(clock*1.23+seed.z*12.)+flake*vec3(.34,0.,.45)*cos(seed.x*47.+clock*1.72);
      vec3 pos=mod(seed.xyz*32.+vel*clock+wind-origin+16.,32.)-16.;
      vec4 view=modelViewMatrix*vec4(pos,1.);
      float dist=length(pos);
      vec2 dir=(modelViewMatrix*vec4(vel,0.)).xy;
      dir/=max(.001,length(dir));
      float width=max(.002,dist*.00068)*(1.+flake*(.33+.84*seed.z));
      view.xy+=dir*position.y*mix(speed*.016,width*1.6,flake)+vec2(-dir.y,dir.x)*position.x*width*(1.+flake);
      visibility=(1.-smoothstep(10.,16.,dist))*smoothstep(.35,1.5,dist)*mix(.32,.84,flake)*min(1.,amount*5.);
      vec3 world=origin+pos;
      float row=round((world.z-${plaza.z + 1}.)/5.2);
      if(world.y<2.5&&abs(row)>=2.&&abs(row)<=4.&&length(vec2(abs(world.x-${plaza.x}.)-${cafeX}.,world.z-${plaza.z + 1}.-row*5.2))<2.08)visibility=0.;
      uvDrop=position.xy;
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `uniform float daylight; varying vec2 uvDrop; varying float visibility;
    void main(){gl_FragColor=vec4(mix(vec3(.44,.58,.76),vec3(.92,.96,1.),daylight),visibility*(1.-smoothstep(.04,1.,dot(uvDrop,uvDrop))));}`,
    }),
  );
  showers.frustumCulled = false;
  showers.renderOrder = 20;
  scene.add(showers);
  const warm = new T.Color(0xffad67),
    white = new T.Color(0xfff6e6);
  return (
    p: T.Vector3,
    s: number,
    t: number,
    hide: boolean,
    suspended = false,
  ) => {
    if (suspended) {
      showers.visible = false;
      moon.intensity = 0;
      fill.color.setHex(0xffefdc);
      fill.intensity = 1.72;
      scene.environmentIntensity = 0.66;
      return;
    }
    const w = weatherAt(p.x, p.z, p.y, s);
    const slot = Math.floor(s / period);
    climate.frontTime.value.set(
      s - slot * period,
      ((slot % 4096) + 4096) % 4096,
    );
    const angle = earth ? 0 : -p.z / radius;
    const axis = new T.Vector3(1, 0, 0);
    climate.skyUp.value.set(0, 1, 0).applyAxisAngle(axis, angle);
    climate.sunAxis.value.copy(w.sun).applyAxisAngle(axis, angle);
    climate.moonAxis.value.copy(w.moon).applyAxisAngle(axis, angle);
    climate.horizonDip.value = w.dip;
    climate.daylight.value = w.dayLight;
    climate.overcast.value = w.cloud;
    climate.sunPower.value =
      smooth(w.solar, -0.00465, 0.00465) * (1 - 0.94 * w.cloud);
    sun.position.copy(climate.sunAxis.value);
    sun.color.copy(warm).lerp(white, smooth(w.solar, 0.02, 0.56));
    sun.intensity =
      climate.sunPower.value * (1.22 + 1.48 * smooth(w.solar, 0, 0.59));
    moon.position.copy(climate.moonAxis.value);
    moon.intensity =
      0.48 *
      w.phase *
      smooth(w.lunar, -0.0045, 0.0045) *
      (1 - w.dayLight) *
      (1 - 0.87 * w.cloud);
    fill.intensity = 0.42 + 1.23 * w.dayLight - 0.31 * w.cloud * w.dayLight;
    fill.color.setHex(0x90afff).lerp(white, w.dayLight * (1 - 0.44 * w.cloud));
    scene.environmentIntensity =
      (!earth && scene.userData.urban && !hide ? 0.98 : 0.66) *
      (0.34 + 0.58 * w.dayLight);
    uniforms.origin.value.copy(p);
    uniforms.clock.value = t;
    const amount = w.snow + w.rain;
    uniforms.amount.value = amount;
    uniforms.solid.value = w.snow / max(0.00001, amount);
    particles.instanceCount = Math.floor((seeds.length / 4) * amount);
    showers.visible = !hide && amount > 0.001 && p.y < 1450;
    showers.position.copy(p);
    showers.rotation.x = angle;
    if (!earth)
      showers.position.set(
        p.x,
        radius - (radius - p.y) * cos(angle),
        -(radius - p.y) * sin(angle),
      );
    return w;
  };
}
