import * as T from '../../vendor/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import {toyFor} from '../game/catalog.js?rev=jouets';
import {tagFinish} from './room-finishes.js?rev=selection-3d';

const WICKER_RADIUS=.092;
const WICKER_ROLL=.29;
const TOY_FLOOR=.023;

function part(group,geometry,color,x,y,z,roughness=.66){
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness}));
 mesh.position.set(x,y,z);
 mesh.castShadow=true;
 mesh.receiveShadow=true;
 group.add(mesh);
 return mesh;
}

function oval(group,color,x,y,z,w,h,d){
 const mesh=part(group,new T.SphereGeometry(1,20,14),color,x,y,z);
 mesh.scale.set(w,h,d);
 return mesh;
}

function thread(group,points,radius,color){
 const line=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
 return part(group,new T.TubeGeometry(line,Math.max(32,points.length*3),radius,6),color,0,0,0);
}

export function createSpeciesToy(id){
 const group=new T.Group();
 group.name=id;
 const mark=(key,mesh)=>tagFinish(mesh,id,key,key==='body');
 switch(id){
  case 'toy-cat-mouse':
   mark('body',oval(group,'#a8a2c2',0,.085,0,.115,.076,.071));
   mark('head',oval(group,'#c7bfd8',-.099,.071,0,.071,.047,.049));
   for(const z of [-.04,.04]){
    mark('ears',oval(group,'#dca8b8',-.068,.135,z,.028,.04,.019));
    mark('eyes',oval(group,'#40334b',-.126,.092,z,.009,.009,.007));
   }
   mark('nose',oval(group,'#d98fa0',-.169,.065,0,.014,.013,.014));
   mark('tail',thread(group,[[.10,.058,0],[.17,.040,.045],[.24,.018,.02],[.29,.020,-.053]],.010,'#b586a7'));
   break;
  case 'toy-cat-yarn':
   mark('body',oval(group,'#8967b0',0,.104,0,.103,.103,.103));
   for(const [i,tone] of ['#c5a5dc','#a686c8','#ae88cf','#d4b8e4'].entries()){
    const ring=part(group,new T.TorusGeometry(.102,.0055,8,42),tone,0,.105,0);
    ring.rotation.set(.49*i,.34*i,.22*i);
    mark('wrap',ring);
   }
   mark('tail',thread(group,[[.088,.107,.041],[.123,.062,.066],[.17,.014,.038],[.23,.013,.056],[.24,.013,.13]],.008,'#c5a5dc'));
   break;
  case 'toy-dog-bone':
   mark('body',part(group,new RoundedBoxGeometry(.26,.105,.113,3,.038),'#458e85',0,.068,0,.47));
   for(const x of [-.145,.145])for(const z of [-.050,.050]){
    mark('ends',oval(group,'#70b5a2',x,.067,z,.071,.065,.058));
   }
   for(const x of [-.077,-.026,.026,.077]){
    mark('ridges',part(group,new RoundedBoxGeometry(.010,.012,.09,2,.004),'#307269',x,.121,0));
   }
   break;
  case 'toy-dog-ring':
   mark('body',part(group,new T.TorusGeometry(.133,.024,12,60),'#b6714f',0,.034,0)).rotation.x=Math.PI/2;
   for(const [index,[key,color]] of [['warm','#df986c'],['light','#f0c283'],['dark','#8f554c']].entries()){
    const points=Array.from({length:73},(_,i)=>{
     const a=i/72*Math.PI*2,wave=a*14+index*Math.PI*2/3,r=.132+Math.cos(wave)*.026;
     return [r*Math.cos(a),.034+Math.sin(wave)*.022,r*Math.sin(a)];
    });
    mark(key,thread(group,points,.008,color));
   }
   break;
  case 'toy-pony-handle':
   mark('body',oval(group,'#688dc5',0,.166,0,.166,.166,.166)).material.roughness=.45;
   for(const y of [.118,.195]){
    const radius=Math.sqrt(.166**2-(y-.166)**2);
    mark('bands',part(group,new T.TorusGeometry(radius,.008,8,48),'#a7c3e3',0,y,0)).rotation.x=Math.PI/2;
   }
   mark('handle',part(group,new T.TorusGeometry(.058,.017,10,26),'#eac287',0,.345,0));
   break;
  case 'toy-pony-cube':
   mark('body',part(group,new RoundedBoxGeometry(.27,.27,.27,4,.048),'#cf9152',0,.136,0));
   mark('top',part(group,new RoundedBoxGeometry(.23,.021,.23,3,.009),'#ebbd76',0,.270,0));
   for(const z of [-.135,.135])for(const x of [-.055,.055]){
    mark('marks',oval(group,'#f2d89e',x,.138,z,.026,.029,.010));
   }
   break;
  case 'toy-rabbit-wicker-ball': {
   const basket=new T.Group();
   basket.name='wicker-weave';
   basket.position.y=WICKER_RADIUS+.006;
   group.add(basket);
   for(let i=0;i<8;i++){
    const points=Array.from({length:41},(_,j)=>{
     const a=j/40*Math.PI*2,r=WICKER_RADIUS+.0028*Math.sin(a*6);
     return [Math.sin(a)*r,Math.cos(a)*r,0];
    });
    mark('body',thread(basket,points,.006,i%2?'#b6824e':'#c99860')).rotation.y=i*Math.PI/8;
   }
   for(let row=-3;row<=3;row++){
    const y=row*.022,slice=Math.sqrt(WICKER_RADIUS**2-y**2);
    const points=Array.from({length:49},(_,j)=>{
     const a=j/48*Math.PI*2,r=slice+.0026*Math.cos(a*16+row*Math.PI);
     return [Math.cos(a)*r,y+.003*Math.sin(a*16),Math.sin(a)*r];
    });
    mark('weave',thread(basket,points,.0048,row%2?'#e1b77f':'#d5a96e'));
   }
   break;
  }
  case 'toy-rabbit-chew': {
   for(const [x,y,z,length,angle] of [
    [-.026,.028,-.033,.166,.13],[.019,.028,.022,.182,-.19],
    [0,.045,-.007,.191,.03],[-.008,.022,.057,.154,-.09],
    [.023,.039,-.040,.164,.16]
   ]){
    const stick=mark('body',part(group,new T.CylinderGeometry(.010,.016,length,10),'#a47652',x,y,z,.91));
    stick.rotation.set(Math.PI/2,0,angle);
    for(const direction of [-1,1]){
     mark('body',oval(group,'#d9b786',x+direction*Math.sin(angle)*length*.5,y,z+direction*Math.cos(angle)*length*.5,.011,.010,.007));
    }
   }
   for(const z of [-.039,.035]){
    const tie=mark('wrap',part(group,new T.TorusGeometry(.034,.006,7,24),'#8c975f',0,.036,z));
    tie.scale.set(1.16,.65,1);
    mark('wrap',oval(group,'#aab581',.013,.064,z,.015,.010,.010));
   }
   break;
  }
 }
 return group;
}

const slots={
 cat:{room:[-1.42,.65],garden:[-2.85,1.20]},
 dog:{room:[-.20,.84],garden:[-.85,1.83]},
 pony:{room:[2.16,.83],garden:[2.42,1.27]},
 rabbit:{room:[.79,1.04],garden:[.40,1.22]}
};

export function updateSpeciesToy(visit,elapsed,remaining){
 const {object,pose}=visit;
 const weight=Math.min(1,elapsed*6,Math.max(0,remaining)*6);
 if(pose==='nudge'){
  const distance=WICKER_ROLL*T.MathUtils.smoothstep(elapsed,.48,1.28);
  object.position.z=visit.homeZ-(visit.rolled?WICKER_ROLL-distance:distance);
  object.getObjectByName('wicker-weave').rotation.x=(object.position.z-visit.homeZ)/WICKER_RADIUS;
 }else if(pose==='gnaw'){
  const chew=Math.max(0,Math.sin(elapsed*13+.2))*weight;
  object.position.y=TOY_FLOOR+.019*chew;
  object.rotation.x=-.27*chew;
 }else{
  const bounce=Math.max(0,Math.sin(elapsed*8));
  object.rotation.z=Math.sin(elapsed*8)*.21*weight;
  object.position.y=TOY_FLOOR+bounce*.035*weight;
 }
}

export function finishSpeciesToy(visit,completed){
 if(visit.pose==='nudge'){
  if(completed)visit.rolled=!visit.rolled;
  updateSpeciesToy(visit,0,0);
 }
 visit.object.position.y=TOY_FLOOR;
 visit.object.rotation.set(0,0,0);
}

export function placeSpeciesToys(group,visits,equipped,location){
 for(const [species,positions] of Object.entries(slots)){
  const item=toyFor(equipped,species);
  if(!item)continue;
  const [x,z]=positions[location];
  const object=createSpeciesToy(item.id);
  object.position.set(x,TOY_FLOOR,z);
  group.add(object);
  const visit=visits[item.id]={
   species:[species],object,face:object.position,pose:item.toy.pose,
   point:new T.Vector3(x,.015,z+(species==='pony'?.88:species==='rabbit'?.28:.59)),toy:true,
   homeZ:z,rolled:false
  };
  if(species==='rabbit')visit.approach=rig=>{
   const reach=.34*(rig.normalizer?.scale.x??.65)+(visit.pose==='nudge'?.08:.055);
   return new T.Vector3(x,.015,object.position.z+(visit.rolled?-reach:reach));
  };
 }
}
