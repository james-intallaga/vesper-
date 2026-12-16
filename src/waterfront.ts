import { T, V, mesh, rng, batch, lit, glow } from "./kit";
import { curve, bendInstances } from "./habitat";

// Loft rounded plans. Carry arc distance around each storey so that
// glass modules follow the corners without stretching or repeating faces.
export function skyline(scene: T.Scene, sites: number[][]) {
  const rand = rng(710),
    pos: number[] = [],
    uv: number[] = [],
    meta: number[] = [],
    indices: number[] = [];
  const n = 48;
  for (const [x, z, h, w] of sites) {
    const angle = rand() * 0.71,
      aspect = 0.61 + 0.42 * rand(),
      style = rand(),
      tall = h > 145;
    const e = style < 0.26 ? 0.89 : style < 0.69 ? 0.27 : 0.5;
    const shape = (a: number) => Math.sign(a) * Math.abs(a) ** e;
    const bend = tall ? (rand() - 0.5) * w * 0.68 : 0;
    const twist = tall && style > 0.45 ? 0.68 : 0;
    const cap = rand() * 0.22;
    const stepped = style > 0.67;
    const floors = Math.max(5, Math.round(h / 3.7));
    const tint = rand();
    function ring(y: number, r: number) {
      const start = pos.length / 3;
      const a = angle + y * twist,
        c = Math.cos(a),
        s = Math.sin(a);
      let u = 0,
        lx = 0,
        lz = 0;
      for (let j = 0; j <= n; j++) {
        const t = (2 * Math.PI * (j % n)) / n;
        const dx = w * 0.5 * shape(Math.cos(t)),
          dz = w * aspect * 0.5 * shape(Math.sin(t));
        if (j) u += Math.hypot(dx - lx, dz - lz);
        lx = dx;
        lz = dz;
        pos.push(
          x + bend * y * y + r * (dx * c + dz * s),
          h * y,
          z + r * (dz * c - dx * s),
        );
        uv.push(u, y * floors);
        meta.push(tint, style, y);
        if (y > 0 && j) {
          const k = start + j;
          indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
        }
      }
    }
    const levels=Math.max(2,Math.round(floors/(style>.54?3:5)))
    const shapeAt=(y:number)=>1-y*y*cap+(stepped?-.077*Math.floor(y*3):.07*Math.sin(y*6.28))
    ring(0,1.19)
    ring(.5/levels,1.19)
    ring(.54/levels,1.03)
    for(let i=1;i<=levels;i++){
      const y=i/levels,r=shapeAt(y)
      const lip=(style>.61?1.62:.87)/w
      ring(y-1.06/h,r)
      ring(y-.85/h,r+lip)
      ring(y-.25/h,r+lip)
      ring(y,r)
    }
    ring(1.0001,0)
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("info", new T.Float32BufferAttribute(meta, 3));
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
 attribute vec3 info;
 varying vec3 p,id;
 varying vec2 tile;
 void main(){p=position;id=info;tile=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,
    fragmentShader: `
 varying vec3 p,id;
 varying vec2 tile;
 float rand(vec2 v){vec3 f=fract(v.xyx*vec3(.1031,.103,.0973));f+=dot(f,f.yzx+33.33);return fract((f.x+f.y)*f.z);}
 void main(){
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 vec3 eye=normalize(cameraPosition-p),r=reflect(-eye,normal);
 vec2 q=tile*vec2(.5,1.),fw=max(fwidth(q),vec2(.0001));
 vec2 bay=floor(q);
 float seed=floor(id.x*200.);
 float suite=rand(vec2(floor(bay.x/3.),bay.y)+seed);
 float blind=rand(bay+seed);
 vec2 bar=abs(fract(q)-.5);
 vec2 frame=smoothstep(vec2(.474,.418)-fw*.5,vec2(.474,.418)+fw*.5,bar);
 float floorband=mod(bay.y,6.)<.5&&id.y>.36?.88:.23;
 vec3 tint=mix(vec3(.031,.072,.127),vec3(.185,.26,.35),id.x);
 float height=clamp(.39+r.y*1.9+.42*id.z,.03,1.);
 float sun=pow(max(0.,dot(r,normalize(vec3(-.42,.14,-.9)))),30.);
 vec3 pane=tint*(.29+height*.64)+vec3(.85,.36,.11)*sun;
 float lit=smoothstep(.73,.78,suite)*(.45+.55*blind);
 vec3 lamps=mix(vec3(1.,.49,.19),vec3(.68,.829,1.),step(.85,suite)*id.y);
 pane+=lamps*lit*(.29+.57*step(fract(q.y),.68+.23*blind));
 vec3 metal=mix(vec3(.058,.079,.095),vec3(.69,.73,.76),floorband)*(.53+.37*normal.y+.29*normal.z);
 float ribs=1.-smoothstep(.025,.044+fw.x*.086,abs(fract(q.x*.25)-.5));
 float shine=pow(max(0.,dot(normalize(vec3(-.6,.26,-.8)),r)),9.);
 float lamp=step(.886,fract(q.y))*step(.18,fract(q.x))*step(fract(q.x),.82);
 pane+=vec3(.96,.68,.39)*lamp*lit*.62;
 pane+=vec3(.15,.21,.29)*smoothstep(.09,.47,r.y)+shine*vec3(.54,.31,.17);
 pane*=.68+.32*smoothstep(.0,.28,fract(q.y));
 vec3 detail=mix(pane,metal,max(frame.x*.69,frame.y));
 detail=mix(detail,vec3(.41,.51,.57)+shine*.32,ribs*(.26+.57*id.y));
 if(normal.y<-.22)detail=vec3(.054,.079,.098)+vec3(.57,.29,.13)*step(.76,fract(q.x*.5));
 vec3 col=mix(detail,tint*.67+vec3(.1,.065,.033),smoothstep(.39,1.61,max(fw.x,fw.y)));
 if(normal.y>.45)col=vec3(.47,.55,.59);
 if(id.z>.99&&normal.y<.4)col=mix(vec3(.65,.71,.74),vec3(1.,.57,.23),smoothstep(.995,.999,id.z));
 if(id.z<.078)col+=lamps*step(.47,suite)*.19;
 col*=.48+.52*smoothstep(.0,.24,id.z);
 col=mix(col,vec3(.25,.32,.415),1.-exp(-.000000115*dot(p-cameraPosition,p-cameraPosition)));
 gl_FragColor=vec4(col,1.);
 }`,
  });
  mesh(scene, curve(g), mat);
  const high = sites.filter((a) => a[2] > 149);
  if (high.length)
    for (const top of [false, true]) {
      const m = batch(
        scene,
        top
          ? new T.SphereGeometry(1, 6, 4)
          : new T.CylinderGeometry(0.14, 0.53, 1, 7),
        top ? glow(0xff6745) : lit(0x64768b, 0.52, 0.36),
        high.length,
        (o, i) => {
          const [x, z, h] = high[i],
            l = 9 + 17 * Math.abs(Math.sin(z));
          o.position.set(x, h + (top ? l : l / 2), z);
          o.scale.setScalar(top ? 0.64 : 1);
          if (!top) o.scale.y = l;
        },
      );
      bendInstances(m);
    }
}

export function truss(parent: T.Group, arch: T.Vector3[], side: number) {
  const members: [T.Vector3, T.Vector3, number][] = [];
  for (let i = 1; i < arch.length; i++) {
    const a = arch[i - 1],
      b = arch[i],
      c = a.clone(),
      d = b.clone();
    c.y += 7.3 + 0.085 * (74 - a.y);
    d.y += 7.3 + 0.085 * (74 - b.y);
    members.push([c, d, 1.32], i % 2 ? [a, d, 0.87] : [c, b, 0.87], [
      a,
      c,
      0.6,
    ]);
    if (side === 1) members.push([c, new V(d.x, d.y, -d.z), 0.65]);
  }
  batch(
    parent,
    new T.BoxGeometry(),
    lit(0x354550, 0.58, 0.39),
    members.length,
    (o, i) => {
      const [a, b, w] = members[i];
      o.position.lerpVectors(a, b, 0.5);
      o.scale.set(w, w, a.distanceTo(b) + 0.45);
      o.lookAt(b);
    },
  );
}
