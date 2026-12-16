import { waterLens } from "./underwater";
import { T, noise, time } from "./kit";

// Resolve the linear colour buffer, gather glare at quarter resolution,
// and use the depth buffer for contact shadows and distance haze.
export function optics(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  target.depthTexture = new T.DepthTexture(1, 1);
  const glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    viewToWorld: { value: new T.Matrix3() },
    eye: { value: new T.Vector3() },
    cone: { value: new T.Vector2() },
    seconds: time,
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    halo: { value: glow.texture },
    px: { value: new T.Vector2() },
    zone: { value: 0 },
    clip: { value: new T.Vector2() },
  };
  const quad = (code: string) =>
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `uniform sampler2D image,depth,halo;uniform vec2 px;uniform float zone;varying vec2 v;${noise}
 ${code}`,
      }),
    );
  const highlights = quad(`void main(){
 vec3 h=vec3(0.);
 for(int i=0;i<16;i++){
 vec2 d=vec2(float(i%4),float(i/4))-1.5;
 vec3 c=texture2D(image,v+px*d).rgb;
 h+=c*smoothstep(.62,1.,max(c.r,max(c.g,c.b)));}
 gl_FragColor=vec4(h/16.,1.);}`);
  const grade = quad(`uniform vec2 clip;
 float z(vec2 p){return clip.x / mix(1.,clip.x/clip.y,texture2D(depth,p).r);}
 void main(){
 float dist=z(v);vec3 color=texture2D(image,v).rgb;
 float ao=0.;vec3 light=vec3(0.);
 for(int i=0;i<16;i++){
 float a=float(i)*2.39996;
 vec2 dir=vec2(cos(a),sin(a));
 float diff=dist-z(v+dir*px*(2.+float(i)*.62));
 ao+=smoothstep(.001,.022,diff/dist)*(1.-smoothstep(.03,.26,diff/dist));
 light+=texture2D(halo,v+px*dir*(1.+float(i)*.99)).rgb;}
 // Suppress isolated bright and dark subpixel features on distant city
 // facades. A linear ramp (including an ordinary straight edge) has
 // little second difference. Leave the rider and close stonework alone.
 if(zone>1.5&&zone<1.7&&dist>22.&&dist<1800.){
   vec3 horizontal=.5*(texture2D(image,v+vec2(px.x,0.)).rgb+texture2D(image,v-vec2(px.x,0.)).rgb);
   vec3 vertical=.5*(texture2D(image,v+vec2(0.,px.y)).rgb+texture2D(image,v-vec2(0.,px.y)).rgb);
   vec3 delta=(horizontal+vertical)*.5-color;
   float contrast=dot(abs(delta),vec3(.299,.587,.114));
   color+=delta*(.64*smoothstep(22.,65.,dist)*smoothstep(.006,.052,contrast));
 }
 color*=1.-ao*.033;
 color+=light*.022;
 if(zone<.5&&dist<1100.){
 float haze=1.-exp(-dist*.005);
 color=mix(color,vec3(.86,.56,.36),haze*.24);
 }
 if(zone>3.5){color*=vec3(.82,.87,.98);}
 color=clamp(color,0.,1.);
 color+=.11*color*(1.-color)*(2.*color-1.);
 color=color*vec3(1.03,.995,1.)+vec3(.002,.004,.012);
 float vignette=dot(v-.5,v-.5);color*=1.-vignette*.56;
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.014;
 }`);
  const diveGrade = quad(waterLens);
  const dim = new T.Vector2();
  const distant = new T.PerspectiveCamera();
  return (scene: T.Scene, camera: T.Camera, index: number) => {
    renderer.getDrawingBufferSize(dim);
    target.setSize(dim.x, dim.y);
    glow.setSize(Math.ceil(dim.x / 4), Math.ceil(dim.y / 4));
    uniforms.px.value.set(1 / dim.x, 1 / dim.y);
    if (camera instanceof T.PerspectiveCamera)
      uniforms.clip.value.set(camera.near, camera.far);
    uniforms.zone.value = scene.userData.urban && index === 0 ? 1.6 : index;
    renderer.setRenderTarget(target);
    // Separate depth ranges keep the grass and the opposite rim resolvable together.
    let calls = 0;
    if (
      index === 3 &&
      scene.userData.splitOrbit &&
      camera instanceof T.PerspectiveCamera
    ) {
      const split = 0.22;
      distant.copy(camera);
      distant.near = split;
      distant.updateProjectionMatrix();
      renderer.render(scene, distant);
      calls = renderer.info.render.calls;
      renderer.autoClear = false;
      renderer.clearDepth();
      distant.copy(camera);
      distant.far = split;
      distant.updateProjectionMatrix();
      renderer.render(scene, distant);
      renderer.autoClear = true;
    } else if (
      (index <= 2 || (index >= 4 && index < 12)) &&
      camera instanceof T.PerspectiveCamera
    ) {
      const sky = scene.children.find((o) => o.renderOrder === -5)!;
      distant.copy(camera);
      distant.near = 1980;
      const altitude = scene.userData.altitude ?? 0;
      const reveal =
        index === 2 ? 1 : T.MathUtils.smoothstep(altitude, 1800, 9800);
      distant.far = 12500 + altitude * 3 + reveal * 1487500;
      distant.updateProjectionMatrix();
      sky.scale.setScalar(distant.far / 1320);
      const fog = scene.fog;
      scene.fog =
        index === 1
          ? fog
          : index === 2
            ? null
            : new T.FogExp2(0x7694ac, 0.0000011 + 0.00015 * (1 - reveal));
      renderer.render(scene, distant);
      calls = renderer.info.render.calls;
      scene.fog = fog;
      sky.scale.setScalar(1);
      sky.visible = false;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
      sky.visible = true;
    } else renderer.render(scene, camera);
    calls += renderer.info.render.calls;
    renderer.setRenderTarget(glow);
    renderer.render(highlights, lens);
    renderer.setRenderTarget(null);
    if (scene.userData.underwater) {
      uniforms.viewToWorld.value.setFromMatrix4(camera.matrixWorld);
      uniforms.eye.value.copy(camera.position);
      uniforms.cone.value.set(
        1 / camera.projectionMatrix.elements[0],
        1 / camera.projectionMatrix.elements[5],
      );
      renderer.render(diveGrade, lens);
    } else renderer.render(grade, lens);
    return calls + 2;
  };
}
