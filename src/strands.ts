import { T, V, rng, time } from "./kit";
import { climate } from "./climate";

// Hide the original cut, including the short temple panels. The animated
// chains that formerly carried the long panels now guide individual hairs.
export function goldenHair(root: T.Group, wet: boolean, firelit = false) {
  const old = root.getObjectByName("SwordAndShiled_Hair");
  if (!(old instanceof T.SkinnedMesh)) return;
  const bones = ["B", "B_L_", "B_R_"].flatMap((prefix, i) =>
    ["01", "02", "03", "04", "05", i ? "End" : "_End"].map(
      (s) => root.getObjectByName("Bone_hair_" + prefix + s)!,
    ),
  );
  if (!bones.every(Boolean)) return;
  old.visible = false;
  const head = root.getObjectByName("head")!;
  root.updateMatrixWorld(true);
  const bind = head.matrixWorld.clone().invert().multiply(root.matrixWorld);
  const neck = head.parent!;
  const neckBind = neck.matrixWorld.clone().invert().multiply(root.matrixWorld);
  const collar = new T.Matrix4();
  const scalp = new T.Matrix4();
  const count = 10000,
    steps = 48,
    random = rng(39813);
  const g = new T.InstancedBufferGeometry();
  const samples = new Float32Array((steps + 1) * 3);
  for (let i = 0; i <= steps; i++) samples[i * 3] = i / steps;
  g.setAttribute("position", new T.BufferAttribute(samples, 3));
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  g.setAttribute("strand", new T.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = count;
  bones.push(
    root.getObjectByName("spine_03")!,
    root.getObjectByName("pelvis")!,
  );
  const points = bones.map(() => new V());
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      collar: { value: collar },
      guide: { value: points },
      scalp: { value: scalp },
      clock: time,
      running: { value: 0 },
      daylight: climate.daylight,
      wet: { value: wet },
      firelit: { value: firelit },
    },
    vertexShader: `
    attribute vec4 strand;
    uniform vec3 guide[20];uniform mat4 scalp,collar;
    uniform float clock,daylight,running;
    uniform bool wet, firelit;
    varying vec3 fibre; varying float coverage;
    vec3 knot(int k,int side,float spread){
      return mix(guide[k],guide[side+k],spread);
    }
    void main(){
      bool fringe=strand.x<.26;
      float a=fringe?strand.x/.13-1.:(strand.x-.26)/.37-1.;

      int start=a<0.?12:6;
      // Neighbouring roots follow the same wave with slightly different delays.
      float phase=13.*a+1.2*sin(a*9.)+.6*strand.z;
      float layer=strand.z-.5;
      float u=max(0.,(position.x-.29)/.71);
      // Stagger ends by lock and layer, keeping the longest fibres on the guides.
      float groupWave=sin(24.*a+1.6*sin(8.*a)+layer);
      float lengthBias=.042*groupWave+.025*cos(phase)-.047*a*a;
      float t=u*min(1.,.76+.186*strand.y+lengthBias-.092*strand.z+.105*pow(strand.w,5.));
      float s=5.*t;
      int k=min(4,int(s));
      float f=s-float(k);
      float spread=abs(a)*(.88+.16*strand.w);
      vec3 p0=knot(max(0,k-1),start,spread),p1=knot(k,start,spread);
      vec3 p2=knot(k+1,start,spread),p3=knot(min(5,k+2),start,spread);
      vec3 m1=k==0?p2-p1:.5*(p2-p0);
      vec3 m2=k==4?p2-p1:.5*(p3-p1);
      vec3 p=mix(p1,p2,f*f*(3.-2.*f))+f*(1.-f)*((1.-f)*m1-f*m2);
      float wave=clock*(wet?1.45:2.15)-4.3*t+.48*a;
      float curl=sin(phase+u*7.+.56*sin(wave));
      float fly=pow(strand.z,16.);
      float volume=(.012+.033*sin(3.14159*t)+.023*t)*(1.+fly*.45);
      p.x+=volume*(.39*a+.22*curl)+u*u*(.024*sin(wave)+.018*sin(phase+wave));
      p.x+=.006*sin(strand.w*31.+u*9.);
      p.z-=.012+.019*(1.-a*a)+.023*strand.z+.007*curl;
      p.z+=u*(.016*cos(wave+phase)+.012*sin(u*11.+phase));
      if(wet)p.z+=.096*u;
      // Arc from a narrow parting, hugging the skull before the dynamic lengths.
      float v=position.x/.29;
      float lat=mix(-.52-.29*strand.y,1.68,min(1.,v));
      float lon=a*(.47+1.04*smoothstep(-.98,1.1,lat))+.045*(strand.w-.5);
      float radius=.096+.006*strand.z+.003*smoothstep(-.55,.8,lat);
      vec3 cap=(scalp*vec4(radius*sin(lon),1.582+radius*1.05*cos(lat)*cos(lon),.019-radius*sin(lat)*cos(lon),1.)).xyz;
      // Round the nape towards the wind-blown guides rather than hinging
      // every strand along one horizontal seam.
      float w=smoothstep(.163+.025*strand.z,.4+.055*strand.y,position.x);
      cap.z-=.019*smoothstep(.18,.31,position.x);
      p=mix(cap,p,w);
      if(!wet){
        // Follow the back from nape to waist at rest. Wind lifts the
        // lengths away from this profile as the guide chains stream aft.
        float lift=smoothstep(.105,.34,guide[0].z-guide[5].z);
        float flow=max(running,lift);
        float back=mix(guide[18].z,guide[19].z,smoothstep(.28,.88,t));
        float flank=smoothstep(.5,1.,abs(a));
        float ripple=sin(10.*t+2.6*a+sin(wave)*.68+layer*1.8);
        float rest=mix(guide[0].z-.031,back-.115,smoothstep(.0,.44,t));
        rest+=.029*flank+.043*layer+.019*ripple-.015*sin(4.9*t);
        rest+=t*t*(.026*sin(wave+phase*.3)+.014*cos(phase+wave));
        float fall=mix(rest,p.z,flow);
        p.z=mix(p.z,fall,smoothstep(.215,.41,position.x));
        p.x+=w*(.008*ripple+.014*t*sin(wave+phase*.4)+.013*groupWave*sin(10.*t+wave*.4));
        p.x+=t*t*(.029*sin(wave*.81)+.014*sin(3.*wave*.56+phase));
        p.z+=t*t*(.018*cos(wave*.87+a*5.)+.019*sin(phase+wave));
        // Let the lower lengths converge as they clear the shoulders.
        p.x=mix(p.x,guide[0].x+.78*(p.x-guide[0].x),smoothstep(.26,.86,t));
        p.x*=1.-.14*flow*smoothstep(.02,.44,t);
        vec3 trail=guide[0]+vec3(.092*a+.012*ripple+.017*t*groupWave,-.143*t+.025*sin(wave+phase*.3),-.059-.465*t+.026*layer+.012*curl);
        p=mix(p,trail,running*smoothstep(.18,.44,position.x));
        // Wind travels from the nape to the ends, delayed between neighbouring locks.
        float gust=wave-3.4*t+1.8*a+groupWave*.72;
        p.y+=flow*t*(.019*sin(gust)+.023*layer+.007*sin(phase+gust));
        p.x+=flow*t*(.021*cos(gust)+.011*curl);
        // The sheltered layers hang lower than the exposed surface.
        float wind=flow*(1.-.87*running)*smoothstep(.21,.57,position.x);
        float weight=.085+.053*strand.z+.017*sin(phase);
        p.y+=wind*(-weight*(.38+.62*t)+.024*sin(1.2*wave+phase*.45));
        p.z+=wind*(weight*.32+.022*cos(wave+phase*.7));
        // Longer temple sections bridge the gap below the ears.
        float side=smoothstep(.66,.99,abs(a))*(1.-flow);
        p.z+=side*.022*smoothstep(.21,.39,position.x)*(1.-smoothstep(.06,.54,t));
        p.x+=side*a*.012*sin(3.14*min(1.,2.6*t));
      }
      // The inner layer follows the neck through head turns. Outer locks
      // peel away earlier so the wind can still lift the lengths.
      if(!fringe){
        float inner=1.-smoothstep(.12,.55,strand.z);
        float down=smoothstep(.265,.545,position.x);
        float arc=a*1.44;
        float radius=.057+.027*strand.z+.022*down;
        vec3 contour=vec3(radius*sin(arc),1.557-.57*(position.x-.29),
                          .015-radius*cos(arc)-.015*down);
        vec3 nape=(collar*vec4(contour,1.)).xyz;
        float hold=smoothstep(.22,.36,position.x)*
          (1.-smoothstep(.515,.71+.045*strand.y,position.x));
        p=mix(p,nape,inner*hold);
      }
      if(fringe){
        // Sweep away from a slightly offset part along the scalp ellipsoid.
        float edge=sign(a);
        float b=abs(a);
        float lock=b+.011*sin(63.*b+edge);
        bool longSide=b>.38;
        float q=longSide?min(1.,position.x/.29):position.x;
        float fan=min(1.,lock/.38);
        float temple=max(0.,(lock-.38)/.62);
        float end=longSide?1.94+.07*layer:
          1.44+.12*fan+.46*pow(fan,2.)+.105*layer+.085*(strand.y-.5)+.028*sin(43.*a);
        float angle=longSide?1.04+temple*.82:.365+.725*fan-.13*edge*(1.-fan)+.19*layer+.14*(strand.y-.5);
        float part=-.14+.03*strand.z;
        float startArc=.95-1.05*b+.12*layer;
        vec3 from=vec3(part,cos(startArc),sin(startArc));
        vec3 to=vec3(sin(end)*sin(angle)*edge,cos(end),sin(end)*cos(angle));
        vec3 dir=normalize(mix(from,to,q));
        dir.x-=edge*.098*sin(q*3.14159)*(1.-fan);
        dir=normalize(dir);
        float r=.097+.006*strand.z+.005*sin(q*3.14)+.002*sin(35.*a)+.002*fly;
        vec3 tip=vec3(0.,1.591,.021)+r*dir;
        // Turn the temple locks around the skull above the ears. Keep the
        // tuck in head space so it follows the ears even when swimming.
        float tuck=smoothstep(.72,1.1,angle);
        float sweep=tuck*(1.-smoothstep(1.545,1.603,tip.y));
        float turn=sweep*max(0.,1.87+.71*temple+.06*layer-angle);
        vec2 radial=vec2(edge*tip.x,tip.z-.021);
        radial=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*radial;
        tip.x=edge*radial.x;
        tip.z=.021+radial.y;
        if(longSide){
          float nape=max(0.,position.x-.29);
          tip.y-=nape*(wet?.21:.64);
          tip.z+=nape*(wet?-.25:.026);
        }
        vec3 hairline=(scalp*vec4(tip,1.)).xyz;
        float release=smoothstep(wet?.29:.36,(wet?.46:.59)+.036*layer,position.x);
        p=longSide?mix(hairline,p,release):hairline;
      }
      // Phase lag grows down the shaft. Vary the timing within each lock.
      float loose=smoothstep(.41,1.,position.x);
      float drift=clock*(wet?1.25:1.87)-6.1*t+1.4*a+.63*layer;
      float fine=drift*1.31+37.*a+2.*strand.w;
      float flex=fringe && abs(a)<=.38?0.:loose*(wet?.36:1.);
      p.x+=flex*(.022*sin(drift)+.009*sin(fine));
      p.z+=flex*(.012*cos(drift)+.006*cos(fine));
      // WebGL lines have a one-pixel minimum. Fade the edges and fine ends
      // through fractional coverage while keeping dense roots opaque.
      coverage=mix(.94,.69+.13*strand.w,loose)*(1.-.85*smoothstep(.89,1.,position.x));
      // Low contrast flax and ivory fibres with broad, soft bands
      // of light shared by a whole lock. Colours are linear RGB.
      float along=position.x;
      float sheen=.5+.5*cos(along*11.-.46*sin(phase)+a*1.8);
      float rootTone=.48+.52*smoothstep(.0,.39,along);
      float shade=rootTone*(.77+.148*sheen+.103*cos(phase)+.062*sin(41.*a+along*6.)+.087*strand.z);
      shade*=1.-.21*exp(-pow(abs(along-.36)*8.,2.))*(fringe?.2:1.);
      shade*=1.-.16*smoothstep(.32,.54,along)*(.5-.5*groupWave);
      shade*=.88+.12*cos(5.6*a+.9*sin(6.*along));
      vec3 blonde=mix(vec3(.72,.565,.337),vec3(.995,.868,.624),strand.w);
      vec3 ambient=mix(vec3(.389,.394,.415),vec3(.82,.807,.776),daylight);
      if(firelit) ambient=vec3(.24,.167,.146)*(.68+.4*cos(a*2.6)+.04*sin(clock*12.));
      fibre=blonde*shade*ambient*(wet?.66:1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `varying vec3 fibre; varying float coverage;
      void main(){gl_FragColor=vec4(fibre,coverage);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const locks = new T.Line(g, material);
  locks.name = "Golden hair";
  locks.frustumCulled = false;
  const inverse = new T.Matrix4();
  locks.onBeforeRender = () => {
    material.uniforms.running.value = root.userData.hairRun ?? 0;
    inverse.copy(root.matrixWorld).invert();
    collar.multiplyMatrices(inverse, neck.matrixWorld).multiply(neckBind);
    scalp.multiplyMatrices(inverse, head.matrixWorld).multiply(bind);
    for (let i = 0; i < bones.length; i++)
      points[i]
        .setFromMatrixPosition(bones[i].matrixWorld)
        .applyMatrix4(inverse);
  };
  root.add(locks);
}
