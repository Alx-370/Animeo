import * as T from '../../vendor/three.module.js';
import {ballScale,gripPosition} from './ball.js?v=13.17';
import {createToyBall} from './room.js?v=13.17';
import {clearGrounding,rigPlay,updateRigAnimation} from './rig.js?v=13.17';
import {createContestPodium} from './contest-podium.js?rev=rubans-portes';
import {BEAUTY_EVENT_ID} from '../game/contests.js?v=13.17';

const courses={
 [BEAUTY_EVENT_ID]:{
  runway:true,start:[-2.55,.44],
  steps:[
   {to:[0,.44],time:2.2,pose:'walk',label:'Défilé devant le jury'},
   {time:.8,pose:'idle',label:'Présentation de profil'},
   {time:.75,pose:'walk',turn:0},
   {time:1.35,pose:'idle',label:'Présentation de face'},
   {time:.85,pose:'walk',turn:-Math.PI/2},
   {time:.8,pose:'idle',label:'Dernier regard du jury'}
  ]
 },
 agility:{
  start:[-2.65,.45],cones:[[-1.85,.18],[-.95,-.22],[-.05,.18]],bars:[[1.20,.12,.19]],
  steps:[
   {to:[-1.55,-.42],time:.9,pose:'run',label:'Slalom'},
   {to:[-.65,.58],time:.9,pose:'run'},
   {to:[.5,.12],time:.9,pose:'run'},
   {to:[1.9,.12],time:.85,pose:'run',jump:.47,label:'Franchissement'},
   {to:[2.55,.65],time:.65,pose:'walk'}
  ]
 },
 precision:{
  start:[-2.65,.18],bars:[[.25,.18,.22]],target:[1.25,.18],
  steps:[
   {to:[-.75,.18],time:1.75,pose:'run',label:'Prise d’élan'},
   {to:[1.25,.18],time:1.1,pose:'run',jump:.58,label:'Saut de précision'},
   {time:.85,pose:'idle',label:'Réception dans la cible'}
  ]
 },
 obedience:{
  start:[-2.45,.4],target:[.6,.4],
  steps:[
   {to:[.6,.4],time:1.8,pose:'run',label:'Rappel'},
   {time:1.05,pose:'sit',face:0,label:'Assis'},
   {time:1.35,pose:'lie',label:'Couché'},
   {time:.85,pose:'rise'},
   {time:1.2,pose:'paw',label:'Donne la patte'}
  ]
 },
 retrieve:{
  start:[-2.55,.38],ball:[2.18,.38],target:[-2.55,.38],
  steps:[
   {to:[1.68,.38],time:2.05,pose:'run',label:'Aller chercher la balle'},
   {time:.65,pose:'eat',ball:'pickup',label:'Prise de la balle'},
   {to:[-2.55,.38],time:2.5,pose:'hold',ball:'carry',label:'Retour avec la balle'},
   {time:.65,pose:'idle',ball:'drop',label:'Balle rapportée'}
  ]
 },
 dressage:{
  start:[-2.55,.75],cones:[[-2.8,-.35],[-1.22,-.95],[1.5,-.95],[2.65,.6]],target:[1.7,.76],
  steps:[
   {to:[-1.22,-.48],time:1.65,pose:'walk',label:'Marche'},
   {to:[1.5,-.48],time:1.6,pose:'run',label:'Trot'},
   {to:[2.48,.02],time:1,pose:'run'},
   {to:[1.7,.76],time:1.2,pose:'walk',label:'Retour au pas'},
   {time:1,pose:'idle',face:0,label:'Arrêt'}
  ]
 },
 jumping:{
  start:[-2.7,.25],bars:[[-1.3,.25,.29],[1,.25,.37]],
  steps:[
   {to:[-2.08,.25],time:.85,pose:'run',label:'Approche au trot'},
   {to:[-.52,.25],time:.95,pose:'run',jump:.68,label:'Premier obstacle'},
   {to:[.13,.25],time:.64,pose:'run'},
   {to:[1.87,.25],time:1.05,pose:'run',jump:.82,label:'Deuxième obstacle'},
   {to:[2.65,.7],time:1,pose:'walk'}
  ]
 }
};

const vector=([x,z])=>new T.Vector3(x,.015,z);
const eased=p=>p*p*(3-2*p);

function buildHall(scene,course){
 let parent=scene;
 const material=color=>new T.MeshStandardMaterial({color,roughness:.72});
 const walls=material('#66847e'),panel=material('#385b55'),wood=material('#bd8d61'),trim=material('#e2ba80');
 const sand=material('#d4b68f'),line=material('#f5e4bd'),red=material('#b96860'),teal=material('#4e8d86');
 const mesh=(geometry,finish,x,y,z,shadow=false)=>{
  const object=new T.Mesh(geometry,finish);object.position.set(x,y,z);
  object.castShadow=shadow;object.receiveShadow=true;parent.add(object);return object;
 };
 const box=(w,h,d,finish,x,y,z,shadow=false)=>mesh(new T.BoxGeometry(w,h,d),finish,x,y,z,shadow);
 box(9,.12,6.6,sand,0,-.061,0);
 box(9,3.8,.18,walls,0,1.9,-2.87);
 box(.16,3.8,6.6,walls,-4.43,1.9,0);
 box(9,.93,.12,panel,0,.465,-2.73);
 box(.12,.93,6.6,panel,-4.33,.465,0);
 box(9,.09,.16,wood,0,.96,-2.66);
 for(const x of [-4.3,-2.9,-1.47,1.47,2.9,4.3])box(.12,3.8,.21,wood,x,1.9,-2.65);
 for(const x of [-2.2,2.2]){
  box(1.02,1.32,.08,trim,x,2.13,-2.73);
  box(.89,1.18,.07,material('#b9d1c9'),x,2.13,-2.67);
  box(.045,1.18,.035,wood,x,2.13,-2.62);
  box(.89,.045,.035,wood,x,2.13,-2.62);
 }
 const banner=new T.Shape();
 banner.moveTo(-.56,.69);banner.lineTo(.56,.69);banner.lineTo(.56,-.58);
 banner.lineTo(0,-.78);banner.lineTo(-.56,-.58);banner.closePath();
 mesh(new T.ShapeGeometry(banner),red,0,2.12,-2.65);
 box(1.32,.065,.09,trim,0,2.85,-2.63);
 const emblem=mesh(new T.CircleGeometry(.27,8),trim,0,2.16,-2.63);
 emblem.rotation.z=Math.PI/8;
 mesh(new T.CircleGeometry(.17,24),panel,0,2.16,-2.62);
 parent=new T.Group();scene.add(parent);
 if(course.runway){
  parent.name='beautyRunway';
  const velvet=material('#8d4e66'),gold=material('#f2c789'),rose=material('#ce8297');
  box(6.42,.022,1.72,velvet,0,.004,.44);
  for(const z of [-.35,1.23])box(6.24,.006,.048,gold,0,.017,z);
  for(const x of [-3.10,3.10])box(.048,.006,1.58,gold,x,.017,.44);
  const mark=mesh(new T.RingGeometry(.69,.72,48),gold,0,.022,.44);
  mark.rotation.x=-Math.PI/2;
  for(const x of [-2.42,2.42]){
   for(const z of [-.53,1.40]){
    mesh(new T.CylinderGeometry(.13,.17,.052,16),gold,x,.03,z,true);
    mesh(new T.CylinderGeometry(.027,.037,.66,12),gold,x,.36,z,true);
    mesh(new T.SphereGeometry(.068,12,10),gold,x,.70,z,true);
   }
   mesh(new T.CylinderGeometry(.23,.16,.37,16),teal,x,.19,-1.7,true);
   for(let i=0;i<7;i++){
    const angle=i*2.399,dx=Math.cos(angle)*.21,dz=Math.sin(angle)*.20;
    mesh(new T.SphereGeometry(.13,12,8),i%2?rose:line,x+dx,.46+(i%3)*.10,-1.7+dz,true);
   }
  }
 }else{
  for(const z of [-1.46,1.46])box(6.6,.009,.032,line,0,.005,z);
  for(const x of [-3.3,3.3])box(.032,.009,2.92,line,x,.005,0);
 }
 for(const [x,z] of course.cones??[]){
  box(.23,.035,.23,red,x,.018,z,true);
  mesh(new T.CylinderGeometry(.026,.10,.26,16),red,x,.14,z,true);
  mesh(new T.CylinderGeometry(.050,.068,.058,16),line,x,.15,z);
 }
 for(const [x,z,height] of course.bars??[]){
  for(const side of [-.57,.57]){
   box(.23,.046,.16,wood,x,.023,z+side,true);
   box(.085,height+.20,.085,teal,x,(height+.2)/2,z+side,true);
  }
  for(let i=0;i<7;i++)box(.07,.063,.164,i%2?teal:line,x,height,z-.492+i*.164,true);
 }
 if(course.target){
  const [x,z]=course.target;
  for(const radius of [.37,.60]){
   const ring=mesh(new T.RingGeometry(radius-.021,radius+.021,40),teal,x,.012,z);
   ring.rotation.x=-Math.PI/2;
  }
 }
 return parent;
}

export function createContestArena(id,onStep){
 const course=Object.hasOwn(courses,id)?courses[id]:null;
 if(!course)return null;
 const scene=new T.Scene();scene.name='contestArena';scene.background=new T.Color('#869b91');
 const equipment=buildHall(scene,course);
 scene.add(new T.HemisphereLight('#fff5df','#9dac9e',2.05));
 const light=new T.DirectionalLight('#fff0ce',2.45);light.position.set(-3.2,6,3.3);light.castShadow=true;
 Object.assign(light.shadow.camera,{left:-5,right:5,bottom:-4,top:4,near:.5,far:16});
 light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.026;scene.add(light);
 const camera=new T.PerspectiveCamera(42,1,.1,35);
 const target=new T.Vector3(),desired=new T.Vector3(),ballOrigin=new T.Vector3();
 const ball=course.ball?createToyBall(['ball-berry']):null;
 const steps=[{time:.65,pose:'idle',label:'En piste !'},...course.steps,{time:1.05,pose:'happy',label:'Épreuve terminée !'}];
 let rig,root,index=0,elapsed=0,first=true,podium=null,startAngle=0;
 const start=vector(course.start);
 const ballStart=ball?vector(course.ball):null;
 if(ball)scene.add(ball);

 function begin(){
  const step=steps[index];elapsed=0;start.copy(root.position);
  if(step.to){const [x,z]=step.to;root.rotation.y=Math.atan2(x-start.x,z-start.z);}
  if(step.face!==undefined)root.rotation.y=step.face;
  startAngle=root.rotation.y;
  if(ball)ballOrigin.copy(ball.position);
  rigPlay(rig,step.pose);if(step.label)onStep(step.label);
 }
 return {scene,startRun(actor){
  rig=actor;root=rig.root;
  index=0;first=true;
  scene.add(root);root.position.copy(vector(course.start));root.rotation.y=Math.PI/2;clearGrounding(rig);
  if(ball){
   ball.scale.setScalar(ballScale(rig));
   ball.position.copy(ballStart);
   ball.position.y=.12*ball.scale.x;
  }
  begin();
 },showPodium(finalists){
  equipment.visible=false;
  if(ball)ball.visible=false;
  podium=createContestPodium(scene,finalists,id===BEAUTY_EVENT_ID);first=true;
 },removePodiumRibbons(){
  podium?.removeRibbons();
 },advance(dt){
  if(podium)return podium.advance(dt);
  elapsed+=dt;
  const step=steps[index],p=Math.min(1,elapsed/step.time);
  if(step.to){
   root.position.x=T.MathUtils.lerp(start.x,step.to[0],p);
   root.position.z=T.MathUtils.lerp(start.z,step.to[1],p);
   root.position.y=.015+Math.sin(Math.PI*p)*(step.jump??0);
  }
  if(step.turn!==undefined)root.rotation.y=T.MathUtils.lerp(startAngle,step.turn,eased(p));
  updateRigAnimation(rig,dt);
  if(step.ball==='pickup')ball.position.lerpVectors(ballOrigin,gripPosition(rig),eased(p));
  if(step.ball==='carry')ball.position.copy(gripPosition(rig));
  if(step.ball==='drop'){
   target.copy(ballOrigin);target.x-=.33;target.y=.12*ball.scale.x;
   ball.position.lerpVectors(ballOrigin,target,p);
  }
  if(p<1)return false;
  if(++index===steps.length)return true;
  begin();return false;
 },render(renderer,aspect,dt){
  if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
  if(podium){
   const {scale,centerZ}=podium;
   const distance=Math.max(6.25,7.7/aspect)*scale;
   target.set(0,1.12*scale,centerZ);
   desired.set(0,2.15*scale+distance*.13,centerZ+distance);
  }else if(course.runway){
   const span=(rig.species==='pony'?1.82:rig.species==='dog'?1.48:.98)*(rig.growth?.factor??1);
   const x=root.position.x*.88,distance=Math.max(2.6,(span+.55)/aspect);
   target.set(x,.34+span*.16,root.position.z);
   desired.set(x+.8,1.1+span*.54,root.position.z+distance);
  }else{
   const x=root.position.x*.66;
   target.set(x,.44,root.position.z*.35);
   desired.set(x+1.4,2.8,Math.max(3.75,3.35/aspect));
  }
  camera.position.lerp(desired,first?1:1-Math.exp(-dt*5));
  camera.lookAt(target);first=false;renderer.render(scene,camera);
 }};
}
