import * as T from '../../vendor/three.module.js';
import {mark2027,markNewYearGreeting} from './year-mark.js';
import {NEW_YEAR_EVENT_ID} from '../game/seasonal-events.js?rev=rail-quetes';

function mesh(group,geometry,color,x,y,z,metalness=0,glowing=false){
 const material=new T.MeshStandardMaterial({
  color,metalness,roughness:.48,
  emissive:glowing?color:0x000000,emissiveIntensity:glowing?.20:1
 });
 const object=new T.Mesh(geometry,material);
 object.position.set(x,y,z);object.castShadow=true;object.receiveShadow=true;
 group.add(object);
 return object;
}
const box=(group,w,h,d,color,x,y,z)=>mesh(group,new T.BoxGeometry(w,h,d),color,x,y,z);
const sphere=(group,color,x,y,z,rx,ry,rz,glowing=false)=>{
 const object=mesh(group,new T.SphereGeometry(1,20,14),color,x,y,z,0,glowing);
 object.scale.set(rx,ry,rz);
 return object;
};
function starShape(outer,inner){
 const shape=new T.Shape(Array.from({length:10},(_,i)=>{
  const angle=Math.PI/2+i*Math.PI/5,r=i%2?inner:outer;
  return new T.Vector2(Math.cos(angle)*r,Math.sin(angle)*r);
 }));
 shape.closePath();
 return shape;
}

/**
 * @param {T.Shape} shape
 * @param {number} depth
 * @param {{size: number, thickness: number} | null} [bevel]
 */
function extrude(shape,depth,bevel=null){
 const options=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ (bevel
  ?{depth,bevelEnabled:true,bevelSize:bevel.size,bevelThickness:bevel.thickness}
  :{depth,bevelEnabled:false});
 return new T.ExtrudeGeometry(shape,options);
}

export function createLegendTrophy(){
 const group=new T.Group();group.name='legendary-trophy';
 const gold='#e6ac50',trim='#ffdc87',teal='#204847';
 box(group,1.42,.22,1.18,teal,0,.11,0);
 box(group,1.28,.05,1.04,gold,0,.245,0);
 box(group,1.13,.14,.95,teal,0,.34,0);
 box(group,.76,.09,.015,trim,0,.34,.482);
 const profile=[
  [0,.409],[.36,.41],[.38,.46],[.24,.53],[.14,.62],[.15,.72],[.25,.78],[.37,.91],[.47,1.08],[.56,1.36],[.59,1.48],
  [.55,1.48],[.49,1.31],[.40,1.07],[.28,.94],[.13,.89],[0,.88]
 ];
 mesh(group,new T.LatheGeometry(profile.map(([radius,height])=>new T.Vector2(radius,height)),48),gold,0,0,0,.43);
 const lip=mesh(group,new T.TorusGeometry(.575,.025,8,48),trim,0,1.47,0,.35);lip.rotation.x=Math.PI/2;
 for(const side of [-1,1]){
  const curve=new T.CatmullRomCurve3([[.53,1.36],[.79,1.42],[.88,1.28],[.77,1.10],[.46,1.03]].map(([x,y])=>new T.Vector3(x*side,y,0)));
  mesh(group,new T.TubeGeometry(curve,24,.038,8,false),trim,0,0,0,.32);
 }
 const medallion=mesh(group,new T.CylinderGeometry(.166,.166,.037,32),'#986228',0,1.21,.56,.25);
 medallion.rotation.x=Math.PI/2;
 sphere(group,trim,0,1.18,.586,.071,.050,.014);
 for(const [x,y] of [[-.065,1.228],[-.024,1.268],[.024,1.268],[.065,1.228]]){
  sphere(group,trim,x,y,.586,.025,.030,.012);
 }
 return group;
}

export function createSeasonDecoration(id){
 const group=new T.Group();group.name='season-decor-'+id;
 if(id===NEW_YEAR_EVENT_ID){
  const navy='#343858',gold='#e6b964';
  mesh(group,new T.CylinderGeometry(.28,.31,.09,32),navy,0,.045,0);
  mesh(group,new T.CylinderGeometry(.25,.27,.032,32),gold,0,.103,0,0.3);
  mesh(group,new T.CylinderGeometry(.037,.045,.30,14),gold,0,.255,0,0.3);
  mesh(group,extrude(starShape(.355,.165),.075,{size:.014,thickness:.013}),gold,0,.625,-.038,.38);
  mark2027(group,navy,.616,.059,.085);
  markNewYearGreeting(group,navy,.675,.059,.044);
  for(const [x,y] of [[-.31,.23],[.30,.30],[.22,.92]]){
   const spark=mesh(group,extrude(starShape(.092,.04),.018),'#eedeb7',x,y,-.025,.18);
   spark.rotation.z=x*.9;
  }
 }else if(id==='christmas'){
  mesh(group,new T.CylinderGeometry(.19,.15,.17,16),'#a34c3b',0,.085,0);
  for(let i=0;i<3;i++){
   const radius=.37-i*.083;
   mesh(group,new T.ConeGeometry(radius,.46,24),i%2?'#37674a':'#2d795c',0,.34+i*.19,0);
   for(let j=0;j<5;j++){
    const angle=j*Math.PI*.4+i*.7;
    sphere(group,['#f2be63','#cb5748','#e5dbb3'][j%3],Math.cos(angle)*radius*.84,.24+i*.19,Math.sin(angle)*radius*.84,.041,.046,.041);
   }
  }
  mesh(group,extrude(starShape(.117,.054),.025),'#f5cb6b',0,.963,0,.25);
 }else if(id==='easter'){
  sphere(group,'#a97b50',0,.072,0,.41,.087,.29);
  for(const [i,color] of ['#e5a5bb','#84c7b2','#ebcc80'].entries()){
   const egg=sphere(group,color,(i-1)*.21,.22,i%2?-.08:.025,.115,.163,.115);
   egg.rotation.z=(1-i)*.27;
  }
  for(let i=0;i<2;i++){
   const rim=mesh(group,new T.TorusGeometry(.36,.019,8,48),'#c39162',0,.12+i*.029,0);
   rim.rotation.x=Math.PI/2;rim.scale.y=.68;
  }
 }else if(id==='halloween'){
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4;
   const lobe=sphere(group,i%2?'#e98e34':'#dc7526',Math.cos(angle)*.108,.245,Math.sin(angle)*.108,.208,.235,.205);
   lobe.rotation.y=angle;
  }
  mesh(group,new T.CylinderGeometry(.039,.057,.12,12),'#677442',0,.50,0).rotation.z=-.24;
  for(const x of [-.092,.092])mesh(group,new T.CircleGeometry(.051,3),'#542d21',x,.295,.286);
  const smile=new T.CatmullRomCurve3([[-.102,.202,.287],[-.05,.166,.306],[.034,.163,.307],[.105,.204,.285]].map(([x,y,z])=>new T.Vector3(x,y,z)));
  mesh(group,new T.TubeGeometry(smile,20,.022,10,false),'#542d21',0,0,0);
 }
 return group;
}

const festiveColors={
 [NEW_YEAR_EVENT_ID]:['#e4be71','#9097cf','#f4e3ba'],
 christmas:['#ae414f','#e9c780','#397461'],
 easter:['#edb6ca','#e9d585','#91cbb9'],
 halloween:['#df8539','#593e66','#a775b3']
};
const outdoorDisplays={
 park:{stands:[[-1.28,-2.62],[2.72,-2.57]],base:'#9f7753',span:4.65,z:-2.89},
 square:{stands:[[-2.15,-1.89],[2.27,-1.89]],base:'#b4a083',span:5.25,z:-2.26},
 beach:{stands:[[-2.19,-2.77],[2.51,-2.67]],base:'#c2986b',span:4.90,z:-2.94}
};

export function createCityFestivities(location,season){
 const {stands,base,span,z}=outdoorDisplays[location];
 const colors=festiveColors[season],group=new T.Group();
 group.name='city-festivities-'+season;
 const obstacles=[];
 for(const [index,[x,depth]] of stands.entries()){
  const display=new T.Group();
  display.position.set(x,0,depth);group.add(display);
  const radius=index===0?.37:.43;
  mesh(display,new T.CylinderGeometry(radius,radius+.03,.17,16),base,0,.085,0);
  const prop=createSeasonDecoration(season);
  const scale=(index===0?.90:1.04)*(season==='christmas'?1.26:1.38);
  prop.position.y=.17;prop.scale.setScalar(scale);display.add(prop);
  obstacles.push({id:'festive-stand-'+index,x,z:depth,r:Math.max(radius,.42*scale)});
 }
 for(const side of [-1,1]){
  const x=side*span/2;
  mesh(group,new T.CylinderGeometry(.036,.054,2.52,10),base,x,1.26,z);
  sphere(group,colors[1],x,2.54,z,.07,.07,.07);
  obstacles.push({id:'festive-post-'+side,x,z,r:.08});
 }
 const anchor=t=>new T.Vector3((t-.5)*span,2.51-Math.sin(Math.PI*t)*.33,z);
 const cord=new T.CatmullRomCurve3(Array.from({length:9},(_,i)=>anchor(i/8)));
 mesh(group,new T.TubeGeometry(cord,24,.013,6,false),'#5f5547',0,0,0);
 for(let i=1;i<=13;i++){
  const pos=anchor(i/14),color=colors[(i-1)%colors.length];
  if(season===NEW_YEAR_EVENT_ID){
   const star=mesh(group,extrude(starShape(.095,.043),.025),color,pos.x,pos.y-.10,pos.z,.22,true);
   star.rotation.z=i*.75;
  }else if(season==='christmas'){
   sphere(group,color,pos.x,pos.y-.064,pos.z,.041,.067,.041,true);
  }else{
   const shape=new T.Shape();
   shape.moveTo(-.094,0);shape.lineTo(.094,0);shape.lineTo(.074,-.20);
   shape.lineTo(0,season==='easter'?-.27:-.15);shape.lineTo(-.074,-.20);shape.closePath();
   const flag=mesh(group,extrude(shape,.014),color,pos.x,pos.y,pos.z);
   flag.rotation.z=(i%2?.13:-.13);
  }
 }
 return {group,obstacles};
}
