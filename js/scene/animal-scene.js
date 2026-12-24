import * as T from '../../vendor/three.module.js';
import {createRoom,createGarden} from './room.js?v=12';
import {RoomLighting} from './lighting.js?v=12';
import {CareEffects} from './care-effects.js?v=12';
import {makeRig,applyGrowth,rigPlay,groundRig,clearGrounding} from './rig.js?v=12';
import {growth} from '../game/profile.js?v=12';
import {ballScale,gripPosition,approachDistance} from './ball.js?v=12';
import {nearestBrushSample} from './grooming.js?v=12';
import {SocialPlay} from './social-play.js?v=12';
import {petObstacles,canMoveBetweenPets} from './animal-avoidance.js?v=12';
import {floorPath,nearestFree} from './navigation.js?v=12';
import {feedingTarget,applyFeedingPose,snapshotFeedingPose,restoreFeedingPose} from './feeding.js?v=12';
import {atVet,OUTING_XP} from '../game/household.js?v=12';
const clamp=T.MathUtils.clamp;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const ACTIONS={food:['Vers la gamelle…','Bon appétit !',3.3,'eat'],water:['Vers son eau…','Il se désaltère…',3,'eat'],wash:['Il rejoint son tapis de toilette…','Brosse doucement son pelage',0,'idle'],love:['Un petit câlin','Caresse doucement son pelage',0,'happy'],sleep:['Il rejoint son panier…','Il s’installe…',1.45,'lie'],call:['Il vient vers toi…','Il est près de toi !',.8,'happy']};
const FURNITURE={
 carton:['Vers le carton…','Il se cache dans le carton.',6,'idle'],
 cushion:['Vers le coussin…','Il se repose sur le coussin.',8,'sleep'],
 window:['Vers la fenêtre…','Il regarde tomber la pluie.',9,'idle']
};
export class AnimalScene {
 constructor(host,callbacks={},house={}){
 this.host=host;this.callbacks=callbacks;this.disposed=false;this.ready=false;this.paused=false;
 this.angle=-.35;this.radius=4.05;this.overview=false;this.center=new T.Vector3(0,.60,.48);this.cameraOffset=new T.Vector3();this.state='idle';this.idleFor=5;this.action=null;this.drag=null;this.resting=false;this.growth={factor:1,headFactor:1};this.rigs=[];this.friendships=house.friendships||[];this.templates=new Map();this.pets=[];this.route=[];this.expansion=house.expansion||0;this.social=new SocialPlay();
 this.canvas=document.createElement('canvas');
 this.canvas.style.display='block';
 this.canvas.setAttribute('aria-label','Scène 3D interactive : touche le sol pour déplacer ton animal');
 this.canvas.tabIndex=0;
 /** @type {WebGLPowerPreference} */
 const powerPreference='high-performance';
 this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:false,powerPreference});
 this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
 this.renderer.shadowMap.enabled=true;
 this.renderer.shadowMap.type=T.PCFShadowMap;
 this.renderer.outputColorSpace=T.SRGBColorSpace;
 this.renderer.toneMapping=/** @type {T.WebGLRenderer['toneMapping']} */ (T.ACESFilmicToneMapping);
 this.renderer.toneMappingExposure=1.02;
 this.scene=new T.Scene();this.scene.background=new T.Color('rgb(216, 222, 207)');this.camera=new T.PerspectiveCamera(43,1,.1,55);this.firstView=true;
 const hemi=new T.HemisphereLight('rgb(255, 247, 230)','rgb(154, 167, 149)',1.65);this.scene.add(hemi);
 const sun=new T.DirectionalLight('rgb(255, 230, 188)',2.2);sun.position.set(-4.2,6,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:5,bottom:-5,near:.5,far:16});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.shadow.radius=3;this.scene.add(sun);
 const fill=new T.DirectionalLight('rgb(219, 232, 255)',.55);fill.position.set(3,3,-2);this.scene.add(fill);
 this.room=createRoom(this.scene,{expansion:this.expansion,equipped:house.equipped||[],count:house.pets?.length||1});this.lighting=new RoomLighting(this.scene,this.room,hemi,sun,fill);this.effects=new CareEffects(this.scene,this.room);this.room.water.setLevel(house.waterLevel??1);
 this.root=new T.Group();this.root.position.set(.1,.015,.7);this.root.rotation.y=.72;this.scene.add(this.root);
 this.ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));this.plane=new T.Plane(new T.Vector3(0,1,0),0);
 this.host.replaceChildren(this.canvas);
 this.contextLost=false;this.onContextLost=e=>{e.preventDefault();this.contextLost=true;this.callbacks.contextLost?.();};this.onContextRestored=()=>{this.contextLost=false;this.resize(true);this.callbacks.contextRestored?.(this.ready);};
 this.canvas.addEventListener('webglcontextlost',this.onContextLost);this.canvas.addEventListener('webglcontextrestored',this.onContextRestored);
 this.pointerDown=e=>{
  if(this.paused||(e.button!==0&&e.pointerType==='mouse'))return;
  const care=this.state==='care';this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,care};this.canvas.setPointerCapture?.(e.pointerId);
 };
 this.pointerMove=e=>{
  if(this.paused||!this.drag||e.pointerId!==this.drag.id)return;const d=this.drag,step=Math.hypot(e.clientX-d.lastX,e.clientY-d.lastY);
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>8)d.moved=true;
  if(d.care&&this.state==='care'&&step>2){const now=performance.now();if(now-(d.checkedAt||0)>65){d.checkedAt=now;d.hit=this.hitPet(e,{x:d.lastX,y:d.lastY});}if(d.hit)this.stroke(Math.min(this.action==='wash'?.18:.13,step*(this.action==='wash'?.0045:.003)),d.hit);}
  else if(d.moved&&!d.care)this.angle=clamp(this.angle-(e.clientX-d.lastX)*.006,-.95,.46);
  d.lastX=e.clientX;d.lastY=e.clientY;
 };
 this.pointerUp=e=>{if(!this.drag||this.drag.id!==e.pointerId)return;const d=this.drag;this.drag=null;if(this.paused)return;if(d.care&&this.state==='care'){if(!d.moved){const p=this.hitPet(e);if(p)this.stroke(.21,p);}}else if(!d.moved)this.tap(e);};
 this.pointerCancel=()=>{this.drag=null;};
 this.wheel=e=>{e.preventDefault();if(!this.paused)this.zoom(e.deltaY*.005);};
 for(const [name,fn] of Object.entries({pointerdown:this.pointerDown,pointermove:this.pointerMove,pointerup:this.pointerUp,pointercancel:this.pointerCancel,wheel:this.wheel}))this.canvas.addEventListener(name,fn,{passive:false});
 this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.host);this.resize();this.clock=performance.now();this.frame=requestAnimationFrame(t=>{try{this.tick(t);}catch(e){console.error('Animation 3D',e);this.callbacks.error?.(e);}});
 }
 installRig(rig,pet,index){
  rig.slot=index;rig.bed=this.room.beds[index];rig.away=atVet(pet);rig.root.visible=!rig.away;this.scene.add(rig.root);this.rigs.push(rig);
  if(pet.resting){rig.root.position.copy(rig.bed.point);rig.root.rotation.y=rig.bed.angle;rigPlay(rig,'sleep');}
  else{const spawns=[[.1,.7],[1.68,.15],[-3.72,.34],[3.72,.42]],v=spawns[index];rig.root.position.copy(this.safePoint(v[0],v[1],rig));rig.root.rotation.y=.72+index;rigPlay(rig,'idle');}
 }
 async loadFamily(pets,activeId){
  this.pets=pets;
  for(let i=0;i<pets.length;i++){
   const p=pets[i];this.callbacks.loading?.('Préparation de '+p.name+' ('+(i+1)+'/'+pets.length+')…');const rig=await makeRig(p,this.templates,text=>this.callbacks.loading?.(p.name+" · "+text));if(this.disposed)return;
   this.installRig(rig,p,i);
  }
  if(this.disposed)return;
  this.scene.remove(this.root);this.ready=true;this.activate(activeId,true);this.focusHome();
  this.callbacks.ready?.({animals:pets.length});
 }
 // A shop purchase never recreates WebGL, fetches an animal, or destroys its rig.
 // Build the new room off-scene first; only swap after it has been built successfully.
 reconfigureRoom(house){
  if(this.disposed||!this.ready)throw new Error('La maison n’est pas encore prête.');
  this.social?.stop(this);const staging=new T.Group();let next;
  try{next=createRoom(staging,{expansion:house.expansion,equipped:house.equipped,count:house.pets.length});}
  catch(e){this.disposeObject(staging);throw e;}
  const old=this.room;
  next.water.setLevel(house.waterLevel??old.water.level);next.food.setLevel(old.food.level);next.ball.position.copy(old.ball.position);next.ball.rotation.copy(old.ball.rotation);next.ball.scale.copy(old.ball.scale);
  this.effects.clearWash();this.scene.add(next.group);old.group.removeFromParent();this.room=next;this.expansion=house.expansion;
  this.lighting.room=next;this.effects.room=next;this.lighting.apply();
  for(const rig of this.rigs){
   rig.bed=next.beds[rig.slot];rig.route=[];rig.destination=null;rig.waking=null;restoreFeedingPose(rig);clearGrounding(rig);
   if(rig.resting){rig.root.position.copy(rig.bed.point);rig.root.rotation.y=rig.bed.angle;}
   else if(rig.bedJourney){if(rig.bedJourney.phase==='approach'){rig.root.position.copy(this.safePoint(rig.root.position.x,rig.root.position.z,rig));rig.bedJourney.route=[];rig.bedJourney.destination=null;rig.bedJourney.replan=0;}}
   else{rig.root.position.copy(this.safePoint(rig.root.position.x,rig.root.position.z,rig));rigPlay(rig,'idle');rig.idleFor=3;}
  }
  this.bedSlot=this.activeRig.bed;this.destination=null;this.route=[];this.state=this.resting?'sleeping':'idle';this.anim=this.activeRig.anim;this.idleFor=3;this.ballMotion=null;this.ballCarried=false;this.ballPickup=null;this.updateLighting();
  this.disposeObject(old.group);this.resize();return true;
 }
 async addCompanion(pet,house,progress){
  const rig=await makeRig(pet,this.templates,progress);if(this.disposed)throw new Error('La maison a été fermée. Réessaie.');
  this.reconfigureRoom(house);this.installRig(rig,pet,house.pets.length-1);
  this.pets=house.pets;this.activate(pet.id,true);this.updateLighting(true);return rig;
 }
 disposeObject(group){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});
  for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();
 }
 activate(id,instant=false){
  const rig=this.rigs.find(r=>r.petId===id);if(!rig||rig===this.activeRig)return Boolean(rig);if(rig.waking&&!instant)return false;
  if(this.activeRig&&!instant){if(this.action&&['aim','care'].includes(this.state))this.cancelAction();if((this.action&&this.action!=='sleep')||this.state==='waking'||(this.state==='travel'&&this.arrival==='wakeExit'))return false;
   restoreFeedingPose(this.activeRig);this.activeRig.resting=this.resting;this.activeRig.anim=this.anim;this.activeRig.idleFor=3;this.activeRig.destination=null;if(!this.activeRig.bedJourney)rigPlay(this.activeRig,this.resting?'sleep':'idle');
  }
  if(this.outside)this.returnHome();
  this.social?.stop(this);this.activeRig=rig;this.overview=false;this.callbacks.overview?.(false);
  this.root=rig.root;
  this.model=rig.model;
  this.headBone=rig.headBone;
  this.species=rig.species;
  this.mixer=rig.mixer;
  this.anim=rig.anim;
  this.growth=rig.growth;
  this.bedSlot=rig.bed;this.resting=rig.resting;this.action=null;this.destination=null;this.route=[];this.pending=null;this.turnTarget=null;this.room.target.visible=false;this.clearReport();this.callbacks.mode?.(null);this.effects.clearWash();
  if(rig.away){this.state='away';this.status('Chez le vétérinaire');}
  else if(this.resting){this.state='sleeping';this.play('sleep');this.status('Dort dans son panier');}
  else if(rig.bedJourney){this.action='sleep';this.state='sleepJourney';this.sleepJourneyStatus(rig);}
  else{this.state='idle';this.idleFor=3;this.play('idle');this.status('Explore sa maison');}
  this.callbacks.sleep?.(this.resting);this.updateLighting(instant);return true;
 }
 updateFamily(pets,friendships=this.friendships){
  this.pets=pets;this.friendships=friendships;
  for(const rig of this.rigs){
   const pet=pets.find(p=>p.id===rig.petId);if(!pet)continue;
   rig.growth=growth(pet);
   this.updateAvailability(rig,atVet(pet));
   if(rig.away)continue;
   if(rig===this.activeRig){this.setGrowth(rig.growth);this.setResting(pet.resting);}
   else if(rig.resting&&!pet.resting){
    rig.resting=false;this.effects.clearSleep(rig.petId);rig.destination=null;rig.route=[];
    rig.waking={phase:'rise',timer:1.15};rigPlay(rig,'rise');
   }
  }
  this.updateLighting();
 }
 updateAvailability(rig,away){
  if(Boolean(rig.away)===away)return;
  const active=rig===this.activeRig;
  if(active&&this.outside)this.returnHome();
  if(this.social?.participant(rig))this.social.stop(this);
  rig.away=away;rig.root.visible=!away&&!this.outside;rig.resting=false;rig.waking=null;rig.bedJourney=null;
  rig.destination=null;rig.route=[];this.effects.clearSleep(rig.petId);
  if(!away){rig.root.position.copy(this.safePoint(.15,.55,rig));rig.idleFor=3;rigPlay(rig,'idle');}
  if(!active)return;
  this.room.rain.visible=false;this.room.target.visible=false;this.visit=null;
  this.resting=false;this.action=null;this.destination=null;this.route=[];this.pending=null;this.turnTarget=null;
  this.state=away?'away':'idle';this.idleFor=3;this.anim=rig.anim;
  this.callbacks.sleep?.(false);this.callbacks.mode?.(null);this.clearReport();
  this.status(away?'Chez le vétérinaire':'De retour à la maison !');
 }
 updateLighting(instant=false){const home=this.rigs.filter(r=>!r.away);this.lighting.setSleeping(home.length>0&&home.every(r=>r===this.activeRig?this.resting:r.resting),instant);}
 animateOthers(dt){
  for(const rig of this.rigs){
   if(rig===this.activeRig||rig.away)continue;applyGrowth(rig,rig.growth,Math.min(1,dt*1.1));
   if(rig.bedJourney)this.advanceBedJourney(rig,dt);
   else if(rig.social){/* The social scheduler moves both participants. */}
   else if(rig.waking){
    if(rig.waking.phase==='rise'){rig.waking.timer-=dt;if(rig.waking.timer<=0){rig.waking.phase='exit';rigPlay(rig,'walk');}}
    else{const state=this.stepRig(rig,rig.bed.approach,.68,dt);if(state==='arrived'){rig.waking=null;rigPlay(rig,'idle');rig.idleFor=2;}else if(state==='blocked')rigPlay(rig,'idle');else rigPlay(rig,'walk');}
   }else if(!rig.resting){
    if(rig.destination){
     const result=this.stepRig(rig,rig.destination,.72,dt);
     if(result==='arrived'){rig.destination=rig.route?.shift()||null;rig.blockedFor=0;if(!rig.destination){rigPlay(rig,'idle');rig.idleFor=3+Math.random()*5;}}
     else if(result==='blocked'){rig.blockedFor=(rig.blockedFor||0)+dt;rigPlay(rig,'idle');if(rig.blockedFor>.65){rig.destination=null;rig.route=[];rig.blockedFor=0;rig.idleFor=.5;}}
     else{rig.blockedFor=0;rigPlay(rig,'walk');}
    }else{
     rig.idleFor-=dt;if(rig.idleFor<=0){const b=this.room.bounds,dest=this.safePoint(b.minX+.45+Math.random()*(b.maxX-b.minX-.9),-.75+Math.random()*2.75,rig);
      if(dest.distanceTo(rig.root.position)>.65){rig.route=this.path(rig.root.position,dest,rig);rig.destination=rig.route.shift()||null;if(rig.destination)rigPlay(rig,'walk');}
      rig.idleFor=2;
     }
    }
   }
   rig.mixer.update(dt);if(!rig.resting&&!rig.waking&&(!rig.bedJourney||rig.bedJourney.phase==='approach'))groundRig(rig,this.room,dt);else clearGrounding(rig);
  }
 }
 resize(force=false){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h||!force&&w===this.lastWidth&&h===this.lastHeight)return;this.lastWidth=w;this.lastHeight=h;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
 setGrowth(g,instant=false){if(!g)return;this.growth=g;if(this.activeRig){this.activeRig.growth=g;if(instant)applyGrowth(this.activeRig,g,1);}}
 setPaused(active){this.paused=active;if(active)this.drag=null;else this.resize();}
 setResting(active){if(this.ready&&this.state==='sleeping'&&this.resting&&!active)this.beginWake(false);}
 zoom(delta){if(this.overview){this.overview=false;this.callbacks.overview?.(false);}this.radius=clamp(this.radius+delta,2.9,7.2);}
 focusHome(){this.overview=false;this.angle=-.35;this.radius=3.65+(this.expansion*.28);this.callbacks.overview?.(false);}
 toggleOverview(){if(this.action==='wash'&&['care','rinse','dry','careFinish'].includes(this.state))return false;this.overview=!this.overview;this.callbacks.overview?.(this.overview);return this.overview;}
 status(s){this.callbacks.status?.(s);}
 report(label,value,cancel=true){this.callbacks.progress?.({label,value:clamp(value,0,1),cancel});}
 clearReport(){this.callbacks.progress?.(null);}
 play(state){if(!this.activeRig)return;rigPlay(this.activeRig,state);this.anim=this.activeRig.anim;}
 petObstacles(rig){return this.outside?[]:petObstacles(rig,this.rigs.filter(other=>!other.away));}
 walkingBounds(){return this.outside?this.garden.bounds:this.room.bounds;}
 obstacles(rig=this.activeRig,serving=false,includePets=true){
  if(this.outside)return [];
  const factor=rig?.growth?.factor||1,margin=(rig?.species==='dog'?.67:.371)*factor;
  const bowls=['food','water'].map(key=>{const o=this.room[key],r=o.radius+factor*(rig?.species==='dog'?.28:.196);return {id:key,x:o.group.position.x,z:o.group.position.z,r:serving&&key===this.action&&this.feeding?Math.min(r,this.feeding.forward-.018):r};});
  const furniture=this.room.furniture.map(c=>c.shape==='rect'?{...c,minX:c.minX-margin,maxX:c.maxX+margin,minZ:c.minZ-margin,maxZ:c.maxZ+margin}:{...c,r:c.r+margin});
  return [...bowls,...furniture,...(includePets&&rig?this.petObstacles(rig):[])];
 }
 safePoint(x,z,rig=this.activeRig){
  const p=nearestFree({x,z,y:.015},this.obstacles(rig),this.walkingBounds());return new T.Vector3(p.x,p.y,p.z);
 }
 bounded(x,z){return this.safePoint(x,z);}
 path(start,end,rig=this.activeRig,serving=false){return floorPath(start,end,this.obstacles(rig,serving),this.walkingBounds()).map(p=>new T.Vector3(p.x,p.y??.015,p.z));}
 bowlPoint(bowl,kind){this.feeding=feedingTarget(this.activeRig,kind,kind==='water'?.103:.115,bowl.radius,bowl.inner);return new T.Vector3(bowl.group.position.x+this.feeding.forward,.015,bowl.group.position.z);}
 stepRig(rig,destination,speed,dt){
  const from=rig.root.position,dir=destination.clone().sub(from),distance=dir.length(),next=distance<.055?destination.clone():from.clone().addScaledVector(dir,Math.min(1,dt*speed/distance));
  if(!canMoveBetweenPets(from,next,this.petObstacles(rig)))return 'blocked';
  const dx=next.x-from.x,dz=next.z-from.z;
  if(Math.hypot(dx,dz)>.001)rig.root.rotation.y+=angleDelta(rig.root.rotation.y,Math.atan2(dx,dz))*Math.min(1,dt*9);
  from.copy(next);
  return distance<.055||from.distanceTo(destination)<.001?'arrived':'moving';
 }
 planActive(){
  const serving=this.arrival==='action'&&['food','water'].includes(this.action);
  const target=this.arrival==='roam'?this.safePoint(this.goal.x,this.goal.z):this.goal;
  this.route=['bed','wakeExit'].includes(this.arrival)?[target.clone()]:this.path(this.root.position,target,this.activeRig,serving);
  this.destination=this.route.shift()||null;
  this.replanDelay=.6;
  if(this.destination)this.play(this.speed>1.8?'run':'walk');else this.play('idle');
 }
 move(point,speed=1.1,arrival='roam',mark=false){
  this.goal=point.clone();this.speed=speed;this.arrival=arrival;this.state='travel';this.blockedFor=0;this.planActive();
  this.room.target.position.set(point.x,.026,point.z);this.room.target.visible=mark;
 }
 retryActive(dt){
  this.blockedFor=(this.blockedFor||0)+dt;this.replanDelay=(this.replanDelay||0)-dt;
  this.play('idle');
  if(this.replanDelay<=0){
   this.planActive();
   // An awake idle companion that obstructs a requested route moves aside.
   for(const c of this.petObstacles(this.activeRig)){
    const r=c.rig;if(r.resting||r.waking||r.bedJourney||r.social||r.destination)continue;
    if(Math.hypot(r.root.position.x-this.root.position.x,r.root.position.z-this.root.position.z)>c.r+.35&&Math.hypot(r.root.position.x-this.goal.x,r.root.position.z-this.goal.z)>c.r+.35)continue;
    const dx=r.root.position.x-this.root.position.x,dz=r.root.position.z-this.root.position.z,d=Math.hypot(dx,dz)||1;
    const target=this.safePoint(r.root.position.x+dx/d*1.1,r.root.position.z+dz/d*1.1,r);
    r.route=this.path(r.root.position,target,r);r.destination=r.route.shift()||null;if(r.destination)rigPlay(r,'walk');
   }
  }
  if(this.blockedFor>12&&!['bed','wakeExit'].includes(this.arrival)){this.action=null;this.destination=null;this.route=[];this.state='idle';this.idleFor=3;this.room.target.visible=false;this.clearReport();this.callbacks.mode?.(null);this.play('idle');this.ballCarried=false;this.ballPickup=null;this.room.ball.position.y=this.room.ball.scale.x*.12;this.status('Il attend que le passage se libère.');}
 }
 walkTo(point){if(!this.ready||this.paused||this.activeRig?.away)return false;if(this.social?.participant(this.activeRig))this.social.stop(this);if(this.resting){this.beginWake(true,{point:point.clone()});return true;}if(this.action||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;this.move(this.bounded(point.x,point.z),1.25,'roam',true);this.status(this.outside?'Il explore le jardin':'Il explore…');return true;}
 turnTo(point,dt){const x=point.x-this.root.position.x,z=point.z-this.root.position.z;if(Math.hypot(x,z)<.02)return;const a=Math.atan2(x,z);this.root.rotation.y+=angleDelta(this.root.rotation.y,a)*Math.min(1,dt*9);}
 toggleOuting(){
  if(this.outside){this.returnHome();return true;}
  const pet=this.pets.find(p=>p.id===this.activeRig?.petId);
  if(!pet||pet.xp<OUTING_XP||pet.health||this.resting||this.action||this.state==='waking'||this.state==='sleepJourney'||(this.state==='travel'&&this.arrival==='wakeExit'))return false;
  this.social?.stop(this);
  this.garden??=createGarden(this.scene);this.garden.group.visible=true;
  this.homePosition=this.root.position.clone();this.homeAngle=this.root.rotation.y;this.outside=true;
  this.room.group.visible=false;this.room.target.visible=false;
  for(const rig of this.rigs)rig.root.visible=rig===this.activeRig;
  this.root.position.set(.1,.015,1.9);this.root.rotation.y=Math.PI;
  this.destination=null;this.route=[];this.state='idle';this.idleFor=5;this.play('idle');
  this.status('En balade dans le jardin');this.callbacks.outing?.(true);return true;
 }
 returnHome(){
  if(!this.outside)return;
  this.outside=false;this.garden.group.visible=false;this.room.group.visible=true;this.root.position.copy(this.homePosition);this.root.rotation.y=this.homeAngle;
  for(const rig of this.rigs)rig.root.visible=!rig.away;
  this.destination=null;this.route=[];this.state='idle';this.idleFor=3;this.play('idle');
  this.status('De retour au salon');this.callbacks.outing?.(false);
 }
 requestAction(kind){
 if(!this.ready||this.paused||this.activeRig?.away||this.callbacks.canAction?.(kind)===false)return false;
 if(kind==='outing')return this.toggleOuting();
 if(this.outside)return false;
 const furniture=Object.hasOwn(FURNITURE,kind)?this.room.visits[kind]:null;
 if(furniture?.species&&furniture.species!==this.species)return false;
 if(this.social?.participant(this.activeRig))this.social.stop(this);
 if(kind==='wake'||kind==='sleep'&&this.resting){if(!this.resting)return false;this.beginWake(true);return true;}
 if(this.resting){this.beginWake(true,{kind});return true;}
 if(this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;
 if(this.action){
  if(this.state==='aim'&&kind==='play'){this.launch(this.bounded(-1.25+Math.random()*2.5,.4+Math.random()*1.75));return true;}
  if(this.state==='aim'){this.cancelAction();return this.requestAction(kind);}
  if(this.state==='care'&&kind===this.action){this.stroke(.23);return true;}
  this.status('Un instant, il est occupé…');return false;
 }
 if(kind!=='play'&&!Object.hasOwn(ACTIONS,kind)&&!furniture)return false;
 this.overview=false;this.callbacks.overview?.(false);this.action=kind;this.destination=null;this.room.target.visible=false;
 if(kind==='play'){this.state='aim';this.play('idle');this.status('Touche le sol pour lancer la balle');this.clearReport();this.callbacks.mode?.('play');return true;}
 if(furniture){
  const point=furniture.inside?furniture.point:this.safePoint(furniture.point.x,furniture.point.z);
  if(point.distanceTo(furniture.point)>.42||!this.path(this.root.position,point).length){this.action=null;this.status('Le passage est bloqué.');return false;}
  this.status(FURNITURE[kind][0]);this.move(point,1,'furniture');return true;
 }
 this.status(ACTIONS[kind][0]);
 if(kind==='food'){this.room.food.setLevel(1);this.move(this.bowlPoint(this.room.food,'food'),1.15,'action');}
 else if(kind==='water'){this.room.water.setLevel(1);this.callbacks.waterLevel?.(1);this.move(this.bowlPoint(this.room.water,'water'),1.15,'action');}
 else if(kind==='sleep')this.startBedJourney(this.activeRig);
 else if(kind==='wash')this.move(this.safePoint(this.room.washPoint.x,this.room.washPoint.z),1.02,'action');
 else if(kind==='call')this.move(this.bounded(Math.sin(this.angle)*1.8,2.1),2.1,'action');
 else this.beginCare();
 return true;
 }
 beginWake(notify,pending=null){
 if(!this.resting)return;this.resting=false;this.activeRig.resting=false;this.effects.clearSleep(this.activeRig.petId);this.updateLighting();this.callbacks.sleep?.(false);
 if(notify)this.callbacks.wake?.();
 this.pending=pending;this.state='waking';this.timer=1.15;this.destination=null;this.play('rise');this.status('Il se réveille doucement…');this.clearReport();
 }
 // The entire journey belongs to the individual rig, not to the camera or
 // selected animal. Both selected and background animals use this routine.
 bedPose(rig,state){rigPlay(rig,state);if(rig===this.activeRig)this.anim=rig.anim;}
 sleepJourneyStatus(rig){
  if(rig!==this.activeRig)return;
  this.status(({approach:'Il rejoint son panier…',enter:'Il monte dans son panier…',settle:'Il se met à l’aise…',lie:'Il se couche dans son panier…'})[rig.bedJourney.phase]);
 }
 startBedJourney(rig){
  rig.destination=null;rig.route=[];rig.bedJourney={phase:'approach',timer:0,route:[],destination:null,replan:0};
  this.state='sleepJourney';this.destination=null;this.route=[];this.room.target.visible=false;this.bedPose(rig,'walk');this.sleepJourneyStatus(rig);
 }
 advanceBedJourney(rig,dt){
  const j=rig.bedJourney;if(!j)return;
  const phase=p=>{j.phase=p;this.sleepJourneyStatus(rig);};
  if(j.phase==='approach'){
   j.replan=Math.max(0,j.replan-dt);
   if(!j.destination&&j.replan<=0){
    j.route=this.path(rig.root.position,rig.bed.approach,rig);j.destination=j.route.shift()||null;j.replan=.60;
   }
   if(!j.destination){this.bedPose(rig,'idle');return;}
   const result=this.stepRig(rig,j.destination,1.02,dt);
   if(result==='blocked'){j.destination=null;j.route=[];this.bedPose(rig,'idle');return;}
   this.bedPose(rig,'walk');
   if(result==='arrived'){j.destination=j.route.shift()||null;if(!j.destination){phase('enter');}}
  }else if(j.phase==='enter'){
   const result=this.stepRig(rig,rig.bed.point,.64,dt);
   this.bedPose(rig,result==='blocked'?'idle':'walk');
   if(result==='arrived'){phase('settle');j.timer=.48;this.bedPose(rig,'idle');}
  }else if(j.phase==='settle'){
   rig.root.rotation.y+=angleDelta(rig.root.rotation.y,rig.bed.angle)*Math.min(1,dt*12);
   j.timer-=dt;if(j.timer<=0){phase('lie');j.timer=1.52;this.bedPose(rig,'lie');}
  }else if(j.phase==='lie'){
   j.timer-=dt;if(j.timer<=0)this.finishSleep(rig);
  }
 }
 finishSleep(rig=this.activeRig){
  rig.bedJourney=null;rig.root.position.copy(rig.bed.point);rig.root.rotation.y=rig.bed.angle;rig.resting=true;this.bedPose(rig,'sleep');
  if(rig===this.activeRig){
   this.resting=true;this.state='sleeping';this.action=null;this.clearReport();this.callbacks.mode?.(null);this.callbacks.sleep?.(true);
   this.status(this.rigs.every(r=>r.resting)?'Il s’est endormi · lumière éteinte':'Il s’est endormi dans son panier');
  }
  this.updateLighting();
  // Pass the actual animal's ID: the player may be caring for someone else.
  this.callbacks.complete?.('sleep',rig.petId);
 }
 beginCare(){
 this.state='care';this.careValue=0;this.careTimer=this.action==='wash'?45:20;this.strokeClock=0;this.carePoint=null;this.play(this.action==='love'?'happy':'idle');this.status(ACTIONS[this.action][1]);
 this.report(this.action==='love'?'Caresses':'Brossage',0);this.callbacks.mode?.(this.action);
 if(this.action==='wash'){this.effects.brushAt(this.backPoint(),this.root,0,this.brushScale());this.status('Fais glisser ton doigt sur le pelage');}
 }
 backPoint(){return this.root.localToWorld(new T.Vector3(0,(this.species==='dog'?.82:.427)*this.growth.factor,-(this.species==='dog'?.14:.098)*this.growth.factor));}
 brushScale(){return this.species==='dog'?Math.max(.7,this.growth.factor):Math.max(.48,.75*this.growth.factor);}
 headPoint(){return this.headBone?.getWorldPosition(new T.Vector3())||this.backPoint();}
 stroke(amount,point=null){
 if(this.state!=='care'||this.paused)return;
 this.careTimer=this.action==='wash'?45:20;this.careValue=Math.min(1,this.careValue+amount);const p=point||this.backPoint();this.carePoint=p.clone();
 if(this.action==='love'){
  this.play('happy');if(this.strokeClock<=0){this.effects.emitHeart(this.headPoint().add(new T.Vector3(0,.13,0)));this.strokeClock=.22;}
 }else{
  this.effects.brushAt(p,this.root,performance.now()/1000,this.brushScale());
  if(this.strokeClock<=0){this.effects.scrub(p,this.root,this.brushScale());this.strokeClock=.09;}
 }
 this.report(this.action==='love'?'Caresses':'Brossage',this.action==='wash'?this.careValue*.7:this.careValue);
 if(this.careValue>=1){
  if(this.action==='wash'){this.state='rinse';this.timer=2.3;this.status('Rinçage puis séchage…');this.room.brush.position.copy(this.room.brushHome);this.room.brush.rotation.set(0,0,0);this.room.brush.scale.setScalar(1);this.report('Rinçage',.7,false);}
  else{this.state='careFinish';this.timer=.85;this.status('Il a adoré tes caresses !');this.report('Caresses terminées',1,false);}
 }
 }
 beginFurniture(){
  const furniture=this.room.visits[this.action];
  this.state='furniture';this.visit={phase:furniture.inside?'enter':'stay',timer:0,blocked:0};
  if(furniture.inside){this.play('walk');return;}
  this.stayAtFurniture(furniture);
 }
 stayAtFurniture(furniture){
  const [,message,duration,pose]=FURNITURE[this.action];
  this.visit.phase='stay';this.visit.timer=duration;this.status(message);this.play(pose);
  if(this.action==='window')this.room.rain.visible=true;
  if(this.action==='cushion')this.root.position.y=furniture.point.y;
 }
 advanceFurniture(dt){
  const furniture=this.room.visits[this.action],visit=this.visit;
  if(visit.phase==='stay'){
   if(furniture.lookAt){this.turnTo(furniture.lookAt,dt);this.room.animateRain(dt);}
   visit.timer-=dt;if(visit.timer>0)return;
   if(!furniture.inside){this.finishFurniture();return;}
   visit.phase='exit';visit.blocked=0;this.play('walk');return;
  }
  const entering=visit.phase==='enter';
  const result=this.stepRig(this.activeRig,entering?furniture.inside:furniture.point,.70,dt);
  visit.blocked=result==='blocked'?visit.blocked+dt:0;
  if(result==='arrived'){if(entering)this.stayAtFurniture(furniture);else this.finishFurniture();}
  else if(visit.blocked>5){
   if(entering){visit.phase='exit';visit.blocked=0;}
   else{this.root.position.copy(this.safePoint(furniture.point.x,furniture.point.z));this.finishFurniture();}
  }
 }
 finishFurniture(){
  this.visit=null;this.room.rain.visible=false;this.action=null;this.state='idle';
  this.root.position.y=.015;this.idleFor=4;this.play('idle');this.status('Il explore sa maison.');
 }
 beginTimed(){
 this.room.target.visible=false;
 if(this.action==='wash'){this.beginCare();return;}
 this.state='interact';this.timer=ACTIONS[this.action][2];this.interactDuration=this.timer;this.status(ACTIONS[this.action][1]);this.play(['food','water'].includes(this.action)?'idle':ACTIONS[this.action][3]);
 this.turnTarget=this.action==='food'?this.room.food.group.position:this.action==='water'?this.room.water.group.position:this.action==='call'?this.camera.position:null;
 if(this.turnTarget&&['food','water'].includes(this.action))this.root.rotation.y=Math.atan2(this.turnTarget.x-this.root.position.x,this.turnTarget.z-this.root.position.z);
 }
 launch(point){
 if(this.state!=='aim')return;
 const dest=this.bounded(point.x,point.z);this.room.ball.scale.setScalar(ballScale(this.activeRig));this.room.ball.position.y=.12*this.room.ball.scale.x;this.playRound=0;this.ballMotion={from:this.room.ball.position.clone(),to:dest.clone(),elapsed:0,duration:.92,hop:.85};
 this.status('Il court après la balle !');this.clearReport();this.callbacks.mode?.(null);this.goBall(dest);
 }
 goBall(dest){
 const direction=dest.clone().sub(this.root.position);direction.y=0;if(direction.lengthSq()<.001)direction.set(0,0,1);direction.normalize();
 const distance=approachDistance(this.activeRig),angle=Math.atan2(direction.x,direction.z);
 let approach=null;
 for(const turn of [0,.45,-.45,.9,-.9,1.55,-1.55,Math.PI]){
  const candidate=new T.Vector3(dest.x-Math.sin(angle+turn)*distance,.015,dest.z-Math.cos(angle+turn)*distance);
  if(candidate.distanceTo(this.bounded(candidate.x,candidate.z))>.035)continue;
  if(this.path(this.root.position,candidate).length){approach=candidate;break;}
 }
 if(!approach){this.action=null;this.state='idle';this.idleFor=3;this.play('idle');this.status('Le passage vers la balle est bloqué.');this.callbacks.mode?.(null);return;}
 this.move(approach,this.species==='dog'?2.35:2.08,'ball');
 }
 grab(){
 // Wait for the thrown toy to actually land before pawing or picking it up.
 this.state='grab';this.timer=this.species==='dog'?1.0:1.25;this.play('idle');this.grabStarted=false;this.turnTarget=this.room.ball.position;
 }
 afterGrab(){
 this.turnTarget=null;this.ballPickup=null;
 if(this.species==='dog'){
  this.ballCarried=true;this.status('Il te rapporte la balle !');this.move(this.bounded(Math.sin(this.angle)*1.55,2.08),2.25,'returnBall');
 }else if(this.playRound===0){
  this.playRound++;const dest=this.bounded(this.room.ball.position.x+(Math.random()>.5?1:-1)*1.1,this.room.ball.position.z+.55);
  this.ballMotion={from:this.room.ball.position.clone(),to:dest.clone(),elapsed:0,duration:.75,hop:.16};this.status('Il rebondit après son jouet !');this.goBall(dest);
 }else{this.state='careFinish';this.timer=.8;this.play('happy');this.status('Il a bien joué !');}
 }
 dropBall(){
 this.ballCarried=false;this.ballPickup=null;const from=this.room.ball.position.clone(),direction=new T.Vector3(Math.sin(this.root.rotation.y),0,Math.cos(this.root.rotation.y)),to=from.clone().addScaledVector(direction,.27);
 to.x=clamp(to.x,this.room.bounds.minX,this.room.bounds.maxX);to.z=clamp(to.z,this.room.bounds.minZ,this.room.bounds.maxZ);
 this.ballMotion={from,to,elapsed:0,duration:.42,hop:.07};this.state='careFinish';this.timer=.9;this.play('happy');this.status('Il te rend la balle !');
 }
 updateBall(dt){
 const floor=.12*this.room.ball.scale.x;
 if(this.ballMotion){const b=this.ballMotion;b.elapsed+=dt;const v=Math.min(1,b.elapsed/b.duration),ease=1-Math.pow(1-v,1.5);this.room.ball.position.lerpVectors(b.from,b.to,ease);this.room.ball.position.y=(1-v)*b.from.y+v*floor+Math.sin(Math.PI*v)*b.hop;this.room.ball.rotation.x+=dt*8;if(v>=1){this.room.ball.position.y=floor;this.ballMotion=null;}}
 if(this.ballPickup){const p=this.ballPickup;p.elapsed+=dt;const v=clamp(p.elapsed/.48,0,1),target=gripPosition(this.activeRig);this.room.ball.position.lerpVectors(p.from,target,v*v*(3-2*v));}
 if(this.ballCarried){this.room.ball.position.copy(gripPosition(this.activeRig));}
 }
 finishAction(){
 const action=this.action;this.action=null;this.turnTarget=null;this.state='idle';this.idleFor=3;if(action==='food')this.room.food.setLevel(0);if(action==='water'){this.room.water.setLevel(0);this.callbacks.waterLevel?.(0);}this.room.target.visible=false;this.effects.clearWash();this.ballCarried=false;this.ballPickup=null;if(action==='love'){this.effects.burstHearts(this.headPoint().add(new T.Vector3(0,.15,0)));this.play('happy');}else this.play('idle');this.feeding=null;this.clearReport();this.callbacks.mode?.(null);this.status(action==='wash'?'Tout propre !':'Tout content !');if(action)this.callbacks.complete?.(action);
 }
 cancelAction(){
 if(!this.action||!['aim','care'].includes(this.state))return false;
 this.action=null;this.state='idle';this.turnTarget=null;this.idleFor=4;this.effects.clearWash();this.play('idle');this.clearReport();this.callbacks.mode?.(null);this.status('Interaction interrompue');return true;
 }
 rayAt(e){const r=this.canvas.getBoundingClientRect();const ndc=new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);this.ray.setFromCamera(ndc,this.camera);}
 hitPet(e,previous=null){
  if(!this.ready)return null;this.rayAt(e);const hit=this.ray.intersectObject(this.model,true)[0]?.point;if(hit)return hit;
  if(this.action!=='wash'||this.state!=='care')return null;
  const r=this.canvas.getBoundingClientRect(),to={x:e.clientX,y:e.clientY},from=previous||to;
  this.root.updateMatrixWorld(true);this.camera.updateMatrixWorld(true);
  const points=[this.backPoint(),this.headPoint()];
  for(const name of ['Hips','Spine','Chest','Neck1']){const bone=this.model.getObjectByName(name);if(bone)points.push(bone.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.045*this.brushScale(),0)));}
  const samples=points.map(point=>{const p=point.clone().project(this.camera);return {point,x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,visible:p.z>=-1&&p.z<=1};});
  const match=nearestBrushSample(samples,from,to,Math.min(43,Math.max(29,r.width*.085)));return match?.point||null;
 }
 tap(e){
 if(!this.ready||this.paused)return;this.rayAt(e);
 if(this.outside){const p=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(p)this.walkTo(p);return;}
 if(this.state==='aim'){const target=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(target)this.launch(target);return;}
 if(this.state==='care'){const p=this.hitPet(e);if(p)this.stroke(.21,p);return;}
 for(const r of this.rigs)if(!r.away&&r!==this.activeRig&&(!this.action||this.action==='sleep')&&this.ray.intersectObject(r.model,true).length){this.callbacks.select?.(r.petId);return;}
 if(this.activeRig?.away)return;
 if(this.ray.intersectObject(this.model,true).length){if(this.resting)this.beginWake(true);else if(this.requestAction('love'))this.stroke(.19);return;}
 if(this.ray.intersectObject(this.room.ball,true).length){this.requestAction('play');return;}
 for(const [kind,furniture] of Object.entries(this.room.visits)){
  if((!furniture.species||furniture.species===this.species)&&this.ray.intersectObject(furniture.object,true).length){this.requestAction(kind);return;}
 }
 const point=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(!point||point.x<this.room.bounds.minX-.5||point.x>this.room.bounds.maxX+.5||point.z<-2.9||point.z>3.2)return;
 if(point.distanceTo(this.room.food.group.position)<.4){this.requestAction('food');return;}
 if(point.distanceTo(this.room.water.group.position)<.4){this.requestAction('water');return;}
 if(point.distanceTo(this.bedSlot.point)<.8){this.requestAction('sleep');return;}
 if(point.distanceTo(this.room.washPoint)<.64){this.requestAction('wash');return;}
 this.walkTo(point);
 }
 arrive(){
 const arrival=this.arrival;this.destination=null;this.room.target.visible=false;
 if(arrival==='wakeExit'){
  this.state='idle';this.play('idle');this.idleFor=3;this.status('Il est réveillé !');const next=this.pending;this.pending=null;if(next?.kind)this.requestAction(next.kind);else if(next?.point)this.walkTo(next.point);return;
 }
 if(arrival==='ball'){this.grab();return;}
 if(arrival==='returnBall'){this.dropBall();return;}
 if(arrival==='action'){this.beginTimed();return;}
 if(arrival==='furniture'){this.beginFurniture();return;}
 this.state='idle';this.idleFor=3.5;this.play('idle');this.status(this.outside?'Il observe le jardin':'Il observe les alentours');
 }
 animate(dt,now){
 if(this.activeRig){restoreFeedingPose(this.activeRig);applyGrowth(this.activeRig,this.growth,Math.min(1,dt*1.1));}
 if(!this.outside)this.social?.update(this,dt);
 if(this.state==='sleepJourney'){this.advanceBedJourney(this.activeRig,dt);}
 else if(this.state==='furniture'){this.advanceFurniture(dt);}
 else if(this.state==='social'){/* Moved by the social scheduler; mixer still updates below. */}
 else if(this.state==='travel'){
  if(!this.destination)this.retryActive(dt);
  else{
   const result=this.stepRig(this.activeRig,this.destination,this.speed,dt);
   if(result==='arrived'){this.blockedFor=0;if(this.route.length)this.destination=this.route.shift();else this.arrive();}
   else if(result==='blocked')this.retryActive(dt);
   else{this.blockedFor=0;this.play(this.speed>1.8?'run':'walk');}
  }
 }else if(this.state==='waking'){this.timer-=dt;if(this.timer<=0)this.move(this.bedSlot.approach,.68,'wakeExit');}
 else if(this.state==='interact'){if(this.turnTarget)this.turnTo(this.turnTarget,dt);this.timer-=dt;if(this.timer<=0)this.finishAction();}
 else if(this.state==='grab'){
  if(this.turnTarget)this.turnTo(this.turnTarget,dt);
  if(!this.ballMotion){
   if(!this.grabStarted){this.grabStarted=true;this.play(this.species==='dog'?'eat':'paw');this.status(this.species==='dog'?'Il attrape la balle !':'Il donne un coup de patte !');}
   this.timer-=dt;
   if(this.species==='dog'&&this.timer<=.50&&!this.ballPickup){this.turnTarget=null;this.ballPickup={from:this.room.ball.position.clone(),elapsed:0};this.play('hold');}
   if(this.timer<=0)this.afterGrab();
  }
 }
 else if(this.state==='care'){
  this.strokeClock=Math.max(0,this.strokeClock-dt);this.careTimer-=dt;
  if(this.action==='wash'&&this.carePoint)this.effects.brushAt(this.carePoint,this.root,now*.001,this.brushScale());
  if(this.careTimer<=0)this.cancelAction();
 }else if(this.state==='rinse'){
  this.timer-=dt;const p=1-this.timer/2.3;this.effects.rinse(this.backPoint(),p);this.report('Rinçage',.7+.2*p,false);
  if(this.timer<=0){this.effects.clearWash();this.state='dry';this.timer=1.25;this.play('shake');this.status('Il secoue ses dernières gouttes…');this.report('Séchage',.9,false);}
 }else if(this.state==='dry'){this.timer-=dt;this.report('Séchage',.9+.1*clamp(1-this.timer/1.25,0,1),false);if(this.timer<=0){this.state='careFinish';this.timer=.95;this.report('Toilette terminée',1,false);this.status('Tout propre !');}}
 else if(this.state==='careFinish'){this.timer-=dt;if(this.timer<=0)this.finishAction();}
 else if(this.state==='idle'&&!this.resting){
  this.idleFor-=dt;if(this.idleFor<=0){
   const b=this.walkingBounds(),dest=this.bounded(b.minX+.8+Math.random()*(b.maxX-b.minX-1.6),this.outside?-2.4+Math.random()*5:-.4+Math.random()*2.4);
   this.move(dest,.8+Math.random()*.32);this.status(this.outside?'Il explore le jardin':'Petite balade');
  }
 }
 if(!this.activeRig?.away)this.mixer?.update(dt);
 if(this.state==='interact'&&this.feeding&&['food','water'].includes(this.action)){
  const elapsed=this.interactDuration-this.timer,blend=clamp(Math.min(elapsed/.34,this.timer/.38),0,1);
  clearGrounding(this.activeRig);snapshotFeedingPose(this.activeRig);applyFeedingPose(this.activeRig,this.feeding.weight,elapsed,this.action,blend,this.feeding.pitch);
  const fraction=clamp(1-(elapsed-.25)/Math.max(.5,this.interactDuration-.6),0,1);
  this.room[this.action].setLevel(fraction);
 }
 if(this.activeRig){
  const inBed=this.resting||this.state==='waking'||(this.activeRig.bedJourney&&this.activeRig.bedJourney.phase!=='approach')||(this.state==='travel'&&this.arrival==='wakeExit');
  const feeding=this.state==='interact'&&this.feeding&&['food','water'].includes(this.action);
  if(inBed||feeding)clearGrounding(this.activeRig);else if(!this.activeRig.away)groundRig(this.activeRig,this.outside?this.garden:this.room,dt);
 }
 if(!this.outside){this.animateOthers(dt);this.updateBall(dt);}
 this.root.updateMatrixWorld(true);this.lighting.update(dt);
 for(const rig of this.rigs){if(this.outside||rig.away||(!rig.resting&&!this.social?.napping(rig))){rig.zTimer=0;continue;}rig.zTimer=(rig.zTimer||0)-dt;if(rig.zTimer<=0){const p=rig.headBone.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.20,0));this.effects.emitSleep(p,rig.petId);rig.zTimer=.88;}}
 this.effects.update(dt);
 }
 tick(now){
 if(this.disposed)return;const dt=Math.min(.22,Math.max(0,(now-this.clock)/1000));this.clock=now;
 if(this.ready&&!this.paused&&!this.contextLost&&document.visibilityState==='visible')this.animate(dt,now);
 const aspect=this.camera.aspect||1;
 const bedFocus=this.resting||Boolean(this.activeRig?.bedJourney&&this.activeRig.bedJourney.phase!=='approach');
 const width=this.outside?8:this.room.width,mid=this.outside?0:this.room.floor.position.x;
 const mealFocus=this.state==='interact'&&['food','water'].includes(this.action),bowlFocus=mealFocus?this.room[this.action].group.position:null;
 const groomingFocus=this.action==='wash'&&['care','rinse','dry','careFinish'].includes(this.state),overview=this.overview&&!groomingFocus;
 const wanted=groomingFocus?this.root.position.clone().add(new T.Vector3(0,(this.species==='dog'?.40:.24)*this.growth.factor,.10)):overview?new T.Vector3(mid,.25,-.2):mealFocus?new T.Vector3((this.root.position.x+bowlFocus.x)/2,.40,(this.root.position.z+bowlFocus.z)/2+.13):new T.Vector3(this.root.position.x*(bedFocus?.93:.9),bedFocus?.54:.64,this.root.position.z*(bedFocus?.89:.65)+(bedFocus?.16:.25));
 this.center.lerp(wanted,1-Math.exp(-dt*(mealFocus||groomingFocus?8:4.5)));
 const distance=overview?Math.max(7.5,width/(2*Math.tan(43*Math.PI/360)*aspect)*.93):(groomingFocus?Math.min(this.radius,this.species==='dog'?2.65:2.05):this.radius)*(aspect<.75?1.12:1),angle=overview?-.10:this.angle;
 const desired=this.center.clone().add(this.cameraOffset.set(Math.sin(angle)*distance,distance*(overview?.84:.45),Math.cos(angle)*distance));
 this.camera.position.lerp(desired,this.firstView?1:1-Math.exp(-dt*(mealFocus||groomingFocus?8:5)));this.firstView=false;this.camera.lookAt(this.center);
 if(this.ready&&document.visibilityState==='visible'&&!this.paused&&!this.contextLost)this.renderer.render(this.scene,this.camera);
 this.frame=requestAnimationFrame(t=>{try{this.tick(t);}catch(e){console.error('Animation 3D',e);this.callbacks.error?.(e);}});
 }
 dispose(){this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();for(const rig of this.rigs)rig.mixer.stopAllAction();for(const [name,fn] of Object.entries({pointerdown:this.pointerDown,pointermove:this.pointerMove,pointerup:this.pointerUp,pointercancel:this.pointerCancel,wheel:this.wheel}))this.canvas.removeEventListener(name,fn);this.effects.dispose();this.scene.traverse(o=>{o.geometry?.dispose();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if(!m)continue;for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose?.();}});this.canvas.removeEventListener('webglcontextlost',this.onContextLost);this.canvas.removeEventListener('webglcontextrestored',this.onContextRestored);this.renderer.dispose();this.canvas.remove();}
}
