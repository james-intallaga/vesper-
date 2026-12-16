import {T,group,mesh,lit,batch,glow,time} from './kit'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// A continuous suspended deck with an inspection gallery underneath.
export function viaduct(bridge:T.Group,span:number,primary:boolean){
 const alloy=lit(0xadbdc4,.66,.32),flank=lit(0x334150,.51,.35),glass=lit(0x184359,.56,.22)
 const amber=glow(0xffb354),ice=glow(0xc9f3ff)
 const length=span*2+200
 const ribs:number[][]=[],rails:number[][]=[],gold:number[][]=[],glazing:number[][]=[]
 ribs.push([0,22,0,length,2,16])
 for(const s of [-1,1]){
 for(const z of [3.1,6.8]){
 rails.push([0,20.6,s*z,length,.38,1.32],[0,19.3,s*z,length,.31,1.47])
 ribs.push([0,19.98,s*z,length,1.27,.46])
 }
 rails.push([0,22.85,s*8.16,length,.41,.57],[0,21.38,s*8.14,length,.56,.75],[0,24.18,s*7.85,length,.13,.16])
 glazing.push([0,23.6,s*7.85,length,1,.12])
 gold.push([0,22.46,s*8.16,length,.105,.26],[0,19.1,s*6.97,length,.08,.1])
 for(let x=-span;x<=span;x+=4.2){
 rails.push([x,23.57,s*7.83,.105,1.15,.16])
 if(x%3<.7)gold.push([x,21.93,s*8.025,1.45,.22,.16])
 }
 }
 for(let x=-span;x<span;x+=5.8){
 ribs.push([x,20.28,0,.35,1.56,15.94])
 rails.push([x,19.42,0,.62,.19,15.94])
 }
 for(const [list,m] of [[rails,alloy],[ribs,flank],[gold,amber],[glazing,glass]] as const)
 batch(bridge,new T.BoxGeometry(),m,list.length,(o,i)=>{
 const [x,y,z,w,h,d]=list[i];o.position.set(x,y,z);o.scale.set(w,h,d)
 })
 // Swept ceramic piers with inset metal flutes and a glazed lantern.
 const pearl=lit(0xd4d6cd,.24,.46)
 for(const side of [-1,1])for(const bank of [-1,1]){
 const tower=group(bridge,side*(span-31),0,bank*13.35)
 const h=primary?58:31
 const section=new T.LatheGeometry([[12,0],[12,3],[10.5,4],[9.8,11],[7.6,20],[6.45,h-12],[7.9,h-8],[8,h-7]].map(([r,y])=>new T.Vector2(r,y)),36)
 mesh(tower,section,pearl).scale.z=.59
 mesh(tower,new T.CylinderGeometry(7.4,7.7,5,32),glass,0,h-4.5).scale.z=.59
 for(const [y,r,thick,m] of [[h-7,8.11,.38,amber],[h-2.2,8.31,.32,ice],[h-1.46,8.45,1.21,alloy],[h-.75,7.46,.61,flank],[3.6,11.5,.37,flank],[5,10.84,.19,amber],[18,8.29,.85,flank]] as const)
 mesh(tower,new T.CylinderGeometry(r,r+.12,thick,36),m,0,y).scale.z=.59
 batch(tower,new T.BoxGeometry(),alloy,28,(o,i)=>{
 const a=i*2*Math.PI/28
 o.position.set(7.61*Math.sin(a),h-4.6,4.54*Math.cos(a));o.scale.set(.14,5,.21);o.rotation.y=a
 })
 batch(tower,new T.BoxGeometry(),flank,9,(o,i)=>{
 const x=(i-4)*.87
 o.position.set(x,h*.5+4.5,bank*4.1*Math.sqrt(1-x*x/49))
 o.scale.set(.21,h-26,.22);o.rotation.x=-bank*.022
 })
 }
 // Two-way maglev service with glass belts and running lights.
 const cars=24
 for(const [y,w,h,d,mat] of [[24,5.7,1.18,2.36,pearl],[24.47,5.46,.78,2.22,glass],[24.92,4.79,.16,1.88,alloy],[23.65,5.65,.075,2.41,ice]] as const){
 const traffic=batch(bridge,new RoundedBoxGeometry(w,h,d,2,Math.min(.38,h*.46)),mat,cars,()=>{})
 traffic.frustumCulled=false
 const temp=new T.Object3D()
 traffic.onBeforeRender=()=>{
 for(let j=0;j<cars;j++){
 const s=j%2?1:-1
 temp.position.set(s*((time.value*21+Math.floor(j/6)*length/4+Math.floor(j/2)%3*5.96)%length-length*.5),y,s*3.6)
 temp.updateMatrix();traffic.setMatrixAt(j,temp.matrix)
 }
 traffic.instanceMatrix.needsUpdate=true
 }
 }
}
