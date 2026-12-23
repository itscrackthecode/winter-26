import * as T from './three.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=x=>Math.min(1,Math.max(0,x)),sm=(a,b,t)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
export function createVillageLife(height){
 const group=new T.Group(),up=V(0,1,0),obj=new T.Object3D(),ident=new T.Quaternion(),bins=new Map(),batches=[];
 const mat=(c,e=0,i=0)=>new T.MeshStandardMaterial({color:c,roughness:.73,emissive:e,emissiveIntensity:i});
 const snow=mat(0xcce0ed),coal=mat(0x253143),carrot=mat(0xd97b38),wood=mat(0x76503c),skin=mat(0xd69d7a,0x764b35,.06),skin2=mat(0xb9815f,0x67402d,.06),boot=mat(0x29323d),fur=mat(0xe0c7aa),gold=mat(0xcb9a4c,0x5b3614,.18),red=mat(0x9d3943),pine=mat(0x204a40),tip=mat(0x427364),dark=mat(0x16382f),warm=mat(0xffd69a,0xffba61,1.3),blue=mat(0x9cdbff,0x67b6ff,.85),pants=mat(0x405265);
 const coats=[mat(0x813d45),mat(0x467c79),mat(0x9b7145)],scarves=[mat(0xe0ad76),mat(0xc95850),mat(0x547d94)];
 const ball=new T.SphereGeometry(1,12,8),cyl=new T.CylinderGeometry(1,1,1,8),cone=new T.ConeGeometry(1,1,7),box=new T.BoxGeometry(1,1,1);
 function part(g,m){const k=g.uuid+':'+m.uuid;let b=bins.get(k);if(!b){b={g,m,slots:[]};bins.set(k,b);}const s={m:new T.Matrix4()};b.slots.push(s);return s;}
 function xf(s,p,x,y,z,q=ident){obj.position.copy(p);obj.quaternion.copy(q);obj.scale.set(x,y,z);obj.updateMatrix();s.m.copy(obj.matrix);}
 function shape(g,m,p,x,y,z,q=ident){const s=part(g,m);xf(s,p,x,y,z,q);return s;}
 function rod(s,A,B,r){const d=B.clone().sub(A);xf(s,A.clone().lerp(B,.5),r,d.length(),r,new T.Quaternion().setFromUnitVectors(up,d.normalize()));}
 function stick(m,A,B,r){const s=part(cyl,m);rod(s,A,B,r);}
 const people=[];
 function person(x,z,yaw,i){const scale=i===2?.72:1,c={x,z,y:height(x,z)+.025*scale,yaw,i,scale,p:{}};let P=c.p,coat=coats[i],scarf=scarves[i],face=i===1?skin2:skin;const mk=(n,g,m)=>P[n]=part(g,m);
  for(const [n,g,m] of [['coat',ball,coat],['hem',ball,coat],['collar',ball,fur],['head',ball,face],['nose',ball,face],['cap',ball,scarf],['band',ball,fur],['pom',ball,fur],['scarf',ball,scarf],['tail',box,scarf]])mk(n,g,m);
  for(const a of [-1,1]){mk('eye'+a,ball,coal);mk('boot'+a,ball,boot);mk('thigh'+a,cyl,pants);mk('shin'+a,cyl,pants);mk('upper'+a,cyl,coat);mk('fore'+a,cyl,coat);mk('cuff'+a,ball,fur);mk('hand'+a,ball,scarf);}
  for(let j=0;j<3;j++)mk('btn'+j,ball,gold);people.push(c);return c;}
 const greeters=[person(5.25,-49.25,-.58,0),person(7.42,-48.65,-.78,1)];
 const childScale=.72,sx=-1.15,sz=-50.15,sy=height(sx,sz)+.015,bx=-.62,bz=-49.98,by=height(bx,bz)+.025*childScale,dist=Math.hypot(sx-bx,sz-bz),builder=person(bx,bz,Math.atan2(sx-bx,sz-bz),2);
 const wpos=(c,p)=>p.clone().multiplyScalar(c.scale).applyAxisAngle(up,c.yaw).add(V(c.x,c.y,c.z));
 function put(c,n,p,a,b,d,q=null){const rot=new T.Quaternion().setFromAxisAngle(up,c.yaw);if(q)rot.multiply(q);xf(c.p[n],wpos(c,p),a*c.scale,b*c.scale,d*c.scale,rot);}
 function joint(A,B,l1,l2,pole){const d0=B.clone().sub(A),r=d0.length(),d=Math.max(.025,Math.min(l1+l2-.001,r)),dir=d0.normalize(),end=A.clone().addScaledVector(dir,d);const k=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-k*k));let bend=pole.clone().addScaledVector(dir,-pole.dot(dir));if(bend.lengthSq()<1e-7)bend=V(1,0,0).addScaledVector(dir,-dir.x);return {mid:A.clone().addScaledVector(dir,k).addScaledVector(bend.normalize(),h),end,miss:Math.max(0,r-d)};}
 function limb(c,n1,n2,A,B,l1,l2,r1,r2,pole){const j=joint(A,B,l1,l2,pole);rod(c.p[n1],wpos(c,A),wpos(c,j.mid),r1*c.scale);rod(c.p[n2],wpos(c,j.mid),wpos(c,j.end),r2*c.scale);return j;}
 function pose(c,t,crouch=0,lean=0,hands=null,headTurn=0){
  const z=lean,sw=.011*Math.sin(t*1.8+c.i)*(1-crouch),pelvis=.70-.40*crouch,shoulder=pelvis+.53,head=V(sw,shoulder+.225,z+.02),hq=new T.Quaternion().setFromAxisAngle(up,headTurn);
  put(c,'coat',V(sw,pelvis+.26,z),.235,.365,.17);put(c,'hem',V(sw,pelvis+.02,z),.245,.16,.185);put(c,'collar',V(sw,shoulder+.025,z),.20,.08,.145);
  put(c,'head',head,.163,.195,.151,hq);put(c,'nose',head.clone().add(V(0,-.015,.146).applyQuaternion(hq)),.042,.035,.057,hq);put(c,'cap',head.clone().add(V(0,.14,-.008)),.18,.135,.165,hq);put(c,'band',head.clone().add(V(0,.09,0)),.183,.047,.17);put(c,'pom',head.clone().add(V(0,.25,-.008)),.059,.06,.059);
  put(c,'scarf',V(sw,shoulder-.01,z+.12),.175,.065,.082);put(c,'tail',V(sw+.105,shoulder-.18,z+.165),.054,.25,.035,new T.Quaternion().setFromAxisAngle(V(0,0,1),-.12+.055*Math.sin(t*2+c.i)));
  for(const side of [-1,1]){put(c,'eye'+side,head.clone().add(V(side*.065,.028,.139).applyQuaternion(hq)),.018,.023,.014,hq);put(c,'boot'+side,V(side*.135,.08,.07),.105,.086,.17);
   limb(c,'thigh'+side,'shin'+side,V(side*.125+sw,pelvis,z),V(side*.135,.10,.02),.322,.32,.095,.073,V(0,0,1));
   const A=V(side*.22+sw,shoulder-.02,z),B=hands?hands[side===-1?0:1]:V(side*.29,pelvis+.08,z+.055),j=limb(c,'upper'+side,'fore'+side,A,B,.31,.29,.08,.063,V(side*.75,-.25,.32));
   put(c,'cuff'+side,j.end.clone().lerp(j.mid,.16),.077,.074,.072);put(c,'hand'+side,j.end,.077,.095,.075);
   if(c===builder){c.ends??=[];c.ends[side===-1?0:1]=j.end.clone();c.misses??=[];c.misses[side===-1?0:1]=j.miss;}}
  for(let i=0;i<3;i++)put(c,'btn'+i,V(sw,shoulder-.13-i*.101,z+.167),.023,.023,.015);}
 // Small evergreen, warmly lit and visibly decorated beside the cottages.
 const tx=5.55,tz=-51.75,ty=height(tx,tz)+.02;shape(cyl,wood,V(tx,ty+.33,tz),.085,.66,.085);
 for(let tier=0;tier<8;tier++){const yy=.36+tier*.245,r=.85*(1-tier/8),n=Math.max(6,Math.round(16*(1-tier/10)));shape(cone,tier%2?pine:dark,V(tx,ty+yy+.31,tz),r*.71,.72,r*.71);
  for(let j=0;j<n;j++){const a=j*Math.PI*2/n+tier*.7,A=V(tx+Math.cos(a)*r*.17,ty+yy+.34,tz+Math.sin(a)*r*.17),B=V(tx+Math.cos(a)*r,ty+yy+.06,tz+Math.sin(a)*r),d=B.clone().sub(A);shape(cone,j%4?pine:tip,A.clone().lerp(B,.55),.095+r*.15,d.length()*1.13,.09+r*.12,new T.Quaternion().setFromUnitVectors(up,d.normalize()));}}
 for(let i=0;i<34;i++){const q=i/33,y=.48+q*1.83,a=i*2.399963,r=.85*(1-q)*.95+.06;shape(ball,i%4===0?red:i%3===0?blue:warm,V(tx+Math.cos(a)*r,ty+y,tz+Math.sin(a)*r),.047,.047,.047);}
 const starShape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.075:.19,x=Math.cos(a)*r,y=Math.sin(a)*r;i?starShape.lineTo(x,y):starShape.moveTo(x,y);}starShape.closePath();shape(new T.ExtrudeGeometry(starShape,{depth:.045,bevelEnabled:true,bevelThickness:.01,bevelSize:.012,bevelSegments:1,steps:1}),gold,V(tx,ty+2.54,tz+.06),1,1,1);
 for(const [x,z,w,h,m] of [[tx-.35,tz+.48,.32,.26,red],[tx+.38,tz+.30,.27,.30,blue],[tx+.13,tz+.57,.22,.20,gold]]){const y=height(x,z)+h/2;shape(box,m,V(x,y,z),w,h,w);shape(box,gold,V(x,y+h*.51,z),w+.01,.025,w*.18);}
 // Real snowman base and torso; builder picks up & slots the third snowball.
 shape(ball,snow,V(sx,sy+.42*childScale,sz),.47*childScale,.45*childScale,.47*childScale);shape(ball,snow,V(sx,sy+.94*childScale,sz),.35*childScale,.36*childScale,.35*childScale);for(let i=0;i<3;i++)shape(ball,coal,V(sx,sy+(.82+i*.15)*childScale,sz+.33*childScale),.035*childScale,.035*childScale,.025*childScale);
 stick(wood,V(sx-.29*childScale,sy+.97*childScale,sz),V(sx-.65*childScale,sy+1.12*childScale,sz+.12*childScale),.025*childScale);stick(wood,V(sx+.29*childScale,sy+.97*childScale,sz),V(sx+.56*childScale,sy+1.20*childScale,sz+.10*childScale),.025*childScale);
 const head=part(ball,snow),hat=part(cyl,coal),hatBrim=part(cyl,coal),eyes=[part(ball,coal),part(ball,coal)],nose=part(cone,carrot),mouth=[part(ball,coal),part(ball,coal),part(ball,coal)],pickup=V(0,.25,.39),lift=V(0,1.02,.44),placed=V(0,(sy+1.43*childScale-by)/childScale,dist/childScale);
 function snowman(t){const q=pickup.clone().lerp(lift,sm(85.12,86.25,t)).lerp(placed,sm(86.25,87.65,t)),wp=wpos(builder,q),k=childScale;
 xf(head,wp,.25*k,.25*k,.25*k);xf(hat,wp.clone().add(V(0,.28*k,0)),.15*k,.16*k,.15*k);xf(hatBrim,wp.clone().add(V(0,.205*k,0)),.22*k,.035*k,.22*k);
 for(let i=0;i<2;i++)xf(eyes[i],wp.clone().add(V((i?1:-1)*.09*k,.04*k,.228*k)),.025*k,.027*k,.024*k);
 xf(nose,wp.clone().add(V(0,-.015*k,.29*k)),.045*k,.18*k,.045*k,new T.Quaternion().setFromUnitVectors(up,V(0,0,1)));
 for(let i=0;i<3;i++)xf(mouth[i],wp.clone().add(V((i-1)*.047*k,(-.093-Math.abs(i-1)*.017)*k,.224*k)),.017*k,.017*k,.017*k);return {q,wp};}
 function wave(c,t,offset){const u=t-offset,raise=sm(84.2,85,u)*(1-sm(89,90.1,u)),side=c.i===0?1:-1,flap=.12*Math.sin(u*4.1+c.i*1.6)*raise,hands=[V(-.29,.78,.08),V(.29,.78,.08)];hands[side===-1?0:1].lerp(V(side*(.43+flap),1.62+.06*Math.sin(u*4.1),.13+.07*Math.cos(u*4.1)),raise);pose(c,t,0,.016,hands,.10*Math.sin(t*1.5+c.i));}
 let current=null;
 function update(t){group.visible=t>=82.9&&t<=92.1;if(!group.visible)return;
  wave(greeters[0],t,0);wave(greeters[1],t,.37);const bt=t-2.0,{q,wp}=snowman(bt),crouch=sm(83.9,85,bt)*(1-sm(85.10,86.23,bt)),reach=sm(84.3,85.1,bt)*(1-sm(87.76,88.7,bt)),lean=.17*crouch+.22*sm(86.25,87.65,bt)*(1-sm(87.9,88.7,bt));const hands=[V(-.30,.78,.08),V(.30,.78,.08)];for(let i=0;i<2;i++)hands[i].lerp(q.clone().add(V(i?.19:-.19,.02,0)),reach);pose(builder,t,crouch,lean,hands,.12*Math.sin(t*1.2)*sm(88,89,t));
  current={t,ball:wp.toArray(),settled:bt>=87.65,arms:builder.misses.slice(),hands:builder.ends.map(p=>wpos(builder,p).toArray()),crouch,reach};
  for(const b of batches){for(let i=0;i<b.slots.length;i++)b.mesh.setMatrixAt(i,b.slots[i].m);b.mesh.instanceMatrix.needsUpdate=true;}}
 for(const b of bins.values()){b.mesh=new T.InstancedMesh(b.g,b.m,b.slots.length);b.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);b.mesh.frustumCulled=false;group.add(b.mesh);batches.push(b);}update(82.9);group.visible=false;
 return {group,update,people,tree:{x:tx,z:tz,y:ty,height:2.74},snowman:{x:sx,z:sz,y:sy,finalBall:[sx,sy+1.43*childScale,sz],height:1.85*childScale},get state(){return current;},draws:batches.length,batches};
}
