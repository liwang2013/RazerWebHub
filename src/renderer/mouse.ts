import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Settings} from '../settings'
const V=T.Vector3,pi=Math.PI
type Vec=[number,number,number]
// Sections run from the split nose to the heel. Width, crown and shoulder follow independent curves.
const sections=[
 [0,.96,.64,.37],[.018,1.28,.75,.46],[.07,1.46,.86,.54],[.18,1.51,1.09,.67],
 [.34,1.45,1.51,.88],[.48,1.43,1.84,1.04],[.6,1.5,2.04,1.06],[.7,1.56,2.08,.96],
 [.8,1.57,1.95,.78],[.89,1.421,1.6,.61],[.95,1.11,1.16,.43],[.985,.69,.71,.32],[1,.025,.27,.24]
]
function curve(t:number,k:number){
 let i=0;while(i<sections.length-2&&t>sections[i+1][0])i++
 const a=sections[Math.max(0,i-1)],b=sections[i],c=sections[i+1],d=sections[Math.min(sections.length-1,i+2)]
 const len=c[0]-b[0],s=(t-b[0])/len
 return b[k]+(c[k]-b[k])*s*s*(3-2*s)+len*s*(1-s)*((1-s)*(c[k]-a[k])/(c[0]-a[0])-s*(d[k]-b[k])/(d[0]-b[0]))
}
function point(t:number,u:number,offset=0):Vec{
 const w=curve(t,1),h=curve(t,2),edge=curve(t,3)
 const arch=Math.pow(Math.max(0,1-Math.abs(u)**2.6),.55)
 const y=edge+(h-edge)*arch-.125*u*Math.sin(t*pi)-.065*Math.exp(-(((Math.abs(u)-.51)/.29)**2))*Math.max(0,1-2*t)
 return [w*u+.07*Math.sin(2*t*pi),y+offset,(t-.5)*6.5]
}
function noise(){
 const bytes=new Uint8Array(256*256*4)
 let seed=349
 for(let i=0;i<bytes.length;i+=4){
 seed=(seed*16807)%2147483647
 const v=155+seed%100;bytes.set([v,v,v,255],i)
 }
 const tex=new T.DataTexture(bytes,256,256);tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.repeat.set(3,5);tex.needsUpdate=true;return tex
}
export function mouse(){
 const group=new T.Group(),rubber=noise()
 const material=(color:number,metalness=.19,roughness=.62,grain=false)=>new T.MeshStandardMaterial({color,roughness,metalness,map:grain?rubber:null,side:T.DoubleSide})
 const shell=material(0x373b40,.22,.61,true),keys=material(0x404449,.25,.57,true),black=material(0x0b0d10),rim=material(0x25292d,.52,.37),grip=material(0x1b1e21,.1,.76,true),edge=material(0x65696f,.77,.29)
 const lights:{zone:string,mat:T.MeshBasicMaterial,phase:number}[]=[]
 function led(zone:string,phase=0){const mat=new T.MeshBasicMaterial({side:T.DoubleSide});lights.push({zone,mat,phase});return mat}
 function add(g:T.BufferGeometry,m:T.Material,name=''){
 const obj=new T.Mesh(g,m);obj.name=name;group.add(obj);return obj
 }
 function patch(m:T.Material,f:(u:number,t:number)=>Vec,n=36,h=60,name=''){
 const p=[],uv=[],indices=[]
 for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
 const k=j*(n+1)+i
 p.push(...f(i/n,j/h));uv.push(i/n,j/h)
 if(i<n&&j<h)indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return add(g,m,name)
 }
 function box(pos:Vec,size:Vec,m:T.Material,r=.04,name=''){
 const o=add(new RoundedBoxGeometry(...size,3,r),m,name);o.position.set(...pos);return o
 }
 function tube(path:Vec[],r:number,m:T.Material,name=''){
 return add(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new V(...p))),Math.max(12,path.length*2),r,7,false),m,name)
 }
 function trace(f:(t:number)=>Vec,n=50){return Array.from({length:n+1},(_,i)=>f(i/n))}
 const seam=(u:number)=>.47-.105*Math.abs(u)**1.7
 patch(black,(x,t)=>point(t,x*2-1,-.042),72,100)
 patch(shell,(x,v)=>{const u=x*2-1,t=seam(u)+.005;return point(t+(1-t)*v,u)},96,72)
 for(const side of [-1,1]){
 const inset=(t:number)=>.045+.137*Math.exp(-(((t-.201)/.16)**4))+.045*Math.sin(pi*t/.48)
 function button(x:number,v:number):Vec{
 const end=seam(x)-.008
 const start=.007+.026*(1-x)**2
 const t=start+(end-start)*v
 const u=side*(inset(t)+(1-inset(t))*x)
 return point(t,u,.014+.025*Math.sin(pi*x)-.016*Math.exp(-v*80))
 }
 patch(keys,button,48,60)
 patch(rim,(x,v)=>{const [a,b,c]=button(x,0);return [a,b-.16*v,c+.016*v]},36,4)
 patch(black,(v,t)=>{const [a,b,c]=button(0,t);return [a,b-.12*v,c]},4,45)
 // Recessed grip with thumb wing and continuous underbody diffuser.
 function wall(t:number,v:number):Vec{
 const [x,y,z]=point(t,side)
 const amount=side<0?Math.exp(-(((t-.49)/.248)**4)):0
 const curve=Math.sin(pi*v)
 return [x+side*(amount*(.61*v**6-.22*curve)-.045*curve-.025*v),y*(1-v)+.19*v,z]
 }
 patch(black,(v,t)=>wall(t,v),35,100)
 patch(grip,(v,t)=>{const [x,y,z]=wall(.08+t*.808,.14+.795*v);return [x+side*.012,y,z]},35,88)
 tube(trace(t=>wall(t,.065),96),.027,rim)
 // Small raised diamonds follow the changing sidewall angle.
 const dots=new T.InstancedMesh(new T.OctahedronGeometry(1),material(0x303338,.24,.56),1300)
 const dummy=new T.Object3D()
 let count=0
 for(let row=0;row<13;row++)for(let i=0;i<72;i++){
 const t=.132+(i+(row%2)*.5)*.0098,v=.21+row*.05
 const p=wall(t,v)
 dummy.position.set(p[0]+side*.019,p[1],p[2])
 dummy.scale.set(.012,.017,.023)
 dummy.updateMatrix();dots.setMatrixAt(count++,dummy.matrix)
 }
 dots.count=count;group.add(dots)
 patch(rim,(v,t)=>{const [x,,z]=wall(t,1);return [x*(1-.061*v),.2-.18*v,z*(1-.016*v)]},8,96)
 for(let i=0;i<22;i++){
 patch(led('Underglow',side*(i+.5)/44),(v,q)=>{
 const [x,,z]=wall((i+q)/22,1)
 return [x*(1.001-.012*v),.182-v*.062,z*(1-.003*v)]
 },2,5,'Lighting')
 }
 }
 patch(black,(u,t)=>[point(t,u*2-1)[0],.024,(t-.5)*6.4],28,60)
 patch(black,(u,v)=>{const [x,y,z]=point(0,2*u-1);return [x,y*(1-v)+v*.04,z]},36,4)
 // Wheel, metallic flanges and rubber tread.
 const wheelY=point(.204,0)[1]-.008
 function ring(x:number,r:number,w:number,m:T.Material){
 const o=add(new T.CylinderGeometry(r,r,w,64),m,'Performance');o.rotation.z=pi/2;o.position.set(x,wheelY,-1.92)
 }
 ring(0,.508,.38,black)
 const wheelLight=led('Wheel')
 for(const side of [-1,1]){
 ring(side*.16,.494,.038,wheelLight);ring(side*.192,.462,.025,rim);ring(side*.21,.387,.018,edge)
 }
 for(let i=0;i<40;i++){
 const a=2*pi*i/40
 const tread=box([0,wheelY+.50*Math.cos(a),-1.92+.5*Math.sin(a)],[.267,.034,.046],rim,.01,'Performance')
 tread.rotation.x=a
 }
 for(const t of [.331,.396]){
 const [x,y,z]=point(t,0)
 for(const [k,m] of [black,rim].entries()){
 const o=box([x,y+.018+k*.045,z],[.339-k*.05,.115,.37-k*.058],m,.05,'Performance')
 o.rotation.x=-.317
 }
 for(let j=-1;j<=1;j++)box([x,y+.122+j*.016,z+j*.05],[.13,.009,.014],black,.002)
 }
 for(const [x,y,z,len] of [[-1.43,.668,-.788,.85],[-1.435,.794,.066,.77],[-1.54,.46,-1.48,.45]]){
 const o=box([x,y,z],[.18,.213,len],rim,.05);o.rotation.x=-.154;o.rotation.y=.07
 const line=box([x-.091,y+.04,z],[.012,.019,len*.79],edge,.004);line.rotation.x=-.154
 }
 // Three interlocked arcs form an original palm emblem, projected onto the housing.
 const logo=led('Logo')
 for(let j=0;j<3;j++){
 const a=j*2*pi/3
 const path=trace(t=>{
 const s=t*1.63*pi-.28,r=.18-.056*t
 const x=.181+r*Math.cos(s),z=.07+r*Math.sin(s)
 return point(.777+(z*Math.cos(a)+x*Math.sin(a))/6.5,(x*Math.cos(a)-z*Math.sin(a))/1.54,.012)
 },32)
 tube(path,.021,logo,'Lighting')
 }
 function illuminate(s:Settings,time:number,tap:number){
 for(const {mat,zone,phase} of lights){
 const on=s.zone==='All'||zone===s.zone
 let intensity=on?s.brightness/100:0
 mat.color.set(s.color)
 switch(s.effect){
 case 'Off': intensity=0;break
 case 'Breathing':intensity*=.54+.46*Math.sin(time*2);break
 case 'Spectrum':mat.color.setHSL(time*.12%1,.92,.58);break
 case 'Wave':mat.color.setHSL((time*s.speed*.075+phase*(s.reverse?-1:1)+1)%1,1,.56);break
 case 'Reactive':intensity*=Math.max(0,1-(time-tap)*s.speed);break
 }
 mat.color.multiplyScalar(intensity*1.35).addScalar(.009)
 }
 }
 return {group,illuminate}
}
