import * as T from './three.js';
import {createHallReflection} from './hall-reflection.js?v=49';
import {createHallGift} from './hall-gift.js?v=47';
import {createHallDancers} from './hall-dancers.js?v=50';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}, mix=(a,b,t)=>a+(b-a)*t;
export const HALL_ENTER=88.5,HALL_SETTLE=94.0,STAR_LIGHT=94.35,STRING_START=95.15,STRING_END=102.35,CRACKER=103.15,HALL_END=107.8;
export function createRoyalHall(environment){
 const scene=new T.Scene();scene.background=new T.Color(0x061323);scene.fog=new T.FogExp2(0x163447,.009);scene.environment=environment;
 const camera=new T.PerspectiveCamera(47,1,.06,160);
 const root=new T.Group();scene.add(root);
 let seed=4557;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),range=(a,b)=>mix(a,b,rand());
 const mat=(color,roughness=.4,metalness=0,emissive=0,emissiveIntensity=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
 const deep=mat(0x163b57,.29,.25,0x102d43,.11), ice=mat(0x5485a9,.19,.23,0x163d59,.13), edge=mat(0x9ed5ee,.17,.40,0x235972,.21), frost=mat(0xaccddb,.46,.12), trim=mat(0xa78d5b,.3,.59,0x423019,.16), floor=mat(0x203e55,.19,.37,0x142633,.1);
 const gold=mat(0xb79959,.25,.75,0x4f3316,.22),red=mat(0x7d2936,.38,.26),pine=mat(0x16463e,.85),pineLight=mat(0x30665a,.76),pineDark=mat(0x103c34,.87),wood=mat(0x49352a,.85),lightWarm=new T.MeshBasicMaterial({color:0xffd9a5}),glass=mat(0x3c7894,.29,.32,0x2d6888,.45);
 const ambient=new T.HemisphereLight(0xc8ebff,0x183648,.72);scene.add(ambient);
 const key=new T.DirectionalLight(0xb5ddff,.95);key.position.set(-12,20,12);scene.add(key);
 const rim=new T.DirectionalLight(0x89caff,.64);rim.position.set(12,19,-38);scene.add(rim);
 const warm=new T.PointLight(0xffca82,88,34,2);warm.position.set(0,13,-24);scene.add(warm);
 // Static geometry is merged into material batches before first render.
 const batches=new Map(),object=new T.Object3D(),matrix=new T.Matrix4(),flameTargets=[];const waxMat=mat(0xd0a779,.55,.05,0xa45d22,.10);
 function piece(g,m,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
  object.position.set(x,y,z);object.rotation.set(rx,ry,rz);object.scale.set(sx,sy,sz);object.updateMatrix();
  if(!batches.has(m))batches.set(m,[]);batches.get(m).push([g,object.matrix.clone()]);
 }
 const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,12,8),cyl=new T.CylinderGeometry(1,1,1,10),cone=new T.ConeGeometry(1,1,9),diamond=new T.OctahedronGeometry(1,0);
 function beam(a,b,r,m){const A=new T.Vector3(...a),B=new T.Vector3(...b);object.position.copy(A).add(B).multiplyScalar(.5);object.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());object.scale.set(r,A.distanceTo(B),r);object.updateMatrix();if(!batches.has(m))batches.set(m,[]);batches.get(m).push([cyl,object.matrix.clone()]);}
 function vaultPoint(t,w=20.2,h=16.0,spring=10.3){return [mix(-w,w,t),spring+h*Math.sin(Math.PI*t)**.82];}
 function vaultPanel(z0,z1){const p=[],idx=[];for(let i=0;i<=48;i++){const [x,y]=vaultPoint(i/48);p.push(x,y,z0,x,y,z1);if(i<48){const n=i*2;idx.push(n,n+1,n+2,n+1,n+3,n+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;}
 function vaultBand(){const path=new T.Shape();for(let i=0;i<=48;i++){const [x,y]=vaultPoint(i/48);i?path.lineTo(x,y):path.moveTo(x,y);}for(let i=48;i>=0;i--){const [x,y]=vaultPoint(i/48);path.lineTo(x,y-.62);}path.closePath();return new T.ExtrudeGeometry(path,{depth:.60,bevelEnabled:true,bevelThickness:.10,bevelSize:.10,bevelSegments:2,curveSegments:1,steps:1});}
 function lancet(w,h){const p=new T.Shape();p.moveTo(-w/2,0);p.lineTo(w/2,0);p.lineTo(w/2,h*.62);p.quadraticCurveTo(w*.49,h*.85,0,h);p.quadraticCurveTo(-w*.49,h*.85,-w/2,h*.62);p.closePath();return new T.ShapeGeometry(p,12);}
 // A genuinely grand 42m-wide royal hall, taller continuous pointed ice vault,
 // thick structural bays, pilasters and architectural moldings (no exposed rods).
 const vaultA=mat(0x3a6685,.43,.18,0x173b55,.12),vaultB=mat(0x426e8a,.45,.16,0x173b55,.12);vaultA.side=vaultB.side=T.DoubleSide;
 piece(box,floor,0,-.20,-23,42,.4,56);piece(box,deep,0,13.5,-49,42,27,.8);piece(box,deep,-21,13.4,-23,.60,26.8,52);piece(box,deep,21,13.4,-23,.60,26.8,52);piece(box,deep,0,27.2,-23,42,.65,52);
 for(let z=-49,i=0;z<3;z+=8.67,i++)piece(vaultPanel(z,Math.min(3,z+8.68)),i%2?vaultB:vaultA,0,0,0);
 piece(box,deep,0,.018,-22,5.9,.035,45);for(const x of [-3.0,3.0])piece(box,trim,x,.044,-22,.06,.028,45);
 for(let z=-47;z<3;z+=3.4){piece(box,edge,0,.017,z,41.6,.016,.045);for(const x of [-17,-13.6,-10.2,-6.8,6.8,10.2,13.6,17])piece(box,ice,x,.019,z+1.7,.032,.018,3.4);}
 const collar=vaultBand();
 for(const z of [-6,-16,-26,-36,-46]){
  piece(collar,ice,0,0,z); // elegant thick stone-like moulding integral to solid vault
  for(const side of [-1,1]){
   const x=side*19.95;
   piece(box,ice,x,5.14,z,1.45,10.28,1.34);piece(box,edge,x-side*.43,5.0,z+.10,.25,9.65,1.50);
   piece(box,edge,x,.31,z,1.82,.62,1.78);piece(box,edge,x,9.94,z,1.87,.74,1.55);
   piece(box,trim,x,8.94,z,1.62,.20,1.42);
   piece(cyl,edge,x-side*.72,5.0,z+.52,.18,9.25,.18);piece(cyl,edge,x-side*.72,5.0,z-.52,.18,9.25,.18);
   const sideX=side*20.63,winZ=z+4.4;
   piece(lancet(5.9,13.8),edge,sideX,3.0,winZ,1,1,1,0,-side*Math.PI/2,0);
   piece(lancet(5.31,13.2),glass,sideX-side*.06,3.23,winZ,1,1,1,0,-side*Math.PI/2,0);
   for(const dz of [-1.3,0,1.3])piece(box,edge,sideX-side*.13,8.45,winZ+dz,.13,9.9,.11);
   piece(box,edge,sideX-side*.18,9.0,winZ,.15,.10,5.3);piece(box,frost,sideX-side*.29,3.04,winZ,.85,.20,6.0);
   piece(box,trim,x-side*.93,4.95,z+.40,.55,.18,.70);piece(cyl,waxMat,x-side*.93,5.20,z+.40,.095,.32,.095);flameTargets.push([x-side*.93,5.41,z+.40,.20]);
  }
 }

 // Continuous upper cornices visually anchor the vaulted ceiling in the masonry.
 for(const side of [-1,1]){piece(box,ice,side*20.2,10.22,-23,.90,.60,50);piece(box,edge,side*19.85,10.65,-23,.35,.19,50);}
 for(const x of [-13.2,0,13.2]){piece(lancet(7.1,17.1),edge,x,3.5,-48.48);piece(lancet(6.50,16.5),glass,x,3.73,-48.37);for(const dx of [-1.7,0,1.7])piece(box,edge,x+dx,10.1,-48.25,.13,12.6,.15);}
 // Warm chandeliers, crystalline drops and draped evergreen garlands.
 const ringGeo=new T.TorusGeometry(1,.055,6,36);
 for(const z of [-5,-39]){
  piece(cyl,trim,0,19.9,z,.055,4.3,.055);piece(ringGeo,gold,0,17.7,z,2.6,2.6,2.6,Math.PI/2);
  for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*2.55,zz=z+Math.sin(a)*2.55;
    beam([0,19.1,z],[x,17.7,zz],.045,trim);piece(cyl,gold,x,17.86,zz,.10,.45,.10);piece(sphere,lightWarm,x,18.22,zz,.105,.22,.105);piece(diamond,edge,x,17.24,zz,.13,.4,.13);}
 }
 for(const side of [-1,1]) for(let z=-44;z<=-4;z+=10){
   const pts=[];for(let i=0;i<=16;i++){const q=i/16;pts.push([side*19.02,6.9-Math.sin(q*Math.PI)*1.3,z+q*8.5]);}
   for(let i=0;i<pts.length;i++){const [x,y,zz]=pts[i];piece(sphere,pine,x,y,zz,.30,.26,.38);if(i%4===1){piece(sphere,red,x-side*.17,y-.10,zz,.13,.13,.13);piece(sphere,gold,x-side*.19,y+.09,zz+.10,.09,.09,.09);}}
 }
 // Festive focal accents on both rear wings: lush evergreen wreaths,
 // satin cranberry ribbons, warm candle lanterns, seasonal gifts and snow.
 const wreathGeo=new T.TorusGeometry(1,.24,8,30),bowGeo=new T.SphereGeometry(1,10,6);
 function wreath(x,y,z,r){piece(wreathGeo,pine,x,y,z,r,r,r);for(let i=0;i<24;i++){const a=i*Math.PI/12,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;
   piece(sphere,i%2?pineLight:pineDark,xx,yy,z+.07,.21*r,.15*r,.13*r,0,0,a);if(i%4===0)piece(sphere,i%8?red:gold,xx,yy,z+.20,.11*r,.11*r,.10*r);}
  for(const side of [-1,1]){piece(bowGeo,red,x+side*r*.30,y-r*.79,z+.25,.36*r,.18*r,.09*r,0,0,side*.42);piece(box,red,x+side*r*.18,y-r*1.19,z+.24,.16*r,.60*r,.07*r,0,0,side*.16);}piece(sphere,gold,x,y-r*.85,z+.29,.12*r,.12*r,.12*r);}
 for(const side of [-1,1]){
  wreath(side*8.4,9.2,-47.82,1.23);wreath(side*16.6,9.2,-47.82,1.23);
  // Abundant twin garlands sweep down gently across the rear wall.
  for(let i=0;i<=28;i++){const q=i/28,x=side*(4.9+q*13.8),y=6.5-Math.sin(q*Math.PI)*.82;piece(sphere,pine,x,y,-47.54,.31,.23,.27);if(i%4===0)piece(sphere,i%8?red:gold,x,y-.11,-47.31,.12,.12,.12);}

 }
 // Tree is broad, dense, but delicately textured from overlapping irregular boughs.
 const treeZ=-26,treeH=14.8,treeR=5.2;
 const treeGold=gold.clone(),treeRed=red.clone(),treeIce=edge.clone(),treeTrim=trim.clone(),treePine=pine.clone(),treePineLight=pineLight.clone(),treePineDark=pineDark.clone(),treeCandy=frost.clone();
 const treePrelight=[pine,pineLight,pineDark,treeGold,treeRed,treeIce,treeTrim,treePine,treePineLight,treePineDark,treeCandy].map(m=>({m,base:m.color.clone(),em:m.emissiveIntensity}));
const sprigGeo=new T.ConeGeometry(1,1,5,1),needleGeo=new T.ConeGeometry(1,1,4,1);
 piece(cyl,wood,0,1.3,treeZ,.32,2.6,.32);
 function taper(a,b,w,m,geo=sprigGeo){object.position.copy(a).add(b).multiplyScalar(.5);object.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());object.scale.set(w,a.distanceTo(b),w*.68);object.updateMatrix();if(!batches.has(m))batches.set(m,[]);batches.get(m).push([geo,object.matrix.clone()]);}
 // Branches taper outward, with small individually directed needle fans.
 // Layered irregular tiers remain lush, but no circular branch ends face outward.
 piece(cone,treePineDark,0,7.9,treeZ,treeR*.69,14.9,treeR*.69);
 for(let tier=0;tier<19;tier++){
  const q=tier/19,y=.65+q*treeH,r=treeR*Math.pow(1-q,.94),n=Math.max(9,Math.floor(30*(1-q*.58)));
  for(let k=0;k<n;k++){const a=k*2*Math.PI/n+tier*.59+range(-.09,.09),dx=Math.cos(a),dz=Math.sin(a),l=r*range(.86,1.00),start=new T.Vector3(dx*r*.13,y+range(.22,.48),treeZ+dz*r*.13),tip=new T.Vector3(dx*l,y+range(-.24,.02),treeZ+dz*l);
   const m=rand()<.24?treePineLight:rand()<.62?treePine:treePineDark;
   taper(start,tip,.24+(1-q)*.31,m);
   for(let j=0;j<9;j++){const f=.26+j*.08,branch=start.clone().lerp(tip,f);const side=j%2?1:-1,b=a+side*range(.48,.86),length=(r*.25+.25)*(1-f*.62)*range(.86,1.10),end=branch.clone().add(new T.Vector3(Math.cos(b)*length,range(.10,.36),Math.sin(b)*length));
    taper(branch,end,.09+(1-q)*.145,m);
    for(let h=0;h<5;h++){const ff=.32+h*.126,needleStart=branch.clone().lerp(end,ff),ang=b+(h%2?1:-1)*range(.45,.93),nl=(.17+(1-q)*.13)*(1-ff*.28);const needleEnd=needleStart.clone().add(new T.Vector3(Math.cos(ang)*nl,range(.045,.16),Math.sin(ang)*nl));taper(needleStart,needleEnd,.037+(1-q)*.028,h%3===0?treePineLight:m,needleGeo);}
   }
  }
 }
 // Gold and cranberry ornaments, and a single continuous spiral of independently lit bulbs.
 const bulbPositions=[],bulbColors=[],bulbsN=230;
 function radius(y){return treeR*Math.pow(1-clamp((y-.55)/treeH),.94);}
 for(let i=0;i<bulbsN;i++){const q=i/(bulbsN-1),y=mix(14.55,1.12,q),a=q*Math.PI*2*8.4+.36,r=radius(y)*.95+.22;const x=Math.cos(a)*r,z=treeZ+Math.sin(a)*r;
  bulbPositions.push(new T.Vector3(x,y,z));bulbColors.push(new T.Color([0xffd48a,0xffe9c6,0xf1bb80,0xaedaff][i%4]));if(i>0)beam(bulbPositions[i-1].toArray(),[x,y,z],.025,treeTrim);
 }
 const ornamentTargets=[];for(let i=0;i<115;i++){const y=range(1.4,13.9),a=i*2.399963,r=radius(y)*range(.90,1.02),x=Math.cos(a)*r,z=treeZ+Math.sin(a)*r,s=range(.10,.24);ornamentTargets.push({p:new T.Vector3(x,y,z),r:s});piece(sphere,i%4===0?treeRed:i%5===0?treeIce:treeGold,x,y,z,s,s,s);piece(cyl,treeTrim,x,y+s+.035,z,s*.25,.09,s*.25);}
 // Recognizable holiday ornaments: restrained cranberry/gold ribbon bows,
 // tiny sculpted brass bells, and curved peppermint candy canes on outer boughs.
 const bellGeo=new T.LatheGeometry([new T.Vector2(.07,-.35),new T.Vector2(.45,-.35),new T.Vector2(.38,-.22),new T.Vector2(.25,.14),new T.Vector2(.11,.32),new T.Vector2(0,.34)],10);
 for(let i=0;i<33;i++){const y=2.05+(i%11)*.94+(i%3)*.09,a=i*2.399963+.7,r=radius(y)*.98+.09,x=Math.cos(a)*r,z=treeZ+Math.sin(a)*r,scale=.75+.25*(1-y/treeH),type=i%3;
  if(type===0){const w=.30*scale;for(const k of [-1,1]){piece(bowGeo,treeRed,x+k*w*.62,y,z,w*.82,w*.39,w*.32,0,a,k*.38);piece(box,treeRed,x+k*w*.28,y-w*.71,z,w*.26,w*.86,w*.12,0,a,k*.17);}piece(sphere,treeGold,x,y,z,w*.25,w*.25,w*.20);}
  if(type===1){piece(bellGeo,treeGold,x,y,z,.39*scale,.55*scale,.39*scale,0,0,.12*Math.sin(i));piece(sphere,treeTrim,x,y-.22*scale,z,.065*scale,.075*scale,.065*scale);}
  if(type===2){const pts=[],w=.145*scale,hh=.48*scale,dx=Math.cos(a+Math.PI/2),dz=Math.sin(a+Math.PI/2);for(let j=0;j<=6;j++)pts.push([x,y-hh*.48+j*hh*.125,z]);for(let j=0;j<=8;j++){const b=Math.PI-j*Math.PI/8,off=w*(1+Math.cos(b));pts.push([x+dx*off,y+hh*.27+w*Math.sin(b),z+dz*off]);}for(let j=1;j<pts.length;j++)if(new T.Vector3(...pts[j]).distanceTo(new T.Vector3(...pts[j-1]))>.004)beam(pts[j-1],pts[j],.049*scale,j%3===0?treeRed:treeCandy);}
 }
 // Gifts on a snowy octagonal plinth, leaving the aisle view of the tree open.
 piece(new T.CylinderGeometry(6.0,6.25,.28,12),frost,0,.10,treeZ);const giftShadows=[[0,treeZ,4.9,4.9]];
 for(let i=0;i<26;i++){const a=i*2.399963,r=range(2.2,5.4),x=Math.cos(a)*r,z=treeZ+Math.sin(a)*r,w=range(.55,1.15),h=range(.45,.95),d=range(.55,1.05),rot=range(-.4,.4),m=[red,deep,pineLight,gold][i%4];
  giftShadows.push([x,z,w*.76,d*.76]);piece(box,m,x,.27+h/2,z,w,h,d,0,rot);piece(box,trim,x,.28+h+.025,z,w+.02,.055,d*.14,0,rot);piece(box,trim,x,.28+h+.03,z,w*.14,.055,d+.02,0,rot);piece(box,trim,x,.28+h/2,z,w+.03,h+.02,d*.12,0,rot);piece(ringGeo,gold,x-.10,.28+h+.095,z,.15,.12,.15,Math.PI/2);piece(ringGeo,gold,x+.10,.28+h+.095,z,.15,.12,.15,Math.PI/2);
 }
 // Foreground entrance is a low tunnel with clean centered aisle, same path direction.
 for(const s of [-1,1]){piece(box,deep,s*3.9,3.4,2,4.8,6.8,8);piece(box,ice,s*1.75,3.2,-1,.3,6.4,.5);}
 piece(box,deep,0,6.7,2,8,.6,8);
 // Merge compatible geometry in one draw per material (no expensive transmission).
 for(const [m,items] of batches){let total=0;for(const [g] of items)total+=(g.index?.count||g.attributes.position.count);const p=new Float32Array(total*3),n=new Float32Array(total*3);let offset=0;const v=new T.Vector3(),nn=new T.Vector3(),nm=new T.Matrix3();
   for(const [g,transform] of items){const a=g.attributes.position,b=g.attributes.normal,idx=g.index;nm.getNormalMatrix(transform);for(let i=0;i<(idx?.count||a.count);i++){const j=idx?idx.getX(i):i;v.fromBufferAttribute(a,j).applyMatrix4(transform);nn.fromBufferAttribute(b,j).applyMatrix3(nm).normalize();p.set(v.toArray(),offset);n.set(nn.toArray(),offset);offset+=3;}}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(n,3));geo.computeBoundingSphere();root.add(new T.Mesh(geo,m));
 }
 // One batched soft contact-shadow layer under the tree and gifts, no costly
 // dynamic shadow pass. Radial alpha texture creates a gentle grounded falloff.
 const shadowData=new Uint8Array(48*48*4);for(let y=0;y<48;y++)for(let x=0;x<48;x++){const d=Math.hypot((x+0.5)/24-1,(y+0.5)/24-1),i=(y*48+x)*4;shadowData.set([255,255,255,Math.round(255*Math.max(0,1-d*d)**2.5)],i);}
 const shadowTex=new T.DataTexture(shadowData,48,48);shadowTex.needsUpdate=true;shadowTex.magFilter=shadowTex.minFilter=T.LinearFilter;
 const shadowGeo=new T.PlaneGeometry(2,2);shadowGeo.rotateX(-Math.PI/2);const shadowMat=new T.MeshBasicMaterial({map:shadowTex,color:0x122a3d,transparent:true,opacity:.35,depthWrite:false});
 const shadows=new T.InstancedMesh(shadowGeo,shadowMat,giftShadows.length);shadows.frustumCulled=false;
 for(let i=0;i<giftShadows.length;i++){const [x,z,w,d]=giftShadows[i];object.position.set(x,.245+i*.0001,z);object.rotation.set(0,0,0);object.scale.set(w,1,d);object.updateMatrix();shadows.setMatrixAt(i,object.matrix);}scene.add(shadows);
 // Restrained mottled frozen patches, beneath the existing floor inlays; not lines or new ornaments.
 const frostPx=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const u=(x+.5)/32-1,v=(y+.5)/32-1,d=Math.hypot(u,v),a=Math.atan2(v,u),edge=.83+.08*Math.sin(a*5)+.06*Math.cos(a*9),n=.65+.18*Math.sin(u*33+v*19)+.12*Math.cos(v*37-u*17),alpha=Math.max(0,Math.min(1,(edge-d)*4))*n;frostPx.set([50,91,128,Math.round(alpha*130)],(y*64+x)*4);}const patchTex=new T.DataTexture(frostPx,64,64);patchTex.needsUpdate=true;patchTex.magFilter=patchTex.minFilter=T.LinearFilter;const patchGeo=new T.PlaneGeometry(1,1);patchGeo.rotateX(-Math.PI/2);const patches=new T.InstancedMesh(patchGeo,new T.MeshBasicMaterial({map:patchTex,transparent:true,opacity:.22,depthWrite:false}),14);patches.frustumCulled=false;for(let i=0;i<14;i++){const side=i<7?-1:1,j=i%7;object.position.set(side*(9.7+1.3*Math.sin(j*2.4)),.012,-10-j*5.25);object.rotation.set(0,j*.72,0);object.scale.set(2.1+(j%3)*.5,1,1.6+(j%2)*.6);object.updateMatrix();patches.setMatrixAt(i,object.matrix);}scene.add(patches);
 const dancers=createHallDancers();scene.add(dancers.group);const gift=createHallGift();scene.add(gift.group);
 const starShape=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.48:1.12;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?starShape.lineTo(x,y):starShape.moveTo(x,y);}starShape.closePath();
 const starMat=new T.MeshStandardMaterial({color:0x392b1d,metalness:.15,roughness:.85,emissive:0xffd196,emissiveIntensity:0});
 const star=new T.Mesh(new T.ExtrudeGeometry(starShape,{depth:.13,bevelEnabled:true,bevelThickness:.055,bevelSize:.05,bevelSegments:2,steps:1}),starMat);star.position.set(0,15.8,treeZ+.10);scene.add(star);
 const starLight=new T.PointLight(0xffd4a2,0,15,2);starLight.position.copy(star.position).z+=.4;scene.add(starLight);
 const bulbMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
 const bulbs=new T.InstancedMesh(new T.SphereGeometry(.10,8,6),bulbMat,bulbsN);bulbs.instanceMatrix.setUsage(T.StaticDrawUsage);bulbs.frustumCulled=false;const darkBulb=new T.Color(0x17231d),color=new T.Color();
 for(let i=0;i<bulbsN;i++){matrix.makeTranslation(...bulbPositions[i].toArray());bulbs.setMatrixAt(i,matrix);bulbs.setColorAt(i,darkBulb);}scene.add(bulbs);
 // Glow sprites and drifting snow use one point shader each (fixed, capped pixel size).
 const dotMaterial=(size,opacity,vertexColors=true)=>new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{size:{value:size},alpha:{value:opacity},dpr:{value:1}},vertexColors,vertexShader:`varying vec3 vC;uniform float size,dpr;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*dpr*25./max(1.,-mv.z),2.,25.);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 vC;uniform float alpha;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*4.5)*(1.-smoothstep(.65,1.,d));gl_FragColor=vec4(vC,a*alpha);}`});
 const glowGeo=new T.BufferGeometry(),glowPos=new Float32Array((bulbsN+1)*3),glowCol=new Float32Array((bulbsN+1)*3);for(let i=0;i<bulbsN;i++)glowPos.set(bulbPositions[i].toArray(),i*3);glowPos.set(star.position.toArray(),bulbsN*3);glowGeo.setAttribute('position',new T.BufferAttribute(glowPos,3));glowGeo.setAttribute('color',new T.BufferAttribute(glowCol,3));const bulbGlow=new T.Points(glowGeo,dotMaterial(11,.48));bulbGlow.frustumCulled=false;scene.add(bulbGlow);
 // Volumetric candle flames: real tapered lathe meshes, two reusable
 // instanced layers, and one soft point halo; no new point lights.
 const flameProfile=[new T.Vector2(0,-.5),new T.Vector2(.29,-.39),new T.Vector2(.43,-.06),new T.Vector2(.34,.19),new T.Vector2(.16,.49),new T.Vector2(0,.72)];
 const flameGeo=new T.LatheGeometry(flameProfile,10),flameOuterMat=new T.MeshBasicMaterial({color:0xff9a42,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending}),flameInnerMat=new T.MeshBasicMaterial({color:0xffcf82,transparent:true,opacity:.58,depthWrite:false,blending:T.AdditiveBlending});
 const flameOuter=new T.InstancedMesh(flameGeo,flameOuterMat,flameTargets.length),flameInner=new T.InstancedMesh(flameGeo,flameInnerMat,flameTargets.length);flameOuter.frustumCulled=flameInner.frustumCulled=false;flameOuter.instanceMatrix.setUsage(T.DynamicDrawUsage);flameInner.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(flameOuter,flameInner);
 const flameHaloG=new T.BufferGeometry(),flameHaloP=new Float32Array(flameTargets.length*3),flameHaloC=new Float32Array(flameTargets.length*3);
 for(let i=0;i<flameTargets.length;i++){flameHaloP.set(flameTargets[i].slice(0,3),i*3);flameHaloC.set([1,.49,.13],i*3);}flameHaloG.setAttribute('position',new T.BufferAttribute(flameHaloP,3));flameHaloG.setAttribute('color',new T.BufferAttribute(flameHaloC,3));const flameHalo=new T.Points(flameHaloG,dotMaterial(10,.23));flameHalo.frustumCulled=false;scene.add(flameHalo);
 const flameObj=new T.Object3D();
 function updateFlames(time,room,dpr,reduced){const clock=reduced?0:time;flameOuterMat.opacity=mix(.21,.63,room);flameInnerMat.opacity=mix(.33,.84,room);flameHalo.material.uniforms.alpha.value=mix(.12,.36,room);flameHalo.material.uniforms.dpr.value=dpr;
  for(let i=0;i<flameTargets.length;i++){const [x,y,z,r]=flameTargets[i],a=i*2.399963,q=1+.11*Math.sin(clock*3.1+a)+.055*Math.sin(clock*5.3+a*2),sway=.11*Math.sin(clock*1.6+a);
   flameObj.position.set(x,y+r*.72*q,z);flameObj.rotation.set(.05*Math.sin(clock*1.8+a),0,sway);flameObj.scale.set(r*.68,r*1.82*q,r*.68);flameObj.updateMatrix();flameOuter.setMatrixAt(i,flameObj.matrix);flameObj.position.y-=r*.11;flameObj.scale.multiplyScalar(.59);flameObj.updateMatrix();flameInner.setMatrixAt(i,flameObj.matrix);}
  flameOuter.instanceMatrix.needsUpdate=flameInner.instanceMatrix.needsUpdate=true;
 }
 const snowCount=128,snowPos=new Float32Array(snowCount*3),snowColors=new Float32Array(snowCount*3),snowData=[];for(let i=0;i<snowCount;i++){snowData.push([range(-14,14),range(0,19),range(-46,-3),range(.19,.43),range(0,Math.PI*2)]);snowColors.set([.67,.83,1],i*3);}const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(snowPos,3));snowGeo.setAttribute('color',new T.BufferAttribute(snowColors,3));const snow=new T.Points(snowGeo,dotMaterial(3.9,.67));snow.frustumCulled=false;scene.add(snow);
 const sparkCount=125,sparkPos=new Float32Array(sparkCount*3),sparkCol=new Float32Array(sparkCount*3),sparkData=[];
 for(let i=0;i<sparkCount;i++){const a=range(0,Math.PI*2),r=range(1.6,5.4);sparkData.push([Math.cos(a)*r,range(2.0,6.0),Math.sin(a)*r,range(0,.34)]);const c=new T.Color(i%3===0?0xffc695:i%3===1?0xfff0ba:0xa6ddff);sparkCol.set(c.toArray(),i*3);}
 const sparksGeo=new T.BufferGeometry();sparksGeo.setAttribute('position',new T.BufferAttribute(sparkPos,3));sparksGeo.setAttribute('color',new T.BufferAttribute(sparkCol,3));const sparks=new T.Points(sparksGeo,dotMaterial(6,.8));sparks.visible=false;sparks.frustumCulled=false;scene.add(sparks);
 let previous=-1,previousTwinkle=-1,ornamentAt=-Infinity;const target=new T.Vector3(),ornamentCenter=new T.Vector3(),raycaster=new T.Raycaster(),raySphere=new T.Sphere(),rayHit=new T.Vector3();
 function tap(nx,ny,ambientTime){
  if(!Number.isFinite(nx)||!Number.isFinite(ny))return false;
  camera.updateMatrixWorld(true);raycaster.setFromCamera(new T.Vector2(nx,ny),camera);
  let winner=null,nearest=Infinity;
  for(const o of ornamentTargets){ // Front-facing actual ornaments only; no click-through to hidden back side.
   const radial=new T.Vector3(o.p.x,0,o.p.z-treeZ),view=new T.Vector3(camera.position.x,0,camera.position.z-treeZ);if(radial.dot(view)<0)continue;
   raySphere.set(o.p,o.r+.035);const hit=raycaster.ray.intersectSphere(raySphere,rayHit);if(hit){const d=hit.distanceToSquared(camera.position);if(d<nearest){nearest=d;winner=o;}}}
  if(!winner)return false;ornamentCenter.copy(winner.p);ornamentAt=ambientTime;return true;
 }

 function update(t,aspect=1,dpr=1,ambientTime=t,reduced=false){
  const q=smooth(HALL_ENTER,HALL_SETTLE,t),portrait=aspect<.8;
  // Doorway-coherent forward move; settle at an intimate, generous tree portrait.
  camera.position.set(0,mix(2.85,3.3,q),mix(-2.20,portrait?-5.1:-7.0,q));
  const danceFrame=smooth(102.35,103.85,t);target.set(0,mix(7.0,portrait?7.7:7.4,q)-(portrait?.25:.65)*danceFrame,-26);camera.lookAt(target);
  camera.fov=mix(portrait?65:51,portrait?65:55,q)+(portrait?24.0:0)*danceFrame;camera.aspect=aspect;camera.updateProjectionMatrix();
  const starOn=smooth(STAR_LIGHT,STAR_LIGHT+.60,t);starMat.emissiveIntensity=starOn*2.2;starMat.color.setRGB(mix(.035,.992,starOn),mix(.024,.725,starOn),mix(.012,.305,starOn));starMat.roughness=mix(.85,.23,starOn);starMat.metalness=mix(.15,.45,starOn);starLight.intensity=starOn*120;
  const bulbFront=clamp((t-STRING_START)/(STRING_END-STRING_START))*bulbsN;
  const twinkle=smooth(0,1,bulbFront/bulbsN),roomReveal=.12*starOn+.88*twinkle;
  ambient.intensity=mix(.72,1.62,roomReveal);key.intensity=mix(.95,2.12,roomReveal);rim.intensity=mix(.64,1.50,roomReveal);warm.intensity=mix(88,550,roomReveal);
  for(const {m,base,em} of treePrelight){m.color.copy(base).multiplyScalar(mix(.45,1,twinkle));m.emissiveIntensity=em*twinkle;}for(const m of [treePine,treePineLight,treePineDark]){m.color.multiplyScalar(mix(1,1.09,twinkle));m.emissive.set(0x143427);m.emissiveIntensity=.18*twinkle;}shadowMat.opacity=mix(.19,.36,roomReveal);updateFlames(ambientTime,roomReveal,dpr,reduced);dancers.update(t,ambientTime,reduced);gift.update(t,ambientTime,reduced);

  const living=t>=CRACKER+1.45&&!reduced?ambientTime:-1;
  if(bulbFront!==previous||starOn<1||living!==previousTwinkle){previous=bulbFront;previousTwinkle=living;for(let i=0;i<bulbsN;i++){const lit=smooth(i,i+1,bulbFront),phase=i*2.399963;const clock=living-(CRACKER+1.45),beat=clock*2*Math.PI/3.8-i*2*Math.PI/bulbsN*2.6;const pulse=living<0?0:Math.pow(.5+.5*Math.cos(beat),5)*smooth(0,1,clock);const accent=living<0?0:.12*smooth(.81,.99,Math.sin(clock*.86+phase));const g=1+.32*pulse+accent;color.copy(darkBulb).lerp(bulbColors[i],lit).multiplyScalar(g);bulbs.setColorAt(i,color);const c=bulbColors[i],v=lit*(.82+.54*pulse+accent);glowCol.set([c.r*v,c.g*v,c.b*v],i*3);}glowCol.set([starOn,starOn*.68,starOn*.30],bulbsN*3);bulbs.instanceColor.needsUpdate=true;glowGeo.attributes.color.needsUpdate=true;}
  for(let i=0;i<snowCount;i++){const [x,y,z,s,p]=snowData[i];snowPos.set([x+Math.sin(ambientTime*.28+p)*.38,((y-ambientTime*s)%19+19)%19,z+Math.sin(ambientTime*.16+p)*.17],i*3);}snowGeo.attributes.position.needsUpdate=true;
  const age=t-CRACKER,tapAge=ambientTime-ornamentAt,tapActive=tapAge>=0&&tapAge<1.1&&!reduced&&t>=HALL_END;sparks.visible=(age>=0&&age<2.4&&!reduced)||tapActive;sparks.material.uniforms.alpha.value=tapActive?.8*(1-tapAge/1.1):.88*Math.max(0,1-age/2.4);
  if(sparks.visible){const n=tapActive?24:sparkCount;sparksGeo.setDrawRange(0,n);for(let i=0;i<n;i++){const [x,y,z,d]=sparkData[i],a=Math.max(0,(tapActive?tapAge:age)-d);if(tapActive){sparkPos.set([ornamentCenter.x+x*a*.19,ornamentCenter.y+y*a*.15-.45*a*a,ornamentCenter.z+z*a*.19],i*3);}else sparkPos.set([x*a,8.3+y*a-2.1*a*a,treeZ+2+z*a],i*3);}sparksGeo.attributes.position.needsUpdate=true;}
  for(const m of [bulbGlow.material,snow.material,sparks.material])m.uniforms.dpr.value=dpr;
  return {starOn,litBulbs:Math.floor(bulbFront),bulbsN,message:reduced?1:smooth(CRACKER+.42,CRACKER+1.45,t)*(1-smooth(106.55,107.55,t))};
 }
 const reflection=createHallReflection(scene,camera,root,new Set([wood,...treePrelight.map(x=>x.m)]),[dancers.group,gift.group,star,bulbs,bulbGlow],[dancers.frostNetwork,dancers.frostSurface]);
 return {scene,camera,update,target,bulbs,star,root,tap,reflection,ornamentTargets,dancers,gift,hitGift(nx,ny){return gift.hit(nx,ny,camera,[root,dancers.group]);},flameTargets,flameOuter,flameInner,resetInteraction(){ornamentAt=-Infinity;sparks.visible=false;gift.reset();dancers.resetFinish();}};
}
