import * as T from './three.js';
import * as gateMod from './frost-gate.js?v=34';
import {createVillageLife} from './village-life.js?v=38';
const el=document.querySelector('#scene'), $=s=>document.querySelector(s), dur=117.8, journeyStart=15, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let quality=0, paused=true, t=journeyStart, last=performance.now(), frame=0;
let experienceStarted=false,introReady=false,userScenePaused=false;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}, mix=(a,b,t)=>a+(b-a)*t;
let seed=3917;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}const rr=(a,b)=>mix(a,b,rand());
let renderer;
const frostMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'')||((navigator.maxTouchPoints||0)>0&&matchMedia('(pointer: coarse)').matches);
try{
 if(!frostMobile)renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
 else{
  // Default adapter first; retry a fresh, lower-memory WebGL2 context if the phone rejects multisampling.
  const attempts=[{antialias:true,powerPreference:'default',alpha:false,failIfMajorPerformanceCaveat:false},{antialias:false,powerPreference:'default',alpha:false,failIfMajorPerformanceCaveat:false},{antialias:false,powerPreference:'low-power',alpha:false,failIfMajorPerformanceCaveat:false}];
  let failure;
  for(const params of attempts){try{renderer=new T.WebGLRenderer(params);break;}catch(e){failure=e;}}
  if(!renderer)throw failure||new Error('WebGL2 unavailable');
 }
}catch(e){
 $('#fallback').hidden=false;
 if(frostMobile){
  window.__frostMobileGraphicsUnavailable=true;
  $('#fallback p').textContent='This browser could not start 3D graphics. Open this link directly in Chrome or Safari, then reload.';
  $('#status').textContent='3D graphics unavailable in this browser.';
 }else $('#status').textContent='WebGL unavailable. Static winter scene.';
 window.__frostSceneReady=true;window.dispatchEvent(new Event('frost:ready'));throw e;
}
renderer.setClearColor(0x071023);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;el.prepend(renderer.domElement);
const scene=new T.Scene(); scene.fog=new T.FogExp2(0x11283b,.007);const camera=new T.PerspectiveCamera(45,1,.05,400), reflected=new T.PerspectiveCamera(45,1,.05,400), aim=new T.Vector3();
const timeU={value:0}, auroraU={value:0}, freezeU={value:0}, touchU={value:new T.Vector3(0,0,-100)}, displayMoonU={value:new T.Vector3(-24,74,-166)}, mainSkyMoonU={value:0};
const sky=new T.Mesh(new T.SphereGeometry(260,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time:timeU,aurora:auroraU,displayMoon:displayMoonU,mainSkyMoon:mainSkyMoonU},vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
varying vec3 v;uniform float time,aurora,mainSkyMoon;uniform vec3 displayMoon;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
// Slow only intro aurora motion; return smoothly to the exact v7 clock at t=23.
float auroraDriftTime(){float remaining=max(23.-time,0.);return time+.035*remaining*remaining;}
float curtain(float x,float y,float k){float drift=auroraDriftTime();float edge=mix(.28,.115,smoothstep(10.,22.,drift))+.082*sin(x*3.4+k+drift*.05)+.048*sin(x*8.2-k)+.034*sin(x*17.+drift*.11);float q=(y-edge);float rays=.56+.44*n(vec2(x*76.+drift*.022,y*2.3));float layers=(.48+.52*n(vec2(x*22.+drift*.035,y*6.)))*rays;return exp(-abs(q)*5.4)*smoothstep(-.055,.012,q)*layers*exp(-max(0.,q)*1.6);}
void main(){vec3 d=normalize(v);float y=d.y,x=atan(d.x,-d.z);vec3 col=mix(vec3(.012,.037,.075),vec3(.004,.009,.029),smoothstep(0.,.9,y));float center=mix(.52,.05,smoothstep(15.,23.,time));float sweep=atan(sin(x-center),cos(x-center));float a=curtain(sweep,y,0.7),b=curtain(sweep+.2,y-.105,2.2),c=curtain(sweep-.3,y-.04,4.);float mask=smoothstep(-.08,.08,y)*(1.-smoothstep(.25,2.0,abs(sweep)));col+=aurora*mask*(a*vec3(.058,.83,.49)+b*vec3(.15,.13,.46)+c*vec3(.045,.42,.31))*(.82+.18*sin(sweep*2.+auroraDriftTime()*.04));float glow=exp(-pow((y-.06)*7.,2.));col+=glow*vec3(.012,.034,.055);
if(mainSkyMoon>.5){float vapor=n(vec2(x*2.7+time*.0018,y*7.8))*.63+n(vec2(x*6.0,y*16.0+time*.001))*.37;float sparse=smoothstep(.67,.88,vapor)*exp(-pow((y-.48)*3.6,2.))*smoothstep(.15,.32,y);col+=sparse*vec3(.018,.030,.052);}
// Visible moon is painted inside the opaque sky after the aurora: no sprite alpha/sorting.
// Reflection pass keeps the v3 sky and original moon sprites without this moon layer.
if(mainSkyMoon>.5){
  vec3 skyRay=normalize(v-cameraPosition),moonDelta=displayMoon-cameraPosition,md=normalize(moonDelta);
  float angularRadius=atan(4.2,length(moonDelta)), alignment=clamp(dot(skyRay,md),-1.,1.);
  float disc=smoothstep(cos(angularRadius),cos(angularRadius*.94),alignment);
  float halo=exp(-(1.-alignment)*1700.);
  col+=vec3(.020,.034,.046)*halo;
  vec3 east=normalize(cross(vec3(0.,1.,0.),md)),up=cross(md,east);
  vec2 muv=vec2(dot(skyRay,east),dot(skyRay,up))/sin(angularRadius);
  float textureSoft=.96+.04*n(muv*4.7+vec2(4.2,7.7));
  vec3 silver=vec3(1.24,1.27,1.10)*textureSoft*(1.-.06*clamp(length(muv),0.,1.));
  col=mix(col,silver,disc);
}
gl_FragColor=vec4(col,1.); #include <tonemapping_fragment>
#include <colorspace_fragment>
}` .replace(' #include','\n#include')}));scene.add(sky);
const stars=[],starSizes=[],starBrightness=[];for(let i=0;i<900;i++){const a=rr(-Math.PI,Math.PI),y=rr(.08,1),r=Math.sqrt(1-y*y);stars.push(230*Math.sin(a)*r,230*y,230*Math.cos(a)*r);const v=(i*.61803398875)%1;starSizes.push(v<.72?1.05+v*.68:v<.95?1.65+(v-.72)*2.5:2.4+(v-.95)*12);starBrightness.push(.45+.46*v);}
const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(stars,3));sg.setAttribute('starSize',new T.Float32BufferAttribute(starSizes,1));sg.setAttribute('starBrightness',new T.Float32BufferAttribute(starBrightness,1));
const starPixelRatio={value:1};const starMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelRatio:starPixelRatio},vertexShader:`uniform float pixelRatio;attribute float starSize,starBrightness;varying float bright;void main(){bright=starBrightness;gl_PointSize=starSize*pixelRatio;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying float bright;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float a=exp(-d*d*14.)*(1.-smoothstep(.38,.5,d));gl_FragColor=vec4(.77,.89,1.,bright*a);}`});scene.add(new T.Points(sg,starMat));
function glowTexture(){let c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d'),r=g.createRadialGradient(64,64,1,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.15,'rgba(255,255,255,.68)');r.addColorStop(.48,'rgba(255,255,255,.13)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)}const glowtex=glowTexture();
function glow(color,size,op){const sp=new T.Sprite(new T.SpriteMaterial({map:glowtex,color,transparent:true,opacity:op,blending:T.AdditiveBlending,depthWrite:false}));sp.scale.set(size,size,1);return sp}
function moonTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const r=g.createRadialGradient(58,54,5,64,64,61);r.addColorStop(0,'rgba(255,253,223,1)');r.addColorStop(.76,'rgba(232,243,240,1)');r.addColorStop(.96,'rgba(196,220,227,1)');r.addColorStop(1,'rgba(196,220,227,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)}
const moon=new T.Sprite(new T.SpriteMaterial({map:moonTexture(),color:0xffffff,transparent:true,depthWrite:false,toneMapped:false}));moon.scale.set(8.4,8.4,1);moon.position.set(-24,74,-166);scene.add(moon);const moonhalo=glow(0x7dbacc,25,.28);moonhalo.position.copy(moon.position);scene.add(moonhalo);
scene.add(new T.HemisphereLight(0xb4e1ff,0x183342,2));const key=new T.DirectionalLight(0xb1dcff,2.6);key.position.set(-12,20,-4);scene.add(key);const rim=new T.DirectionalLight(0x68dfb1,1.25);rim.position.set(18,12,-22);scene.add(rim);
// Batch only static meshes with the same material. Transform vertices/normals into
// their common parent, without changing topology, material parameters or object placement.
function batchStaticMeshes(parent,meshes,region){
 parent.updateMatrixWorld(true);const inverse=new T.Matrix4().copy(parent.matrixWorld).invert(),matrix=new T.Matrix4(),groups=new Map();
 for(const mesh of meshes){const key=mesh.material.uuid+':'+region(mesh,inverse);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);}
 for(const list of groups.values()){
  if(list.length<2)continue;
  const positions=[],normals=[],uvs=[],colors=[],indices=[];let offset=0;const useColor=list[0].material.vertexColors,material=list[0].material;
  for(const mesh of list){
   const geo=mesh.geometry.clone();matrix.multiplyMatrices(inverse,mesh.matrixWorld);geo.applyMatrix4(matrix);
   const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv,c=geo.attributes.color;
   for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n?.getX(i)??0,n?.getY(i)??1,n?.getZ(i)??0);uvs.push(uv?.getX(i)??0,uv?.getY(i)??0);if(useColor)colors.push(c?.getX(i)??1,c?.getY(i)??1,c?.getZ(i)??1);}
   const ix=geo.index;for(let i=0;i<(ix?ix.count:p.count);i++)indices.push(offset+(ix?ix.getX(i):i));offset+=p.count;
   geo.dispose();mesh.parent.remove(mesh);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));if(useColor)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();
  parent.add(new T.Mesh(g,material));
 }
}
const mountainMeshes=[],mountainMats=[new T.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true,side:T.DoubleSide}),new T.MeshStandardMaterial({vertexColors:true,roughness:.74,flatShading:true,side:T.DoubleSide})];
// Mountain ranges: asymmetric triangulated slopes with variable snow cover.
function mountain(cx,z,w,h,col,snow=1){const v=[],colors=[],ind=[],steps=36,rows=9;let peak=rr(.38,.65),profile=[];for(let i=0;i<=steps;i++){const f=i/steps;const main=Math.pow(Math.max(0,1-Math.abs(f-peak)/(f<peak?peak:1-peak)),.67);
const bell=(center,width,amp)=>amp*Math.exp(-Math.pow((f-center)/width,2));
const envelope=Math.pow(Math.max(0,Math.sin(Math.PI*f)),.55);
const alpine=envelope*Math.max(bell(peak,.22,1.0),bell(peak-.19,.19,.73),bell(peak+.20,.21,.79));
profile[i]=h*(snow?alpine:main)*(snow?.96+.028*Math.sin(i*1.35)+.015*Math.sin(i*3.1):.88+.12*Math.sin(i*1.92)+.08*Math.sin(i*4.7));}for(let j=0;j<=rows;j++){for(let i=0;i<=steps;i++){let f=i/steps,q=j/rows,hei=profile[i]*Math.pow(Math.sin(q*Math.PI),snow?1.16:.91)*(snow?(.93+.07*Math.sin(f*18+q*7)):1),x=cx+(f-.5)*w+rr(-.35,.35),zz=z+(q-.5)*w*.44;v.push(x,hei-.25+rr(-.28,.28),zz);let c=new T.Color(col),s=clamp((hei/h-(snow?.19:.34))*(snow?2.05:1.75)+rr(-.17,.17));
if(snow){const icyRun=.5+.5*Math.sin(f*47+q*7.4);c.lerp(new T.Color(0x7290a9),(.20+.22*icyRun)*s);c.lerp(new T.Color(0xc3d8e6),s*(.68+.20*Math.pow(icyRun,2)));}else c.lerp(new T.Color(0x9bbacf),s*.9*snow);
c.multiplyScalar(rr(snow?.81:.69,snow?1.14:1.07));colors.push(c.r,c.g,c.b);if(j<rows&&i<steps){let a=j*(steps+1)+i;ind.push(a,a+steps+1,a+1,a+1,a+steps+1,a+steps+2)}}}let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ind);g.computeVertexNormals();const mesh=new T.Mesh(g,mountainMats[snow?1:0]);scene.add(mesh);mountainMeshes.push(mesh);}
for(let i=-3;i<=3;i++)mountain(i===0?-60:i===1?39:i*31,-102+rr(-9,8),rr(38,56),rr(20,39)*.84,0x344f6b);
for(let i=-3;i<=3;i++)mountain(i===0?-44:i<0?i*25-15:i*25+11,-68+rr(-7,3),rr(25,41),rr(11,23)*.80,0x36526a);
// Familiar southern pond: wooded emerald and slate mountains, no snow, recognizably distinct from the winter shore.
for(let i=-3;i<=3;i++)mountain(i*32,100+rr(-6,8),rr(35,54),rr(15,27),0x193a37,0);
for(let i=-3;i<=3;i++)mountain(i*24,78+rr(-5,4),rr(26,38),rr(8,18),0x253e46,0);
batchStaticMeshes(scene,mountainMeshes,mesh=>{mesh.geometry.computeBoundingBox();const c=mesh.geometry.boundingBox.getCenter(new T.Vector3());return (c.x<0?'left':'right')+(c.z<0?'north':'south');});mountainMeshes.length=0;
const southBank=new T.Mesh(new T.PlaneGeometry(190,23),new T.MeshStandardMaterial({color:0x213e38,roughness:1}));southBank.rotation.x=-Math.PI/2;southBank.position.set(0,.023,88);scene.add(southBank);
// A narrow reed-lined island separates the two regions without a visible seam or full-screen cut.
const banks=[];for(let i=0;i<2;i++){const x=i?96:-96;for(let k=0;k<4;k++){const land=new T.Mesh(new T.SphereGeometry(rr(13,23),28,10),new T.MeshStandardMaterial({color:i?0x2b4750:0x29463d,roughness:1}));land.scale.set(1,.055,.72);land.position.set(x+rr(-7,7),-.43,rr(3,40));scene.add(land);banks.push(land);}}

const shore=new T.Mesh(new T.PlaneGeometry(240,25),new T.MeshStandardMaterial({color:0x617383,roughness:1}));shore.rotation.x=-Math.PI/2;shore.position.set(0,.015,-65);scene.add(shore);
const fir=new T.Group(); const trunkmat=new T.MeshStandardMaterial({color:0x182f3b,roughness:1});const leafmat=new T.MeshStandardMaterial({color:0x142d3b,roughness:.9});const snowmat=new T.MeshStandardMaterial({color:0x91aab9,roughness:1});
const forestSpots=[];for(let i=0;i<80;i++){const x=rr(-80,80),z=rr(-75,-65),s=rr(.65,1.5),yaw=rr(0,6.28);if(Math.abs(x)<16||forestSpots.some(([a,b])=>Math.hypot(a-x,b-z)<4.8))continue;forestSpots.push([x,z]);const g=new T.Group();g.position.set(x,Math.abs(x)<=54?villageHeight(x,z):.015,z);g.scale.setScalar(s);g.rotation.y=yaw;let trunk=new T.Mesh(new T.CylinderGeometry(.1,.20,2.5,5),trunkmat);trunk.position.y=1.25;g.add(trunk);for(let j=0;j<3;j++){let rad=1.15-j*.25,hh=2.7-j*.32;let a=new T.Mesh(new T.ConeGeometry(rad,hh,7),leafmat);a.position.y=1.6+j*1.02;g.add(a);let b=new T.Mesh(new T.ConeGeometry(rad*.73,hh*.74,7),snowmat);b.position.y=a.position.y+hh*.15;g.add(b)}fir.add(g)}fir.updateMatrixWorld(true);const treeBatches={};for(const g of fir.children)for(const [i,m] of g.children.entries()){(treeBatches[i]??=[]).push(m);}for(const list of Object.values(treeBatches)){const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);list.forEach((m,i)=>batch.setMatrixAt(i,m.matrixWorld));batch.instanceMatrix.needsUpdate=true;scene.add(batch);}
// Southern bank trees, using three instanced layers of the same foliage geometry.
for(let j=0;j<3;j++){const geo=new T.ConeGeometry(1.12-j*.22,2.55-j*.37,7);const batch=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:0x234539,roughness:.91}),52);const dummy=new T.Object3D();for(let i=0;i<52;i++){let h=.85+(i%7)*.10;dummy.position.set((i-25.5)*2.5,1.55+j*.94,80+Math.sin(i*17)*2.5);dummy.scale.setScalar(h);dummy.rotation.y=i*.42;dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix)}batch.instanceMatrix.needsUpdate=true;scene.add(batch);}

// Snow and pale frozen slopes are integrated in the actual mountain landforms.
// A monumental original ice palace centered between distinct left and right alpine masses.
// The architecture rises as one coherent crystal structure: buttresses, pointed vaults,
// stepped wings and a tall central diamond spire, with no recognizable film replica.
const citadel=new T.Group();citadel.position.set(3,11.9,-72);citadel.scale.set(1.15,1.035,1.025);scene.add(citadel);
const cliffMat=new T.MeshPhysicalMaterial({color:0x648cab,roughness:.32,clearcoat:.38,flatShading:true,envMapIntensity:1.2});
const snowCapMat=new T.MeshStandardMaterial({color:0xcde7f2,roughness:.68,flatShading:true});
const wallMat=new T.MeshPhysicalMaterial({color:0x4d96cc,metalness:0,roughness:.095,transmission:.44,thickness:1.55,vertexColors:true,ior:1.31,attenuationColor:new T.Color(0x4f9ecc),attenuationDistance:2.8,clearcoat:.77,clearcoatRoughness:.06,envMapIntensity:1.65,flatShading:true,emissive:0x164d69,emissiveIntensity:.22});
const crystalMat=new T.MeshPhysicalMaterial({color:0x70b9e7,metalness:0,roughness:.075,transmission:.48,thickness:1.1,vertexColors:true,ior:1.31,attenuationColor:new T.Color(0x69b8e0),attenuationDistance:2.6,clearcoat:.85,clearcoatRoughness:.055,envMapIntensity:1.75,side:T.DoubleSide,flatShading:true,emissive:0x164660,emissiveIntensity:.16});
const frameMat=new T.MeshStandardMaterial({color:0xa3d4ed,roughness:.25,metalness:.17,emissive:0x285a77,emissiveIntensity:.18});
const recessMat=new T.MeshStandardMaterial({color:0x326d93,roughness:.36,emissive:0x122e53,emissiveIntensity:.16});
const windowPixels=new Uint8Array(48*48*4);
for(let j=0;j<48;j++)for(let i=0;i<48;i++){const u=i/47,v=j/47,d=Math.abs(u-.5)*2,edge=sm(.02,.16,Math.min(u,1-u,v,1-v)),center=Math.exp(-Math.pow(d*1.7,2)-Math.pow((v-.43)*1.65,2));const idx=(j*48+i)*4;
 windowPixels.set([Math.round(mix(30,234,center)*edge+12),Math.round(mix(88,202,center)*edge+17),Math.round(mix(133,151,center)*edge+23),255],idx);}
const windowGlowTexture=new T.DataTexture(windowPixels,48,48);windowGlowTexture.colorSpace=T.SRGBColorSpace;windowGlowTexture.needsUpdate=true;windowGlowTexture.magFilter=T.LinearFilter;windowGlowTexture.minFilter=T.LinearFilter;
const windowMat=new T.MeshBasicMaterial({map:windowGlowTexture,color:0xffffff,toneMapped:false});
function castleMesh(geometry,material,x,y,z,parent=citadel){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m}
function prismGeometry(radius,height,sharpness=.85,sides=8){
 const pos=[],idx=[],levels=[[0,1],[.24,1.02],[.64,.76],[.90,.28],[1,.018]];
 for(let j=0;j<levels.length;j++)for(let i=0;i<sides;i++){
   const a=i*Math.PI*2/sides+(j%2?.055:0),r=radius*levels[j][1]*(i%2?sharpness:1);pos.push(Math.cos(a)*r,height*levels[j][0],Math.sin(a)*r);
   if(j<levels.length-1){let a0=j*sides+i,b0=j*sides+(i+1)%sides;idx.push(a0,b0,a0+sides,b0,b0+sides,a0+sides);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g
}
function pointedWindow(w,h){
 const p=new T.Shape();p.moveTo(-w*.5,0);p.lineTo(w*.5,0);p.lineTo(w*.5,h*.66);p.quadraticCurveTo(w*.40,h*.87,0,h);p.quadraticCurveTo(-w*.40,h*.87,-w*.5,h*.66);p.closePath();const geo=new T.ShapeGeometry(p,6),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/h);return geo
}
// The broad palace foundation and wings share the same glacial terrace. Use faceted,
 // beveled ice blocks instead of opaque box-like masonry; the broad tiers read as one palace.
function iceBlock(w,h,d){
 const bevel=Math.min(w,h,d)*.055;
 const p=new T.Shape();p.moveTo(-w*.5,-h*.5);p.lineTo(w*.5,-h*.5);p.lineTo(w*.5,h*.5);p.lineTo(-w*.5,h*.5);p.closePath();
 const g=new T.ExtrudeGeometry(p,{depth:d,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:1});g.translate(0,0,-d*.5);return g
}
// Ground-level lower castle floors: the total upper skyline stays at its old height.
const lowerCastleY=-5.45,lowerCastleFloor=-11.0;
castleMesh(iceBlock(28.8,10.90,9.8),wallMat,0,lowerCastleY,-.25);
for(const side of [-1,1]){
 castleMesh(iceBlock(5.0,10.7,7.8),wallMat,side*15.6,-5.45,.45);
 castleMesh(iceBlock(.48,10.65,1.05),crystalMat,side*17.35,-5.45,4.62);
 for(const x of [2.6,5.45,8.25,11.05,13.8,16.1]){
  const xx=side*x,z= x>14.5?4.48:4.82;
  castleMesh(iceBlock(.50,9.9,.8),crystalMat,xx,-5.45,z+.05);
  for(const y of [-9.35,-4.45]){
   castleMesh(pointedWindow(1.43,3.75),recessMat,xx-side*1.15,y,z+.37);
   castleMesh(pointedWindow(1.03,3.23),windowMat,xx-side*1.15,y+.22,z+.45);
  }
 }
 castleMesh(iceBlock(15.8,.38,.78),frameMat,side*9.1,-5.6,5.02);
}
// Real ground entrance and an unbroken central crystalline shaft.
castleMesh(pointedWindow(4.0,6.9),frameMat,0,lowerCastleFloor,5.04);
castleMesh(pointedWindow(3.25,6.2),recessMat,0,lowerCastleFloor+.08,5.12);
castleMesh(pointedWindow(2.57,5.6),crystalMat,0,lowerCastleFloor+.14,5.20);
castleMesh(pointedWindow(1.45,2.55),windowMat,0,-3.52,5.18);
castleMesh(new T.CylinderGeometry(15.25,16.25,1.15,10),wallMat,0,.62,0).scale.z=.67;
castleMesh(iceBlock(27.2,5.9,9.0),wallMat,0,3.65,-.2);
castleMesh(iceBlock(18.4,6.6,7.6),wallMat,0,7.0,-1.2);
castleMesh(iceBlock(11.6,4.4,5.8),wallMat,0,10.2,-1.8);
castleMesh(new T.CylinderGeometry(5.1,6.6,1.0,8),frameMat,0,12.4,-1.8);
castleMesh(prismGeometry(5.8,10.5,.87),crystalMat,0,12.75,-1.8);
// Long linked gallery wings, terraces, and clustered faceted ramparts add breadth.
for(const side of [-1,1]){
 castleMesh(iceBlock(8.5,5.6,8.0),wallMat,side*11.3,3.9,-.5);
 castleMesh(iceBlock(6.5,3.2,6.2),wallMat,side*11.0,7.3,-.6);
 castleMesh(prismGeometry(3.2,3.35),crystalMat,side*11.0,8.8,-.6);
 castleMesh(iceBlock(5.5,1.65,7.2),frameMat,side*14.6,1.48,.6);
 for(const x of [3.0,5.9,8.8,11.7,14.15]){
   castleMesh(iceBlock(.40,4.65,.85),crystalMat,side*x,3.2,4.7);
   castleMesh(pointedWindow(1.19,3.22),recessMat,side*(x-1.2),2.0,4.58);
   castleMesh(pointedWindow(.77,2.73),windowMat,side*(x-1.2),2.20,4.67);
   castleMesh(prismGeometry(.58,1.6),crystalMat,side*x,5.90,4.3);
 }
 castleMesh(iceBlock(11.0,.40,.58),frameMat,side*9.3,5.47,4.86);
}
function iceTower(x,z,r,h,spire){
 const g=new T.Group();g.position.set(x,.7,z);citadel.add(g);
 castleMesh(new T.CylinderGeometry(r*.72,r,h,8),wallMat,0,h*.5,0,g);
 castleMesh(new T.CylinderGeometry(r*.86,r*.72,.45,8),frameMat,0,h-.09,0,g);
 castleMesh(prismGeometry(r*.99,spire,.88),crystalMat,0,h+.04,0,g);
 for(const x of [-.25,.25]){
  castleMesh(pointedWindow(r*.29,h*.31),recessMat,x*r,h*.31,r*.84,g);
  castleMesh(pointedWindow(r*.18,h*.26),windowMat,x*r,h*.33,r*.88,g);
 }
 for(let i=0;i<6;i++){let a=i*Math.PI/3;castleMesh(new T.CylinderGeometry(.08,.14,h*.82,5),frameMat,Math.cos(a)*r*.86,h*.42,Math.sin(a)*r*.86,g)}
}
iceTower(-12.3,1.8,2.38,10.6,6.5);iceTower(12.3,1.8,2.38,10.6,6.5);
iceTower(-7.0,-2.7,1.94,13.6,6.25);iceTower(7.0,-2.7,1.94,13.6,6.25);
iceTower(-3.15,-4.05,1.4,14.8,5.3);iceTower(3.15,-4.05,1.4,14.8,5.3);
// A tall pointed central doorway and repeated tall crystalline vault windows.
castleMesh(pointedWindow(3.5,5.55),frameMat,0,.94,4.75);
castleMesh(pointedWindow(2.73,5.06),recessMat,0,1.0,4.82);
castleMesh(pointedWindow(2.12,4.55),crystalMat,0,1.09,4.90);
for(const x of [-6.5,-4.15,-1.82,1.82,4.15,6.5]){
 castleMesh(pointedWindow(1.08,3.45),recessMat,x,6.4,2.86);
 castleMesh(pointedWindow(.74,3.02),windowMat,x,6.55,2.94);
}
for(const [x,z,r,h] of [[-10,-3,1.1,4.3],[10,-3,1.4,5.1],[-13,-1,1.2,3.5],[12,-2,.9,3.9]]){
 const m=castleMesh(prismGeometry(r,h),crystalMat,x,-.05,z);m.rotation.z=x<0?.20:-.17
}
// A restrained, diffuse blue light behind the refracting palace gives the ice an aura
// without obscuring the actual architecture or bleaching the mountain/aurora sky.
const palaceAura=glow(0x4fbcf4,34,.15);palaceAura.position.set(0,10.5,-7.0);palaceAura.scale.set(42,26,1);citadel.add(palaceAura);
const palaceInnerAura=glow(0x78dbff,15,.07);palaceInnerAura.position.set(0,7.5,1.7);palaceInnerAura.scale.set(21,12,1);citadel.add(palaceInnerAura);
// Keep transmissive left/center/right castle clusters separate for the same
// depth sorting behavior; batch all other opaque pieces by the exact material.
const palaceStatic=[];citadel.traverse(o=>{if(!o.isMesh)return;palaceStatic.push(o);
 if(o.material!==wallMat&&o.material!==crystalMat)return;
 const g=o.geometry,ps=g.attributes.position,ns=g.attributes.normal,colors=[];
 for(let i=0;i<ps.count;i++){const x=ps.getX(i)+o.position.x,y=ps.getY(i)+o.position.y,z=ps.getZ(i)+o.position.z;
 const streak=.5+.5*Math.sin(x*1.06+z*.83+.20*Math.sin(y*.79)),soft=.5+.5*Math.sin(x*.31+z*.27+y*.16);
 const facet=ns?.getX(i)??0,bright=.78+.11*soft+.095*Math.pow(streak,3)+.035*facet;
 colors.push(bright*.84,bright*.97,Math.min(1,bright*1.07));}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));});
batchStaticMeshes(citadel,palaceStatic,(mesh,inverse)=>{
 if(mesh.material!==wallMat&&mesh.material!==crystalMat)return 'opaque';
 const local=new T.Vector3().setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(inverse);return local.x<-5?'left':local.x>5?'right':'center';
});palaceStatic.length=0;
const reflectionWall=wallMat.clone();reflectionWall.transmission=0;
const reflectionCrystal=crystalMat.clone();reflectionCrystal.transmission=0;
const palaceReflectionMaterials=[];
citadel.traverse(mesh=>{if(mesh.isMesh&&(mesh.material===wallMat||mesh.material===crystalMat))palaceReflectionMaterials.push({mesh,normal:mesh.material,frosted:mesh.material===wallMat?reflectionWall:reflectionCrystal});});
function setPalaceReflection(on){for(const x of palaceReflectionMaterials)x.mesh.material=on?x.frosted:x.normal;}
// Royal alpine settlement below the palace: connected, gently rolling snowy ground,
// a deliberate forked approach, intimate warm cottages, and small signs of life.
const village=new T.Group();scene.add(village);
function villageHeight(x,z){return .25+.28*Math.sin(x*.085+.4)*Math.cos(z*.12)+.25*Math.exp(-Math.pow(x/22,2))*sm(-44,-65,z);}
const terrainP=[],terrainI=[],NX=54,NZ=25;
for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){let u=i/NX,x=(u-.5)*108,v=j/NZ,front=-45-2.0*Math.cos(x*.075)-1.2*Math.sin(x*.14),z=mix(front,-80,v);terrainP.push(x,villageHeight(x,z),z);if(j<NZ&&i<NX){let k=j*(NX+1)+i;terrainI.push(k,k+NX+1,k+1,k+1,k+NX+1,k+NX+2)}}
const terrainG=new T.BufferGeometry();terrainG.setAttribute('position',new T.Float32BufferAttribute(terrainP,3));terrainG.setIndex(terrainI);terrainG.computeVertexNormals();
village.add(new T.Mesh(terrainG,new T.MeshStandardMaterial({color:0x9cb9cd,roughness:.96,side:T.DoubleSide})));
const pathMat=new T.MeshStandardMaterial({color:0x526f84,roughness:.95,side:T.DoubleSide});
function packedPath(points,width){const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z))),p=[],idx=[],N=64;
 for(let i=0;i<=N;i++){const t=i/N,q=curve.getPoint(t),tan=curve.getTangent(t),d=Math.hypot(tan.x,tan.z)||1;for(const sign of [-1,1]){const x=q.x-sign*tan.z/d*width*.5,z=q.z+sign*tan.x/d*width*.5;p.push(x,villageHeight(x,z)+.085,z);}if(i<N){let k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();village.add(new T.Mesh(g,pathMat));return curve;
}
packedPath([[3,-48.1],[2,-49],[3,-53],[4,-56.8],[3.2,-61.2],[3,-66.3]],2.65);
packedPath([[2,-49],[-7,-50],[-15,-51.5],[-25,-53],[-39,-55]],2.05);
packedPath([[2,-49],[10,-50],[20,-51.4],[29,-53],[43,-54]],2.05);
packedPath([[-16,-51],[-20,-55],[-27,-59],[-37,-61]],1.55);
packedPath([[20,-51],[24,-55],[31,-59],[40,-61]],1.55);
const houseSites=[[-6.4,-47.8,.80],[-8.0,-53.9,.88],[7.8,-53.8,.80],[9.2,-48.3,.86],[-12,-55,1.0],[-20,-48.7,.94],[-24,-57,1.1],[-31,-50.3,.88],[-35,-58,1.05],[-42,-51.8,.86],[-43,-62,.93],[13,-55.8,1.07],[19,-48.7,.93],[25,-57,1.12],[30,-49.9,1],[35,-57.4,.97],[41,-51.5,.92],[44,-60.8,1.0]];
const wallV=new T.MeshStandardMaterial({color:0x927e79,roughness:.78}),roofV=new T.MeshStandardMaterial({color:0x4d414d,roughness:.81}),snowV=new T.MeshStandardMaterial({color:0xc5dce8,roughness:.94}),windowV=new T.MeshStandardMaterial({color:0xffd8a0,emissive:0xffb96b,emissiveIntensity:1.05,roughness:.5}),frameV=new T.MeshStandardMaterial({color:0x2f4d65,roughness:.8}),treeV=new T.MeshStandardMaterial({color:0x274d56,roughness:.9});
function roofGeo(){const p=new T.Shape();p.moveTo(-1.4,0);p.lineTo(1.4,0);p.lineTo(0,1.35);p.closePath();const g=new T.ExtrudeGeometry(p,{depth:2.35,bevelEnabled:false});g.translate(0,0,-1.175);return g;}
const batches={wall:[new T.BoxGeometry(2.5,1.85,2.05),wallV,[]],roof:[roofGeo(),roofV,[]],snow:[roofGeo(),snowV,[]],window:[new T.BoxGeometry(.34,.43,.07),windowV,[]],door:[new T.BoxGeometry(.42,.84,.07),frameV,[]],chimney:[new T.BoxGeometry(.23,.73,.25),frameV,[]],tree:[new T.ConeGeometry(.66,1.9,7),treeV,[]],treeSnow:[new T.ConeGeometry(.61,1.35,7),snowV,[]],post:[new T.CylinderGeometry(.06,.10,1.75,7),frameV,[]],lamp:[new T.BoxGeometry(.28,.33,.28),windowV,[]]};
const vd=new T.Object3D();
function place(name,x,y,z,sx=1,sy=1,sz=1,rot=0){vd.position.set(x,y,z);vd.rotation.set(0,rot,0);vd.scale.set(sx,sy,sz);vd.updateMatrix();batches[name][2].push(vd.matrix.clone());}
// Same original SpriteMaterial billboard math, in one draw instead of dozens.
function makeGlowBillboards(sprites,parent){
 const count=sprites.length,geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
 geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);geo.setAttribute('uv',quad.attributes.uv);
 const centers=new Float32Array(count*3),sizes=new Float32Array(count*2),tints=new Float32Array(count*3),op=new Float32Array(count);
 for(const [name,array,size] of [['glowCenter',centers,3],['glowScale',sizes,2],['glowTint',tints,3],['glowAlpha',op,1]])geo.setAttribute(name,new T.InstancedBufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 geo.instanceCount=count;
 const uniforms=T.UniformsUtils.clone(T.UniformsLib.fog);uniforms.map={value:glowtex};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:true,uniforms,
 vertexShader:`#include <common>
 #include <fog_pars_vertex>
 attribute vec3 glowCenter,glowTint;attribute vec2 glowScale;attribute float glowAlpha;
 varying vec2 vGlowUV;varying vec3 vGlowTint;varying float vGlowAlpha;
 void main(){vGlowUV=uv;vGlowTint=glowTint;vGlowAlpha=glowAlpha;vec4 mvPosition=modelViewMatrix*vec4(glowCenter,1.);mvPosition.xy+=position.xy*glowScale;gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
 }`,fragmentShader:`uniform sampler2D map;varying vec2 vGlowUV;varying vec3 vGlowTint;varying float vGlowAlpha;
 #include <fog_pars_fragment>
 void main(){vec4 tex=texture2D(map,vGlowUV);gl_FragColor=vec4(vGlowTint*tex.rgb,vGlowAlpha*tex.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
 }`});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;parent.add(mesh);
 function sync(){for(let i=0;i<count;i++){const sp=sprites[i];centers.set([sp.position.x,sp.position.y,sp.position.z],3*i);sizes.set([sp.scale.x,sp.scale.y],2*i);const c=sp.material.color;tints.set([c.r,c.g,c.b],3*i);op[i]=sp.visible?sp.material.opacity:0;}
 for(const name of ['glowCenter','glowScale','glowTint','glowAlpha'])geo.attributes[name].needsUpdate=true;}
 sync();return {mesh,sync,count};
}
const villageGlowSprites=[];
const smoke=[];
houseSites.forEach(([x,z,k],i)=>{let y=villageHeight(x,z),yaw=(i%3-1)*.10,tx=(lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
 function local(n,lx,ly,lz,sx=k,sy=k,sz=k){const [a,b]=tx(lx*k,lz*k);place(n,a,y+ly*k,b,sx,sy,sz,yaw);}
 local('wall',0,.925,0);local('roof',0,1.85,0);local('snow',0,2.03,0,k*1.035,k*.94,k*1.06);local('door',0,.43,1.06);
 for(const side of [-1,1]){local('window',side*.75,1.10,1.055);local('window',side*.75,1.58,1.055);}
 local('chimney',.59,2.70,-.30);
 if(i%2===0){const [a,b]=tx(.59*k,-.30*k);for(let j=0;j<3;j++){const sp=glow(0xc6d9e7,1.5,.16);sp.position.set(a,y+3.09*k,b);villageGlowSprites.push(sp);smoke.push({sp,x:a,y:y+3.09*k,z:b,phase:i*.37+j/3});}}
 const side=x<0?-1:1,px=x+side*2.8,pz=Math.min(z-1.6,-48.5),py=villageHeight(px,pz);
 if(i%3===0&&!houseSites.some(([hx,hz])=>Math.hypot(px-hx,pz-hz)<2.3))for(let k=0;k<2;k++){const off=k*.55;place('tree',px,py+.85+off,pz,.95-k*.16,.95-k*.16,.95-k*.16);place('treeSnow',px,py+1.15+off,pz,.95-k*.16,.95-k*.16,.95-k*.16);}
});
for(const [x,z] of [[-34.15,-52.9],[-25.1,-51.6],[-15,-50],[-4.75,-48.25],[6.2,-48.1],[15.3,-49.3],[25.25,-50.95],[34.65,-54.9],[4.65,-52.55]]){const y=villageHeight(x,z);place('post',x,y+.88,z);place('lamp',x,y+1.84,z);const halo=glow(0xffc77b,1.36,.26);halo.position.set(x,y+1.84,z);villageGlowSprites.push(halo);}
for(const [geo,mat,matrices] of Object.values(batches)){if(!matrices.length)continue;const mesh=new T.InstancedMesh(geo,mat,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;village.add(mesh);}
const villageLife=createVillageLife(villageHeight);scene.add(villageLife.group);
const villageGlowBatch=makeGlowBillboards(villageGlowSprites,village);
function updateRoyalVillage(clock){windowV.emissiveIntensity=1.05+.045*Math.sin(clock*.73);for(const a of smoke){const t=(clock*.115+a.phase)%1;a.sp.position.set(a.x+.42*t+Math.sin(clock*.35+a.phase)*.22*t,a.y+.16+2.5*t,a.z-.3*t);const size=.64+1.45*t;a.sp.scale.set(size,size*1.25,1);a.sp.material.opacity=.24*Math.sin(Math.PI*t); }villageGlowBatch.sync();}
// Original mist spirits. Transparent softly lit body silhouettes with airy trailing wisps;
// the deer walks naturally on the frozen lake after the hero bloom.
const spiritMat=new T.MeshPhysicalMaterial({color:0xd5f6ff,transparent:true,opacity:.43,depthWrite:false,roughness:.48,metalness:0,emissive:0x91d9fd,emissiveIntensity:.80});
const spiritEdge=new T.MeshStandardMaterial({color:0xd4f8ff,transparent:true,opacity:.58,depthWrite:false,roughness:.49,emissive:0x9bdfff,emissiveIntensity:.70});
const spiritEye=new T.MeshBasicMaterial({color:0xb5eaff,transparent:true,opacity:.72,depthWrite:false});
const spiritBlobGeo=new T.SphereGeometry(1,16,10);
function spiritBlob(group,x,y,z,rx,ry,rz,mat=spiritMat){
 const m=new T.Mesh(spiritBlobGeo,mat);m.position.set(x,y,z);m.scale.set(rx,ry,rz);group.add(m);return m
}
function spiritRod(group,a,b,r0,r1,mat=spiritEdge){
 const av=new T.Vector3(...a),bv=new T.Vector3(...b),v=bv.clone().sub(av),m=new T.Mesh(new T.CylinderGeometry(r1,r0,v.length(),7),mat);m.position.copy(av).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());group.add(m);return m
}
// World-space mist follows the actual flight path, rather than being rigidly attached.
const deerGlowSprites=[];
function makeSpiritTrail(group,count,size){
 const trails=[];
 for(let i=0;i<count;i++){const sp=glow(0x72d5ff,size*(1+i*.10),0);deerGlowSprites.push(sp);trails.push(sp);}
 const steps=26,pos=new Float32Array((steps+1)*6),col=new Float32Array((steps+1)*8),idx=[];
 for(let i=0;i<steps;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('color',new T.BufferAttribute(col,4));geo.setIndex(idx);
 const ribbon=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));ribbon.frustumCulled=false;ribbon.visible=false;scene.add(ribbon);
 return {trails,ribbon,pos,col,steps,size};
}
// Both creatures alternate walk, trot, settle, idle and turn 180°, then reverse.
const animalStart=51,walkSpeed=.28,trotSpeed=.78,strideDistance=.65,turnSteps=2;
function easeIntegral(u){u=clamp(u);return u*u*u-.5*u*u*u*u;}
function halfTravel(t){t=clamp(t,0,12);
 if(t<=1)return walkSpeed*easeIntegral(t);
 let d=walkSpeed*.5;if(t<=4)return d+walkSpeed*(t-1);d+=3*walkSpeed;
 if(t<=5){const u=t-4;return d+walkSpeed*u+(trotSpeed-walkSpeed)*easeIntegral(u);}d+=walkSpeed+.5*(trotSpeed-walkSpeed);
 if(t<=8)return d+trotSpeed*(t-5);d+=3*trotSpeed;
 const u=clamp((t-8)/1.2);return d+1.2*trotSpeed*(u-easeIntegral(u));}
const halfDistance=halfTravel(12);
function halfSpeed(t){if(t<1)return walkSpeed*sm(0,1,t);if(t<4)return walkSpeed;if(t<5)return mix(walkSpeed,trotSpeed,sm(4,5,t));if(t<8)return trotSpeed;if(t<9.2)return trotSpeed*(1-sm(8,9.2,t));return 0;}
function deerState(d,clock){
 const local=clock-animalStart+d.phaseOffset,half=Math.floor(local/d.halfDuration),p=local-half*d.halfDuration,rev=(half%2+2)%2,dist=halfTravel(p),progress=dist/halfDistance,u=rev?1-progress:progress,turn=sm(d.turnStart,d.halfDuration,p);
 const tangent=d.route.getTangentAt(clamp(u)),yaw=Math.atan2(tangent.x,tangent.z)+rev*Math.PI+Math.PI*turn,speed=halfSpeed(p),moveMetric=d.routeLength/d.stepLength,metric=half*(moveMetric+turnSteps)+progress*moveMetric+turnSteps*turn;
 return {u,yaw,speed,turn,p,half,metric,run:sm(walkSpeed,trotSpeed,speed),moving:Math.max(sm(.015,.12,speed),sm(d.turnStart,d.turnStart+.35,p)*(1-sm(d.halfDuration-.35,d.halfDuration,p)))};}
function deerWalk(d,clock){const st=deerState(d,clock);return d.route.getPointAt(clamp(st.u));}
function deerMetricTime(d,m){const move=d.routeLength/d.stepLength,total=move+turnSteps,half=Math.floor(m/total),target=m-half*total;let lo=target<=move?0:d.turnStart,hi=target<=move?9.2:d.halfDuration;
 for(let i=0;i<19;i++){const p=(lo+hi)*.5,v=target<=move?halfTravel(p)/halfDistance*move:move+turnSteps*sm(d.turnStart,d.halfDuration,p);if(v<target)lo=p;else hi=p;}
 return animalStart-d.phaseOffset+half*d.halfDuration+(lo+hi)*.5;}
function spiritTrail(trail,path,clock,reveal,height){
 const {trails,ribbon,pos,col,steps,size}=trail;ribbon.visible=reveal>.001;
 for(let i=0;i<=steps;i++){let u=i/steps,age=.10+u*4.2,q=path(clock-age),w=(.09+u*.39)*size;
  q.y+=height+.23*Math.sin(clock*1.5-u*11)*u+.15*u;
  for(let j=0;j<2;j++){let k=i*2+j;pos.set([q.x,q.y+(j?1:-1)*w,q.z],k*3);col.set([.28,.73,1.0,reveal*Math.pow(1-u,1.55)*.59],k*4);}
 }
 ribbon.geometry.attributes.position.needsUpdate=true;ribbon.geometry.attributes.color.needsUpdate=true;
 for(let i=0;i<trails.length;i++){const sp=trails[i],u=i/(trails.length-1),age=.18+u*4.3,q=path(clock-age);
  sp.visible=reveal>.001;sp.position.set(q.x+.11*Math.sin(clock*2-i*.9),q.y+height+.24*Math.sin(clock*.8-i*1.7)*u,q.z);
  const w=size*(.24+.41*u);sp.scale.set(w*1.55,w,1);sp.material.opacity=reveal*Math.pow(1-u,1.25)*(.055+.12*Math.pow(.5+.5*Math.sin(clock*3-i*1.4),5));
 }
}
function makeGroundDeer(waypoints,phaseOffset,scale,nibbler=false){const halfDuration=nibbler?14.2:12,turnStart=halfDuration-1.8;const route=new T.CatmullRomCurve3(waypoints.map(([x,z])=>new T.Vector3(x,.032,z)));route.arcLengthDivisions=180;route.updateArcLengths();const routeLength=route.getLength();const deerSpirit=new T.Group();deerSpirit.visible=false;scene.add(deerSpirit);
const deerBody=new T.Group();deerSpirit.add(deerBody);const deerLegs=[];
spiritBlob(deerBody,0,1.98,-.10,.40,.53,1.13);spiritBlob(deerBody,0,2.01,.63,.39,.49,.62);
const neckPivot=new T.Group();neckPivot.position.set(0,2.08,.65);deerBody.add(neckPivot);
spiritBlob(neckPivot,0,.29,.33,.23,.71,.26).rotation.x=.42;
const deerEars=[];const deerHead=new T.Group();deerHead.position.set(0,.79,.65);neckPivot.add(deerHead);
spiritBlob(deerHead,0,.13,.14,.25,.32,.43);const deerMuzzle=spiritBlob(deerHead,0,-.015,.49,.18,.18,.36);
for(const side of [-1,1]){
 const ear=spiritBlob(deerHead,side*.29,.42,-.02,.12,.31,.15,spiritEdge);ear.rotation.z=-side*.54;deerEars.push(ear);
 spiritBlob(deerHead,side*.24,.21,.31,.043,.048,.048,spiritEye);
 spiritRod(deerHead,[side*.12,.44,-.05],[side*.32,.88,-.25],.065,.04);
 spiritRod(deerHead,[side*.32,.88,-.25],[side*.53,1.29,-.38],.045,.022);
 spiritRod(deerHead,[side*.32,.88,-.25],[side*.63,1.04,.05],.039,.016);
 spiritRod(deerHead,[side*.48,1.18,-.34],[side*.70,1.39,-.16],.029,.011);
}
const deerTail=spiritBlob(deerBody,0,1.94,-1.10,.16,.18,.30);deerTail.rotation.x=.31;
for(const side of [-1,1])for(const front of [-1,1]){
 const hip=new T.Group();hip.position.set(side*.29,1.67,front*.72);deerBody.add(hip);
 spiritRod(hip,[0,0,0],[0,-.73,0],.115,.061);
 const knee=new T.Group();knee.position.y=-.73;hip.add(knee);
 spiritRod(knee,[0,0,0],[0,-.76,0],.063,.040);spiritBlob(knee,0,-.76,0,.067,.071,.11,spiritEdge);
 deerLegs.push({hip,knee,phase:(front===1?.25:0)+(side===1?.5:0)});
}
const deerTrail=makeSpiritTrail(deerSpirit,14,1.20);return {route,routeLength,phaseOffset,scale,stepLength:nibbler?.48:strideDistance,nibbler,halfDuration,turnStart,neck:neckPivot,muzzle:deerMuzzle,g:deerSpirit,body:deerBody,legs:deerLegs,head:deerHead,ears:deerEars,tail:deerTail,trail:deerTrail};}
const groundDeer=[makeGroundDeer([[2,-16],[2,-18.5],[1.55,-21.8],[1.65,-22.75],[2.63,-22.87]],0,.64,true),makeGroundDeer([[-3.5,-18],[-6.75,-18.5],[-8.5,-18]],5.1,.60)];
let nibbleSway=0,nibbleSwayZ=0;
const deerGlowBatch=makeGlowBillboards(deerGlowSprites,scene);deerGlowBatch.mesh.visible=false;
// Grounded two-bone IK. Each hoof owns a fixed world-space stance target until lift.
const hoofTarget=new T.Vector3();
function deerLegPose(d,l,clock,state){
 const cycle=state.metric+l.phase,stride=Math.floor(cycle),u=cycle-stride,stance=.64;
 const previousMetric=stride-l.phase+stance*.5,nextMetric=previousMetric+1;
 const lift=clamp((u-stance)/(1-stance)),step=sm(0,1,lift),plantAt=deerMetricTime(d,mix(previousMetric,nextMetric,step));
 const p=deerWalk(d,plantAt),yaw=deerState(d,plantAt).yaw,hx=l.hip.position.x,hz=l.hip.position.z,scale=d.scale;
 hoofTarget.set(p.x+(hx*Math.cos(yaw)+hz*Math.sin(yaw))*scale,.035+(.071+(.24+.12*state.run)*Math.sin(Math.PI*lift)*state.moving)*scale,p.z+(-hx*Math.sin(yaw)+hz*Math.cos(yaw))*scale);
 d.body.worldToLocal(hoofTarget);hoofTarget.sub(l.hip.position);
 const dx=hoofTarget.x,dy=hoofTarget.y,dz=hoofTarget.z,planeY=-Math.hypot(dx,dy),dist=clamp(Math.hypot(planeY,dz),.06,1.488);
 const knee=(l.hip.position.z>0?-1:1)*Math.acos(clamp((dist*dist-.73*.73-.76*.76)/(2*.73*.76),-1,1));
 l.hip.rotation.order='ZXY';l.hip.rotation.z=Math.atan2(dx,-dy);l.hip.rotation.x=Math.atan2(-dz,-planeY)-Math.atan2(.76*Math.sin(knee),.73+.76*Math.cos(knee));l.knee.rotation.x=knee;
}
function updateIceSpirits(clock,story){
 const reveal=sm(51.2,53.2,story);nibbleSway=0;nibbleSwayZ=0;
 if(reveal<=.001){for(const d of groundDeer){d.g.visible=false;d.trail.ribbon.visible=false;}deerGlowBatch.mesh.visible=false;return;}
 deerGlowBatch.mesh.visible=true;spiritMat.opacity=.43*reveal;spiritEdge.opacity=.58*reveal;spiritEye.opacity=.72*reveal;
 for(const d of groundDeer){const st=deerState(d,clock),drift=clock*.72+d.phaseOffset;
  d.g.visible=true;d.g.scale.setScalar(d.scale);d.g.position.copy(deerWalk(d,clock));d.g.rotation.set(0,st.yaw,0);
  d.body.position.y=-.27+(.018+.021*st.run)*Math.sin(st.metric*Math.PI*4)*st.moving;d.body.rotation.set(0,0,(.018+.01*st.run)*Math.sin(st.metric*Math.PI*2)*st.moving);d.g.updateMatrixWorld(true);
  for(const l of d.legs)deerLegPose(d,l,clock,st);
  const shake=Math.pow(Math.max(0,Math.sin(clock*.29+d.phaseOffset)),15)*Math.sin(clock*8)*.07;
  const nibble=d.nibbler&&st.half===0?sm(9.42,10.12,st.p)*(1-sm(11.10,12.05,st.p)):0;
  d.neck.rotation.order='YXZ';const nibbleMotion=d.nibbler&&st.half===0?.012*Math.sin((st.p-10.12)*12)*sm(10.10,10.25,st.p)*(1-sm(10.95,11.10,st.p)):0;
  d.neck.rotation.set(.975*nibble+nibbleMotion,-.345*nibble,0);
  d.head.rotation.x=mix(.04*Math.sin(drift+.5),.02,nibble);d.head.rotation.y=mix(.065*Math.sin(drift*.8)+shake,0,nibble);
  // A small single damped deflection only on the specifically contacted bloom.
  if(d.nibbler&&st.half===0&&st.p>=10.12&&st.p<11.95){const age=st.p-10.12,hit=sm(0,.15,age)*Math.exp(-Math.max(0,age-.18)*2.4);nibbleSway=.017*hit*Math.sin(age*10);nibbleSwayZ=-.022*hit*Math.cos(age*9);}
  d.ears.forEach((e,i)=>e.rotation.z=(i?-1:1)*(.54+.055*Math.sin(drift+i)));d.tail.rotation.z=.07*Math.sin(drift*1.2);
  spiritTrail(d.trail,c=>deerWalk(d,c),clock,reveal*.24,.40);
 }deerGlowBatch.sync();
}
// One late storybook sky passage, separate from the grounded deer. Silhouette only,
// modestly lit; actual story time guarantees no repeated loop during the final ambience.
const santaSleigh=new T.Group();santaSleigh.visible=false;scene.add(santaSleigh);
const skySleighMat=new T.MeshBasicMaterial({color:0x9d4a50,toneMapped:false}),skyReindeerMat=new T.MeshBasicMaterial({color:0x627d97,toneMapped:false}),skyRimMat=new T.MeshBasicMaterial({color:0xbad7d9,toneMapped:false}),skySantaMat=new T.MeshBasicMaterial({color:0xb86058,toneMapped:false});
const skySleighSphere=new T.SphereGeometry(1,10,7);
function skyBlob(g,x,y,z,sx,sy,sz,mat){const o=new T.Mesh(skySleighSphere,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o);return o;}
function skyTube(g,points,r,mat){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const o=new T.Mesh(new T.TubeGeometry(curve,8,r,5,false),mat);g.add(o);return o;}
const sleighProfile=new T.Shape();sleighProfile.moveTo(-7.8,.58);sleighProfile.quadraticCurveTo(-8.4,1.28,-7.85,1.99);sleighProfile.lineTo(-7.45,1.20);sleighProfile.quadraticCurveTo(-5.9,.91,-4.65,1.18);sleighProfile.quadraticCurveTo(-3.9,1.29,-3.55,1.72);sleighProfile.quadraticCurveTo(-3.52,.77,-4.32,.52);sleighProfile.lineTo(-7.8,.58);
const sleighShell=new T.Mesh(new T.ExtrudeGeometry(sleighProfile,{depth:.40,bevelEnabled:true,bevelSegments:1,bevelSize:.07,bevelThickness:.05,curveSegments:8}),skySleighMat);santaSleigh.add(sleighShell);
for(const z of [-.04,.47]){skyTube(santaSleigh,[[-8.05,.27,z],[-6.8,.18,z],[-5.12,.20,z],[-3.88,.27,z],[-3.37,.65,z]],.067,skyRimMat);skyTube(santaSleigh,[[-7.6,.23,z],[-7.25,.58,z]],.055,skyRimMat);skyTube(santaSleigh,[[-4.65,.22,z],[-4.95,.55,z]],.055,skyRimMat);}
skyBlob(santaSleigh,-6.36,1.55,.22,.48,.58,.33,skySantaMat);
skyBlob(santaSleigh,-6.18,2.10,.22,.27,.29,.23,skyRimMat);
const hat=new T.Mesh(new T.ConeGeometry(.27,.51,9),skySantaMat);hat.position.set(-6.27,2.44,.22);hat.rotation.z=.30;santaSleigh.add(hat);
skyBlob(santaSleigh,-6.41,2.67,.22,.11,.11,.10,skyRimMat);
skyBlob(santaSleigh,-7.18,1.19,.22,.58,.47,.35,skySantaMat);
const skyHarness=new T.LineBasicMaterial({color:0xa3c5cb,transparent:true,opacity:.65});
const skyHarnessPos=[-4.15,1.17,.15,-1.85,1.12,.15];
const sleighReindeer=[];for(let i=0;i<3;i++){
 const g=new T.Group();g.position.set(-.8+i*3.35,.6,0);santaSleigh.add(g);sleighReindeer.push(g);
 skyBlob(g,0,.60,.12,.92,.39,.27,skyReindeerMat);
 skyBlob(g,.72,.88,.12,.28,.48,.21,skyReindeerMat).rotation.z=-.46;
 skyBlob(g,1.15,1.18,.12,.38,.23,.19,skyReindeerMat);
 skyBlob(g,1.39,1.12,.12,.17,.13,.13,skyReindeerMat);
 skyBlob(g,-.94,.76,.10,.23,.13,.12,skyReindeerMat).rotation.z=.4;
 for(const side of [-1,1]){
  const z=.12+side*.12;
  skyTube(g,[[.33,.39,z],[.84,.14,z],[1.15,.25,z]],.085,skyReindeerMat);
  skyTube(g,[[-.55,.40,z],[-1.04,.12,z],[-1.24,.29,z]],.085,skyReindeerMat);
  skyTube(g,[[1.0,1.39,z],[.81,1.86,z],[.50,2.12,z]],.055,skyRimMat);
  skyTube(g,[[.82,1.82,z],[1.15,2.03,z]],.045,skyRimMat);
 }
 const xx=-.8+i*3.35;if(i<2)skyHarnessPos.push(xx+.93,1.15,.15,xx+2.50,1.15,.15);
}
const skyHarnessGeo=new T.BufferGeometry();skyHarnessGeo.setAttribute('position',new T.Float32BufferAttribute(skyHarnessPos,3));santaSleigh.add(new T.LineSegments(skyHarnessGeo,skyHarness));
const skySparkCount=26,skySparkGeo=new T.BufferGeometry(),skySparkPos=new Float32Array(skySparkCount*3),skySparkColors=new Float32Array(skySparkCount*3);
skySparkGeo.setAttribute('position',new T.BufferAttribute(skySparkPos,3));skySparkGeo.setAttribute('color',new T.BufferAttribute(skySparkColors,3));
const skySparkPixelRatio={value:1};
const skySparkMat=new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{pixelRatio:skySparkPixelRatio},
 vertexShader:`uniform float pixelRatio;varying float sparkle;void main(){sparkle=color.r;gl_PointSize=(3.1+2.1*sparkle)*pixelRatio;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float sparkle;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p);float core=exp(-r*28.);float crossGlow=exp(-abs(p.x)*13.-abs(p.y)*5.)+exp(-abs(p.y)*13.-abs(p.x)*5.);float a=(core*.74+crossGlow*.16)*(1.-smoothstep(.40,.5,sqrt(r)));gl_FragColor=vec4(.68,.87,1.,sparkle*a*.86);}`});const skySparks=new T.Points(skySparkGeo,skySparkMat);skySparks.frustumCulled=false;skySparks.visible=false;scene.add(skySparks);
const sleighStart=66.8,sleighEnd=77.3;
function sleighLocation(t){const u=clamp((t-sleighStart)/(sleighEnd-sleighStart)),v=u*2-1,x=144*(v-.12*Math.sin(Math.PI*v));return [x,69.05-.027*x+.45*Math.sin(Math.PI*u),-145];}
function updateSantaSleigh(story){const u=(story-sleighStart)/(sleighEnd-sleighStart);santaSleigh.visible=!reduced&&u>=0&&u<1;skySparks.visible=!reduced&&story>=sleighStart&&story<sleighEnd+.88;
 if(santaSleigh.visible){const [x,y,z]=sleighLocation(story);santaSleigh.scale.setScalar(1.10);santaSleigh.position.set(x,y+.26*Math.sin(story*1.2),z);santaSleigh.rotation.set(.044*Math.sin(story*.8),.068*Math.sin(story*.62),.044*Math.sin(u*Math.PI*2)+.025*Math.sin(story*1.1));
  for(let i=0;i<sleighReindeer.length;i++){const r=sleighReindeer[i],ph=story*2.1-i*.62;r.position.y=.6+.12*Math.sin(ph);r.rotation.z=.05*Math.sin(ph+.3);}}
 if(!skySparks.visible)return;
 for(let i=0;i<skySparkCount;i++){const q=i/(skySparkCount-1),age=.06+q*.80,[x,y,z]=sleighLocation(story-age),fade=(story-age>=sleighStart&&story-age<sleighEnd)?(1-q)**1.28:0,twinkle=.55+.45*Math.sin(story*3.2-i*1.13)**2;
  skySparkPos.set([x-9.15,y+.30+.42*Math.sin(story*1.8-i*.61)*q,z+.16+.22*Math.cos(i*2.3+story)*q],i*3);
  const v=fade*twinkle;skySparkColors.set([v,v,v],i*3);}
 skySparkGeo.attributes.position.needsUpdate=true;skySparkGeo.attributes.color.needsUpdate=true;
}
// Lake physically mirrored camera, restrained scattering, frost fractures.
const target=new T.WebGLRenderTarget(512,512,{depthBuffer:true});target.texture.generateMipmaps=false;
const reflMatrix=new T.Matrix4();
const iceMat=new T.ShaderMaterial({uniforms:{map:{value:target.texture},matrix:{value:reflMatrix},time:timeU,quality:{value:1},wave:{value:0},pulseReach:{value:36},freeze:freezeU,touch:touchU,moonPos:{value:moon.position}},vertexShader:`
varying vec3 p;varying vec4 uvR;uniform mat4 matrix;uniform float time,freeze;
float liquid(vec2 q){float settling=(1.-smoothstep(8.,17.,length(q)))*smoothstep(22.,24.,time);return (1.-settling)*(1.-(1.-smoothstep(16.,32.,q.y))*smoothstep(.01,.46,freeze));}
void main(){vec4 world=modelMatrix*vec4(position,1.);vec2 q=world.xz;uvR=matrix*world;
float swell=.24*sin(dot(q,vec2(.41,.19))-time*1.02)+.13*sin(dot(q,vec2(-.62,.41))-time*.84)+.068*sin(dot(q,vec2(.94,-.47))-time*1.28);
world.y+=swell*liquid(q);p=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,fragmentShader:`
varying vec3 p;varying vec4 uvR;uniform sampler2D map;uniform float time,quality,wave,freeze,pulseReach;uniform vec3 touch,moonPos;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float cells(vec2 pos){vec2 i=floor(pos),f=fract(pos);float a=10.,b=10.;for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 r=g+vec2(h(i+g),h(i+g+13.))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(d,b);}}return sqrt(b)-sqrt(a);}
void main(){vec2 q=p.xz;float d=length(q);float cold=smoothstep(.0,.85,noise(q*.12));float fracture=1.-smoothstep(.003,.012,cells(q*.65+vec2(.25,0.)));float detail=1.-smoothstep(.001,.020,cells(q*2.5+noise(q*.8)*.6));float a=atan(q.y,q.x);float arm=pow(.5+.5*cos(a*6.),5.);float front=1.+145.*pow(freeze,2.5)+arm*(.5+8.*freeze)+noise(q*.48)*2.2;
float frozen=(1.-smoothstep(front-.8,front+.9,d))*smoothstep(.001,.065,freeze);float winter=1.-smoothstep(16.,32.,q.y);frozen=mix(frozen,1.,smoothstep(.95,1.,freeze))*winter;
float edge=exp(-pow((d-front)*2.3,2.))*winter*smoothstep(.02,.15,freeze)*(1.-smoothstep(.82,1.,freeze));

// Four directional wave bands: large displaced swells above and smaller wind ripples here.
// Fade short wavelengths with distance to avoid flickering on phones.
float dist=length(cameraPosition-p);float fine=1.-smoothstep(18.,88.,dist);
vec2 k1=vec2(.41,.19),k2=vec2(-.62,.41),k3=vec2(.94,-.47);
float w1=dot(q,k1)-time*1.02,w2=dot(q,k2)-time*.84,w3=dot(q,k3)-time*1.28;
vec2 k4=vec2(2.9,1.4),k5=vec2(-2.1,3.4),k6=vec2(6.1,-2.8);
float w4=dot(q,k4)-time*1.86,w5=dot(q,k5)+time*1.35,w6=dot(q,k6)-time*2.46;
vec2 slopes=.24*k1*cos(w1)+.13*k2*cos(w2)+.068*k3*cos(w3)
  +fine*(.032*k4*cos(w4)+.021*k5*cos(w5)+.008*k6*cos(w6));
float liquid=(1.-frozen)*(1.-winter*smoothstep(.01,.46,freeze))*(1.-(1.-smoothstep(8.,17.,d))*smoothstep(22.,24.,time));
vec3 normal=normalize(vec3(-slopes.x*liquid,1.,-slopes.y*liquid));
float pulseActive=smoothstep(.001,.035,wave)*(1.-smoothstep(.98,1.,wave));float radial=sin(d*15.-time*3.1)*exp(-d*.15)*exp(-pow(d-wave*pulseReach,2.)*.45)*.002*pulseActive;
vec2 uv=uvR.xy/uvR.w*.5+.5;
vec2 distortion=slopes*.050*liquid+vec2(noise(q*9.)-.5,noise(q*9.+19.)-.5)*.0016*frozen+vec2(radial)*frozen;
vec3 refl=texture2D(map,clamp(uv+distortion,.001,.999)).rgb;
vec3 view=normalize(cameraPosition-p);float angle=clamp(dot(normal,view),0.,1.);
float fresnel=.035+.86*pow(1.-angle,3.);
float swells=.5+.5*(sin(w1)+sin(w2)*.54+sin(w3)*.22)/1.76;
float wind=.5+.5*sin(w4+.35*sin(w5));
vec3 water=mix(vec3(.005,.035,.060),vec3(.015,.080,.105),swells*.65+wind*fine*.12);
vec3 iceBase=mix(vec3(.0045,.013,.030),vec3(.018,.042,.079),cold*.9)*.92;
vec3 base=mix(water,iceBase,frozen);vec3 col=mix(base,refl,mix(fresnel*.83,(.22+.63*pow(1.-angle,3.))*.90,frozen)*quality);
// Silver scattered glints aligned with the moving moon, not a flat painted stripe.
vec3 light=normalize(moonPos-p),halfway=normalize(light+view);
float spec=pow(max(0.,dot(normal,halfway)),75.);
float glint=pow(max(0.,dot(normal,halfway)),280.);
float chop=.42+.58*noise(q*3.+vec2(time*.17,-time*.10));
col+=liquid*vec3(.34,.55,.68)*(spec*.31+glint*.63)*chop;
float crest=smoothstep(.73,.94,swells)*smoothstep(.08,.30,length(slopes))*fine;
col+=liquid*crest*vec3(.036,.101,.112);
float shimmerBand=.5+.5*sin(w2+.7*sin(w1)+1.5*sin(w5));col+=liquid*(1.-smoothstep(25.,39.,time))*fine*pow(shimmerBand,5.)*vec3(.012,.057,.052);float horizonFog=(1.-frozen)*smoothstep(42.,165.,dist);
col=mix(col,vec3(.032,.078,.11),horizonFog*.64);
col*=mix(vec3(1.),vec3(.79,.81,.88),frozen);
col+=frozen*fracture*vec3(.08,.17,.26)*(1.-smoothstep(16.,58.,d))*.72;col+=frozen*detail*vec3(.023,.055,.084)*cold;
col+=edge*vec3(.11,.40,.52)*.60;float delta=d-wave*pulseReach;float ring=(exp(-pow(delta*5.8,2.))+.30*exp(-pow(delta*2.4,2.)))*pulseActive;col+=ring*frozen*vec3(.10,.39,.52)*.65;
float tick=time-touch.z;float tr=length(q-touch.xy);float touchGlow=exp(-pow((tr-tick*2.)*4.,2.))*exp(-max(0.,tick)*.85)*step(0.,tick);col+=touchGlow*vec3(.08,.17,.20)*.48;gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});const ice=new T.Mesh(new T.PlaneGeometry(220,250,180,200),iceMat);ice.rotation.x=-Math.PI/2;ice.position.z=-4;scene.add(ice);
const envScene=new T.Scene();envScene.background=new T.Color(0x213651);for(const [x,y,z,col] of [[-3,4,1,0xaadfff],[3,2,-3,0x67f8be],[0,5,-4,0xeff4ff]]){const mesh=new T.Mesh(new T.SphereGeometry(.95,12,8),new T.MeshBasicMaterial({color:col}));mesh.position.set(x,y,z);envScene.add(mesh)}const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(envScene,.18).texture;pmrem.dispose();
// Ice branches grow across lake in deterministic branching trails.
const frostPaths=[];
function branch(x,z,ang,len,depth,delay,base=23){let points=[[x,z]];for(let k=0;k<7;k++){ang+=rr(-.10,.10);x+=Math.cos(ang)*len/7;z+=Math.sin(ang)*len/7;points.push([x,z]);}frostPaths.push({pts:points,delay,base});if(depth>0){for(let j=1;j<=2;j++){let p=points[j+2],side=j===1?-1:1;branch(p[0],p[1],ang+side*rr(.48,.88),len*rr(.38,.61),depth-1,delay+rr(.9,1.7),base)}}}
// Art-directed sixfold ice crystal: a shared geometric pattern rotates around one center.
// Every arm has the same branching angles and symmetric forks, recognizable during growth.
const majorFrostPos=[],majorFrostBirth=[],majorFrostPhase=[];
function iceStroke(x,z,x1,z1,at,end,width,phase){
  const dx=x1-x,dz=z1-z,l=Math.hypot(dx,dz),ox=-dz/l*width,oz=dx/l*width;
  for(const [px,pz,bt] of [[x,z,at],[x1,z1,end]]){
    majorFrostPos.push(px,.025,pz);majorFrostBirth.push(bt);majorFrostPhase.push(phase);
  }
}
for(let arm=0;arm<6;arm++){
  const a=arm*Math.PI/3,point=(r,angle=0)=>[Math.cos(a+angle)*r,Math.sin(a+angle)*r];
  for(let j=0;j<7;j++){
    const start=point(j*1.45),end=point((j+1)*1.45),at=23.25+j*.68+arm*.075;
    iceStroke(...start,...end,at,at+.65,.078,arm*.6);
  }
  for(const r of [3.0,5.2,7.3])for(const side of [-1,1]){
    const v=point(r);let branchLength=r<4?2.15:3.2,angle=a+side*Math.PI/3;
    const tip=[v[0]+Math.cos(angle)*branchLength,v[1]+Math.sin(angle)*branchLength];
    const at=23.25+r/1.45*.68+.3+arm*.075;
    iceStroke(...v,...tip,at,at+1.25,.056,arm*.6+r);
    if(r>=5){const mid=[(v[0]+tip[0])*.5,(v[1]+tip[1])*.5],fork=[mid[0]+Math.cos(a)*1.1,mid[1]+Math.sin(a)*1.1];
     iceStroke(...mid,...fork,at+.62,at+1.45,.037,arm*.6+r);}
  }
}
const majorFrostGeo=new T.BufferGeometry();
majorFrostGeo.setAttribute('position',new T.Float32BufferAttribute(majorFrostPos,3));
majorFrostGeo.setAttribute('birth',new T.Float32BufferAttribute(majorFrostBirth,1));
majorFrostGeo.setAttribute('phase',new T.Float32BufferAttribute(majorFrostPhase,1));
const majorFrost=new T.LineSegments(majorFrostGeo,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:timeU},vertexShader:`attribute float birth,phase;varying float starts,p;void main(){starts=birth;p=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float time;varying float starts,p;void main(){float age=time-starts;if(age<0.)discard;float lead=exp(-age*.44);float shimmer=.16*pow(.5+.5*sin(time*.67+p),6.);
// The birth coordinate varies ALONG this original ice branch, so its light travels.
float travel=smoothstep(75.,82.,time)*pow(.5+.5*sin(time*.88-starts*1.5-p*.28),8.);
gl_FragColor=vec4(.66+.08*lead+.05*travel,.83+.08*lead+.10*travel,.98,.54+lead*.25+shimmer+.12*travel);}`}));
scene.add(majorFrost);
// Smaller ice flowers propagate across the lake after the primary freeze, staggered into the final living tableau.
for(const [x,z,at] of [[-7,-5,34],[6,-4,39],[-11,-9,43],[10,-10,47],[0,-13,52],[-5,-18,56],[7,-18,61],[-12,-23,66],[11,-24,70],[-5,5,74],[5,4,77],[0,-30,79]]){
  for(let i=0;i<6;i++)branch(x,z,i*Math.PI/3+rr(-.09,.09),rr(2.1,3.9),1,rr(0,.5),at);
}
const fpos=[],fbirth=[],fphase=[];
for(const f of frostPaths){const phase=rr(0,Math.PI*2);for(let j=0;j<f.pts.length-1;j++){
  const [x,z]=f.pts[j],[x1,z1]=f.pts[j+1],span=f.base===23?2.7:2.3;
  fpos.push(x,.025,z,x1,.025,z1);
  fbirth.push(f.base+f.delay+j/(f.pts.length-1)*span,f.base+f.delay+(j+1)/(f.pts.length-1)*span);
  fphase.push(phase+j*.13,phase+(j+1)*.13);
}}
const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(fpos,3));fg.setAttribute('birth',new T.Float32BufferAttribute(fbirth,1));fg.setAttribute('phase',new T.Float32BufferAttribute(fphase,1));
const frost=new T.LineSegments(fg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:timeU},vertexShader:`attribute float birth,phase;varying float starts,p;void main(){starts=birth;p=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float time;varying float starts,p;void main(){float age=time-starts;if(age<0.)discard;float growth=smoothstep(0.,.32,age);float leading=exp(-age*.75)*.34;float shimmer=pow(.5+.5*sin(time*.62+p*2.3),7.)*.17;
float travel=smoothstep(75.,82.,time)*pow(.5+.5*sin(time*.88-starts*1.5-p*.28),8.);
gl_FragColor=vec4(.37+.06*travel,.71+.13*travel,.91+.08*travel,growth*(.40+leading+shimmer+.17*travel));}`}));
scene.add(frost);
// Preserve v19's downstream random stream without retaining its flower assets.
{
 const consumeFlower=(hero)=>{rr(0,Math.PI*2);for(let i=0;i<(hero?23:12);i++)rr(-.15,.15);};
 consumeFlower(true);const spots=[];
 for(let i=0;i<1800&&spots.length<62;i++){
  let angle=rr(0,Math.PI*2),r=Math.sqrt(rand()),x=Math.cos(angle)*22*r,z=-13+Math.sin(angle)*21*r;
  if(Math.hypot(x,z)<3.4||z>7.5||spots.some(p=>Math.hypot(x-p[0],z-p[1])<1.95))continue;
  rr(.53,.92);spots.push([x,z]);rr(0,4.3);consumeFlower(false);
 }
 for(let i=0;i<55;i++)rr(0,1);
}
const downstreamGardenSeed=seed;
seed=512748688; // exact v1 seed before flower() from original scene execution
// Approved organic bloom: one smoothly growing, continuously curved surface per petal.
const petalMat=new T.MeshPhysicalMaterial({color:new T.Color().setRGB(.85,.94,1),vertexColors:true,metalness:0,roughness:.32,transmission:.43,thickness:.045,ior:1.31,clearcoat:.14,clearcoatRoughness:.19,side:T.DoubleSide,attenuationColor:new T.Color(0xb6d8ee),attenuationDistance:2.4,emissive:0x171d2b,emissiveIntensity:.075,envMapIntensity:.90});
// Preserve real PBR refraction and lighting but keep warm pigment from whitening
// in the strong blue environment. A bounded chroma correction, not a flat light or material.
const petalPigmentGLSL=`
#ifdef USE_COLOR
 float warmPigment=smoothstep(-.14,.21,vColor.r-vColor.b);
 float pigmentLight=clamp(max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),.28,1.45);
 vec3 tintedPetal=vColor.rgb*(.64+.46*pigmentLight);
 outgoingLight=mix(outgoingLight,tintedPetal,.12+.32*warmPigment);
#endif
`;
function preservePetalPigment(mat){mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',petalPigmentGLSL+'\n#include <opaque_fragment>');};mat.customProgramCacheKey=()=> 'frostbloom-peach-pigment-v24';}
preservePetalPigment(petalMat);
const petalReflectionMat=petalMat.clone();petalReflectionMat.transmission=0;preservePetalPigment(petalReflectionMat);
const organicParams=[[0,0,6,2.0869134772750404,0.9712913293455216,-0.024746774979396882,1.402474430341393],[0,1,6,2.1123973408394696,1.051840056645472,1.0903373036441306,0.5462527958004928],[0,2,6,2.029796669849352,0.9718829363225455,2.0634452796215914,3.1752409211165533],[0,3,6,1.9259683456389824,0.9927763336248697,3.1580799417455405,3.4239683041988207],[0,4,6,1.976887707347887,1.0410332385270624,4.2228275550209515,0.04083291132408412],[0,5,6,2.1306081355312956,1.0544900292205448,5.2184153127999675,0.9769065087850171],[1,0,5,1.643889680061929,0.7549013359684067,0.2952020427718163,0.6076869178836652],[1,1,5,1.6220666294665098,0.7795842852983007,1.6304211714960992,4.585040040336504],[1,2,5,1.5601557673903401,0.8137158965916939,2.8399129043647533,3.4685735833820837],[1,3,5,1.618468587719921,0.7809512251184565,4.149698943341937,3.6276105161459014],[1,4,5,1.5936393382231484,0.7280341730497832,5.336617056065339,1.8182782009793808],[2,0,4,1.181258737110088,0.5517228966270944,0.6361101572350703,1.7465596588451004],[2,1,4,1.2701459426378776,0.5607545210415537,2.236516233177754,1.3163714974942329],[2,2,4,1.211189753745653,0.5998671737995346,3.8378765459669184,3.8272829849543455],[2,3,4,1.1958650698468758,0.5856722729798038,5.355363254698502,2.384188856380992]];
const organicN=18,organicM=12,morphSteps=16;
function organicGeometry(t,param,colors=false){
 const [k,i,count,L,W,ang,phase]=param,N=organicN,M=organicM;
 const stagger=.095*i+(k===1?.10:k===2?.20:0),grow=sm(.05+stagger,2.6+stagger,t),opening=sm(.80+.12*k+stagger,3.85+.34*k+stagger,t);
 const length=L*(.12+.88*grow),width=W*(.18+.82*grow),vals=[[40,94,60],[26,70,42],[18,45,24]][k];
 function angle(u){const [a,b,c]=vals;let opened=mix(a,b,sm(0,.56,u));opened=mix(opened,c,sm(.57,1,u));let closed=mix(22,8,sm(0,.45,u));closed=mix(closed,-31,sm(.5,1,u));return Math.PI/180*(mix(closed,opened,opening)+2.6*Math.sin(phase+u*5)*Math.sin(Math.PI*u));}
 const centers=[[0,.018]],pos=[],col=[],idx=[];let r=0,z=.018;
 for(let j=0;j<N;j++){const a=angle((j+.5)/N);r+=length/N*Math.sin(a);z+=length/N*Math.cos(a);centers.push([r,z]);}
 for(let j=0;j<=N;j++){const [r,z]=centers[j],u=j/N,profile=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.54)*(.64+.36*u),a=angle(u),nr=-Math.cos(a),nz=Math.sin(a);
 for(let m=0;m<=M;m++){const v=m/M*2-1,edge=Math.abs(v);
  const wh=width*profile*(1+.045*Math.sin(u*9+phase)*v+.025*Math.sin(u*15+v*6+phase)),lateral=wh*v+.042*width*Math.sin(u*5+phase)*Math.sin(Math.PI*u);
  const cup=(.16+.13*(1-opening))*width*edge**2*Math.sin(Math.PI*u)*(1+.10*Math.sin(phase+u*6)),ripple=.026*width*Math.sin(u*18+v*6+phase)*edge**3*Math.sin(Math.PI*u);
  const rr=r+(cup+ripple)*nr,zz=z+(cup+ripple)*nz+(k===2?.115:k===1?.035:0)*grow*Math.sin(Math.PI*u/2),shift=.025+.025*k*grow;
  pos.push((rr+shift)*Math.cos(ang)-lateral*Math.sin(ang),Math.max(.016,zz),(rr+shift)*Math.sin(ang)+lateral*Math.cos(ang));
  if(colors){const base=[.10,.34,.60],tip=[.32,.62,.82],pink=[.74,.23,.41],frost=[.55,.76,.91],peach=[.96,.46,.31];
   const blush=.78*Math.exp(-Math.pow((u-.23)/.41,2))*(1-.38*edge),fine=clamp(.30*edge**6+.13*Math.exp(-edge*edge*140)*Math.sin(Math.PI*u)**2+.038*Math.sin(u*28+phase+edge*14),0,.65);
   // The peach tint follows the actual curved petal rim, not a drawn outline.
   const rim=clamp(.65*edge**5+.48*sm(.76,.995,u),0,.71);
   for(let a=0;a<3;a++)col.push(mix(mix(mix(mix(base[a],tip[a],u*.76),pink[a],blush),frost[a],fine),peach[a],rim));}
  if(j<N&&m<M){const n=j*(M+1)+m;idx.push(n,n+M+1,n+1,n+1,n+M+1,n+M+2);}
 }}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);if(colors)g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}
function organicMorphGeometry(param){
 const base=organicGeometry(0,param,true);base.morphAttributes.position=[];base.morphAttributes.normal=[];
 for(let i=1;i<=morphSteps;i++){const g=organicGeometry(5*i/morphSteps,param);base.morphAttributes.position.push(g.attributes.position);base.morphAttributes.normal.push(g.attributes.normal);}
 base.morphTargetsRelative=false;base.computeBoundingSphere();return base;
}
function flower(x,z,scale,delay,hero=false){const g=new T.Group();g.position.set(x,.025,z);g.rotation.y=rr(0,Math.PI*2);g.scale.setScalar(scale*(hero?1.075:1.085));g.visible=false;
 // Retain all v1 random draws for exact downstream snow and layout stream.
 for(let i=0;i<(hero?23:12);i++)rr(-.15,.15);
 return {g,delay,scale:g.scale.x,hero};
}
const hero=flower(0,0,1,0,true),field=[];
for(let i=0;i<42;i++){const row=Math.floor(i/8),x=(i%8-3.5)*rr(3.1,3.8)+rr(-.6,.6),z=-5-row*4.5+rr(-.8,.8);field.push(flower(x,z,rr(.48,.82),20+row*1.3+rr(0,4.0)));}
seed=downstreamGardenSeed;
// Existing 42 blooms redistributed along the frozen sea, including the bands before
// both distant village clusters. Sparse foreground protects hero and leaves the view readable.
const allFlowers=[hero,...field];
const gardenSites=[
 [-7.2,-3.2],[7.4,-3.3],[-3.4,-7.7],[3.8,-8.6],[-11.2,-7.8],[11.7,-8.0],
 [-16.1,-13.0],[-10.9,-13.7],[-6.3,-15.0],[-1.0,-14.6],[5.2,-15.2],[10.6,-14.5],[16.2,-14.7],
 [-14.8,-21.2],[-8.1,-21.9],[-2.1,-22.0],[5.6,-21.5],[12.4,-22.8],
 [-22.1,-22.7],[-28.7,-27.2],[-19.3,-28.0],[-12.2,-28.1],[-5.6,-28.9],[1.1,-28.1],[8.1,-28.6],[15.2,-28.1],[21.9,-24.9],[27.9,-27.1],
 [-37.1,-37.2],[-30.4,-36.5],[-23.4,-37.2],[-16.2,-36.4],[-9.2,-37.1],[-2.8,-37.3],[4.4,-36.6],[11.6,-37.2],[18.5,-36.4],[25.8,-37.2],[33.0,-36.7],[39.1,-37.2],[-34,-28.7],[34,-28.9]
];
for(let i=0;i<field.length;i++){const f=field[i],[x,z]=gardenSites[i],v=clamp((f.scale-.52)/.37);f.g.position.set(x,.025,z);
 f.scale=.92+.56*sm(3,37,-z)+.13*(v-.5);f.g.scale.setScalar(f.scale);
}
// Adequate clearance based on actual flower diameter; no additional flowers.
for(let pass=0;pass<24;pass++)for(let i=0;i<allFlowers.length;i++)for(let j=i+1;j<allFlowers.length;j++){
 const a=allFlowers[i],b=allFlowers[j],ap=a.g.position,bp=b.g.position,dx=bp.x-ap.x,dz=bp.z-ap.z,d=Math.hypot(dx,dz),want=1.98*(a.scale+b.scale)+.24;
 if(d>=want||d<1e-5)continue;const push=(want-d)*.52,ax=dx/d*push,az=dz/d*push;
 if(!a.hero){ap.x=clamp(ap.x-ax,-40,40);ap.z=clamp(ap.z-az,-38.9,-2.7);}
 bp.x=clamp(bp.x+ax,-40,40);bp.z=clamp(bp.z+az,-38.9,-2.7);
}
// Same eight-second impulse timeline; it must physically reach the new farthest blooms.
const pulseReach=Math.max(...field.map(f=>Math.hypot(f.g.position.x,f.g.position.z)))+1.6;
iceMat.uniforms.pulseReach.value=pulseReach;
const heroBloomStart=46,heroBloomEnd=51,fieldBloomEnd=54.8,pulseStart=55.5,pulseEnd=63.5;
const fieldMaxDistance=Math.max(...field.map(f=>Math.hypot(f.g.position.x,f.g.position.z)));
for(const f of field)f.bloomStart=heroBloomEnd+1.12*Math.hypot(f.g.position.x,f.g.position.z)/fieldMaxDistance;
function flowerStage(f,growth){const story=growth+34;
 if(f.hero){if(story<43)return -1;if(story<heroBloomStart)return .12*sm(43,heroBloomStart,story);return .12+4.88*clamp((story-heroBloomStart)/5);}
 return story<f.bloomStart?-1:5*clamp((story-f.bloomStart)/2.68);
}
function pulseProgress(t){return sm(pulseStart,pulseEnd,t);}
function flowerPulse(f,t){if(t<pulseStart||t>pulseEnd+4)return 0;const d=Math.hypot(f.g.position.x,f.g.position.z),delta=pulseProgress(t)*pulseReach-d;
 return sm(-.25,.20,delta)*Math.exp(-Math.max(0,delta)/1.70)*(1.-sm(pulseEnd,pulseEnd+2.3,t));}
// All flowers use the same true 15-petal geometry and per-instance GPU morphs.
// No duplicate core/ball, no cheaper secondary shape; the impulse lights the petals themselves.
const morphDummy=[],petalBatches=organicParams.map(param=>{
 const geometry=organicMorphGeometry(param),mesh=new T.InstancedMesh(geometry,petalMat,allFlowers.length),dummy=new T.Mesh(geometry,petalMat);
 morphDummy.push(dummy);mesh.frustumCulled=false;
 const identity=new T.Matrix4(),white=new T.Color(1,1,1);
 for(let i=0;i<allFlowers.length;i++){mesh.setMatrixAt(i,identity);mesh.setMorphAt(i,dummy);mesh.setColorAt(i,white);}
 mesh.morphTexture.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 mesh.count=0;mesh.visible=false;scene.add(mesh);return mesh;
});
// Nine fine curved filaments emerge from every flower as the innermost petals open.
const stamenPos=[],stamenCol=[],stamenIdx=[],stamenTips=[],stamenThreads=9,stamenSegments=8,stamenSides=5;
for(let i=0;i<stamenThreads;i++){
 const a=i*Math.PI*2/stamenThreads+.17,h=1.00+.21*(.5+.5*Math.sin(i*2.37)),spread=.18+.10*(.5+.5*Math.sin(i*1.91)),base=stamenPos.length/3;
 const curve=u=>{const r=.045+spread*u*u,ang=a+.17*Math.sin(Math.PI*u+i*.3);return new T.Vector3(r*Math.cos(ang),.022+h*u,r*Math.sin(ang));};
 for(let j=0;j<=stamenSegments;j++){
  const u=j/stamenSegments,p=curve(u),tangent=curve(Math.min(1,u+.002)).sub(curve(Math.max(0,u-.002))).normalize(),n=new T.Vector3(-Math.sin(a),0,Math.cos(a)),binormal=new T.Vector3().crossVectors(tangent,n).normalize();
  n.crossVectors(binormal,tangent).normalize();const radius=.012*(1-.48*u)+.002*Math.exp(-Math.pow((u-.94)/.08,2));
  const peach=new T.Color().setRGB(.69,.42,.37),light=new T.Color().setRGB(.72,.58,.50),blue=new T.Color().setRGB(.25,.62,.95),c=peach.lerp(light,u).lerp(blue,sm(.78,1,u));
  for(let k=0;k<stamenSides;k++){const th=k*Math.PI*2/stamenSides,q=p.clone().addScaledVector(n,radius*Math.cos(th)).addScaledVector(binormal,radius*Math.sin(th));stamenPos.push(q.x,q.y,q.z);stamenCol.push(c.r,c.g,c.b);
   if(j<stamenSegments){const x=base+j*stamenSides+k,y=base+j*stamenSides+(k+1)%stamenSides;stamenIdx.push(x,y,x+stamenSides,y,y+stamenSides,x+stamenSides);}}
 }
 stamenTips.push(curve(1));
}
const stamenGeometry=new T.BufferGeometry();stamenGeometry.setAttribute('position',new T.Float32BufferAttribute(stamenPos,3));stamenGeometry.setAttribute('color',new T.Float32BufferAttribute(stamenCol,3));stamenGeometry.setIndex(stamenIdx);stamenGeometry.computeVertexNormals();
const stamenMaterial=new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.48,metalness:0,emissive:0x2c2431,emissiveIntensity:.11,side:T.DoubleSide});
const stamenBatch=new T.InstancedMesh(stamenGeometry,stamenMaterial,allFlowers.length);stamenBatch.frustumCulled=false;stamenBatch.visible=false;stamenBatch.count=0;scene.add(stamenBatch);
const tipPositions=new Float32Array(allFlowers.length*stamenThreads*3),tipGeometry=new T.BufferGeometry();tipGeometry.setAttribute('position',new T.BufferAttribute(tipPositions,3).setUsage(T.DynamicDrawUsage));tipGeometry.setDrawRange(0,0);
const tipMaterial=new T.PointsMaterial({map:glowtex,color:0x92d3ff,size:.095,transparent:true,opacity:.52,depthWrite:false,blending:T.AdditiveBlending});const stamenTipGlow=new T.Points(tipGeometry,tipMaterial);stamenTipGlow.frustumCulled=false;stamenTipGlow.visible=false;scene.add(stamenTipGlow);
const stamenMatrix=new T.Matrix4(),stamenGrowthScale=new T.Matrix4(),tipPoint=new T.Vector3();
function updateStamens(active,stages){
 let count=0,tips=0;
 for(let i=0;i<active.length;i++){const grow=sm(3.0,4.78,stages[i]);if(grow<=.008)continue;const f=allFlowers[active[i]];f.g.updateMatrix();
  stamenGrowthScale.makeScale(.58+.42*grow,grow,.58+.42*grow);stamenMatrix.multiplyMatrices(f.g.matrix,stamenGrowthScale);stamenBatch.setMatrixAt(count++,stamenMatrix);
  for(const tip of stamenTips){tipPoint.copy(tip).applyMatrix4(stamenMatrix);tipPositions.set([tipPoint.x,tipPoint.y,tipPoint.z],tips++*3);}
 }
 stamenBatch.count=count;stamenBatch.visible=count>0;stamenBatch.instanceMatrix.needsUpdate=true;tipGeometry.setDrawRange(0,tips);tipGeometry.attributes.position.needsUpdate=true;stamenTipGlow.visible=tips>0;
}
const pulseColor=new T.Color();let lastGrowth=NaN,lastActiveKey='',lastMorphStages=[],lastSeedScale=-1,lastNibbleSway=0,lastNibbleSwayZ=0;
function morphAt(mesh,dummy,index,stage){
 const m=clamp(stage/5)*morphSteps,lo=Math.floor(m),hi=Math.min(morphSteps,lo+1),frac=m-lo,w=dummy.morphTargetInfluences;
 w.fill(0);if(lo>0)w[lo-1]=1-frac;if(hi>0)w[hi-1]+=frac;mesh.setMorphAt(index,dummy);
}
function packVisibleFlowers(growth){
 if(growth===lastGrowth&&nibbleSway===lastNibbleSway&&nibbleSwayZ===lastNibbleSwayZ)return;lastGrowth=growth;
 const swayChanged=nibbleSway!==lastNibbleSway||nibbleSwayZ!==lastNibbleSwayZ,nibbleFlower=allFlowers[17];nibbleFlower.g.rotation.x=nibbleSway;nibbleFlower.g.rotation.z=nibbleSwayZ;
 const active=[],stages=[];
 for(let i=0;i<allFlowers.length;i++){const f=allFlowers[i],stage=flowerStage(f,growth);f.g.visible=stage>=0;if(stage>=0){active.push(i);stages.push(stage);}}
 const seedScale=sm(43,43.65,growth+34);hero.g.scale.setScalar(hero.scale*Math.max(.001,seedScale));const key=active.join(','),matrixChanged=key!==lastActiveKey||seedScale!==lastSeedScale;let morphChanged=matrixChanged;
 for(let i=0;i<stages.length;i++)if(stages[i]!==lastMorphStages[i]){morphChanged=true;break;}
 for(let b=0;b<petalBatches.length;b++){
  const mesh=petalBatches[b],dummy=morphDummy[b];mesh.count=active.length;mesh.visible=active.length>0;
  for(let i=0;i<active.length;i++){const f=allFlowers[active[i]];
   if(matrixChanged||(swayChanged&&f===nibbleFlower)){f.g.updateMatrix();mesh.setMatrixAt(i,f.g.matrix);}
   if(morphChanged)morphAt(mesh,dummy,i,stages[i]);
   const reaction=flowerPulse(f,growth+34);
   // Actual petal light changes, not an added glowing pearl or center sprite.
   pulseColor.setRGB(1+.48*reaction,1+.27*reaction,1+.38*reaction);mesh.setColorAt(i,pulseColor);
  }
  if(matrixChanged||swayChanged)mesh.instanceMatrix.needsUpdate=true;if(morphChanged)mesh.morphTexture.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 }
 if(morphChanged||swayChanged)updateStamens(active,stages);lastNibbleSway=nibbleSway;lastNibbleSwayZ=nibbleSwayZ;lastActiveKey=key;lastMorphStages=stages;lastSeedScale=seedScale;
}
function setFlowerReflection(on){for(const b of petalBatches)b.material=on?petalReflectionMat:petalMat;}
// Snow, tiny luminous frost motes
const snowN=460,snowPos=new Float32Array(snowN*3),snowSeed=[],snowSizes=[],snowAlpha=[];
for(let i=0;i<snowN;i++){
 let p=[rr(-45,45),rr(0,31),rr(-95,20),rr(.07,.22),rr(0,6.28)];
 if(i<86){p[0]*=.34;p[1]*=.29;p[2]=mix(-23,10,(p[2]+95)/115);p[3]*=1.35;}
 snowSeed.push(p);const v=(i*.61803398875)%1;snowSizes.push(i<86?.05+.048*v:.025+.036*v);snowAlpha.push(i<86?.72+.24*v:.40+.36*v);
}
const snowG=new T.BufferGeometry();snowG.setAttribute('position',new T.BufferAttribute(snowPos,3));snowG.setAttribute('snowSize',new T.Float32BufferAttribute(snowSizes,1));snowG.setAttribute('snowAlpha',new T.Float32BufferAttribute(snowAlpha,1));
const snowPointScale={value:500},snowOpacity={value:0},snowPixelRatio={value:1};
const snowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pointScale:snowPointScale,opacity:snowOpacity,pixelRatio:snowPixelRatio},vertexShader:`attribute float snowSize,snowAlpha;uniform float pointScale,pixelRatio;varying float a;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float depth=-mv.z;gl_PointSize=clamp(snowSize*pointScale/max(1.,depth),1.4*pixelRatio,4.5*pixelRatio);a=snowAlpha*smoothstep(1.1,2.7,depth)*(1.-smoothstep(42.,100.,depth));gl_Position=projectionMatrix*mv;}`,fragmentShader:`uniform float opacity;varying float a;void main(){vec2 p=gl_PointCoord-.5;float r=length(p);float core=exp(-r*r*13.);float soft=(1.-smoothstep(.32,.5,r));gl_FragColor=vec4(.83,.93,1.,a*opacity*core*soft);}`});
const snow=new T.Points(snowG,snowMat);snow.frustumCulled=false;scene.add(snow);
// Camera path never cuts; final reveal pulls out over a whole frozen garden.
// One continuous 3D camera arc: cross the southern water, lift around the lake like a globe orbit,
// follow a wooded shoreline, descend over the northern sea and approach the ice bloom.
// Eight-second purposeful crossing; no prolonged panorama or spin.
const shots=[{t:15,p:[6.2,2.8,31],a:[0,3.6,-75]},
{t:19,p:[10,5.1,23],a:[0,2.8,-35]},
{t:23,p:[13,7.5,16],a:[0,.3,-6]},
{t:27,p:[11,9.5,16],a:[0,.12,-5]},
{t:34,p:[3.4,9.6,15],a:[0,.25,-3.6]},
{t:39,p:[4.4,5.3,11],a:[0,.35,-1.4]},
{t:46,p:[2.95,2.9,6.8],a:[0,1.15,-.2]},
{t:56,p:[2.0,2.8,6.2],a:[0,1.35,-.4]},
{t:65,p:[1.2,3.1,7.8],a:[0,2.1,-1.7]},
{t:74,p:[0,3.3,10.4],a:[0,2.9,-7.4]},
{t:82,p:[1.2,3.4,12.2],a:[0,3.4,-8.1]}];
function hermite(p0,p1,p2,p3,v,t0,t1,t2,t3){
 const span=t2-t1,m1=t0===t1?.5*(p2-p1):(p2-p0)*span/(t2-t0),m2=t2===t3?.5*(p2-p1):(p3-p1)*span/(t3-t1);
 const v2=v*v,v3=v2*v;return (2*v3-3*v2+1)*p1+(v3-2*v2+v)*m1+(-2*v3+3*v2)*p2+(v3-v2)*m2;
}
let dragYaw=0,dragPitch=0,targetYaw=0,targetPitch=0,dragging=false,dragStart=null;
function bloomCameraTime(t){
 if(t<=46)return t;if(t>=63.5)return 82;
 const keys=[[46,46,1],[51,56,2.8],[54.8,74,1.5],[63.5,82,0]];
 let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
 const [x,y,m]=keys[i],[xx,yy,mm]=keys[i+1],span=xx-x,u=(t-x)/span,u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*y+(u3-2*u2+u)*span*m+(-2*u3+3*u2)*yy+(u3-u2)*span*mm;
}
function cam(t,story=t){let i=0;while(i<shots.length-2&&t>shots[i+1].t)i++;let a=shots[i],b=shots[i+1],prev=shots[Math.max(0,i-1)],next=shots[Math.min(shots.length-1,i+2)],v=clamp((t-a.t)/(b.t-a.t));
let pv=a.p.map((x,j)=>hermite(prev.p[j],x,b.p[j],next.p[j],v,prev.t,a.t,b.t,next.t)),av=a.a.map((x,j)=>hermite(prev.a[j],x,b.a[j],next.a[j],v,prev.t,a.t,b.t,next.t));camera.position.set(...pv);aim.set(...av);
// Only when the crystal emerges: descend to petal level and tilt gently toward the sky.
// Exact approved globe/sea crossing and freeze reveal (t<=39) remain unchanged.
const bloomView=sm(39,46,t)*(1.-sm(65,76,t));
camera.position.y=mix(camera.position.y,1.48,bloomView);
aim.y=mix(aim.y,2.10,bloomView);
if(t>=82){dragYaw+=(targetYaw-dragYaw)*.055;dragPitch+=(targetPitch-dragPitch)*.055;const off=camera.position.clone().sub(aim);off.applyAxisAngle(new T.Vector3(0,1,0),dragYaw);off.y+=dragPitch;camera.position.copy(aim).add(off);}
const mobile=el.clientWidth<700;
let lens=mix(mobile?57:45,mobile?58:49,sm(40,64,t));
// Portrait bloom: gently compose the moon and the flower together instead of cropping one.
if(mobile&&bloomView>0){
  const dx=aim.x-camera.position.x,dz=aim.z-camera.position.z,reach=Math.hypot(dx,dz);
  const moonYaw=Math.atan2(moon.position.x-camera.position.x,moon.position.z-camera.position.z);
  const heroYaw=Math.atan2(-camera.position.x,-camera.position.z);
  const angleGap=Math.atan2(Math.sin(moonYaw-heroYaw),Math.cos(moonYaw-heroYaw));
  const palaceYaw=Math.atan2(citadel.position.x-camera.position.x,citadel.position.z-camera.position.z);
  const palaceGap=Math.atan2(Math.sin(palaceYaw-heroYaw),Math.cos(palaceYaw-heroYaw));
  const heroHalf=Math.atan2(2.02,Math.hypot(camera.position.x,camera.position.z));
  const palaceHalf=Math.atan2(17.5,Math.hypot(citadel.position.x-camera.position.x,citadel.position.z-camera.position.z));
  const left=Math.min(-heroHalf,angleGap-.027,palaceGap-palaceHalf),right=Math.max(heroHalf,angleGap+.027,palaceGap+palaceHalf);
  const desiredYaw=heroYaw+(left+right)*.5,originalYaw=Math.atan2(dx,dz);
  const correction=Math.atan2(Math.sin(desiredYaw-originalYaw),Math.cos(desiredYaw-originalYaw));
  const yaw=originalYaw+correction*bloomView;
  aim.x=camera.position.x+Math.sin(yaw)*reach;aim.z=camera.position.z+Math.cos(yaw)*reach;
  const halfFov=Math.min(42*Math.PI/180,(right-left)*.5+.024);
  const portraitLens=2*Math.atan(Math.tan(halfFov)/camera.aspect)*180/Math.PI;
  lens=mix(lens,Math.min(96,Math.max(lens,portraitLens)),bloomView);
}
// Broader architecture needs a small portrait-only closing lens margin, not a new shot.
if(mobile){const palaceMargin=sm(65,78,t);aim.x+=.9*palaceMargin;lens=mix(lens,Math.max(lens,66),palaceMargin);}
// A slow, tiny forward dolly after the completed field/ring reveal. Moving toward
// the fixed aim (rather than narrowing the lens) enlarges near blooms gently while
// preserving the distant village, castle and sky composition.
const finaleDolly=.70*sm(63.5,66.45,story);
if(finaleDolly>0)camera.position.addScaledVector(new T.Vector3().subVectors(aim,camera.position).normalize(),finaleDolly);
camera.lookAt(aim);camera.fov=lens;camera.updateProjectionMatrix();reflected.fov=camera.fov;reflected.updateProjectionMatrix();}
// The palace hall is a separate scene, requested only after the original one-time
// sleigh has completed. The camera looks through a real portal at the existing door.
const hallDepart=77.6,hallDoor=98.5,hallDelay=10.0,villageDelay=6.1,hallReferenceDoor=88.5;
let hall=null,hallLoading=null,hallFailure=false,gate=gateMod.createRoyalGate(),portal=null,hallPortalTarget=null,hallEntered=false;
scene.add(gate.group);
const surpriseText=document.createElement('div'),holidayText=document.createElement('div');
surpriseText.className='frost-message frost-surprise';holidayText.className='frost-message frost-holiday';
surpriseText.setAttribute('aria-hidden','true');holidayText.setAttribute('aria-hidden','true');
function messageLetters(node,words){for(const word of words.split(' ')){const group=document.createElement('span');group.className='frost-word';for(const c of word){const letter=document.createElement('span');letter.textContent=c;group.append(letter);}node.append(group,document.createTextNode(' '));}return [...node.querySelectorAll('.frost-word span')];}
const surpriseLetters=messageLetters(surpriseText,'Wait for the next surprise'),holidayLetters=messageLetters(holidayText,'Happy Christmas');
const textSparks=document.createElement('div');textSparks.className='frost-textsparks';textSparks.setAttribute('aria-hidden','true');
const textSparkNodes=Array.from({length:18},(_,i)=>{const sp=document.createElement('i');textSparks.append(sp);return sp;});
const holidaySparks=document.createElement('div');holidaySparks.className='frost-holiday-sparks';holidaySparks.setAttribute('aria-hidden','true');
const holidaySparkNodes=Array.from({length:36},(_,i)=>{const dot=document.createElement('i');holidaySparks.append(dot);return dot;});
el.append(surpriseText,holidayText,textSparks,holidaySparks);
function letterReveal(node,letters,front,opacity){
 node.style.opacity=String(opacity);
 if(opacity<=0)return;
 for(let i=0;i<letters.length;i++){const q=sm(i/letters.length,(i+1)/letters.length,front);letters[i].style.opacity=String(q);letters[i].style.transform='translateY('+((1-q)*.20)+'em)';letters[i].style.setProperty('--letter-flare',String(Math.sin(Math.PI*q)));}
}
function hallMessages(story,message=0){const surprise=sm(72.0,73.2,story)*(1-sm(76.10,77.10,story));letterReveal(surpriseText,surpriseLetters,surprise,surprise>0?1:0);holidayText.style.opacity=message>0?'1':'0';if(message>0){for(let i=0;i<holidayLetters.length;i++){const q=sm(i/holidayLetters.length,(i+1)/holidayLetters.length,message),letter=holidayLetters[i];letter.style.opacity=String(q);letter.style.transform='translateY('+((1-q)*.22)+'em) scale('+(0.90+.10*q)+')';letter.style.setProperty('--letter-flare',String(Math.sin(Math.PI*q)));}}
 const age=story-73.2,pop=age>=0&&age<1.35&&!reduced;textSparks.style.opacity=pop?'1':'0';if(pop){for(let i=0;i<textSparkNodes.length;i++){const a=i*2.39996,q=sm(0,.9,age),r=(21+i%5*7)*q;const sp=textSparkNodes[i];sp.style.transform='translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r+age*age*8)+'px) rotate('+i*31+'deg) scale('+Math.max(.1,1-q*.55)+')';sp.style.opacity=String(Math.sin(Math.PI*clamp(age/1.35)));}}
 const hAge=story-103.45,hFade=story-106.55,burst=hAge>=0&&hAge<2.25,fade=hFade>=0&&hFade<1.0;
 holidaySparks.style.opacity=(burst||fade)&&!reduced?'1':'0';
 if((burst||fade)&&!reduced){const aTime=burst?hAge:hFade,frac=clamp(aTime/(burst?2.25:1.0)),wide=el.clientWidth>600&&el.clientWidth/el.clientHeight>=.8;for(let i=0;i<holidaySparkNodes.length;i++){const word=i<18?0:1,j=i%18,sp=holidaySparkNodes[i],delay=(j%6)*.045,u=clamp((frac-delay)/(1-delay)),a=j*2.399963+word*.3,ray=sm(0,.72,u),breathe=Math.sin(Math.PI*u),anchorX=wide?(word?1:-1)*el.clientWidth*.335:0,anchorY=wide?0:(word?1:-1)*Math.min(el.clientWidth*.078,36),rx=wide?Math.min(el.clientWidth*.11,142):Math.min(el.clientWidth*.31,130),ry=wide?Math.min(el.clientHeight*.09,55):24,x=anchorX+Math.cos(a)*rx*ray,y=anchorY+Math.sin(a)*ry*ray+(u*u*16)-5*u;sp.style.transform='translate('+x+'px,'+y+'px) rotate('+(j*31+u*70)+'deg) scale('+(0.25+1.12*breathe)+')';sp.style.opacity=String(breathe*(burst?.94:.58));}}

}
function prepareHall(){
 if(hallLoading||hall||hallFailure)return;
 hallLoading=import('./royal-hall.js?v=50').then(async mod=>{
  const candidate=mod.createRoyalHall(scene.environment);
  candidate.update(hallReferenceDoor,camera.aspect,renderer.getPixelRatio(),hallReferenceDoor,reduced);
  if(renderer.compileAsync){try{await renderer.compileAsync(candidate.scene,candidate.camera);}catch(error){console.warn('Hall optional GPU prewarm:',error);}}
  hall=candidate;
  hallPortalTarget=new T.WebGLRenderTarget(512,512,{depthBuffer:true});hallPortalTarget.texture.colorSpace=T.LinearSRGBColorSpace;
  const portalGeometry=gateMod.gatePortalGeometry();
  const portalMat=new T.ShaderMaterial({uniforms:{hallImage:{value:hallPortalTarget.texture},reveal:{value:0}},vertexShader:`varying vec4 clip;void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,fragmentShader:`varying vec4 clip;uniform sampler2D hallImage;uniform float reveal;void main(){vec2 uv=clip.xy/clip.w*.5+.5;vec3 col=mix(vec3(.008,.016,.029),texture2D(hallImage,uv).rgb,reveal);gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  portal=new T.Mesh(portalGeometry,portalMat);portal.position.set(gateMod.GATE_X,gateMod.GATE_Y,gateMod.GATE_PORTAL_Z);portal.visible=false;scene.add(portal);requestFrame();
 }).catch(error=>{hallFailure=true;console.warn('Royal hall unavailable:',error);});
}
function palaceTravelTime(story){
 if(story<=82.7)return story;
 if(story<86.3){const span=3.6,u=clamp((story-82.7)/span),u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*82.7+(u3-2*u2+u)*span+(-2*u3+3*u2)*85.8;}
 // Establish the closed gate, then glide forward to the entirely doorway-filled
 // eye-level framing before its leaves begin to move. No visible exterior panes
 // or side walls during the actual opening.
 if(story<87.1)return 85.8;
 if(story<89.4)return 85.8+(87.5-85.8)*sm(87.1,89.4,story);
 if(story<90.9)return 87.5;
 if(story>=hallDoor-villageDelay)return hallReferenceDoor;
 return 87.5+(hallReferenceDoor-87.5)*sm(90.9,hallDoor-villageDelay,story);
}
function villageTravelTime(story){
 if(story<=83.5)return story;
 if(story<85.3){const u=clamp((story-83.5)/1.8),u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*83.5+(u3-2*u2+u)*1.8+(-2*u3+3*u2)*84.4;}
 if(story<89.6)return 84.4;
 if(story<91.4){const u=clamp((story-89.6)/1.8),u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*84.4+(-2*u3+3*u2)*85.3+(u3-u2)*1.8;}
 return story-villageDelay;
}
function palaceTravel(story){
 if(story<=hallDepart)return;
 const realStory=story;
 story=palaceTravelTime(villageTravelTime(story));
 const p=sm(hallDepart,hallReferenceDoor,story),q=sm(hallDepart,85.8,story);
 // Start from the exact final garden camera transform. Move above the blooms,
 // follow the center approach, then lower to the same doorway-level eye height.
 const initial=camera.position.clone(),initialAim=aim.clone();
 camera.position.set(mix(initial.x,3,p),mix(initial.y,2.78,p)+4.2*Math.sin(Math.PI*p),mix(initial.z,-66.39,p));
 const guide=new T.Vector3(3,2.83,-73.5);aim.lerpVectors(initialAim,guide,sm(hallDepart,81.0,story));
 aim.y=mix(aim.y,camera.position.y,sm(83.5,hallReferenceDoor,story));camera.lookAt(aim);camera.fov=mix(camera.fov,el.clientWidth<700?65:51,q);
 const villageBlend=sm(83.5,85.3,realStory)*(1-sm(89.9,91.4,realStory));
 if(villageBlend>0){
  // One continuously moving travel shot: a brief greeting on the right, then
  // the child working on the left, and the original straight palace approach.
  const v=clamp((realStory-83.5)/(91.4-83.5)),pan=sm(85.65,87.55,realStory),yardPos=new T.Vector3(mix(2.75,2.88,v)-.85*pan,mix(2.85,2.50,v)-.68*pan,mix(-42.2,-47.0,v)-.65*pan);
  const right=new T.Vector3(el.clientWidth<700?6.70:6.45,1.38,-50.55),left=new T.Vector3(-.55,.94,-50.65),yardAim=right.lerp(left,pan);
  camera.position.lerp(yardPos,villageBlend);aim.lerp(yardAim,villageBlend);camera.lookAt(aim);camera.fov=mix(camera.fov,el.clientWidth<700?mix(83,63,pan):mix(52,45,pan),villageBlend);
 }
 camera.updateProjectionMatrix();reflected.fov=camera.fov;reflected.updateProjectionMatrix();
}
function preparePortal(story){
 const gateStory=villageTravelTime(story);gate.update(hall&&portal?gateStory:Math.min(gateStory,89.45));
 if(!hall||!portal||story<89.30+villageDelay||story>=hallDoor)return;
 portal.visible=true;portal.material.uniforms.reveal.value=sm(89.30+villageDelay,89.44+villageDelay,story);
 const w=Math.max(1,Math.min(768,el.clientWidth)),h=Math.max(1,Math.min(768,Math.round(w/camera.aspect)));
 if(hallPortalTarget.width!==w||hallPortalTarget.height!==h)hallPortalTarget.setSize(w,h);
 hall.update(hallReferenceDoor,camera.aspect,1,story-hallDelay,reduced);renderer.setRenderTarget(hallPortalTarget);
 try{renderer.render(hall.scene,hall.camera);}finally{renderer.setRenderTarget(null);}
}
let letterActive=false,letterVisible=false,musicEverPlayed=false,musicEnded=false,activeElapsed=0;
window.addEventListener('frost:music-playing',()=>{musicEverPlayed=true;});window.addEventListener('frost:music-ended',()=>{musicEnded=true;requestFrame();});
function renderHall(story,ambience){
 if(!hall)return false;
 if(!hallEntered){hallEntered=true;$('#status').textContent='Inside the royal ice palace';}
 if(story>=dur&&!letterVisible&&(musicEnded||!musicEverPlayed&&(activeElapsed>=163.536||reduced)))hall.dancers.finish(ambience-hallDelay);
 const state=hall.update(story-hallDelay,camera.aspect,renderer.getPixelRatio(),ambience-hallDelay,reduced);
 // Preserve existing end-of-story look-around interaction within the hall.
 if(story>=dur&&!reduced){dragYaw+=(targetYaw-dragYaw)*.055;dragPitch+=(targetPitch-dragPitch)*.055;const offset=hall.camera.position.clone().sub(hall.target);offset.applyAxisAngle(new T.Vector3(0,1,0),dragYaw*.16);offset.y+=dragPitch*.22;hall.camera.position.copy(hall.target).add(offset);hall.camera.lookAt(hall.target);}
 $('#frost-gift-keyboard').hidden=!(hall.gift.active&&!hall.gift.opened&&!letterActive&&story>=dur);hallMessages(story-hallDelay,state.message);const reflectedHall=hall.reflection.update(renderer,el.clientWidth,el.clientHeight,quality,frame);reflectCalls=reflectedHall?renderer.info.render.calls:0;reflectTriangles=reflectedHall?renderer.info.render.triangles:0;renderer.render(hall.scene,hall.camera);mainCalls=renderer.info.render.calls;mainTriangles=renderer.info.render.triangles;return true;
}
// An edge-only response to the existing ice-touch ripple. One reused small particle draw.
const edgeSparkCount=14,edgeSparkPositions=new Float32Array(edgeSparkCount*3);
const edgeSparkGeo=new T.BufferGeometry();edgeSparkGeo.setAttribute('position',new T.BufferAttribute(edgeSparkPositions,3));
const edgeSparkPoints=new T.Points(edgeSparkGeo,new T.PointsMaterial({map:glowtex,color:0xd9f5ff,size:.085,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
edgeSparkPoints.visible=false;edgeSparkPoints.frustumCulled=false;scene.add(edgeSparkPoints);
let edgeSparkAt=-100;
const edgeSparkOrigin=new T.Vector3();
function updateEdgeSparks(clock){
 const age=clock-edgeSparkAt;edgeSparkPoints.visible=age>=0&&age<.8&&!reduced;
 if(!edgeSparkPoints.visible)return;
 edgeSparkPoints.material.opacity=.58*Math.sin(Math.PI*clamp(age/.8));
 for(let i=0;i<edgeSparkCount;i++){const a=i*2.399963,q=.35+(i%5)*.13,r=q*age*.62;
 edgeSparkPositions.set([edgeSparkOrigin.x+Math.cos(a)*r,.035+Math.max(0,(.42+q*.42)*age-.9*age*age),edgeSparkOrigin.z+Math.sin(a)*r],i*3);}
 edgeSparkGeo.attributes.position.needsUpdate=true;
}
let current=-1;function label(){let stage=t<22?1:t<40?2:t<65?3:t<hallDepart?4:t<hallDoor?5:t<94.35+hallDelay?6:t<103.15+hallDelay?7:8;if(stage!==current){current=stage;$('#status').textContent=['Crossing the water','Crossing the water into the northern sea','The lake crystallizes','The crystal seed opens into a flower','A garden of ice','Approaching the royal ice palace','Inside the royal ice palace','The Christmas tree awakens','Happy Christmas'][stage]}$('#replay').hidden=t<dur&&!hallFailure;}
function restart(){if(!experienceStarted)return;window.dispatchEvent(new Event('frost:gift-reset'));letterActive=letterVisible=false;activeElapsed=0;$('#frost-gift-keyboard').hidden=true;userScenePaused=false;window.dispatchEvent(new CustomEvent('frost:playback',{detail:{paused:false}}));hall?.resetInteraction();edgeSparkAt=-100;t=journeyStart;paused=false;hallEntered=false;if(portal)portal.visible=false;if(gate)gate.update(villageTravelTime(t));villageLife.update(t);hallMessages(t);targetYaw=dragYaw=targetPitch=dragPitch=0;last=performance.now();label();requestFrame()}
function openGift(){if(!hall||t<dur||letterActive||!hall.gift.open(t+endAmbient-hallDelay,userScenePaused||reduced))return;letterActive=true;$('#frost-gift-keyboard').hidden=true;window.dispatchEvent(new Event('frost:gift-open'));requestFrame();}
window.addEventListener('frost:letter',e=>{const k=e.detail?.kind;if(k==='request')openGift();else if(k==='opening'){letterActive=true;}else if(k==='visible'){letterVisible=true;last=performance.now();}else if(k==='closed'){letterActive=letterVisible=false;hall?.gift?.close();last=performance.now();requestFrame();}});
$('#replay').onclick=restart;document.addEventListener('keydown',e=>{if(!experienceStarted||letterActive||e.repeat||e.target instanceof HTMLButtonElement)return;if(e.code==='Space'){e.preventDefault();userScenePaused=!userScenePaused;if(t<dur)paused=userScenePaused;window.dispatchEvent(new CustomEvent('frost:playback',{detail:{paused:userScenePaused}}));last=performance.now();requestFrame();}else if(e.key.toLowerCase()==='r'){restart();}});
el.addEventListener('pointerdown',e=>{if(t<dur||letterActive||e.target.closest('button,dialog'))return;dragging=true;dragStart={x:e.clientX,y:e.clientY,moved:false};el.setPointerCapture(e.pointerId);requestFrame()});
el.addEventListener('pointermove',e=>{if(!dragging||!dragStart)return;let dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;if(Math.abs(dx)+Math.abs(dy)>1){dragStart.moved=true;targetYaw=clamp(targetYaw+dx*.0028,-.65,.65);targetPitch=clamp(targetPitch+dy*.012,-2,3);dragStart.x=e.clientX;dragStart.y=e.clientY;requestFrame();}});
el.addEventListener('pointerup',e=>{if(!dragging)return;dragging=false;if(!dragStart.moved&&t>=dur&&hall&&!letterActive){const r=el.getBoundingClientRect(),nx=(e.clientX-r.left)/r.width*2-1,ny=1-(e.clientY-r.top)/r.height*2;if(hall.hitGift(nx,ny))openGift();else if(!reduced)hall.tap(nx,ny,t+endAmbient-hallDelay);}else if(!dragStart.moved&&t<hallDoor){const r=el.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());if(p){touchU.value.set(p.x,p.z,timeU.value);const nx=(e.clientX-r.left)/r.width,ny=(e.clientY-r.top)/r.height;
 if(freezeU.value>.95&&p.z>-43&&p.z<16&&Math.abs(p.x)<52&&Math.min(nx,1-nx,ny,1-ny)<.13){edgeSparkOrigin.copy(p);edgeSparkAt=timeU.value;}}}dragStart=null;requestFrame();});
el.addEventListener('pointercancel',()=>{dragging=false;dragStart=null;requestFrame()});
let rafId=null,contextLost=false,needsReflection=true,resizeKey='',endAmbient=0;
let frameEMA=16.67,slowFrames=0,fastFrames=0,qualityCooldown=0;
let mainCalls=0,mainTriangles=0,reflectCalls=0,reflectTriangles=0;
// Private, opt-in local-only diagnostics. No network, storage, device access or telemetry.
// Sample only actual visible RAF intervals; aggregate in tiny bounded histograms.
function makePlaybackDiagnostics(){
 const panel=document.createElement('pre');panel.id='frost-diagnostics';panel.setAttribute('aria-label','Local playback diagnostics');panel.style.cssText='position:absolute;z-index:100;top:54px;left:12px;max-width:calc(100% - 24px);padding:10px;border:1px solid #7cacc4;border-radius:8px;background:#071420e8;color:#deefff;font:11px/1.45 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none;';el.append(panel);
 const bins=2001,names=['Opening / freeze','Bloom','Finale / ring','Palace hall'];
 const groups=names.map(()=>({count:0,sum:0,over33:0,over50:0,hist:new Uint32Array(bins)}));
 let prior=null,priorGroup=0,lastUI=-Infinity;
 const groupFor=story=>story<39?0:story<70?1:story<hallDoor?2:3;
 function quantile(g,q){let n=Math.ceil(g.count*q),total=0;for(let i=0;i<bins;i++){total+=g.hist[i];if(total>=n)return i===bins-1?'≥1000':(i*.5).toFixed(1);}return '—';}
 function update(now,force=false){if(!force&&now-lastUI<1000)return;lastUI=now;
  const lines=['PLAYBACK DIAGNOSTICS · local only', 'RAF cadence ≠ physical display refresh Hz', 'Visible: '+(!document.hidden&&!contextLost?'yes':'no')+' | Story: '+t.toFixed(1)+' s | Adaptive quality: '+(quality?'reduced':'normal')];
  for(let i=0;i<groups.length;i++){const g=groups[i];lines.push(g.count?names[i]+': n='+g.count+' | '+(1000*g.count/g.sum).toFixed(1)+' FPS | p50 '+quantile(g,.50)+' ms | p95 '+quantile(g,.95)+' ms | >33ms '+g.over33+' | >50ms '+g.over50:names[i]+': waiting for visible frames');}
  lines.push('Latest render calls: '+(mainCalls+reflectCalls)+' (main + reflection)');panel.textContent=lines.join('\n');
 }
 function sample(now,story){if(document.hidden||contextLost){prior=null;return;}if(prior!==null){const ms=now-prior;if(ms>0&&Number.isFinite(ms)){const g=groups[priorGroup];g.count++;g.sum+=ms;g.over33+=ms>33?1:0;g.over50+=ms>50?1:0;g.hist[Math.min(bins-1,Math.round(ms*2))]++;}}prior=now;priorGroup=groupFor(story);}
 function gap(now){prior=null;update(now,true);}
 update(0,true);return {sample,update,gap};
}
const playbackDiagnostics=(new URLSearchParams(window.location?.search||'').get('diagnostics')==='1')?makePlaybackDiagnostics():null;

let startupWarming=true;
function requestFrame(){if(!startupWarming&&rafId===null&&!contextLost&&!document.hidden)rafId=requestAnimationFrame(render);}
function cancelFrame(){if(rafId!==null){cancelAnimationFrame(rafId);rafId=null;}}
function resize(){
 const w=el.clientWidth,h=el.clientHeight;if(!(w>0&&h>0))return;
 const mobile=w<700,dpr=quality===1?Math.min(devicePixelRatio,mobile?.85:1):Math.min(devicePixelRatio,mobile?1:1.35);
 const key=w+':'+h+':'+dpr+':'+quality;if(key===resizeKey){requestFrame();return;}resizeKey=key;
 renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=mobile?57:45;camera.updateProjectionMatrix();
 reflected.aspect=camera.aspect;reflected.fov=camera.fov;reflected.updateProjectionMatrix();
 target.setSize(quality===1||mobile?256:512,quality===1||mobile?256:512);iceMat.uniforms.quality.value=1;

 needsReflection=true;requestFrame();
}
function evaluateQuality(raw){
 if(reduced||raw<=0)return;
 frameEMA=mix(frameEMA,Math.min(120,raw*1000),.075);
 if(qualityCooldown>0){qualityCooldown--;return;}
 if(quality===0){slowFrames=frameEMA>29?slowFrames+1:Math.max(0,slowFrames-2);
  if(slowFrames>=45){quality=1;slowFrames=fastFrames=0;qualityCooldown=180;resize();}}
 else{fastFrames=frameEMA<18?fastFrames+1:0;
  if(fastFrames>=180){quality=0;slowFrames=fastFrames=0;qualityCooldown=180;resize();}}
}
// Only the tiny final dolly runs on a shorter 1.8s physical interval.
// Authored timeline values after it are unchanged, so Santa and all later scenes
// reach their existing checkpoints exactly 1.15 seconds earlier in real time.
function advanceStory(story,dt){
 const a=63.5,b=66.45,rate=(b-a)/1.8;
 if(story<a){const left=a-story;if(dt<=left)return story+dt;dt-=left;story=a;}
 if(story<b){const left=(b-story)/rate;if(dt<=left)return story+dt*rate;dt-=left;story=b;}
 return story+dt;
}
function beginExperience(){if(experienceStarted)return;experienceStarted=true;userScenePaused=false;t=reduced?dur:journeyStart;paused=reduced;endAmbient=0;last=performance.now();needsReflection=true;playbackDiagnostics?.gap(last);label();requestFrame();}
window.addEventListener('frost:begin',beginExperience,{once:true});
function render(now){
 rafId=null;if(contextLost||document.hidden){last=now;playbackDiagnostics?.gap(now);return}
 playbackDiagnostics?.sample(now,t);
 let raw=Math.max(0,(now-last)/1000);last=now;evaluateQuality(raw);let dt=Math.min(.2,raw);if(experienceStarted&&!userScenePaused&&!letterVisible)activeElapsed+=dt;
 if(experienceStarted&&!paused){t=Math.min(dur,advanceStory(t,dt));if(t>=dur)paused=true}
 if(t>=hallDepart)prepareHall();
 if(t>=89.28+villageDelay&&!hall&&!hallFailure&&!reduced){t=89.28+villageDelay;paused=false;}
 if(hallFailure&&t>=89.28+villageDelay){t=77.5;paused=true;$('#replay').hidden=false;$('#status').textContent='The palace hall is unavailable; replay the winter garden.';}
 if(t>=dur&&!reduced){if(!userScenePaused&&!letterVisible)endAmbient+=dt;}else endAmbient=0;
 const ambience=t+endAmbient;
 if(t>=hallDoor&&hall&&renderHall(t,ambience)){label();frame++;playbackDiagnostics?.update(now);if(!letterVisible&&(!reduced||!paused||dragging))requestFrame();else playbackDiagnostics?.gap(now);return;}
 const exteriorStory=reduced&&!hall?77.5:Math.min(t,hallDoor-.04);timeU.value=ambience;auroraU.value=.40+.42*sm(9,25,t);freezeU.value=sm(23,39,t);iceMat.uniforms.wave.value=pulseProgress(t);cam(bloomCameraTime(exteriorStory),exteriorStory);palaceTravel(exteriorStory);preparePortal(exteriorStory);hallMessages(exteriorStory);
 moonhalo.position.copy(moon.position);displayMoonU.value.copy(moon.position);
 updateRoyalVillage(ambience);villageLife.update(exteriorStory);updateIceSpirits(ambience,t);updateSantaSleigh(t);updateEdgeSparks(ambience);const growth=Math.max(0,t-34);packVisibleFlowers(growth);

 for(let i=0;i<snowN;i++){let s=snowSeed[i];snowPos[i*3]=s[0]+Math.sin(ambience*.3+s[4])*.45;const h=i<86?9:31;snowPos[i*3+1]=((s[1]-ambience*s[3])%h+h)%h;snowPos[i*3+2]=s[2]+Math.sin(ambience*.14+s[4])*.3;}snowG.attributes.position.needsUpdate=true;snowOpacity.value=.76*sm(15,24,t);
 // Keep liquid aurora reflections at every frame. Only a fully frozen surface under
 // sustained load can reuse the preceding reflection and its matching projection.
 const refreshReflection=needsReflection||quality===0||freezeU.value<.95||dragging||frame%2===0;
 reflectCalls=reflectTriangles=0;
 if(refreshReflection){
  reflected.position.copy(camera.position);reflected.position.y=-reflected.position.y;reflected.up.set(0,-1,0);reflected.lookAt(aim.x,-aim.y,aim.z);reflected.updateMatrixWorld();reflMatrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
  ice.visible=false;if(portal)portal.visible=false;mainSkyMoonU.value=0;moon.visible=true;moonhalo.visible=true;snowPixelRatio.value=target.height/Math.max(1,el.clientHeight);snowPointScale.value=target.height/(2*Math.tan(reflected.fov*Math.PI/360));starPixelRatio.value=Math.max(1,target.height/Math.max(1,el.clientHeight));skySparkPixelRatio.value=Math.max(.55,target.height/Math.max(1,el.clientHeight));
  setPalaceReflection(true);setFlowerReflection(true);renderer.setRenderTarget(target);
  try{renderer.render(scene,reflected);reflectCalls=renderer.info.render.calls;reflectTriangles=renderer.info.render.triangles;}
  finally{renderer.setRenderTarget(null);setPalaceReflection(false);setFlowerReflection(false);ice.visible=true;if(portal)portal.visible=exteriorStory>=89.30+villageDelay&&exteriorStory<hallDoor;}
  needsReflection=false;
 }
 ice.visible=true;mainSkyMoonU.value=1;moon.visible=false;moonhalo.visible=false;
 const flakeReveal=sm(39,46,t)*(1.-sm(65,76,t));snowPixelRatio.value=renderer.getPixelRatio();snowPointScale.value=el.clientHeight*renderer.getPixelRatio()/(2*Math.tan(camera.fov*Math.PI/360));starPixelRatio.value=renderer.getPixelRatio();skySparkPixelRatio.value=renderer.getPixelRatio();snowOpacity.value=mix(snowOpacity.value,.88,flakeReveal);
 renderer.render(scene,camera);mainCalls=renderer.info.render.calls;mainTriangles=renderer.info.render.triangles;label();frame++;playbackDiagnostics?.update(now);
 if(!experienceStarted){if(!introReady){introReady=true;window.__frostSceneReady=true;window.dispatchEvent(new Event('frost:ready'));}playbackDiagnostics?.gap(now);return;}
 if(!reduced||!paused||dragging||Math.abs(targetYaw-dragYaw)>.001||Math.abs(targetPitch-dragPitch)>.001)requestFrame();else playbackDiagnostics?.gap(now);
}
// Scene root/castle/village transforms are invariant. Dynamic actors remain auto-updating.
scene.updateMatrixWorld(true);scene.matrixAutoUpdate=false;
for(const root of [citadel,village])root.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;});
scene.updateMatrixWorld(true);
resize();window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(el);
document.addEventListener('visibilitychange',()=>{last=performance.now();playbackDiagnostics?.gap(last);if(document.hidden)cancelFrame();else{needsReflection=true;requestFrame();}});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;playbackDiagnostics?.gap(performance.now());cancelFrame();$('#fallback').hidden=false;$('#status').textContent='Graphics context lost. Restoring the winter scene.';});
renderer.domElement.addEventListener('webglcontextrestored',()=>{try{const pmrem=new T.PMREMGenerator(renderer),prior=scene.environment;scene.environment=pmrem.fromScene(envScene,.18).texture;pmrem.dispose();prior?.dispose();if(hall)hall.scene.environment=scene.environment;contextLost=false;$('#fallback').hidden=true;current=-1;needsReflection=true;last=performance.now();requestFrame();}catch(e){$('#status').textContent='Unable to restore graphics. Reload to try again.';}});
async function warmFirstFrame(){
 if(document.hidden){startupWarming=false;return;}
 const warmTarget=new T.WebGLRenderTarget(24,24,{depthBuffer:true});
 const saved=petalBatches.map(b=>[b.visible,b.count]);const savedMoon=moon.visible,savedHalo=moonhalo.visible,savedSky=mainSkyMoonU.value;
 try{
  cam(bloomCameraTime(t),t);
  const wait=promise=>Promise.race([promise,new Promise(resolve=>setTimeout(resolve,1800))]);
  if(renderer.compileAsync){const normal=renderer.compileAsync(scene,camera);setPalaceReflection(true);setFlowerReflection(true);renderer.setRenderTarget(warmTarget);const mirror=renderer.compileAsync(scene,reflected);renderer.setRenderTarget(null);setPalaceReflection(false);setFlowerReflection(false);await wait(Promise.all([normal,mirror]));}
  for(const b of petalBatches){b.visible=true;b.count=1;}
  moon.visible=false;moonhalo.visible=false;mainSkyMoonU.value=1;
  renderer.setRenderTarget(warmTarget);renderer.render(scene,camera);
 }catch(error){console.warn('Frostbloom optional GPU prewarm:',error);}
 finally{
  renderer.setRenderTarget(null);warmTarget.dispose();setPalaceReflection(false);setFlowerReflection(false);for(let i=0;i<petalBatches.length;i++){petalBatches[i].visible=saved[i][0];petalBatches[i].count=saved[i][1];}moon.visible=savedMoon;moonhalo.visible=savedHalo;mainSkyMoonU.value=savedSky;
  startupWarming=false;last=performance.now();needsReflection=true;requestFrame();
 }
}
warmFirstFrame();
window.__frostbloom={seek(x){if(!experienceStarted)return;t=clamp(x,journeyStart,dur);paused=true;hall?.resetInteraction();if(portal)portal.visible=false;if(gate)gate.update(villageTravelTime(t));villageLife.update(t);hallEntered=false;endAmbient=0;needsReflection=true;playbackDiagnostics?.gap(performance.now());label();requestFrame()},state(){return {t,paused,frame,freeze:freezeU.value,aurora:auroraU.value,heroVisible:hero.g.visible,drawCalls:mainCalls+reflectCalls,triangles:mainTriangles+reflectTriangles,mainDrawCalls:mainCalls,reflectionDrawCalls:reflectCalls,quality,gateVisible:gate.group.visible,hallEntered,experienceStarted,introReady}},};
