import * as T from '../../vendor/three.module.js';
import {normalizeAccessories} from '../game/catalog.js?v=13.17';

const GOLD='#dab675';
const LEATHER='#855137';
const fits={
 cat:{neck:['Neck2',[0,-.003,.002],[.047,.052,.052],-.65]},
 dog:{
  neck:['Neck2',[0,-.013,.009],[.111,.116,.112],-.78],
  body:['Chest',[0,-.040,-.009],[.119,.184,.146],0]
 },
 pony:{
  neck:['Neck2',[0,.062,-.083],[.159,.184,.17],-.94],
  head:['Head',[0,-.195,.145],[.066,.101,.118],0],
  pad:['Spine',[0,.090,-.093],[.277,.245,.238],0],
  saddle:['Spine',[0,.146,-.082],[.249,.207,.214],0]
 }
};

function mesh(group,geometry,color,x=0,y=0,z=0,metal=false){
 const material=new T.MeshStandardMaterial({color,roughness:metal?.36:.82,metalness:metal?.53:0,side:T.DoubleSide});
 const object=new T.Mesh(geometry,material);
 object.position.set(x,y,z);object.castShadow=true;object.receiveShadow=true;group.add(object);return object;
}
const box=(group,color,w,h,d,x,y,z)=>mesh(group,new T.BoxGeometry(w,h,d),color,x,y,z);
const sphere=(group,color,x,y,z,sx,sy,sz)=>{const part=mesh(group,new T.SphereGeometry(1,24,16),color,x,y,z);part.scale.set(sx,sy,sz);return part;};
function strap(group,points,radius,color,metal=false){
 const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
 return mesh(group,new T.TubeGeometry(path,Math.max(8,points.length*4),radius,8,false),color,0,0,0,metal);
}
function band(group,color,rx,ry,depth,x=0,y=0,z=0){
 const geometry=new T.CylinderGeometry(1,1,depth,40,1,true).rotateX(Math.PI/2);
 const ring=mesh(group,geometry,color,x,y,z);ring.scale.set(rx,ry,1);return ring;
}
function metalRing(group,x,y,z,radius,thickness=.035){
 return mesh(group,new T.TorusGeometry(radius,thickness,8,24),GOLD,x,y,z,true);
}

function collar(group){
 band(group,'#b85c50',1,1,.29);
 for(const z of [-.135,.135])band(group,'#e18d73',1.012,1.012,.03,0,0,z);
 const buckle=box(group,GOLD,.23,.22,.07,.80,-.59,.18);buckle.rotation.z=.92;
 box(group,'#8e483d',.13,.14,.08,.80,-.59,.224).rotation.z=.92;
 const fitting=metalRing(group,0,-1.04,.135,.11,.031);
 fitting.rotation.x=.18;
}
function bandana(group){
 band(group,'#618b72',1,1,.21);
 const rows=12,columns=16,data=[],indices=[];
 for(let row=0;row<=rows;row++){
  const t=row/rows;
  for(let col=0;col<=columns;col++){
   const x=(col/columns*2-1)*Math.max(.03,(1-t)*.88),edge=Math.abs(x);
   data.push(x,-.64-t*.94+edge*.23,.16+.52*Math.sin(t*1.7)+.062*Math.cos(x*7)*(1-t));
   if(row<rows&&col<columns){const i=row*(columns+1)+col;indices.push(i,i+columns+1,i+1,i+1,i+columns+1,i+columns+2);}
  }
 }
 const cloth=new T.BufferGeometry();
 cloth.setAttribute('position',new T.Float32BufferAttribute(data,3));cloth.setIndex(indices);cloth.computeVertexNormals();
 mesh(group,cloth,'#78a18a');
 strap(group,[[-.78,-.47,.22],[-.44,-.93,.55],[0,-1.50,.72],[.44,-.93,.55],[.78,-.47,.22]],.019,'#c7d8b8');
 sphere(group,'#8bb49b',.84,.55,-.03,.22,.15,.13);
 sphere(group,'#78a18a',.98,.65,-.13,.12,.19,.09);
}
function medallion(group){
 band(group,'#79678f',1,1,.17);
 metalRing(group,0,-1.04,.22,.115);
 const disk=new T.CylinderGeometry(.235,.235,.056,32).rotateX(Math.PI/2);
 mesh(group,disk,GOLD,0,-1.26,.27,true);
 metalRing(group,0,-1.26,.303,.205,.019);
 const star=new T.Shape();
 for(let i=0;i<10;i++){
  const a=Math.PI/2+i*Math.PI/5,r=i%2?.064:.145,x=Math.cos(a)*r,y=Math.sin(a)*r;
  if(i)star.lineTo(x,y);else star.moveTo(x,y);
 }
 star.closePath();
 mesh(group,new T.ShapeGeometry(star),'#fff0bd',0,-1.26,.304);
}
function harness(group){
 band(group,'#395f85',1.03,.97,.24,0,.03,-.57);
 band(group,'#5481a4',1.14,1.06,.27,0,.04,.55);
 for(const side of [-1,1]){
  strap(group,[[side*.8,.61,-.58],[side*1.02,.36,-.04],[side*.98,.62,.56]],.087,'#5481a4');
  strap(group,[[side*.95,-.47,-.59],[side*.89,-.47,.02],[side*.94,-.49,.56]],.064,'#395f85');
  const clip=box(group,GOLD,.09,.16,.17,side*1.08,.38,.03);clip.rotation.z=side*.19;
 }
 box(group,'#77a4bb',.47,.12,.82,0,1.0,0);
 const loop=metalRing(group,0,1.14,-.27,.14);loop.rotation.x=-.5;
}
function halter(group){
 const nose=new T.Group();nose.position.set(0,-.55,.73);nose.rotation.x=.48;group.add(nose);
 band(nose,'#4e775c',.96,.79,.19);
 for(const side of [-1,1]){
  strap(group,[[side*.86,1.18,-.71],[side*1.18,.68,-.47],[side*1.22,.13,-.04],[side*.96,-.24,.42],[side*.90,-.55,.73]],.092,'#4e775c');
  strap(group,[[side*1.08,.38,-.55],[side*.94,-.14,-.37],[side*.41,-.49,-.29],[0,-.53,-.25]],.077,'#3b634a');
  const ring=metalRing(group,side*1.23,.12,-.05,.15);ring.rotation.y=Math.PI/2;
  const buckle=box(group,GOLD,.06,.25,.19,side*1.13,.60,-.48);buckle.rotation.x=-.43;
 }
 strap(group,[[-.87,1.15,-.71],[-.64,1.49,-.68],[0,1.56,-.63],[.64,1.49,-.68],[.87,1.15,-.71]],.096,'#3b634a');
}
function padSurface(angle,z){
 return [Math.sin(angle)*1.04,.48*Math.cos(angle)-.055*z*z,z];
}
function saddlePad(group){
 const segments=30,steps=14,vertices=[],indices=[];
 for(let row=0;row<=steps;row++)for(let col=0;col<=segments;col++){
  const z=row/steps*2-1,angle=col/segments*3.84-1.92;
  vertices.push(...padSurface(angle,z));
  if(row<steps&&col<segments){const i=row*(segments+1)+col;indices.push(i,i+1,i+segments+1,i+1,i+segments+2,i+segments+1);}
 }
 const cloth=new T.BufferGeometry();
 cloth.setAttribute('position',new T.Float32BufferAttribute(vertices,3));cloth.setIndex(indices);cloth.computeVertexNormals();
 mesh(group,cloth,'#895676');
 for(const edge of [-1,1]){
  strap(group,Array.from({length:13},(_,i)=>padSurface(i/12*3.84-1.92,edge)),.034,'#e0ad91');
  strap(group,Array.from({length:9},(_,i)=>padSurface(edge*1.92,i/4-1)),.034,'#e0ad91');
 }
 for(const z of [-.65,-.22,.22,.65])strap(group,Array.from({length:9},(_,i)=>{
  const pt=padSurface(i/8*3.58-1.79,z);pt[0]*=1.011;pt[1]+=.011;return pt;
 }),.012,'#aa7696');
}
function saddle(group){
 sphere(group,'#a46b46',0,.35,-.06,.74,.205,.90);
 sphere(group,LEATHER,0,.46,.51,.49,.185,.30);
 sphere(group,'#95603e',0,.44,-.61,.62,.185,.27);
 for(const side of [-1,1]){
  const leather=sphere(group,LEATHER,side*.83,-.02,-.05,.17,.55,.61);leather.rotation.z=side*.22;
  strap(group,[[side*.64,.37,.11],[side*.86,.02,.08],[side*1.03,-.39,.06],[side*1.08,-.63,.025]],.063,'#ad7550');
  const stirrup=metalRing(group,side*1.10,-.68,.04,.186,.035);
  stirrup.rotation.y=Math.PI/2;stirrup.scale.y=1.14;
 }
}
const models={collar,bandana,medallion,harness,halter,'saddle-pad':saddlePad,saddle};

export function createAccessoryModel(id){
 const group=new T.Group();group.name='accessory-'+id;
 models[id]?.(group);
 return group;
}

function disposeAccessory(group){
 group.removeFromParent();group.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
}

const awardFit={
 cat:{center:[0,-.047,.062],scale:.24},
 dog:{center:[0,-.103,.122],scale:.45},
 pony:{center:[0,-.13,.185],scale:.68}
};

export function attachContestRibbon(rig,ribbon,metal,edge){
 const [bone,position,size,tilt]=fits[rig.species].neck;
 const {center,scale}=awardFit[rig.species];
 const anchor=rig.model.getObjectByName(bone);
 const award=new T.Group();
 award.name='contest-neck-award';
 const loop=new T.Group();
 loop.position.fromArray(position);loop.rotation.x=tilt;loop.scale.fromArray(size);
 band(loop,metal,1.05,1.05,.37).name='contest-neck-band';
 for(const depth of [-.173,.173])band(loop,edge,1.059,1.059,.028,0,0,depth);
 award.add(loop);
 ribbon.position.fromArray(center);ribbon.scale.setScalar(scale);award.add(ribbon);
 const neckAccessory=rig.accessories?.get('neck');
 const wasVisible=neckAccessory?.visible;
 if(neckAccessory)neckAccessory.visible=false;
 anchor.add(award);
 return ()=>{
  disposeAccessory(award);
  if(neckAccessory)neckAccessory.visible=wasVisible;
 };
}

export function syncAccessories(rig,pet){
 if(!rig.model)return;
 const gear=normalizeAccessories(rig.species,pet.profile?.accessories);
 const worn=rig.accessories??=new Map();
 for(const [slot,group] of worn){
  if(group.userData.accessory!==gear[slot]){disposeAccessory(group);worn.delete(slot);}
 }
 for(const [slot,id] of Object.entries(gear)){
  const [bone,position,scale,tilt]=fits[rig.species][slot];
  if(!worn.has(slot)){
   const anchor=rig.model.getObjectByName(bone);
   if(!anchor)continue;
   const group=createAccessoryModel(id);group.userData.accessory=id;
   group.position.fromArray(position);group.scale.fromArray(scale);group.rotation.x=tilt;
   anchor.add(group);worn.set(slot,group);
  }
  if(slot==='saddle')worn.get(slot).position.y=position[1]+(gear.pad ? .026 : 0);
 }
}
