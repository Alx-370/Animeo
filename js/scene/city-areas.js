import * as T from '../../vendor/three.module.js';
import {createToyBall} from './room.js?v=13.17';
import {seasonalEventAt} from '../game/seasonal-events.js?rev=rail-quetes';
import {createCityFestivities} from './salon-rewards.js?rev=geometries-fetes';
import {createNewYearFireworks} from './new-year-fireworks.js?rev=activites-place';

const NAMES={park:'Parc',square:'Place du village',beach:'Plage'};
export const cityAreaName=id=>NAMES[id]??'';

export function createCityArea(scene,id,equipped=[]){
 const group=new T.Group();group.name=id;
 const furniture=[],visits={},motions=[];
 const bounds={minX:-5.5,maxX:id==='beach'?3.45:5.5,minZ:-3.75,maxZ:3.85};
 const materials=new Map();
 function put(geometry,color,x,y,z,parent=group){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.83}));
  const mesh=new T.Mesh(geometry,materials.get(color));
  mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 const box=(w,h,d,color,x,y,z,target)=>put(new T.BoxGeometry(w,h,d),color,x,y,z,target);
 const disk=(r,h,color,x,y,z,target)=>put(new T.CylinderGeometry(r,r,h,36),color,x,y,z,target);
 function oval(rx,ry,rz,color,x,y,z){
  const mesh=put(new T.SphereGeometry(1,12,8),color,x,y,z);mesh.scale.set(rx,ry,rz);return mesh;
 }
 function circle(key,x,z,r){furniture.push({id:key,x,z,r});}
 function tree(x,z,color){
  put(new T.CylinderGeometry(.098,.16,1.52,10),'#9a704a',x,.76,z);
  oval(.72,.76,.64,color,x,1.76,z);
  oval(.49,.53,.48,color,x-.34,1.61,z+.13);
  oval(.47,.52,.46,'#86a967',x+.37,1.83,z-.09);
  circle('tree-'+x+':'+z,x,z,.23);
 }
 function landmark(key,x,z,r,descriptionZ,build){
  const prop=new T.Group();prop.name=key;prop.position.set(x,0,z);group.add(prop);
  build(prop);circle(key,x,z,r);
  visits[key]={object:prop,point:new T.Vector3(x,.015,z+descriptionZ),face:prop.position};
 }
 function bench(x,z){
  for(const off of [-.54,.54])box(.095,.38,.35,'#655047',x+off,.19,z);
  box(1.38,.085,.43,'#bd8b5a',x,.39,z);
  for(const y of [.65,.82])box(1.36,.11,.08,'#bd8b5a',x,y,z-.19);
  for(const off of [-.61,.61])box(.065,.065,.42,'#665a51',x+off,.59,z-.03);
  furniture.push({id:'bench-'+x,shape:'rect',minX:x-.7,maxX:x+.7,minZ:z-.26,maxZ:z+.26});
 }
 function flowers(x,z,color){
  for(const [dx,dz,dy] of [[-.19,.06,.12],[.04,-.11,.20],[.23,.09,.16]]){
   box(.028,dy,.028,'#688453',x+dx,dy*.5,z+dz);
   oval(.076,.049,.069,color,x+dx,dy,z+dz);
  }
 }
 function waterRing(parent,x,y,z,radius,phase){
  const ring=put(new T.RingGeometry(radius*.83,radius,30),'#d0ebe1',x,y,z,parent);
  ring.rotation.x=-Math.PI/2;ring.castShadow=false;
  motions.push(time=>{ring.scale.setScalar(.68+.28*(1+Math.sin(time*1.7+phase)));});
 }
 const floorColor={park:'#a3b87a',square:'#d8c6a9',beach:'#e9cb9a'}[id];
 const floor=box(25,.14,20,floorColor,0,-.077,0);floor.castShadow=false;

 if(id==='park'){
  box(13,.008,1.05,'#dbca9f',0,-.002,1.46).castShadow=false;
  box(1.28,.009,8.5,'#dbca9f',-2.95,-.001,-.15).castShadow=false;
  landmark('city-pond',.75,-1.55,1.33,2.14,prop=>{
   disk(1.32,.08,'#bebba2',0,.04,0,prop);
   disk(1.23,.035,'#76bbab',0,.092,0,prop);
   for(const [x,z] of [[-.61,.5],[.76,-.22],[.55,.58]])disk(.12,.017,'#689c65',x,.12,z,prop);
   waterRing(prop,-.34,.116,-.18,.18,0);waterRing(prop,.52,.116,.22,.23,2);
   for(let i=0;i<13;i++){
    const angle=i*Math.PI*2/13;
    const pebble=put(new T.DodecahedronGeometry(.15,0),i%2?'#bdbda2':'#9da58e',Math.cos(angle)*1.34,.07,Math.sin(angle)*1.34,prop);
    pebble.scale.y=.61;pebble.rotation.y=angle;
   }
  });
  bench(-3.55,-.82);bench(3.35,-1.38);
  for(const [x,z,color] of [[-5,-2.8,'#73965c'],[-3.9,-3.65,'#82a162'],[3.8,-3.45,'#739461'],[5,-2.25,'#7e9f59'],[-5.25,2.05,'#86a063']])tree(x,z,color);
  for(let i=0;i<12;i++){
   const x=-5+(i%6)*1.9,z=i<6?-3.24:2.55;
   oval(.42,.27,.25,i%2?'#77965d':'#638552',x,.19,z);
   flowers(x,z+.24,['#ecc69c','#e4c368','#cf91a2'][i%3]);
   circle('shrub-'+i,x,z,.33);
  }
 }else if(id==='square'){
  for(let x=-7;x<=7;x++)for(let z=-4;z<=5;z++){
   const color=(x+z)%3===0?'#ead9be':(x+z)%2===0?'#dccaac':'#dfcdb4';
   box(.96,.009,.72,color,x+(z%2)*.24,-.003,z*.75).castShadow=false;
  }
  for(const [x,color,roof] of [[-4.1,'#eed7ad','#ad725e'],[-1.4,'#ecdcb8','#84938a'],[1.45,'#f3d9ae','#b97463'],[4.2,'#e4ccab','#856e66']]){
   box(2.27,1.96,1.4,color,x,.98,-4.43);
   const cap=put(new T.CylinderGeometry(0,1.62,.92,4),roof,x,2.42,-4.43);cap.rotation.y=Math.PI/4;
   box(.49,.88,.05,'#775949',x,.45,-3.704);
   for(const offset of [-.68,.68]){
    box(.49,.57,.058,'#8ba69a',x+offset,1.37,-3.7);
    box(.52,.073,.12,'#b58662',x+offset,1.08,-3.66);
   }
   box(.60,.065,.25,roof,x,1.09,-3.59);
   box(.16,.42,.18,'#a17861',x+.59,2.36,-4.54);
   flowers(x+.75,-3.45,'#d493a1');
  }
  landmark('city-fountain',0,-.83,1.08,1.9,prop=>{
   disk(1.08,.23,'#b5a797',0,.115,0,prop);
   disk(.91,.028,'#8ebdb7',0,.248,0,prop);
   put(new T.CylinderGeometry(.15,.23,.70,20),'#c9ba9e',0,.54,0,prop);
   disk(.41,.084,'#c9ba9e',0,.9,0,prop);
   disk(.34,.023,'#9cc8bf',0,.953,0,prop);
   waterRing(prop,0,.273,0,.74,1);
   for(let i=0;i<11;i++){
    const droplet=put(new T.SphereGeometry(.021,7,5),'#d0ece2',0,1,0,prop);
    droplet.castShadow=false;
    motions.push(time=>{
     const t=(time*.85+i/11)%1,angle=i*2.399;
     droplet.position.set(Math.cos(angle)*t*.59,.97+.86*t-1.55*t*t,Math.sin(angle)*t*.59);
    });
   }
  });
  bench(-3.85,-1.5);bench(3.9,-1.5);
  tree(-5.65,-2.8,'#7e9a62');tree(5.65,-2.8,'#809b65');
 }else{
  box(9,.018,20,'#5caeae',8.4,-.003,0).castShadow=false;
  for(const [x,w,color] of [[3.93,.48,'#f6ead0'],[4.18,.34,'#c7e4d7'],[4.6,.64,'#94cbc5']]){
   box(w,.01,14,color,x,.01,0).castShadow=false;
  }
  for(let i=0;i<14;i++){
   const x=4.02+(i%3)*.65,z=-5.4+i*.85;
   const foam=box(.026,.01,.76+(i%3)*.21,i%3?'#a7d6cf':'#f1ecda',x,.022,z);
   foam.castShadow=false;
   motions.push(time=>{foam.position.x=x+Math.sin(time*1.55+i*.44)*.17;foam.scale.z=.82+.17*Math.cos(time*1.2+i);});
  }
  for(const [x,z,color] of [[-3.85,-1.67,'#ba745f'],[1.32,-2.44,'#648d9e']]){
   put(new T.CylinderGeometry(.024,.024,1.62,10),'#9e7a5a',x,.81,z);
   const canopy=put(new T.ConeGeometry(.79,.34,10),color,x,1.61,z);
   canopy.rotation.y=.22;
   disk(.80,.036,'#fff0d6',x,1.446,z);
   box(.63,.027,.88,color,x+.81,.02,z+.17);
   circle('parasol-'+x,x,z,.14);
  }
  landmark('city-shells',2.45,.42,.27,.87,prop=>{
   for(const [x,z,color] of [[0,0,'#e2ab83'],[.16,.09,'#f4dfc3'],[-.13,.14,'#db997d']]){
    const shell=put(new T.SphereGeometry(.09,10,6),color,x,.032,z,prop);
    shell.scale.set(1,.38,.72);
   }
  });
  for(let i=0;i<5;i++)oval(.34,.17,.27,'#b9a58c',-4.85+i*.45,.09,-3.48+Math.sin(i)*.24);
  for(let i=0;i<6;i++)flowers(-4.3+i*.72,-3.12,'#c7aa72');
  const shallow=box(.78,.005,3.8,'#92c6bd',4.24,.014,1.47);
  shallow.name='city-water';shallow.castShadow=false;
  visits['city-water']={
   object:shallow,point:new T.Vector3(3.12,.015,2.55),
   steps:[new T.Vector3(3.73,.008,2.55),new T.Vector3(4.44,-.049,2.55),new T.Vector3(4.44,-.049,1.26)]
  };
 }

 const ball=createToyBall(equipped);ball.position.set(-1.32,.12,1.72);group.add(ball);
 const target=new T.Mesh(new T.RingGeometry(.16,.19,32),new T.MeshBasicMaterial({color:'#48785d',side:T.DoubleSide}));
 target.rotation.x=-Math.PI/2;target.visible=false;group.add(target);
 const splashes=id==='beach'?Array.from({length:3},()=>put(new T.RingGeometry(.105,.13,24),'#e2efe5',0,0,0)):[];
 for(const splash of splashes){splash.rotation.x=-Math.PI/2;splash.visible=false;splash.castShadow=false;}
 const fireworks=id==='square'?createNewYearFireworks():null;
 if(fireworks)group.add(fireworks.group);
 scene.add(group);
 let time=0;
 let displayedSeason=null,festivities=null;
 function refreshSeason(now=Date.now()){
  const active=seasonalEventAt(now)?.id??null;
  if(active===displayedSeason)return;
  if(festivities){
   festivities.group.removeFromParent();
   festivities.group.traverse(object=>{
    object.geometry?.dispose();object.material?.dispose();
   });
   for(const obstacle of festivities.obstacles)furniture.splice(furniture.indexOf(obstacle),1);
  }
  displayedSeason=active;
  festivities=active?createCityFestivities(id,active):null;
  if(!festivities)return;
  group.add(festivities.group);furniture.push(...festivities.obstacles);
 }
 refreshSeason();
 return {group,outdoor:true,width:bounds.maxX-bounds.minX,centerX:(bounds.minX+bounds.maxX)/2,furniture,visits,roofs:[],ball,target,bounds,
  refreshSeason,fireworks,
  update(dt,bather,now=Date.now()){
   fireworks?.update(dt,now);
   time+=dt;
   for(const motion of motions)motion(time);
   for(const [i,splash] of splashes.entries()){
    splash.visible=Boolean(bather&&bather.x>3.97);
    if(!splash.visible)continue;
    const pulse=(time*1.65+i/3)%1;
    splash.position.set(bather.x,.026,bather.z);
    splash.scale.setScalar(.7+2.6*pulse);
   }
  }
 };
}
