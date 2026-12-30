import * as T from '../../vendor/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import {toyFor} from '../game/catalog.js?rev=jouets';
import {tagFinish} from './room-finishes.js?rev=selection-3d';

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
 }
 return group;
}

const slots={
 cat:{room:[-1.42,.65],garden:[-2.85,1.20]},
 dog:{room:[-.20,.84],garden:[-.85,1.83]},
 pony:{room:[2.16,.83],garden:[2.42,1.27]}
};

export function placeSpeciesToys(group,visits,equipped,location){
 for(const [species,positions] of Object.entries(slots)){
  const item=toyFor(equipped,species);
  if(!item)continue;
  const [x,z]=positions[location];
  const object=createSpeciesToy(item.id);
  object.position.set(x,.023,z);
  group.add(object);
  visits[item.id]={
   species:[species],object,face:object.position,
   point:new T.Vector3(x,.015,z+(species==='pony'?.88:.59)),toy:true
  };
 }
}
