// Underwater optics use linear scene depth so a shaft behind the swimmer
// cannot wash out the mask, gear or nearby reef.
export const waterLens = `
uniform mat3 viewToWorld;
uniform vec3 eye;
uniform vec2 cone;
uniform float seconds;
float depthAt(vec2 uv){
 float d=texture2D(depth,uv).r;
 return .035/(1.-d*(1.-.035/128.));
}
void main(){
 vec3 ray=viewToWorld*vec3((v*2.-1.)*cone,-1.);
 float z=depthAt(v),d=z*length(ray);
 vec3 dir=normalize(ray);
 vec3 sun=normalize(vec3(-.29,.77,-.58));
 float sunward=max(0.,dot(dir,sun));
 float high=smoothstep(-.57,.4,dir.y);
 vec3 sea=mix(vec3(.001,.043,.115),vec3(.001,.29,.52),high);
 sea*=.46+.54*exp(eye.y*.065);
 vec3 col=texture2D(image,v).rgb;
 float obscured=0.;
 vec3 surround=vec3(0.);
 for(int i=0;i<8;i++){
   float a=float(i)*2.399963;
   vec2 axis=vec2(cos(a),sin(a));
   vec2 sampleUV=v+axis*px*(1.7+.92*float(i));
   float diff=(z-depthAt(sampleUV))/z;
   obscured+=smoothstep(.001,.018,diff)*(1.-smoothstep(.04,.22,diff));
   surround+=texture2D(image,v+axis*px*1.25).rgb;
 }
 col+=clamp((col-surround*.125)*.24,-.027,.055);
 col=max(vec3(0.),col)*(1.-.069*obscured);
 if(z<127.){
   float dist=max(0.,d-4.);
   vec3 trans=exp(-vec3(.041,.013,.008)*dist-.00065*dist*dist);
   col=mix(sea,col,trans);
 }
 // Sample moving bands of refracted daylight along the visible ray.
 float travel=clamp(-eye.y/max(.001,dir.y),0.,min(34.,d));
 float shafts=0.;
 float stride=travel/14.;
 for(int i=0;i<14;i++){
    vec3 p=eye+dir*(float(i)+.5)*stride;
    vec2 q=p.xz-p.y*sun.xz/sun.y;
    float beam=n(q*.79+seconds*.135)+.32*n(q*2.1-seconds*.235);
    shafts+=smoothstep(.78,1.21,beam)*exp(.118*min(0.,p.y));
 }
 col+=vec3(.16,.72,.86)*shafts*stride*(.004+.086*pow(sunward,6.));
 // Fine rays fan out from the sun between the broader light shafts.
 vec3 basis=normalize(cross(sun,vec3(0.,1.,0.)));
 vec2 angular=vec2(dot(dir,basis),dot(dir,cross(sun,basis)));
 float azimuth=atan(angular.y,angular.x);
 vec2 sector=vec2(cos(azimuth),sin(azimuth));
 float lightBands=smoothstep(.46,.9,fb(sector*13.+seconds*.13));
 float beams=lightBands*pow(max(0.,sunward),3.)*(1.-exp(-travel*.137));
 col+=vec3(.065,.41,.47)*beams*exp(eye.y*.052);
 col+=texture2D(halo,v).rgb*.046;
 col*=1.-dot(v-.5,v-.5)*.18;
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
 #include <colorspace_fragment>
}`;

// Looking through the wave surface. Resolve the ripples in metres and
// fade subpixel frequencies toward the horizon.
export const waterCeiling = `
varying vec3 ray;uniform float t;
void main(){
 vec3 dir=normalize(ray),sun=normalize(vec3(-.29,.77,-.58));
 float h=dir.y;
 vec2 q=cameraPosition.xz-dir.xz*cameraPosition.y/max(.04,h);
 vec2 drift=vec2(t*.32,-t*.18);
 vec2 w=q*vec2(1.38,3.81);
 float chop=n(w+drift*1.52)+.46*n(q*vec2(5.26,3.45)-drift*2.9);
 vec2 freq=w+vec2(chop,-chop)*1.23;
 float finer=1.-smoothstep(.15,1.2,length(fwidth(freq)));
 float detail=fb(freq*1.54+drift*2.8);
 float rough=chop-.74+finer*.84*(detail-.46);
 float sky=smoothstep(.605,.746,h+.39*rough);
 float glint=smoothstep(.27,.55,rough)*(.55+finer*detail);
 float r=length(dir-sun+vec3(rough*.22,0.,detail*.1-.05));
 vec3 deep=mix(vec3(.001,.043,.115),vec3(.001,.29,.52),smoothstep(-.57,.4,h));
 vec3 reflection=vec3(.004,.12,.21)*(.4+detail*1.4+rough*.44);
 vec3 daylight=vec3(.19,.66,.84)*(.67+.55*detail);
 vec3 surface=mix(reflection,daylight,sky)+vec3(.7,.97,1.)*(.76*glint+.044/(.045+r)+.93*exp(-r*r*87.));
 float visibility=smoothstep(.035,.38,h)*exp(.039*cameraPosition.y/max(h,.21));
 gl_FragColor=vec4(mix(deep*(.46+.54*exp(cameraPosition.y*.065)),surface,visibility),1.);
}`;
