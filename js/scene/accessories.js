import * as T from '../../vendor/three.module.js';
import {normalizeAccessories} from '../game/catalog.js?v=13.17';
import {BEAUTY_EVENT_ID} from '../game/contests.js?v=13.17';
import {createRibbonModel,ribbonBandColors} from './contest-ribbon.js';
import {mark2027} from './year-mark.js';

const GOLD='#dab675';
const LEATHER='#855137';
const fits={
 cat:{neck:['Neck2',[0,-.003,.002],[.047,.052,.052],-.65],hat:['Head',[0,.041,.061],[.035,.051,.030],.30]},
 dog:{
  neck:['Neck2',[0,-.013,.009],[.111,.116,.112],-.78],
  hat:['Head',[0,.062,.020],[.081,.094,.071],.055],
  body:['Chest',[0,-.040,-.009],[.119,.184,.146],0]
 },
 rabbit:{
  neck:['Neck2',[0,0,.048],[.155,.162,.13],-.73],
  hat:['Head',[0,.155,.110],[.100,.123,.088],.27],
  head:['Ear_R',[.062,.146,.053],[.130,.130,.130],0,.24]
 },
 pony:{
  neck:['Neck2',[0,.062,-.083],[.159,.184,.17],-.94],
  head:['Head',[0,-.195,.145],[.066,.101,.118],0],
  hat:['Head',[0,.095,-.011],[.113,.113,.113],0],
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
function bowTie(group,bandColor='#344861',cloth='#476887',fold='#304d6b',center=GOLD){
 band(group,bandColor,1,1,.20);
 for(const side of [-1,1]){
  const wing=sphere(group,cloth,side*.31,-1.03,.22,.38,.20,.14);
  wing.rotation.z=side*.28;
  sphere(group,fold,side*.19,-1.05,.32,.16,.080,.035).rotation.z=side*.28;
 }
 sphere(group,center,0,-1.07,.35,.12,.17,.105);
}
function auroraPendant(group){
 band(group,'#215b60',1,1,.20);
 for(const depth of [-.09,.09])band(group,'#83c8ba',1.012,1.012,.025,0,0,depth);
 metalRing(group,0,-1.05,.23,.105,.023);
 const gem=new T.OctahedronGeometry(.245);
 const setting=mesh(group,gem,GOLD,0,-1.33,.27,true);
 setting.scale.set(.88,1.16,.33);
 const crystal=mesh(group,gem.clone(),'#acf0d9',0,-1.33,.33,true);
 crystal.scale.set(.71,.95,.27);
}
const seasonalBands={
 'season-bell':['#a93846','#edca79'],
 'season-egg-charm':['#8c6ba6','#e7c7eb'],
 'season-pumpkin-charm':['#56355f','#ba83b6']
};
function seasonalCharm(id){
 const charm=new T.Group();charm.name='seasonal-charm';
 metalRing(charm,0,.03,.01,.085,.020);
 if(id==='season-bell'){
  const profile=[[0,-.37],[.19,-.37],[.21,-.33],[.14,-.27],[.11,-.13],[.066,-.067],[0,-.047]];
  mesh(charm,new T.LatheGeometry(profile.map(([radius,height])=>new T.Vector2(radius,height)),28),GOLD,0,0,.052,true);
  sphere(charm,'#9b682d',0,-.385,.053,.051,.056,.045);
  const rim=mesh(charm,new T.TorusGeometry(.181,.025,8,28),'#f4d18b',0,-.35,.052,true);
  rim.rotation.x=Math.PI/2;
 }else if(id==='season-egg-charm'){
  sphere(charm,'#b4e1d1',0,-.233,.061,.142,.197,.09);
  for(const [x,y,tint] of [[-.056,-.18,'#f3d9b1'],[.057,-.22,'#daa7d0'],[-.043,-.27,'#f3d9b1'],[.029,-.32,'#d7b6dc']]){
   sphere(charm,tint,x,y,.145,.028,.027,.014);
  }
 }else{
  for(const off of [-.08,0,.08]){
   sphere(charm,off?'#e98e36':'#f3a448',off,-.25,.056,.094,.112,.075);
  }
  box(charm,'#6d8951',.046,.075,.05,0,-.129,.068).rotation.z=-.20;
  for(const x of [-.047,.047])mesh(charm,new T.CircleGeometry(.022,3),'#542d21',x,-.232,.13);
  strap(charm,[[-.055,-.267,.128],[0,-.296,.132],[.055,-.267,.128]],.012,'#542d21');
 }
 return charm;
}
function seasonalNeckwear(group,id){
 const [fabric,edge]=seasonalBands[id];
 band(group,fabric,1,1,.20);
 for(const depth of [-.09,.09])band(group,edge,1.012,1.012,.025,0,0,depth);
 const charm=seasonalCharm(id);charm.position.set(0,-1.10,.23);group.add(charm);
}
function midnightHat(group){
 const navy='#292f52',gold='#eac265';
 mesh(group,new T.CylinderGeometry(1,1,.12,36),navy,0,.06,0);
 mesh(group,new T.CylinderGeometry(.69,.61,.90,36),navy,0,.56,0);
 mesh(group,new T.CylinderGeometry(.637,.62,.18,36),gold,0,.23,0,true);
 mark2027(group,'#ffdf95',.57,.668,.17);
}
function carrotRibbon(group){
 band(group,'#547866',1,1,.20);
 for(const depth of [-.09,.09])band(group,'#acd1a7',1.012,1.012,.025,0,0,depth);
 metalRing(group,0,-1.03,.22,.077,.022);
 const root=new T.Group();
 root.position.set(.03,-1.26,.27);
 root.rotation.z=.19;
 group.add(root);
 const outline=[[0,-.24],[.055,-.20],[.11,-.08],[.15,.095],[.119,.155],[.065,.169],[0,.171]];
 mesh(root,new T.LatheGeometry(outline.map(([x,y])=>new T.Vector2(x,y)),28),'#e89151',0,0,0);
 for(const [x,y,z,angle] of [[-.075,.21,.005,.55],[.002,.25,.015,0],[.072,.22,.005,-.59]]){
  sphere(root,'#729b60',x,y,z,.038,.105,.032).rotation.z=angle;
 }
 for(const [x,y,z] of [[-.074,.056,.12],[.054,-.02,.105],[-.038,-.092,.087]]){
  sphere(root,'#bb6941',x,y,z,.050,.009,.009).rotation.z=.21;
 }
}
function flowerClip(group){
 const clip=sphere(group,'#c69c61',0,0,-.10,.14,.56,.11);
 clip.rotation.z=.48;
 for(let i=0;i<5;i++){
  const angle=i*Math.PI*2/5;
  const petal=sphere(group,i%2?'#b477a9':'#c794c4',Math.sin(angle)*.245,Math.cos(angle)*.245,.02,.157,.257,.105);
  petal.rotation.z=-angle;
  sphere(group,'#ddb1d1',Math.sin(angle)*.24,Math.cos(angle)*.24,.105,.068,.087,.025).rotation.z=-angle;
 }
 sphere(group,'#ebc57a',0,0,.116,.146,.146,.072);
 for(let i=0;i<5;i++){
  const angle=i*Math.PI*2/5;
  sphere(group,'#f9da99',Math.sin(angle)*.071,Math.cos(angle)*.071,.177,.024,.024,.014);
 }
}
function moonCollar(group){
 band(group,'#3b3d64',1,1,.21);
 for(const depth of [-.095,.095])band(group,'#797aa6',1.012,1.012,.025,0,0,depth);
 metalRing(group,0,-1.04,.21,.10,.024);
 const moon=new T.Shape();
 moon.moveTo(.10,.22);moon.bezierCurveTo(-.22,.31,-.37,-.08,-.13,-.24);
 moon.bezierCurveTo(.04,-.35,.20,-.26,.24,-.13);
 moon.bezierCurveTo(-.03,-.23,-.19,.07,.10,.22);moon.closePath();
 const extrudeOptions=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({
  depth:.028,
  bevelEnabled:false
 });
 const pendant=mesh(group,new T.ExtrudeGeometry(moon,extrudeOptions),GOLD,0,-1.31,.24,true);
 pendant.rotation.z=-.20;
 sphere(group,'#faf0ce',.10,-1.42,.275,.04,.04,.025);
}
function pearlCollar(group){
 band(group,'#8e779f',1,1,.16);
 for(let i=0;i<18;i++){
  const angle=i*Math.PI/9;
  sphere(group,i%3?'#f8eae0':'#ded4ee',Math.cos(angle)*1.01,Math.sin(angle)*1.01,.060,.094,.094,.094);
 }
 const clasp=metalRing(group,0,-1.06,.17,.112,.026);
 clasp.rotation.x=.15;
}
function ponyRosette(group){
 band(group,'#92627c',1,1,.24);
 for(const side of [-1,1]){
  const tail=new T.Shape();
  tail.moveTo(-.12,0);tail.lineTo(.12,0);tail.lineTo(.12,-.56);tail.lineTo(0,-.46);tail.lineTo(-.12,-.56);tail.closePath();
  mesh(group,new T.ShapeGeometry(tail),side>0?'#ab5877':'#bd6d88',side*.12,-1.15,.22).rotation.z=side*.20;
 }
 for(let i=0;i<12;i++){
  const angle=i*Math.PI/6;
  sphere(group,i%2?'#e7a9ac':'#c97992',Math.cos(angle)*.25,-1.15+Math.sin(angle)*.25,.25,.13,.13,.04);
 }
 sphere(group,'#f8e5c9',0,-1.15,.30,.23,.23,.09);
 sphere(group,GOLD,0,-1.15,.38,.092,.092,.039);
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
function halter(group,leather='#4e775c',seam='#3b634a'){
 const nose=new T.Group();nose.position.set(0,-.55,.73);nose.rotation.x=.48;group.add(nose);
 band(nose,leather,.96,.79,.19);
 for(const side of [-1,1]){
  strap(group,[[side*.86,1.18,-.71],[side*1.18,.68,-.47],[side*1.22,.13,-.04],[side*.96,-.24,.42],[side*.90,-.55,.73]],.092,leather);
  strap(group,[[side*1.08,.38,-.55],[side*.94,-.14,-.37],[side*.41,-.49,-.29],[0,-.53,-.25]],.077,seam);
  const ring=metalRing(group,side*1.23,.12,-.05,.15);ring.rotation.y=Math.PI/2;
  const buckle=box(group,GOLD,.06,.25,.19,side*1.13,.60,-.48);buckle.rotation.x=-.43;
 }
 strap(group,[[-.87,1.15,-.71],[-.64,1.49,-.68],[0,1.56,-.63],[.64,1.49,-.68],[.87,1.15,-.71]],.096,seam);
}
function padSurface(angle,z){
 return [Math.sin(angle)*1.04,.48*Math.cos(angle)-.055*z*z,z];
}
function saddlePad(group,fabric='#895676',trim='#e0ad91',stitch='#aa7696'){
 const segments=30,steps=14,vertices=[],indices=[];
 for(let row=0;row<=steps;row++)for(let col=0;col<=segments;col++){
  const z=row/steps*2-1,angle=col/segments*3.84-1.92;
  vertices.push(...padSurface(angle,z));
  if(row<steps&&col<segments){const i=row*(segments+1)+col;indices.push(i,i+1,i+segments+1,i+1,i+segments+2,i+segments+1);}
 }
 const cloth=new T.BufferGeometry();
 cloth.setAttribute('position',new T.Float32BufferAttribute(vertices,3));cloth.setIndex(indices);cloth.computeVertexNormals();
 mesh(group,cloth,fabric);
 for(const edge of [-1,1]){
  strap(group,Array.from({length:13},(_,i)=>padSurface(i/12*3.84-1.92,edge)),.034,trim);
  strap(group,Array.from({length:9},(_,i)=>padSurface(edge*1.92,i/4-1)),.034,trim);
 }
 for(const z of [-.65,-.22,.22,.65])strap(group,Array.from({length:9},(_,i)=>{
  const pt=padSurface(i/8*3.58-1.79,z);pt[0]*=1.011;pt[1]+=.011;return pt;
 }),.012,stitch);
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
const models={collar,bandana,medallion,harness,halter,'saddle-pad':saddlePad,saddle,'aurora-pendant':auroraPendant,'season-midnight-hat':midnightHat,
 'bow-tie':bowTie,'pearl-collar':pearlCollar,'pony-rosette':ponyRosette,'moon-collar':moonCollar,
 'rose-bow':group=>bowTie(group,'#97617c','#db9cae','#b5718e','#fff1e0'),
 'ivory-halter':group=>halter(group,'#ead3b0','#aa7952'),
 'emerald-pad':group=>saddlePad(group,'#2d6d5f','#edc580','#78a78b'),
 'rabbit-carrot-ribbon':carrotRibbon,'rabbit-flower-clip':flowerClip};

export function createAccessoryModel(id){
 const group=new T.Group();group.name='accessory-'+id;
 if(Object.hasOwn(seasonalBands,id))seasonalNeckwear(group,id);
 else models[id]?.(group);
 return group;
}

function disposeAccessory(group){
 group.removeFromParent();group.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
}

const awardFit={
 cat:{center:[-.051,-.020,.012],scale:.20,yaw:-1.08,bandDepth:.25},
 dog:{center:[-.111,-.032,.024],scale:.39,yaw:-1.08,bandDepth:.27},
 pony:{center:[-.152,-.012,-.023],scale:.56,yaw:-1.11,bandDepth:.29},
 rabbit:{center:[-.153,-.046,.080],scale:.53,yaw:-1.08,bandDepth:.26}
};

function mountNeckOrnament(rig,ornament,metal,edge,name,bandName='contest-neck-band'){
 const [bone,position,size,tilt]=fits[rig.species].neck;
 const {center,scale,yaw=0,bandDepth=.37}=awardFit[rig.species];
 const anchor=rig.model.getObjectByName(bone);
 const award=new T.Group();
 award.name=name;
 const loop=new T.Group();
 loop.position.fromArray(position);loop.rotation.x=tilt;loop.scale.fromArray(size);
 band(loop,metal,1.05,1.05,bandDepth).name=bandName;
 const borderOffset=bandDepth/2-.012;
 for(const depth of [-borderOffset,borderOffset])band(loop,edge,1.059,1.059,.028,0,0,depth);
 award.add(loop);
 ornament.position.fromArray(center);ornament.rotation.y=yaw;ornament.scale.setScalar(scale);award.add(ornament);
 anchor.add(award);
 return award;
}

function refreshNeckwear(rig){
 if(rig.wornRibbon)rig.wornRibbon.visible=!rig.ceremonyRibbon&&!rig.hideWornRibbon;
 const neckAccessory=rig.accessories?.get('neck');
 if(neckAccessory)neckAccessory.visible=!rig.ceremonyRibbon&&!rig.wornRibbon?.visible;
}

export function setContestRibbonHidden(rig,hidden){
 rig.hideWornRibbon=hidden;
 refreshNeckwear(rig);
}

export function attachContestRibbon(rig,ribbon,metal,edge){
 const award=mountNeckOrnament(rig,ribbon,metal,edge,'contest-neck-award');
 rig.ceremonyRibbon=award;refreshNeckwear(rig);
 return ()=>{
  disposeAccessory(award);
  rig.ceremonyRibbon=null;refreshNeckwear(rig);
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
  const [bone,position,scale,tilt,yaw=0]=fits[rig.species][slot];
  if(!worn.has(slot)){
   const anchor=rig.model.getObjectByName(bone);
   if(!anchor)continue;
   let group;
   if((rig.species==='pony'||rig.species==='rabbit')&&Object.hasOwn(seasonalBands,id)){
    const attachment=new T.Group(),charm=seasonalCharm(id);
    charm.scale.setScalar(.43);attachment.add(charm);
    const [fabric,edge]=seasonalBands[id];
    group=mountNeckOrnament(rig,attachment,fabric,edge,'accessory-'+id,'seasonal-neck-band');
   }else{
    group=createAccessoryModel(id);
    group.position.fromArray(position);group.scale.fromArray(scale);group.rotation.set(tilt,yaw,0);
    anchor.add(group);
   }
   group.userData.accessory=id;
   worn.set(slot,group);
  }
  if(slot==='saddle')worn.get(slot).position.y=position[1]+(gear.pad ? .026 : 0);
 }
 const selection=pet.profile?.wornRibbon;
 const ribbonKey=selection?selection.eventId+':'+selection.place:null;
 if((rig.wornRibbon?.userData.key??null)!==ribbonKey){
  if(rig.wornRibbon)disposeAccessory(rig.wornRibbon);
  rig.wornRibbon=null;
  if(selection){
   const beauty=selection.eventId===BEAUTY_EVENT_ID;
   const {metal,edge}=ribbonBandColors(selection.place,beauty);
   const ribbon=createRibbonModel(selection.place,beauty);
   rig.wornRibbon=mountNeckOrnament(rig,ribbon,metal,edge,'worn-contest-ribbon');
   rig.wornRibbon.userData.key=ribbonKey;
  }
 }
 refreshNeckwear(rig);
}
