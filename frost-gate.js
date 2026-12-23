import * as T from './three.js';
const sm=(a,b,t)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)};
export const GATE_WIDTH=4.75,GATE_HEIGHT=6.24,GATE_X=3,GATE_Y=.66,GATE_PORTAL_Z=-66.56;
function archPath(p,w,h,y=0){p.moveTo(-w/2,y);p.lineTo(w/2,y);p.lineTo(w/2,y+h*.66);p.quadraticCurveTo(w*.40,y+h*.87,0,y+h);p.quadraticCurveTo(-w*.40,y+h*.87,-w/2,y+h*.66);p.closePath();return p;}
function arch(w,h){return archPath(new T.Shape(),w,h);}
export function gatePortalGeometry(){return new T.ShapeGeometry(arch(GATE_WIDTH,GATE_HEIGHT),12);}
export function createRoyalGate(){
 const group=new T.Group();group.position.set(GATE_X,GATE_Y,-66.53);
 const frame=new T.MeshStandardMaterial({color:0x7bb4d6,roughness:.24,metalness:.34,emissive:0x163f59,emissiveIntensity:.13});
 const facet=new T.MeshStandardMaterial({color:0xa3d6ed,roughness:.16,metalness:.39,emissive:0x24536e,emissiveIntensity:.15});
 const leafMat=new T.MeshPhysicalMaterial({color:0x244a65,roughness:.28,metalness:.28,clearcoat:.55,clearcoatRoughness:.15,emissive:0x14374b,emissiveIntensity:.11});
 const darkTrim=new T.MeshStandardMaterial({color:0x254b66,roughness:.34,metalness:.30});
 const handle=new T.MeshStandardMaterial({color:0xd5bf8c,roughness:.27,metalness:.76});
 const stepMat=new T.MeshStandardMaterial({color:0x82b4cf,roughness:.32,metalness:.23});
 const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,8),oct=new T.OctahedronGeometry(1,0);
 function mesh(g,m,x=0,y=0,z=0,parent=group){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
 function block(m,x,y,z,w,h,d,parent=group){const o=mesh(box,m,x,y,z,parent);o.scale.set(w,h,d);return o;}
 function beam(a,b,r,m,parent=group){const A=new T.Vector3(...a),B=new T.Vector3(...b);const o=mesh(cyl,m,...A.clone().add(B).multiplyScalar(.5).toArray(),parent);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());o.scale.set(r,A.distanceTo(B),r);return o;}
 // The thick vaulted surround masks only the old overlapping central panes.
 const outer=arch(6.30,7.12),hole=archPath(new T.Path(),GATE_WIDTH,GATE_HEIGHT,.055);outer.holes.push(hole);
 const outerGeo=new T.ExtrudeGeometry(outer,{depth:.22,bevelEnabled:true,bevelThickness:.065,bevelSize:.06,bevelSegments:2,steps:1,curveSegments:12});
 mesh(outerGeo,frame,0,0,-.015);
 // Precision narrow beveled crystalline trim traced around the actual opening.
 const ap=arch(GATE_WIDTH+.13,GATE_HEIGHT+.12).getPoints(24);
 for(let i=1;i<ap.length;i++){if(ap[i-1].y<.01&&ap[i].y<.01)continue;beam([ap[i-1].x,ap[i-1].y+.05,.25],[ap[i].x,ap[i].y+.05,.25],.105,facet);}
 for(const side of [-1,1]){
  block(frame,side*2.85,2.9,.10,.48,5.7,.56);block(facet,side*2.85,.24,.22,.69,.48,.76);block(facet,side*2.85,4.15,.22,.65,.24,.66);
  const cap=mesh(oct,facet,side*2.85,5.88,.24);cap.scale.set(.35,.65,.24);
 }
 // Icy broad threshold and three shallow, snow-dusted steps.
 for(let i=0;i<3;i++){const y=-.19-i*.115,z=.38+i*.55,w=5.5+i*.42;block(stepMat,0,y,z,w,.23,.76);}
 block(facet,0,-.045,.46,GATE_WIDTH+.18,.11,.49);
 // Snowflake crest above the lintel: 6 branches, paired dendritic tips.
 const crest=new T.Group();crest.position.set(0,7.34,.28);group.add(crest);
 const crestR=.60;
 for(let i=0;i<6;i++){const a=i*Math.PI/3;const v=new T.Vector3(Math.cos(a),Math.sin(a),0);beam([0,0,0],[v.x*crestR,v.y*crestR,0],.044,facet,crest);
  for(const s of [-1,1]){const b=a+s*.67,st=v.clone().multiplyScalar(.36);beam(st.toArray(),[st.x+Math.cos(b)*.21,st.y+Math.sin(b)*.21,0],.032,facet,crest);}}
 const jewel=mesh(oct,facet,0,0,.02,crest);jewel.scale.set(.10,.10,.07);
 // Solid arched leaves: no panes, no mullions. Hinge outward past 90 degrees.
 const leaves=[];
 for(const side of [-1,1]){
  const hinge=new T.Group();hinge.position.set(side*GATE_WIDTH/2,0,.07);group.add(hinge);leaves.push({side,hinge});
  const w=GATE_WIDTH/2,h=GATE_HEIGHT,sign=-side,p=new T.Shape();
  p.moveTo(0,.055);p.lineTo(sign*(w-.018),.055);p.lineTo(sign*(w-.018),h-.035);p.quadraticCurveTo(sign*w*.19,h*.87,0,h*.66);p.closePath();
  const leafGeo=new T.ExtrudeGeometry(p,{depth:.10,bevelEnabled:true,bevelThickness:.025,bevelSize:.024,bevelSegments:2,curveSegments:12});mesh(leafGeo,leafMat,0,0,0,hinge);
  // Dark inset solid panel and thin crystal relief (not window glass).
  block(darkTrim,sign*w*.45,1.45,.118,w*.68,2.28,.045,hinge);
  block(leafMat,sign*w*.45,1.45,.145,w*.59,2.09,.048,hinge);
  beam([sign*.22,.38,.18],[sign*.22,3.5,.18],.032,facet,hinge);
  beam([sign*(w-.22),.38,.18],[sign*(w-.22),4.75,.18],.035,facet,hinge);
  const hdl=mesh(new T.TorusGeometry(.115,.027,8,18),handle,sign*(w-.31),2.1,.21,hinge);hdl.rotation.y=0;
 }
 // Merge invariant arch, crest, steps, and each independently hinged leaf
 // by exact material, so the exterior approach does not add dozens of draws.
 function batch(parent,skip=new Set()){
  parent.updateWorldMatrix(true,true);const inv=parent.matrixWorld.clone().invert(),sets=new Map(),sources=[];
  function walk(o){if(skip.has(o))return;if(o.isMesh){sources.push(o);if(!sets.has(o.material))sets.set(o.material,[]);sets.get(o.material).push(o);}for(const c of o.children)walk(c);}
  for(const c of parent.children)walk(c);
  for(const [material,list] of sets){const n=list.reduce((sum,o)=>sum+(o.geometry.index?.count||o.geometry.attributes.position.count),0),p=new Float32Array(n*3),normals=new Float32Array(n*3),v=new T.Vector3(),nn=new T.Vector3(),nm=new T.Matrix3();let off=0;
    for(const o of list){const m=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),g=o.geometry,a=g.attributes.position,b=g.attributes.normal,ix=g.index;nm.getNormalMatrix(m);for(let i=0;i<(ix?.count||a.count);i++){const j=ix?ix.getX(i):i;v.fromBufferAttribute(a,j).applyMatrix4(m);nn.fromBufferAttribute(b,j).applyMatrix3(nm).normalize();p.set(v.toArray(),off);normals.set(nn.toArray(),off);off+=3;}}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3));geo.computeBoundingSphere();parent.add(new T.Mesh(geo,material));}
  for(const o of sources)o.removeFromParent();
 }
 const hinges=new Set(leaves.map(l=>l.hinge));batch(group,hinges);for(const l of leaves)batch(l.hinge);
 group.visible=true;
 function update(t){group.visible=t<92.4;const q=sm(89.45,90.90,t);for(const l of leaves)l.hinge.rotation.y=l.side*q*Math.PI*.59;return q;}
 return {group,leaves,update};
}
