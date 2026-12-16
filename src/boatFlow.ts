import { T, noise } from "./kit";
import { transom } from "./yachtDimensions";

// Local shallow surface layer riding on top of the long waves in wake.ts.
// RG = horizontal velocity (m/s), B = bubble density, A = elevation (m).
// Backtrace transport as in GPU Gems 38, then advance gravity and continuity
// with a centred flux and numerical diffusion. c=sqrt(g*.60)=2.43 m/s;
// dt=.025 s, dx=.12 m, Courant number .506 (below 1/sqrt(2)).
export function boatFlow(
  floor: T.ShaderMaterial,
  shoal: T.Texture,
  patch: T.Vector3,
) {
  const size = 384,
    span = 46.08;
  const origin = new T.Vector2();
  const enabled = (floor.uniforms.flowEnabled = { value: false as boolean });
  const output = (floor.uniforms.flowMap = { value: null as T.Texture | null });
  floor.uniforms.flowOrigin = { value: origin };
  const target = () =>
    new T.WebGLRenderTarget(size, size, {
      type: T.HalfFloatType,
      depthBuffer: false,
    });
  let read = target(),
    write = target(),
    valid = false;
  const uniforms = {
    previous: { value: read.texture },
    shoal: { value: shoal },
    area: { value: patch },
    offset: { value: new T.Vector2() },
    origin: { value: origin },
    clearField: { value: true },
    hull: { value: new T.Vector4() },
    drive: { value: new T.Vector4() },
    clock: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 st; void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:
      noise +
      `
      varying vec2 st;
      uniform sampler2D previous,shoal;
      uniform vec2 offset,origin;
      uniform vec3 area;
      uniform vec4 hull,drive;
      uniform float clock;
      uniform bool clearField;
      vec4 sampleFlow(vec2 uv){
        if(clearField||any(greaterThan(abs(uv-.5),vec2(.499))))return vec4(0.);
        return texture2D(previous,uv);
      }
      void main(){
        vec2 q=origin+st*46.08;
        float depth=texture2D(shoal,(q-area.xy)/area.z).r;
        if(depth<.01){gl_FragColor=vec4(0.);return;}
        vec2 uv=st+offset;
        vec2 back=uv-sampleFlow(uv).xy*(.025/46.08);
        vec4 a=sampleFlow(back);
        vec2 d=vec2(1./384.,0.);
        vec4 l=sampleFlow(back-d),r=sampleFlow(back+d);
        vec4 b=sampleFlow(back-d.yx),u=sampleFlow(back+d.yx);
        vec4 diff=(l+r+b+u)*.25-a;
        vec2 grad=vec2(r.a-l.a,u.a-b.a)/.24;
        float div=(r.x-l.x+u.y-b.y)/.24;
        vec2 vel=(a.xy+.56*diff.xy-.24525*grad)*.982;
        float h=(a.a+.56*diff.a-.015*div)*.983;
        vec2 aft=hull.zw,side=vec2(aft.y,-aft.x),p=q-hull.xy;
        float x=dot(p,side),z=dot(p,aft);
        float speed=drive.x, power=drive.y, contact=drive.z;
        float behind=(z+contact)*sign(speed);
        float chop=n(q*2.2-1.45*clock)-.5;
        float chine=abs(x)-1.32-.2*max(0.,behind)-.14*chop;
        float bow=exp(-chine*chine*6.)*smoothstep(-.65,.28,behind)*(1.-smoothstep(.5,4.,behind));
        float prop=z-${transom.toFixed(4)};
        float jet=exp(-pow(abs(abs(x)-.89+.23*chop),2.)*6.)*
          (1.-smoothstep(.18,1.45+.025*abs(speed),abs(prop)));
        float load=power*(1.+drive.w*.48);
        vec2 push=side*sign(x)*bow*4.2+aft*sign(speed)*jet*6.6;
        vel+=load*(push+vec2(chop,n(q*3.1+clock)-.5)*(bow+jet)*3.)*.38;
        vel*=min(1.,7./max(.001,length(vel)));
        // Air entrainment at converging fronts and in the two propeller jets.
        float foam=a.b*.986+.035*diff.b+.044*smoothstep(1.,6.,-div);
        foam+=load*(.26*bow+.39*jet)*(.87+.62*chop);
        float fade=smoothstep(.01,.19,depth)*(1.-smoothstep(.41,.495,max(abs(st.x-.5),abs(st.y-.5))));
        gl_FragColor=vec4(vel,clamp(foam,0.,1.),clamp(h,-.23,.29))*fade;
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new T.Camera();
  return {
    reset() {
      enabled.value = valid = false;
      output.value = null;
    },
    step(
      renderer: T.WebGLRenderer,
      p: T.Vector3,
      yaw: number,
      speed: number,
      power: number,
      contact: number,
      impact: number,
      t: number,
    ) {
      if (!renderer.extensions.has("EXT_color_buffer_float")) return;
      const x = patch.x + span * 0.5,
        z = patch.y + span * 0.5;
      uniforms.offset.value.set((x - origin.x) / span, (z - origin.y) / span);
      origin.set(x, z);
      uniforms.clearField.value = !valid;
      uniforms.clock.value = t;
      uniforms.hull.value.set(p.x, p.z, Math.sin(yaw), Math.cos(yaw));
      uniforms.drive.value.set(speed, power, contact, impact);
      uniforms.previous.value = read.texture;
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(write);
      renderer.render(quad, camera);
      renderer.setRenderTarget(old);
      [read, write] = [write, read];
      output.value = read.texture;
      enabled.value = valid = true;
    },
    dispose() {
      read.dispose();
      write.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
