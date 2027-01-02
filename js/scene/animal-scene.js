import {hasAuroraBed,displaysLegendTrophy} from '../game/levels.js';
import {roamDelay} from '../game/personality.js?v=13.17';
import * as T from '../../vendor/three.module.js';
import {createRoom,createGarden,createToyBall} from './room.js?rev=lampe-haute';
import {updateSpeciesToy,finishSpeciesToy} from './species-toys.js?rev=finitions-jouets';
import {cityAreaName,createCityArea} from './city-areas.js?rev=activites-place';
import {fitBoardingShadows} from './boarding-yard.js';
import {newYearFireworksAt} from './new-year-fireworks.js?rev=activites-place';
import {drawVisitorGroup} from './city-visitors.js?rev=especes';
import {RoomLighting} from './lighting.js?rev=ciel-etoile';
import {OutdoorWeather,WEATHER_LABELS} from './weather.js?rev=meteo-saison';
import {encodePhoto} from './scene-photo.js?v=13.17';
import {CareEffects} from './care-effects.js?rev=gouttes-douche';
import {makeRig,getTemplate,applyGrowth,rigPlay,groundRig,clearGrounding,updateRigAnimation} from './rig.js?rev=chapeau-volume';
import {growth} from '../game/profile.js?v=13.17';
import {ballScale,gripPosition,approachDistance} from './ball.js?v=13.17';
import {nearestBrushSample} from './grooming.js?v=13.17';
import {SocialPlay} from './social-play.js?rev=litiere-visite';
import {petRadius,petObstacles,canMoveBetweenPets} from './animal-avoidance.js?v=13.17';
import {clearSegment,floorPath,nearestFree} from './navigation.js?v=13.17';
import {feedingTarget,applyFeedingPose,snapshotFeedingPose,restoreFeedingPose} from './feeding.js?v=13.17';
import {OUTING_XP} from '../game/household.js?v=13.17';
import {isDeceased,isUnavailable} from '../game/health.js?v=13.17';
import {ballFor,COATS,coatFor,ITEMS,PONY_MANES,toyFor} from '../game/catalog.js?rev=jouets';
import {createPet} from '../game/pet.js?rev=paliers';
import {WasteDisplay} from './cleaning.js?rev=litiere-visite';
import {applyCoatDirt,coatDirtLevels} from './coat-dirt.js?v=13.17';
import {setContestRibbonHidden,syncAccessories} from './accessories.js?rev=chapeau-volume';
import {createContestArena} from './contest-arena.js?rev=rubans-portes';

const clamp=T.MathUtils.clamp;
const SESSION_THROWS=3;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const forward=new T.Vector3(0,0,1);
function strollPose(rig){
 if(!rig||Math.random()>=.42)return 'idle';
 if(rig.species==='pony')return rig.outside&&(!rig.cityPlace||rig.cityPlace==='park')?'eat':'lie';
 return 'sit';
}
const lookDirection=new T.Vector3(),lookRotation=new T.Quaternion(),lookOffset=new T.Quaternion();

function restoreFireworksPose(rig){
 if(!rig?.fireworksHead)return;
 rig.headBone.quaternion.copy(rig.fireworksHead);
 rig.fireworksHead=null;
}

function aimAtFireworks(rig,target,dt){
 const head=rig.headBone;
 if(!head)return;
 rig.fireworksHead=head.quaternion.clone();
 lookDirection.copy(target);
 head.worldToLocal(lookDirection).normalize();
 lookRotation.setFromUnitVectors(forward,lookDirection);
 rig.fireworksBlend=T.MathUtils.lerp(rig.fireworksBlend??0,1,1-Math.exp(-dt*5));
 lookOffset.identity().rotateTowards(lookRotation,.82*rig.fireworksBlend);
 head.quaternion.multiply(lookOffset);
}

const ACTIONS={food:['Vers la gamelle…','Bon appétit !',3.3,'eat'],water:['Vers son eau…','Il se désaltère…',3,'eat'],wash:['Il rejoint son tapis de toilette…','Brosse doucement son pelage',0,'idle'],love:['Un petit câlin','Caresse doucement son pelage',0,'happy'],sleep:['Il rejoint son panier…','Il s’installe…',1.45,'lie'],call:['Il vient vers toi…','Il est près de toi !',.8,'happy']};
ACTIONS.kitchenMeal=['Direction la cuisine…','Il déguste son plat !',4.2,'eat'];

const FURNITURE={
 carton:['Vers le carton…','Il se cache dans le carton.',6,'idle'],
 cushion:['Vers le coussin…','Il se repose sur le coussin.',8,'sleep'],
 window:['Vers la fenêtre…','Il regarde par la fenêtre.',9,'idle'],
 'reading-nook':['Vers le coin détente…','Il se repose dans le coin détente.',5,'lie'],
 'play-room':['Vers la salle de jeux…','Il découvre la salle de jeux.',4,'happy'],
 'garden-bench':['Vers le banc…','Il se repose près du banc.',5,'lie'],
 'practice-rail':['Vers la barre d’exercice…','Il trotte le long de la barre.',0,'happy','Il a terminé son exercice !'],
 'garden-flowers':['Vers la jardinière…','Il renifle les fleurs.',4,'sniff'],
 'garden-fountain':['Vers la fontaine…','Il écoute le bruit de l’eau.',4,'idle'],
 'garden-pergola':['Vers la pergola…','Il se repose à l’ombre.',5,'lie'],
 'garden-kennel':['Vers la niche…','Il se repose dans sa niche.',6,'lie'],
 'garden-tunnel':['Vers le tunnel…','Il traverse le tunnel.',0,'happy','Il est ressorti du tunnel !'],
 'garden-cat-tree':['Vers l’arbre à chat…','Il observe le jardin depuis son perchoir.',5,'sit'],
 'garden-agility':['Vers le parcours…','Il slalome entre les piquets !',0,'happy','Parcours terminé !'],
 'garden-birdbath':['Vers le bain d’oiseaux…','Il observe les reflets dans l’eau.',4,'idle'],
 'garden-lavender':['Vers la lavande…','Il renifle la lavande.',3,'sniff'],
 'orchard-tree':['Vers le pommier…','Il renifle autour du pommier.',3,'sniff'],
 'meadow-bench':['Vers le banc…','Il se repose près du banc.',5,'lie'],
 'city-pond':['Vers l’étang…','Il observe les reflets dans l’étang.',4,'idle'],
 'city-fountain':['Vers la fontaine…','Il écoute le bruit de l’eau.',4,'idle'],
 'city-shells':['Vers les coquillages…','Il renifle les coquillages.',3,'sniff'],
 'city-lounger':['Vers le transat…','Il se repose sur le transat.',7,'lie'],
 'city-water':['Vers le bord de l’eau…','Il barbote dans les petites vagues !',4,'happy']
};
const GARDEN_ACTIONS=[
 {id:'garden-kaninhop',label:'S’entraîner au kaninhop',expansion:0,species:['rabbit']},
 {id:'garden-cat-tree',label:'Grimper dans l’arbre à chat',species:['cat']},
 {id:'garden-kennel',label:'Se reposer dans la niche',species:['dog']},
 {id:'garden-tunnel',label:'Traverser le tunnel',species:['cat','dog','rabbit']},
 {id:'garden-agility',label:'Faire le parcours d’agilité',species:['dog']},
 {id:'garden-bench',label:'Faire une pause au banc du jardin',expansion:1},
 {id:'practice-rail',label:'Trotter le long de la barre',expansion:2,species:['pony']},
 {id:'orchard-tree',label:'Renifler près du pommier',expansion:3},
 {id:'meadow-bench',label:'Se reposer dans la prairie',expansion:4},
 {id:'garden-flowers',label:'Renifler les fleurs'},
 {id:'garden-fountain',label:'Observer la fontaine'},
 {id:'garden-pergola',label:'Se reposer sous la pergola'},
 {id:'garden-birdbath',label:'Observer le bain d’oiseaux'},
 {id:'garden-lavender',label:'Renifler la lavande'}
];
const gardenItems=new Map(ITEMS.filter(item=>item.garden).map(item=>[item.id,item.garden]));

export function gardenActions(house,species){
 if(!house||!species)return [];
 return GARDEN_ACTIONS.filter(({id,species:allowed,expansion})=>{
  if(allowed&&!allowed.includes(species))return false;
  if(expansion!==undefined)return house.expansion>=expansion;
  return house.equipped.includes(id)&&house.expansion>=(gardenItems.get(id).expansion??0);
 });
}

for(const item of ITEMS){
 if(item.toy)FURNITURE[item.id]=['Il rejoint son jouet…',item.toy.message,item.toy.duration??3.2,item.toy.pose];
}

export class AnimalScene {
 /**
  * @param {HTMLElement} host
  * @param {Record<string, (...args: any[]) => any> & {kaninhop?: (controls: {ready: boolean} | null) => void}} [callbacks]
  * @param [house] Saved household state used to initialize the scene.
  */
 constructor(host,callbacks={},house={}){
  this.host=host;this.callbacks=callbacks;this.disposed=false;this.ready=false;this.paused=false;
  this.equipped=house.equipped||[];
  this.boarded=(house.boarded??[]).filter(p=>!isUnavailable(p));
  this.finishSelections=house.roomFinishes??{};
  this.angle=-.35;this.radius=4.05;this.overview=false;this.center=new T.Vector3(0,.60,.48);this.cameraOffset=new T.Vector3();this.state='idle';this.idleFor=5;this.action=null;this.drag=null;this.resting=false;this.growth={factor:1,headFactor:1};this.rigs=[];this.friendships=house.friendships||[];this.templates=new Map();this.pets=[];this.route=[];this.expansion=house.expansion||0;this.social=new SocialPlay();
  this.canvas=document.createElement('canvas');
  this.viewTilt=0;this.viewPan=new T.Vector2();this.overviewScale=1;
  this.canvas.style.display='block';
  this.canvas.setAttribute('aria-label','Scène 3D interactive. Touche le sol pour déplacer ton animal ou un objet pour interagir.');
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
  this.waste=new WasteDisplay(this.scene);

  const deviceMemory = Reflect.get(navigator, 'deviceMemory') ?? 8;
  const hardwareConcurrency = navigator.hardwareConcurrency ?? 8;
  const isTouchDevice = window.matchMedia('(pointer:coarse)').matches;

  const lowerCapacity =
      deviceMemory <= 4 ||
      hardwareConcurrency <= 4 ||
      isTouchDevice;

  this.weather=new OutdoorWeather(this.scene,lowerCapacity);
  const hemi=new T.HemisphereLight('rgb(255, 247, 230)','rgb(154, 167, 149)',1.65);this.scene.add(hemi);
  const sun=new T.DirectionalLight('rgb(255, 230, 188)',2.2);sun.position.set(-4.2,6,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:5,bottom:-5,near:.5,far:16});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.shadow.radius=3;this.scene.add(sun);
  const fill=new T.DirectionalLight('rgb(219, 232, 255)',.55);fill.position.set(3,3,-2);this.scene.add(fill);
  this.room=createRoom(this.scene,{expansion:this.expansion,equipped:house.equipped||[],count:house.pets?.length||1,speciesBySlot:house.pets?.map(p=>p.species),auroraBeds:house.pets?.map(hasAuroraBed),legendTrophies:house.pets?.map(displaysLegendTrophy),kitchen:Boolean(house.kitchen),bathroom:house.bathroom,roomFinishes:house.roomFinishes});this.lighting=new RoomLighting(this.scene,this.room,hemi,sun,fill);this.effects=new CareEffects(this.scene,this.room);this.room.water.setLevel(house.waterLevel??1);
  this.root=new T.Group();this.root.position.set(.1,.015,.7);this.root.rotation.y=.72;this.scene.add(this.root);
  this.ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));this.plane=new T.Plane(new T.Vector3(0,1,0),0);
  this.host.replaceChildren(this.canvas);
  this.contextLost=false;this.onContextLost=e=>{e.preventDefault();this.contextLost=true;if(this.action==='kitchenMeal')this.finishAction(false);this.finishContest(false);this.callbacks.contextLost?.();};this.onContextRestored=()=>{this.contextLost=false;this.resize(true);this.callbacks.contextRestored?.(this.ready);};
  this.canvas.addEventListener('webglcontextlost',this.onContextLost);this.canvas.addEventListener('webglcontextrestored',this.onContextRestored);
  const touches=new Map();this.cameraTouches=touches;
  this.pointerDown=e=>{
   if(this.paused||this.contest||(e.button!==0&&e.pointerType==='mouse'))return;
   if(e.pointerType==='touch'){
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    this.canvas.setPointerCapture?.(e.pointerId);
    if(touches.size>1){this.drag=null;return;}
   }
   const care=this.state==='care';this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,care};this.canvas.setPointerCapture?.(e.pointerId);
  };
  this.pointerMove=e=>{
   if(this.paused||this.contest)return;
   if(touches.has(e.pointerId)){
    const old=touches.get(e.pointerId),next={x:e.clientX,y:e.clientY};
    touches.set(e.pointerId,next);
    if(touches.size===2){
     const [,other]=[...touches].find(([id])=>id!==e.pointerId);
     const before=Math.hypot(other.x-old.x,other.y-old.y),after=Math.hypot(other.x-next.x,other.y-next.y);
     if(before>8&&after>8)this.zoom(4*Math.log(before/after));
     this.panView((next.x-old.x)/2,(next.y-old.y)/2);return;
    }
   }
   if(!this.drag||e.pointerId!==this.drag.id)return;const d=this.drag,step=Math.hypot(e.clientX-d.lastX,e.clientY-d.lastY);
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>8)d.moved=true;
   if(d.care&&this.state==='care'&&step>2){const now=performance.now();if(now-(d.checkedAt||0)>65){d.checkedAt=now;d.hit=this.hitPet(e,{x:d.lastX,y:d.lastY});}if(d.hit)this.stroke(Math.min(this.action==='wash'?.18:.13,step*(this.action==='wash'?.0045:.003)),d.hit);}
   else if(d.moved&&!d.care){
    const dx=e.clientX-d.lastX,dy=e.clientY-d.lastY;
    if(e.shiftKey)this.panView(dx,dy);else this.orbitView(-dx*.006,dy*.005);
   }
   d.lastX=e.clientX;d.lastY=e.clientY;
  };
  this.pointerUp=e=>{touches.delete(e.pointerId);if(!this.drag||this.drag.id!==e.pointerId)return;const d=this.drag;this.drag=null;if(this.paused)return;if(d.care&&this.state==='care'){if(!d.moved){const p=this.hitPet(e);if(p)this.stroke(.21,p);}}else if(!d.moved)this.tap(e);};
  this.pointerCancel=e=>{touches.delete(e.pointerId);if(this.drag?.id===e.pointerId)this.drag=null;};
  this.cameraKey=e=>{
   if(this.paused||this.contest||e.ctrlKey||e.altKey||e.metaKey)return;
   switch(e.key){
    case 'Home':this.focusHome();break;
    case '+':case '=':this.zoom(-.65);break;
    case '-':this.zoom(.65);break;
    case 'ArrowLeft':this.orbitView(-.16,0);break;
    case 'ArrowRight':this.orbitView(.16,0);break;
    case 'ArrowUp':this.orbitView(0,.09);break;
    case 'ArrowDown':this.orbitView(0,-.09);break;
    default:return;
   }
   e.preventDefault();
  };
  this.wheel=e=>{e.preventDefault();if(!this.paused&&!this.contest)this.zoom(e.deltaY*.005);};
  for(const [name,fn] of Object.entries({pointerdown:this.pointerDown,pointermove:this.pointerMove,pointerup:this.pointerUp,pointercancel:this.pointerCancel,lostpointercapture:this.pointerCancel,wheel:this.wheel,keydown:this.cameraKey}))this.canvas.addEventListener(name,fn,{passive:false});
  this.fireworksCameraActive=false;
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.host);this.resize();this.clock=performance.now();this.scheduleFrame();
 }

 installRig(rig,pet,index){
  rig.slot=index;rig.bed=this.room.beds[index];rig.away=isUnavailable(pet);rig.deceased=isDeceased(pet);rig.root.visible=!rig.away;this.scene.add(rig.root);this.rigs.push(rig);
  if(pet.resting){rig.root.position.copy(rig.bed.point);rig.root.rotation.y=rig.bed.angle;rigPlay(rig,'sleep');}
  else{const spawns=[[.1,.7],[1.68,.15],[-3.72,.34],[3.72,.42]],v=spawns[index];rig.root.position.copy(this.safePoint(v[0],v[1],rig));rig.root.rotation.y=.72+index;rigPlay(rig,'idle');}
 }

 async loadFamily(pets,activeId,locations=new Map()){
  this.pets=pets;
  for(let i=0;i<pets.length;i++){
   const p=pets[i];this.callbacks.loading?.('Préparation de '+p.name+' ('+(i+1)+'/'+pets.length+')…');const rig=await makeRig(p,this.templates,text=>this.callbacks.loading?.(p.name+" · "+text));if(this.disposed)return;
   this.installRig(rig,p,i);
  }
  if(this.disposed)return;
  for(const rig of this.rigs){
   const location=locations.get(rig.petId);
   if(!rig.away&&!rig.resting&&(location==='garden'||cityAreaName(location)))this.setOutside(rig,true,location==='garden'?null:location);
  }
  this.scene.remove(this.root);this.ready=true;this.activate(activeId,true);this.focusHome();
  this.callbacks.ready?.({animals:pets.length});
 }

 // A shop purchase never recreates WebGL, fetches an animal, or destroys its rig.
 // Build the new room off-scene first; only swap after it has been built successfully.
 reconfigureRoom(house){
  if(this.disposed||!this.ready)throw new Error('La maison n’est pas encore prête.');
  this.social?.stop(this);const staging=new T.Group();let next;
  try{next=createRoom(staging,{expansion:house.expansion,equipped:house.equipped,count:house.pets.length,speciesBySlot:house.pets.map(p=>p.species),auroraBeds:house.pets.map(hasAuroraBed),legendTrophies:house.pets.map(displaysLegendTrophy),kitchen:Boolean(house.kitchen),bathroom:house.bathroom,roomFinishes:house.roomFinishes});}
  catch(e){this.disposeObject(staging);throw e;}
  const old=this.room,oldGarden=this.garden;
  const rabbitCourse=house.pets.some(pet=>pet.species==='rabbit');
  let nextGarden,nextGardenBall;
  try{
   const toysChanged=Object.keys(COATS).some(species=>toyFor(this.equipped,species)?.id!==toyFor(house.equipped,species)?.id);
   if(oldGarden&&(house.expansion!==this.expansion||toysChanged||Boolean(oldGarden.visits['garden-kaninhop'])!==rabbitCourse))nextGarden=createGarden(staging,{expansion:house.expansion,equipped:house.equipped,roomFinishes:house.roomFinishes,rabbitCourse});
   else if(oldGarden&&ballFor(this.equipped).body!==ballFor(house.equipped).body)nextGardenBall=createToyBall(house.equipped);
  }
  catch(e){next.finishes.dispose();this.disposeObject(staging);throw e;}
  this.stopLitterVisit();
  if(this.kaninhop)this.finishKaninhop();
  if(nextGarden){nextGarden.ball.position.copy(oldGarden.ball.position);nextGarden.ball.rotation.copy(oldGarden.ball.rotation);nextGarden.ball.scale.copy(oldGarden.ball.scale);this.scene.add(nextGarden.group);oldGarden.group.removeFromParent();this.garden=nextGarden;oldGarden.finishes.dispose();this.disposeObject(oldGarden.group);}
  if(nextGardenBall){
   const oldBall=this.garden.ball;
   nextGardenBall.position.copy(oldBall.position);nextGardenBall.scale.copy(oldBall.scale);
   this.garden.group.add(nextGardenBall);oldBall.removeFromParent();this.disposeObject(oldBall);this.garden.ball=nextGardenBall;
  }
  this.equipped=house.equipped;
  this.finishSelections=house.roomFinishes??{};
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
  this.syncArea();old.finishes.dispose();this.disposeObject(old.group);this.resize();return true;
 }

 reconfigureGarden(equipped){
  if(this.disposed||!this.ready)throw new Error('Le jardin n’est pas encore prêt.');
  if(!this.garden){this.equipped=equipped;return;}
  const staging=new T.Group();
  let next;
  try{next=createGarden(staging,{expansion:this.expansion,equipped,roomFinishes:this.finishSelections,rabbitCourse:this.pets.some(pet=>pet.species==='rabbit')});}
  catch(error){this.disposeObject(staging);throw error;}
  const old=this.garden;
  if(this.kaninhop)this.finishKaninhop();
  this.social?.stop(this);this.stopBall();
  next.ball.position.copy(old.ball.position);next.ball.rotation.copy(old.ball.rotation);next.ball.scale.copy(old.ball.scale);
  this.scene.add(next.group);old.group.removeFromParent();this.garden=next;this.equipped=equipped;
  for(const rig of this.rigs){
   if(this.locationFor(rig)!=='garden')continue;
   if(rig.strollVisit){rig.strollVisit=null;if(rig===this.activeRig)this.action=null;}
   const {x,z}=rig.root.position;
   rig.root.position.copy(this.safePoint(x,z,rig));rig.route=[];rig.destination=null;
   rig.idleFor=3;rigPlay(rig,'idle');
  }
  if(this.location==='garden'){this.destination=null;this.route=[];this.state='idle';this.anim=this.activeRig.anim;this.idleFor=3;}
  this.syncArea();old.finishes.dispose();this.disposeObject(old.group);
 }

 applyFinishes(affected,selections){
  for(const id of affected){
   this.room.finishes.apply(id,selections);
   this.garden?.finishes.apply(id,selections);
  }
  this.finishSelections=selections;
 }
 async addCompanion(pet,house,progress){
  const rig=await makeRig(pet,this.templates,progress);if(this.disposed)throw new Error('La maison a été fermée. Réessaie.');
  const index=house.pets.findIndex(companion=>companion.id===pet.id);
  const old=this.rigs.find(companion=>companion.slot===index);
  const template=old?await this.templates.get(old.species):null;
  if(this.disposed)throw new Error('La maison a été fermée. Réessaie.');
  this.reconfigureRoom(house);
  if(old){this.rigs=this.rigs.filter(companion=>companion!==old);this.releaseCompanion(old,template);}
  this.installRig(rig,pet,index);
  this.pets=house.pets;this.activate(pet.id,true);this.updateLighting(true);return rig;
 }

 releaseCompanion(rig,template){
  const shared=new Set(),owned=new Set();
  function collect(root,resources){
   root?.traverse(object=>{
    if(object.geometry)resources.add(object.geometry);
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
     if(!material)continue;
     resources.add(material);
     for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
    }
    if(object.skeleton)resources.add(object.skeleton);
   });
  }
  collect(template?.scene,shared);collect(rig.model,owned);
  rig.mixer.stopAllAction();rig.root.removeFromParent();
  for(const resource of owned)if(!shared.has(resource))resource.dispose?.();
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
  this.stopBall();this.area.target.visible=false;
  this.social?.stop(this);this.activeRig=rig;this.syncArea();this.overview=false;this.callbacks.overview?.(false);
  this.root=rig.root;
  this.model=rig.model;
  this.headBone=rig.headBone;
  this.species=rig.species;
  if(this.species==='rabbit')this.viewPan?.set(0,0);
  this.anim=rig.anim;
  this.growth=rig.growth;
  this.bedSlot=rig.bed;this.resting=rig.resting;this.action=null;this.destination=null;this.route=[];this.pending=null;this.turnTarget=null;this.area.target.visible=false;this.clearReport();this.callbacks.mode?.(null);this.effects.clearWash();
  if(rig.away){this.state='away';this.status(rig.deceased?'En souvenir de ton compagnon':'Chez le vétérinaire');}
  else if(this.resting){this.state='sleeping';this.play('sleep');this.status(rig.bed.pony?'Se repose sur sa litière':rig.bed.rabbit?'Dort dans son coin douillet':'Dort dans son panier');}
  else if(rig.bedJourney){this.action='sleep';this.state='sleepJourney';this.sleepJourneyStatus(rig);}
  else if(rig===this.litterVisit?.rig){this.action='litter';this.state='litter';this.status('Va à la litière…');}
  else if(rig.strollVisit){this.action=rig.strollVisit.spot.object.name;this.state='strollVisit';this.status(rig.strollVisit.phase==='rest'?rig.strollVisit.restMessage:rig.strollVisit.approachMessage);}
  else{this.state='idle';this.idleFor=3;this.play('idle');this.status(this.outside?this.locationName:'Explore sa maison');}
  this.callbacks.sleep?.(this.resting);this.updateLighting(instant);return true;
 }

 updateFamily(pets,friendships=this.friendships){
  this.pets=pets;this.friendships=friendships;
  for(const rig of this.rigs){
   const pet=pets.find(p=>p.id===rig.petId);if(!pet)continue;
   rig.growth=growth(pet);
   this.updateAvailability(rig,isUnavailable(pet),isDeceased(pet));
   if(rig.away)continue;
   rig.dirtLevels=coatDirtLevels(pet);applyCoatDirt(rig,rig.washProgress);
   syncAccessories(rig,pet);
   if(rig===this.activeRig){this.setGrowth(rig.growth);this.setResting(pet.resting);}
   else if(rig.resting&&!pet.resting){
    rig.resting=false;this.effects.clearSleep(rig.petId);rig.destination=null;rig.route=[];
    rig.waking={phase:'rise',timer:1.15};rigPlay(rig,'rise');
   }
  }
  this.updateLighting();
 }

 updateAvailability(rig,away,deceased=false){
  if(Boolean(rig.away)===away&&Boolean(rig.deceased)===deceased)return;
  const active=rig===this.activeRig;
  if(away)rig.strollVisit=null;
  if(away&&rig===this.litterVisit?.rig)this.stopLitterVisit();
  if(active&&away)this.finishContest(false);
  if(away&&rig.cityPlace==='boarding'&&rig.social)this.areaFor(rig)?.residents?.cancelGroup();
  if(active&&away)this.settleKitchenMeal(false);
  if(active&&away&&this.kaninhop)this.finishKaninhop();
  if(active&&away&&this.action==='training'){this.endTraining();this.callbacks.trainingInterrupted?.();}
  if(away){if(active)this.stopBall();rig.outside=false;rig.cityPlace=null;rig.washProgress=undefined;if(active){this.syncArea();this.effects.clearWash?.();restoreFeedingPose(rig);}}
  if(this.social?.participant(rig))this.social.stop(this);
  rig.away=away;rig.deceased=deceased;rig.root.visible=!away&&this.locationFor(rig)===this.location;rig.resting=false;rig.waking=null;rig.bedJourney=null;
  rig.destination=null;rig.route=[];this.effects.clearSleep(rig.petId);
  if(!away){rig.root.position.copy(this.safePoint(.15,.55,rig));rig.idleFor=3;rigPlay(rig,'idle');}
  if(!active)return;
  this.area.target.visible=false;this.visit=null;
  this.resting=false;this.action=null;this.destination=null;this.route=[];this.pending=null;this.turnTarget=null;
  this.state=away?'away':'idle';this.idleFor=3;this.anim=rig.anim;
  this.callbacks.sleep?.(false);this.callbacks.mode?.(null);this.clearReport();
  this.status(deceased?'En souvenir de ton compagnon':away?'Chez le vétérinaire':'De retour à la maison !');
 }

 updateLighting(instant=false){const home=this.rigs.filter(r=>!r.away);this.lighting.setSleeping(home.length>0&&home.every(r=>r===this.activeRig?this.resting:r.resting),instant);}

 animateOthers(dt,fireworksTarget){
  for(const rig of [...this.rigs,...(this.cityVisitors??[]).map(visitor=>visitor.rig)]){
   if(rig===this.activeRig)continue;
   restoreFireworksPose(rig);
   if(rig.away)continue;
   applyGrowth(rig,rig.growth,Math.min(1,dt*1.1));
   const watching=fireworksTarget&&rig.root.visible&&rig.cityPlace==='square'&&!rig.resting&&!rig.waking&&!rig.bedJourney&&!rig.social&&!this.social?.participant(rig);
   if(rig===this.litterVisit?.rig){/* The litter visit handles movement. */}
   else if(rig.bedJourney)this.advanceBedJourney(rig,dt);
   else if(rig.strollVisit)this.advanceStrollVisit(rig,dt);
   else if(rig.social){/* The social scheduler moves both participants. */}
   else if(watching){
    rig.destination=null;rig.route=[];rigPlay(rig,'idle');this.turnTo(fireworksTarget,dt,rig);
   }
   else if(rig.cityGuest&&this.social?.participant(this.activeRig)){
    rig.destination=null;rig.route=[];rigPlay(rig,'idle');
   }
   else if(rig.waking){
    if(rig.waking.phase==='rise'){rig.waking.timer-=dt;if(rig.waking.timer<=0){rig.waking.phase='exit';rigPlay(rig,'walk');}}
    else{const state=this.stepRig(rig,rig.bed.approach,.68,dt);if(state==='arrived'){rig.waking=null;rigPlay(rig,'idle');rig.idleFor=2;}else if(state==='blocked')rigPlay(rig,'idle');else rigPlay(rig,'walk');}
   }else if(!rig.resting&&rig.root.visible){
    if(rig.destination){
     const result=this.stepRig(rig,rig.destination,.72,dt);
     if(result==='arrived'){rig.destination=rig.route?.shift()||null;rig.blockedFor=0;if(!rig.destination){const pose=strollPose(rig);rigPlay(rig,pose);rig.idleFor=this.roamPause(rig)+(pose==='idle'?0:4);}}
     else if(result==='blocked'){rig.blockedFor=(rig.blockedFor||0)+dt;rigPlay(rig,'idle');if(rig.blockedFor>.65){rig.destination=null;rig.route=[];rig.blockedFor=0;rig.idleFor=.5;}}
     else{rig.blockedFor=0;rigPlay(rig,'walk');}
    }else{
     rig.idleFor-=dt;if(rig.idleFor<=0&&!this.tryStrollActivity(rig)){const dest=this.roamPoint(rig);
      if(dest.distanceTo(rig.root.position)>.65){rig.route=this.path(rig.root.position,dest,rig);rig.destination=rig.route.shift()||null;if(rig.destination)rigPlay(rig,'walk');}
      rig.idleFor=this.roamPause(rig);
     }
    }
   }
   updateRigAnimation(rig,dt);if(!rig.strollVisit&&!rig.resting&&!rig.waking&&!this.inLitter(rig)&&(!rig.bedJourney||rig.bedJourney.phase==='approach'))groundRig(rig,this.areaFor(rig),dt);else clearGrounding(rig);
   if(watching)aimAtFireworks(rig,fireworksTarget,dt);else rig.fireworksBlend=0;
  }
 }

 resize(force=false){
  const w=this.host.clientWidth,h=this.host.clientHeight;
  if(!w||!h||!force&&w===this.lastWidth&&h===this.lastHeight)return;
  this.lastWidth=w;this.lastHeight=h;
  if(this.fireworksCameraActive)this.firstView=true;
  this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);
 }

 setGrowth(g,instant=false){if(!g)return;this.growth=g;if(this.activeRig){this.activeRig.growth=g;if(instant)applyGrowth(this.activeRig,g,1);}}

 setPaused(active){this.paused=active;if(active){this.drag=null;this.cameraTouches?.clear();}else this.resize();}

 setResting(active){if(this.ready&&this.state==='sleeping'&&this.resting&&!active)this.beginWake(false);}

 zoom(delta){
  if(this.overview)this.overviewScale=clamp(this.overviewScale*Math.exp(delta/4),.25,1.3);
  else this.radius=clamp(this.radius*Math.exp(delta/4),2.3,9);
 }
 orbitView(turn,tilt){this.angle=clamp(this.angle+turn,-1.2,1.2);this.viewTilt=clamp(this.viewTilt+tilt,-.35,.85);}
 panView(dx,dy){
  const scale=2*this.camera.position.distanceTo(this.center)*Math.tan(this.camera.fov*Math.PI/360)/Math.max(1,this.canvas.clientHeight);
  const c=Math.cos(this.angle),s=Math.sin(this.angle);
  this.viewPan.x=clamp(this.viewPan.x-(dx*c+dy*s)*scale,-this.area.width,this.area.width);
  this.viewPan.y=clamp(this.viewPan.y+(dx*s-dy*c)*scale,-8,8);
 }

 focusHome(){this.overview=false;this.angle=-.35;this.viewTilt=0;this.viewPan?.set(0,0);this.overviewScale=1;this.radius=3.65+(this.expansion*.28);this.callbacks.overview?.(false);}

 toggleOverview(){if(this.action==='wash'&&['care','rinse','dry','careFinish'].includes(this.state))return false;if(this.overview){this.focusHome();return false;}this.overview=true;this.angle=-.10;this.viewPan?.set(0,0);this.viewTilt=0;this.overviewScale=1;this.callbacks.overview?.(true);return true;}

 status(s){this.callbacks.status?.(s);}

 report(label,value,cancel=true){this.callbacks.progress?.({label,value:clamp(value,0,1),cancel});}

 clearReport(){this.callbacks.progress?.(null);}

 play(state){if(!this.activeRig)return;rigPlay(this.activeRig,state);this.anim=this.activeRig.anim;}

 get area(){return this.activeRig?this.areaFor(this.activeRig):this.room;}
 get location(){return this.locationFor(this.activeRig);}
 get locationName(){return cityAreaName(this.location)||(this.outside?'Jardin':'Salon');}

 locationFor(rig){return rig?.outside?rig.cityPlace??'garden':'room';}

 areaFor(rig){
  if(!rig?.outside)return this.room;
  return rig.cityPlace?this.cityAreas?.get(rig.cityPlace):this.garden;
 }

 petObstacles(rig){
  const actors=[...this.rigs,...(this.cityVisitors??[]).map(visitor=>visitor.rig)];
  return petObstacles(rig,actors.filter(other=>!other.away&&this.locationFor(other)===this.locationFor(rig)));
 }

 walkingBounds(rig=this.activeRig){return this.areaFor(rig).bounds;}

 tryStrollActivity(rig,random=Math.random){
  if(!rig.outside)return false;
  const roll=random(),visits=this.areaFor(rig).visits;
  const water=visits['city-water'];
  if(water&&(rig.species==='pony'?roll<.2:roll>=.25&&roll<.45))return this.startStrollVisit(rig,water);
  if(visits['city-shells']&&roll>=.45&&roll<.65)return this.startStrollVisit(rig,visits['city-shells']);
  if(rig.species==='pony'||roll>=.25)return false;
  const benches=Object.values(visits).filter(visit=>visit.seat);
  benches.sort((a,b)=>a.point.distanceToSquared(rig.root.position)-b.point.distanceToSquared(rig.root.position));
  return benches.some(bench=>this.startStrollVisit(rig,bench));
 }

 strollSpotOccupied(spot){
  return this.action===spot.object.name||this.rigs.some(other=>other.strollVisit?.spot===spot)||this.cityVisitors?.some(({rig:guest})=>guest.strollVisit?.spot===spot);
 }

 startStrollVisit(rig,spot){
  if(this.strollSpotOccupied(spot))return false;
  const route=this.path(rig.root.position,spot.point,rig);
  if(!route.length||route.at(-1).distanceTo(spot.point)>.06)return false;
  const activity=spot.wade||spot.sniff||spot.object.name==='city-lounger'?FURNITURE[spot.object.name]:null;
  const [approachMessage,restMessage,duration,pose]=activity??['Il rejoint le banc.','Il s’assoit sur le banc.',5+Math.random()*3,'sit'];
  rig.strollVisit={spot,route,phase:'approach',timer:0,blocked:0,approachMessage,restMessage,duration,pose};
  rig.route=[];rig.destination=null;rigPlay(rig,'walk');
  if(rig===this.activeRig){
   this.route=[];this.destination=null;this.action=spot.object.name;this.state='strollVisit';
   this.area.target.visible=false;this.anim=rig.anim;this.status(approachMessage);
  }
  return true;
 }

 advanceStrollVisit(rig,dt){
  const visit=rig.strollVisit,{spot,phase}=visit,active=rig===this.activeRig;
  if(phase==='rest'){
   if(spot.seat||spot.sniff)this.turnTo(spot.face??spot.point,dt,rig);
   visit.timer-=dt;
   if(visit.timer<=0){
    visit.phase=spot.sniff?'finished':'exit';visit.timer=0;rigPlay(rig,'walk');
    if(spot.wade)visit.route=[...spot.steps.slice(0,-1).reverse(),spot.point];
   }
   return;
  }
  let arrived=phase==='finished',atSpot=false;
  if(phase==='approach'||spot.wade){
   const result=this.stepRig(rig,visit.route[0],phase==='approach'?.92:.70,dt);
   visit.blocked=result==='blocked'?visit.blocked+dt:0;
   if(result==='arrived'){
    visit.route.shift();
    if(!visit.route.length){
     if(phase==='approach'){atSpot=Boolean(spot.sniff);visit.phase='enter';if(spot.wade)visit.route=spot.steps.slice();}
     else if(phase==='enter')atSpot=true;
     else arrived=true;
    }
   }
  }else if(!arrived){
   const up=phase==='enter',t=Math.min(1,(visit.timer+dt)/.78);
   const next=(up?spot.point:spot.seat).clone().lerp(up?spot.seat:spot.point,t);
   next.y+=Math.sin(Math.PI*t)*.21;
   if(canMoveBetweenPets(rig.root.position,next,this.petObstacles(rig))){
    rig.root.position.copy(next);visit.timer+=dt;visit.blocked=0;
    this.turnTo(up?spot.seat:spot.point,dt,rig);
    if(t===1){atSpot=up;arrived=!up;}
   }else visit.blocked+=dt;
  }
  if(atSpot){
   visit.phase='rest';visit.timer=visit.duration;rigPlay(rig,visit.pose);
   if(active){this.anim=rig.anim;this.status(visit.restMessage);}
  }
  if(!arrived&&visit.blocked<3)return;
  if(!arrived)rig.root.position.copy(this.safePoint(rig.root.position.x,rig.root.position.z,rig));
  rig.strollVisit=null;rig.idleFor=3;rigPlay(rig,'idle');
  if(active){this.action=null;this.state='idle';this.anim=rig.anim;this.idleFor=3;this.status('Il reprend sa balade.');}
 }

 roamPause(rig=this.activeRig){
  const visitor=this.cityVisitors?.find(entry=>entry.rig===rig);
  return roamDelay(visitor?.pet??this.pets.find(pet=>pet.id===rig.petId)??{});
 }

 roamPoint(rig=this.activeRig,random=Math.random){
  const area=this.areaFor(rig),b=area.bounds,start=rig.root.position;
  const reach=rig.temperament?.reach??1;
  for(let attempt=0;attempt<4;attempt++){
   const x=b.minX+.55+random()*(b.maxX-b.minX-1.1);
   const z=area.outdoor?b.minZ+.65+random()*(b.maxZ-b.minZ-1.3):-.75+random()*2.75;
   const next=this.safePoint(start.x+(x-start.x)*reach,start.z+(z-start.z)*reach,rig);
   if(next.distanceTo(start)>.65&&(!rig.lastRoam||next.distanceTo(rig.lastRoam)>.55)){rig.lastRoam=start.clone();return next;}
  }
  return start.clone();
 }

 obstacles(rig=this.activeRig,serving=false,includePets=true){
  const area=this.areaFor(rig);
  const factor=rig?.growth?.factor||1,margin=(rig?.species==='pony'?.70:rig?.species==='dog'?.67:.371)*factor;
  const servingBowl=serving?this.feedingBowl():null;
  const bowlKeys=this.room.kitchenBowl?.group.visible?['food','water','kitchenBowl']:['food','water'];
  const bowls=area.outdoor?[]:bowlKeys.map(key=>{const o=this.room[key],r=o.radius+factor*(rig?.species==='pony'?.31:rig?.species==='dog'?.28:.196);return {id:key,x:o.group.position.x,z:o.group.position.z,r:o===servingBowl&&this.feeding?Math.min(r,this.feeding.forward-.018):r};});
  const furniture=area.furniture.map(c=>c.shape==='rect'?{...c,minX:c.minX-margin,maxX:c.maxX+margin,minZ:c.minZ-margin,maxZ:c.maxZ+margin}:{...c,r:c.r+margin});
  const visitorClearance=rig?.cityGuest?Object.entries(area.visits).filter(([,visit])=>!visit.seat&&!visit.wade&&!visit.sniff).map(([id,{point}])=>({
   id:id+'-approach',x:point.x,z:point.z,r:petRadius(rig)+petRadius(this.activeRig)+.11
  })):[];
  return [...bowls,...furniture,...visitorClearance,...(includePets&&rig?this.petObstacles(rig):[])];
 }

 safePoint(x,z,rig=this.activeRig){
  const p=nearestFree({x,z,y:.015},this.obstacles(rig),this.walkingBounds(rig));return new T.Vector3(p.x,p.y,p.z);
 }

 bounded(x,z){return this.safePoint(x,z);}

 path(start,end,rig=this.activeRig,serving=false){return floorPath(start,end,this.obstacles(rig,serving),this.walkingBounds(rig)).map(p=>new T.Vector3(p.x,p.y??.015,p.z));}

 /** @returns {import('./room.js').FeedingBowl | null} */
 feedingBowl(){
  if(this.action==='kitchenMeal')return this.room.kitchenBowl;
  if(this.action==='food')return this.room.food;
  if(this.action==='water')return this.room.water;
  return null;
 }

 bowlPoint(bowl,kind,front=false){
  this.feeding=feedingTarget(this.activeRig,kind,kind==='water'?.103:.115,bowl.radius,bowl.inner);
  const {x,z}=bowl.group.position,offset=this.feeding.forward;
  return new T.Vector3(x+(front?0:offset),.015,z+(front?offset:0));
 }

 serveKitchenMeal(petId,recipeId){
  const bowl=this.room.kitchenBowl;
  if(!bowl||!this.ready||this.disposed||this.contextLost||this.paused||this.outside||this.resting||
     this.activeRig?.petId!==petId||this.activeRig.away||this.action||this.state==='waking'||
     this.state==='travel'&&this.arrival==='wakeExit')return Promise.resolve(false);
  if(this.social?.participant(this.activeRig))this.social.stop(this);
  this.focusHome();this.action='kitchenMeal';bowl.showMeal(recipeId);
  this.status(ACTIONS.kitchenMeal[0]);
  return new Promise(resolve=>{
   this.kitchenMealDone=resolve;
   this.move(this.bowlPoint(bowl,'food',true),1.48,'action');
  });
 }

 settleKitchenMeal(eaten){
  if(!this.kitchenMealDone)return;
  const resolve=this.kitchenMealDone;this.kitchenMealDone=null;
  const bowl=this.room.kitchenBowl;bowl.setLevel(0);bowl.group.visible=false;
  resolve(eaten);
 }

 stepRig(rig,destination,speed,dt){
  const from=rig.root.position,dir=destination.clone().sub(from),distance=dir.length(),next=distance<.055?destination.clone():from.clone().addScaledVector(dir,Math.min(1,dt*speed/distance));
  if(!canMoveBetweenPets(from,next,this.petObstacles(rig)))return 'blocked';
  const dx=next.x-from.x,dz=next.z-from.z;
  if(Math.hypot(dx,dz)>.001)rig.root.rotation.y+=angleDelta(rig.root.rotation.y,Math.atan2(dx,dz))*Math.min(1,dt*9);
  from.copy(next);
  return distance<.055||from.distanceTo(destination)<.001?'arrived':'moving';
 }

 planActive(){
  const serving=this.arrival==='action'&&Boolean(this.feedingBowl());
  const target=this.arrival==='roam'?this.safePoint(this.goal.x,this.goal.z):this.goal;
  this.route=['bed','wakeExit'].includes(this.arrival)?[target.clone()]:this.path(this.root.position,target,this.activeRig,serving);
  this.destination=this.route.shift()||null;
  this.replanDelay=.6;
  if(this.destination)this.play(this.speed>1.8?'run':'walk');else this.play('idle');
 }

 move(point,speed=1.1,arrival='roam',mark=false){
  this.goal=point.clone();this.speed=speed;this.arrival=arrival;this.state='travel';this.blockedFor=0;this.planActive();
  this.area.target.position.set(point.x,.026,point.z);this.area.target.visible=mark;
 }

 retryActive(dt){
  this.blockedFor=(this.blockedFor||0)+dt;this.replanDelay=(this.replanDelay||0)-dt;
  this.play('idle');
  if(this.replanDelay<=0){
   this.planActive();
   // An awake idle companion that obstructs a requested route moves aside.
   for(const c of this.petObstacles(this.activeRig)){
    const r=c.rig;if(r.resting||r.waking||r.bedJourney||r.strollVisit||r.social||r.destination)continue;
    if(Math.hypot(r.root.position.x-this.root.position.x,r.root.position.z-this.root.position.z)>c.r+.35&&Math.hypot(r.root.position.x-this.goal.x,r.root.position.z-this.goal.z)>c.r+.35)continue;
    const dx=r.root.position.x-this.root.position.x,dz=r.root.position.z-this.root.position.z,d=Math.hypot(dx,dz)||1;
    const target=this.safePoint(r.root.position.x+dx/d*1.1,r.root.position.z+dz/d*1.1,r);
    r.route=this.path(r.root.position,target,r);r.destination=r.route.shift()||null;if(r.destination)rigPlay(r,'walk');
   }
  }
  if(this.blockedFor>12&&!['bed','wakeExit'].includes(this.arrival)){this.settleKitchenMeal(false);this.action=null;this.destination=null;this.route=[];this.state='idle';this.idleFor=3;this.area.target.visible=false;this.clearReport();this.callbacks.mode?.(null);this.play('idle');this.ballCarried=false;this.ballPickup=null;this.area.ball.position.y=this.area.ball.scale.x*.12;this.status('Il attend que le passage se libère.');}
  if(this.state==='idle'&&this.kaninhop)this.finishKaninhop('Le départ du parcours est bloqué.');
 }

 walkTo(point){if(!this.ready||this.paused||this.activeRig?.away)return false;if(this.social?.participant(this.activeRig))this.social.stop(this);if(this.resting){this.beginWake(true,{point:point.clone()});return true;}if(this.action||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;this.move(this.bounded(point.x,point.z),1.25,'roam',true);this.status('Il explore les alentours…');return true;}

 turnTo(point,dt,rig=this.activeRig){const {root}=rig;const x=point.x-root.position.x,z=point.z-root.position.z;if(Math.hypot(x,z)<.02)return;const a=Math.atan2(x,z);root.rotation.y+=angleDelta(root.rotation.y,a)*Math.min(1,dt*9);}

 syncArea(){
  this.outside=Boolean(this.activeRig?.outside);
  this.room.group.visible=!this.outside;
  if(this.garden)this.garden.group.visible=this.location==='garden';
  for(const [id,area] of this.cityAreas??[])area.group.visible=this.location===id;
  const sun=this.lighting?.sun;
  if(sun&&this.location==='boarding'&&!this.previousSun){
   const {left,right,top,bottom,near,far}=sun.shadow.camera;
   this.previousSun={position:sun.position.clone(),target:sun.target.position.clone(),camera:{left,right,top,bottom,near,far},radius:sun.shadow.radius,normalBias:sun.shadow.normalBias};
   fitBoardingShadows(sun,this.area.bounds);
   sun.shadow.radius=1;sun.shadow.normalBias=.012;
  }else if(sun&&this.location!=='boarding'&&this.previousSun){
   const {position,target,camera,radius,normalBias}=this.previousSun;
   const shadowCamera=/** @type {T.OrthographicCamera} */ (sun.shadow.camera);
   sun.position.copy(position);sun.target.position.copy(target);sun.target.updateMatrixWorld();
   Object.assign(shadowCamera,camera);shadowCamera.updateProjectionMatrix();
   sun.shadow.radius=radius;sun.shadow.normalBias=normalBias;this.previousSun=null;
  }
  this.waste?.show(this.outside,!this.activeRig?.cityPlace);
  this.lighting?.setOutside?.(this.outside);
  this.weather?.setOutside(this.outside);
  this.updateWeatherLabel();
  for(const rig of this.rigs)rig.root.visible=!rig.away&&this.locationFor(rig)===this.location;
  this.callbacks.location?.(this.location,this.locationName);
  void this.refreshCityVisitors();
 }

 clearCityVisitors(){
  this.cityVisitorRequest=null;
  this.cityVisitorGroupKey=null;
  const visitors=this.cityVisitors??[];
  if(!visitors.length)return;
  if(visitors.some(({rig})=>this.social?.participant(rig)))this.social.stop(this);
  this.cityVisitors=[];
  for(const {rig,template} of visitors)this.releaseCompanion(rig,template);
  this.callbacks.visitor?.();
 }

 async refreshCityVisitors(){
  const place=this.activeRig?.cityPlace;
  if(!place||place==='boarding'){this.clearCityVisitors();return;}
  const companionAge=Math.round(this.activeRig.growth.age/30);
  const requestKey=place;
  if(this.cityVisitorGroupKey===requestKey||this.cityVisitorRequest?.key===requestKey)return;
  this.clearCityVisitors();
  const request={key:requestKey};
  this.cityVisitorRequest=request;
  this.cityVisitors=[];
  this.lastCityVisitors??=new Map();
  const visitors=drawVisitorGroup(place,this.lastCityVisitors.get(place)??[],this.pets.map(pet=>pet.name));
  this.lastCityVisitors.set(place,visitors.map(visitor=>visitor.name));
  const spots=[[-1.95,1.08],[2.12,1.45],[-2.65,-1.62]];
  try{
   for(const [index,{name,species}] of visitors.entries()){
    const coats=COATS[species];
    const pet=createPet(name,species,Date.now(),{adoptionMonths:Math.max(3,companionAge+[-1,1,2][index])});
    pet.id='city-visitor-'+place+'-'+name;
    pet.coat=coats[Math.floor(Math.random()*coats.length)].id;
    if(species==='pony')pet.mane=PONY_MANES[Math.floor(Math.random()*PONY_MANES.length)].id;
    try{
     const template=await getTemplate(species,this.templates);
     if(this.cityVisitorRequest!==request)return;
     const rig=await makeRig(pet,this.templates);
     if(this.cityVisitorRequest!==request){this.releaseCompanion(rig,template);return;}
     rig.outside=true;rig.cityPlace=place;rig.cityGuest=true;rig.idleFor=3+index;
     rig.root.position.copy(this.safePoint(...spots[index],rig));
     rig.root.rotation.y=.62-index*.5;
     this.scene.add(rig.root);rigPlay(rig,'idle');
     this.cityVisitors.push({rig,pet,template});
     this.callbacks.visitor?.();
    }catch(error){
     if(this.cityVisitorRequest!==request)return;
     console.warn('Impossible de charger le visiteur '+species,error);
    }
   }
   this.cityVisitorGroupKey=requestKey;
  }finally{if(this.cityVisitorRequest===request)this.cityVisitorRequest=null;}
 }

 playWithVisitor(id){
  const visitor=this.cityVisitors?.find(entry=>entry.pet.id===id);
  if(!visitor||this.action||this.resting||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  if(this.social.participant(visitor.rig)){this.status('Ils jouent déjà ensemble !');return true;}
  if(this.social.session)this.social.stop(this);
  if(this.state==='travel'){
   this.route=[];this.destination=null;this.state='idle';this.idleFor=3;this.area.target.visible=false;this.play('idle');
  }
  return this.social.start(this,[this.activeRig,visitor.rig]);
 }

 updateWeatherLabel(){
  const kind=this.outside?this.weather?.kind:null;
  if(kind===this.lastWeather)return;
  this.lastWeather=kind;this.callbacks.weather?.(kind?WEATHER_LABELS[kind]:null);
 }

 updateWaste(house){
  this.pendingLitterPets=new Set((house.cleanliness?.drops??[]).filter(drop=>drop.pendingLitter).map(drop=>drop.petId));
  this.waste?.update(house,area=>area==='room'?this.room:this.garden,group=>this.disposeObject(group));
 }

 inLitter(rig){
  return Boolean(this.litterVisit&&this.litterVisit.rig===rig&&this.litterVisit.phase!=='walk');
 }

 stopLitterVisit(){
  const visit=this.litterVisit;
  if(!visit)return;
  const {rig,phase,approach}=visit;
  this.litterVisit=null;
  rig.usingLitter=false;
  if(phase!=='walk')rig.root.position.copy(approach);
  clearGrounding(rig);
  rigPlay(rig,'idle');
  rig.idleFor=3;
  if(rig===this.activeRig&&this.action==='litter'){
   this.action=null;this.state='idle';this.anim=rig.anim;this.idleFor=3;
   this.status('Il observe les alentours');
  }
 }

 advanceLitterVisit(dt){
  const tray=this.room.litterTray;
  if(!this.litterVisit){
   this.litterRetry=Math.max(0,(this.litterRetry??0)-dt);
   if(this.litterRetry||!tray||this.outside||!this.pendingLitterPets?.size)return;
   const rig=this.rigs.find(r=>this.pendingLitterPets.has(r.petId)&&!r.outside&&!r.away&&!r.resting&&!r.waking&&!r.bedJourney&&!r.social&&
    (r!==this.activeRig||!this.action&&(this.state==='idle'||this.state==='travel'&&this.arrival==='roam')));
   if(!rig)return;
   const {x,y,z}=tray.position;
   const pathTo=offset=>{
    const approach=this.safePoint(x+offset,z-.64,rig);
    if(Math.abs(approach.x-x)>.64||Math.abs(approach.z-(z-.64))>.23)return null;
    const route=this.path(rig.root.position,approach,rig);
    return route.at(-1)?.distanceTo(approach)<.09?{approach,route}:null;
   };
   let path;
   for(const offset of [0,-.26,.26]){
    path=pathTo(offset);
    if(path)break;
   }
   if(!path){this.litterRetry=1.5;return;}
   rig.usingLitter=true;rig.destination=null;rig.route=[];
   this.litterVisit={rig,...path,inside:new T.Vector3(x,y+.122,z),phase:'walk',blocked:0,elapsed:0};
   if(rig===this.activeRig){
    this.action='litter';this.state='litter';this.destination=null;this.route=[];this.area.target.visible=false;
    this.status('Va à la litière…');
   }
   this.bedPose(rig,'walk');
  }
  const visit=this.litterVisit,{rig,inside,approach}=visit;
  if(!tray||rig.away||rig.outside){this.stopLitterVisit();return;}
  if(visit.phase==='walk'){
   const result=this.stepRig(rig,visit.route[0],1.28,dt);
   if(result==='blocked'){
    visit.blocked+=dt;
    if(visit.blocked>.65){this.stopLitterVisit();this.litterRetry=1.5;}
   }else{
    visit.blocked=0;
    if(result==='arrived'){visit.route.shift();if(!visit.route.length){visit.phase='enter';clearGrounding(rig);}}
   }
   return;
  }
  visit.elapsed+=dt;
  if(visit.phase==='enter'||visit.phase==='exit'){
   const leaving=visit.phase==='exit',p=Math.min(1,visit.elapsed/.62);
   rig.root.position.copy(leaving?inside:approach).lerp(leaving?approach:inside,p);
   rig.root.position.y+=Math.sin(Math.PI*p)*.09;
   const goal=leaving?approach:inside,from=leaving?inside:approach;
   rig.root.rotation.y+=angleDelta(rig.root.rotation.y,Math.atan2(goal.x-from.x,goal.z-from.z))*Math.min(1,dt*9);
   if(p<1)return;
   if(leaving){this.stopLitterVisit();return;}
   visit.phase='turn';visit.elapsed=0;this.bedPose(rig,'idle');
  }else if(visit.phase==='turn'){
   rig.root.rotation.y+=angleDelta(rig.root.rotation.y,Math.PI/2)*Math.min(1,dt*11);
   if(visit.elapsed<.38)return;
   visit.phase='squat';visit.elapsed=0;
   this.bedPose(rig,'litter');
   if(rig===this.activeRig)this.status('Utilise sa litière…');
  }else if(visit.phase==='squat'&&visit.elapsed>=1.48){
   visit.phase='exit';visit.elapsed=0;this.bedPose(rig,'walk');
   this.callbacks.litterUsed?.(rig.petId);
  }
 }

 canGoOut(rig){
  const pet=this.pets.find(p=>p.id===rig?.petId);
  return Boolean(pet&&pet.xp>=OUTING_XP&&!pet.health&&!rig.away&&!rig.outside&&!rig.resting&&!rig.waking&&!rig.bedJourney);
 }

 setOutside(rig,outside,cityPlace=null){
  rig.strollVisit=null;
  if(rig===this.litterVisit?.rig)this.stopLitterVisit();
  if(outside){
   if(cityPlace){
    this.cityAreas??=new Map();
    if(!this.cityAreas.has(cityPlace))this.cityAreas.set(cityPlace,createCityArea(this.scene,cityPlace,this.equipped,this.boarded,message=>this.status(message),()=>this.callbacks.visitor?.()));
   }else this.garden??=createGarden(this.scene,{expansion:this.expansion,equipped:this.equipped,roomFinishes:this.finishSelections,rabbitCourse:this.pets.some(pet=>pet.species==='rabbit')});
   if(!rig.outside){rig.homePosition=rig.root.position.clone();rig.homeAngle=rig.root.rotation.y;}
   rig.outside=true;
   rig.cityPlace=cityPlace;
   const entry=this.areaFor(rig).entrance;
   rig.root.position.copy(this.safePoint((entry?.x??.1)+(rig.slot||0)*.62,entry?.z??2.4,rig));rig.root.rotation.y=Math.PI;
  }else{
   rig.outside=false;
   rig.cityPlace=null;
   const point=rig.homePosition||rig.root.position;
   rig.root.position.copy(this.safePoint(point.x,point.z,rig));rig.root.rotation.y=rig.homeAngle??.72;
  }
  clearGrounding(rig);rig.destination=null;rig.route=[];rig.idleFor=4;rigPlay(rig,'idle');
 }

 stopBall(){
  if(this.ballMotion||this.ballCarried||this.ballPickup)this.area.ball.position.y=.12*this.area.ball.scale.x;
  this.ballMotion=null;this.ballCarried=false;this.ballPickup=null;
 }

 playContest(performance){
  const homeRig=this.activeRig;
  if(!this.ready||this.paused||this.disposed||this.contextLost||!homeRig||homeRig.away||this.resting||
     this.action||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return Promise.resolve(false);
  if(homeRig.petId!==performance.petId)return Promise.resolve(false);
  if(this.social?.session)this.social.stop(this);
  const previous={parent:homeRig.root.parent,position:homeRig.root.position.clone(),rotation:homeRig.root.rotation.clone()};
  const arena=createContestArena(performance.eventId,label=>this.status(label));
  if(!arena)return Promise.resolve(false);
  setContestRibbonHidden(homeRig,true);
  this.action='contest';this.state='contest';this.drag=null;
  this.area.target.visible=false;this.destination=null;this.route=[];
  return new Promise(resolve=>{
   const session={arena,homeRig,previous,resolve,entrants:performance.entrants,index:-1,current:null,
    referenceGrowth:{...homeRig.growth},
    winners:performance.ranking.slice(0,3),finalists:new Map(),ceremony:null};
   this.contest=session;
   void this.nextContestRun(session);
  });
 }

 async nextContestRun(session){
  if(this.contest!==session)return;
  try{
   const current=session.current;
   session.current=null;
   if(current){
    if(session.winners.includes(current.entry)){
     current.rig.root.removeFromParent();
     session.finalists.set(current.entry,current);
    }else this.releaseContestActor(session,current);
   }
   if(++session.index===session.entrants.length){
    const finalists=session.winners.map(entry=>session.finalists.get(entry));
    session.arena.showPodium(finalists);
    session.ceremony=finalists;
    this.callbacks.contestPodium?.(session.winners);
    this.status('Remise des rubans');
    return;
   }
   const entry=session.entrants[session.index];
   this.callbacks.contestTurn?.(entry,session.index+1,session.entrants.length);
   const {homeRig,index}=session;
   let actor=homeRig,template=null;
   if(!entry.player){
    this.status('Le concurrent entre en piste…');
    const species=homeRig.species,homePet=this.pets.find(pet=>pet.id===homeRig.petId);
    const selectedCoat=coatFor(species,homePet?.coat).id;
    const coats=COATS[species].filter(coat=>coat.id!==selectedCoat);
    const rival=createPet(entry.name,species);
    rival.id='contest-rival-'+index;
    rival.coat=coats[index%coats.length].id;
    if(species==='pony')rival.mane=PONY_MANES[index].id;
    if(entry.accessories)rival.profile.accessories=entry.accessories;
    template=await this.templates.get(species);
    if(this.contest!==session)return;
    actor=await makeRig(rival,this.templates);
    if(this.contest!==session){this.releaseCompanion(actor,template);return;}
    const proportions=session.referenceGrowth;
    applyGrowth(actor,{...proportions,factor:proportions.factor*[.94,.97,1][index]},1);
   }
   session.current={entry,rig:actor,template};
   session.arena.startRun(actor);
  }catch(error){
   if(this.contest!==session)return;
   this.finishContest(false);
   console.error('Concurrent 3D',error);
  }
 }

 releaseContestActor(session,actor){
  if(!actor.entry.player){this.releaseCompanion(actor.rig,actor.template);return;}
  const {rig}=actor,{previous}=session;
  previous.parent.add(rig.root);
  rig.root.position.copy(previous.position);rig.root.rotation.copy(previous.rotation);
  clearGrounding(rig);
 }

 finishContest(complete){
  const session=this.contest;
  if(!session)return;
  this.contest=null;
  const {arena,resolve}=session;
  arena.removePodiumRibbons();
  setContestRibbonHidden(session.homeRig,false);
  if(session.current)this.releaseContestActor(session,session.current);
  for(const actor of session.finalists.values())this.releaseContestActor(session,actor);
  arena.scene.traverse(object=>{if(object.isLight)object.shadow?.dispose();});
  this.disposeObject(arena.scene);
  this.action=null;this.state='idle';this.idleFor=3;this.firstView=true;
  this.play('idle');
  this.status(complete?'Épreuve terminée !':'Épreuve interrompue.');
  resolve(complete);
 }

 startTraining(skill){
  if(!this.ready||this.paused||this.contextLost||!this.activeRig||this.activeRig.away||this.resting||this.action||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  if(this.social?.participant(this.activeRig))this.social.stop(this);
  this.stopBall();this.area.target.visible=false;this.route=[];this.destination=null;this.turnTarget=null;
  this.action='training';this.state='training';this.trainingSkill=skill;
  this.trainingMotion=null;this.play('idle');
  return true;
 }

 endTraining(){
  if(this.action!=='training')return;
  this.action=null;this.state='idle';this.idleFor=4;
  this.trainingMotion=null;this.trainingSkill=null;this.trainingPose=null;
  if(this.trainingBar)this.trainingBar.visible=false;
  this.area.target.visible=false;this.stopBall();
  this.root.position.y=.015;this.play('idle');
 }

 trainingCue(pose){
  if(this.action!=='training'||!pose)return;
  this.trainingMotion=null;this.trainingPose=pose;this.root.position.y=.015;
  if(this.trainingBar)this.trainingBar.visible=false;
  this.area.target.visible=false;
  if(pose==='hold'){
   this.ballPickup={from:this.area.ball.position.clone(),elapsed:0};
   this.play('hold');return;
  }
  if(['sit','lie','paw','idle'].includes(pose)){this.play(pose);return;}
  const heading=this.root.rotation.y,turn=pose==='left'?-1.15:pose==='right'?1.15:0;
  const distance=pose==='jump'||pose==='fetch'?1.18:.82;
  let route=[];
  for(const offset of [0,.82,-.82,Math.PI]){
   const angle=heading+turn+offset,position=this.root.position;
   const point=this.safePoint(position.x+Math.sin(angle)*distance,position.z+Math.cos(angle)*distance);
   if(position.distanceTo(point)<.52)continue;
   route=this.path(position,point);
   if(route.length&&(pose!=='jump'||route.length===1))break;
   route=[];
  }
  if(!route.length){this.play('happy');return;}
  const goal=route.at(-1),start=this.root.position;
  this.trainingMotion={route,pose,travelled:0,length:start.distanceTo(goal)};
  this.area.target.position.set(goal.x,.026,goal.z);this.area.target.visible=true;
  if(pose==='jump'&&this.trainingSkill==='obstacles'){
   if(!this.trainingBar){
    this.trainingBar=new T.Mesh(new T.BoxGeometry(.78,.045,.065),new T.MeshStandardMaterial({color:'#d6a86f'}));
    this.trainingBar.castShadow=true;this.scene.add(this.trainingBar);
   }
   this.trainingBar.position.set((start.x+goal.x)/2,.115,(start.z+goal.z)/2);
   this.trainingBar.rotation.y=Math.atan2(goal.x-start.x,goal.z-start.z);
   this.trainingBar.visible=true;
  }
  if(pose==='fetch'){
   this.area.ball.scale.setScalar(ballScale(this.activeRig));
   this.ballMotion={from:this.area.ball.position.clone(),to:goal.clone(),elapsed:0,duration:.55,hop:.33};
  }
  this.play(pose==='trot'||pose==='jump'?'run':this.ballCarried?'hold':'walk');
 }

 advanceTraining(dt){
  const motion=this.trainingMotion;
  if(motion){
   this.root.position.y=.015;
   const before=this.root.position.clone();
   const result=this.stepRig(this.activeRig,motion.route[0],motion.pose==='trot'||motion.pose==='jump'?1.65:1.04,dt);
   motion.travelled+=this.root.position.distanceTo(before);
   if(motion.pose==='jump')this.root.position.y+=Math.sin(Math.PI*clamp(motion.travelled/motion.length,0,1))*.26;
   if(result==='arrived')motion.route.shift();
   if(result==='blocked'||!motion.route.length){
    this.root.position.y=.015;this.area.target.visible=false;this.trainingMotion=null;
    if(this.trainingBar)this.trainingBar.visible=false;
    this.play(this.ballCarried?'hold':'idle');
   }
  }
  if(this.ballPickup?.elapsed>=.48){this.ballPickup=null;this.ballCarried=true;}
  this.callbacks.trainingTick?.(dt);
 }

 toggleOuting(group=false){
  if(this.activeRig?.cityPlace)return false;
  if(!this.activeRig||this.resting||this.action||this.state==='waking'||this.state==='sleepJourney'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  const returning=this.outside&&!group;
  if(!this.outside&&!this.canGoOut(this.activeRig))return false;
  const travellers=group?this.rigs.filter(rig=>this.canGoOut(rig)):[this.activeRig];
  if(!travellers.length)return false;
  this.social?.stop(this);this.stopBall();this.area.target.visible=false;
  for(const rig of travellers)this.setOutside(rig,!returning);
  this.syncArea();
  this.destination=null;this.route=[];this.state='idle';this.idleFor=4;this.anim=this.activeRig.anim;
  this.status(returning?'De retour au salon':group?'Les compagnons disponibles se retrouvent au jardin':'En balade dans le jardin');
  this.callbacks.outing?.(this.outside,!returning);return true;
 }

 get automaticBoardingPlay(){return Boolean(this.boardingVisit?.playing&&this.action==='boarding-play');}

 travelTo(destination){
  if(!this.ready||this.paused||this.contextLost||!this.activeRig||this.activeRig.away||this.resting||
     (this.action&&!this.automaticBoardingPlay)||this.state==='waking'||this.state==='sleepJourney'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  if(destination===this.location)return true;
  const companion=this.pets.find(pet=>pet.id===this.activeRig.petId);
  const outdoors=destination!=='room';
  if(!companion||outdoors&&(companion.health||destination==='garden'&&companion.xp<OUTING_XP))return false;
  const city=cityAreaName(destination)?destination:null;
  if(outdoors&&destination!=='garden'&&!city)return false;
  return this.travelParty([this.activeRig],destination,city);
 }

 groupTravellers(destination){
  if(destination!=='room'&&destination!=='garden'&&!cityAreaName(destination))return [];
  return this.rigs.filter(rig=>{
   if(this.locationFor(rig)===destination||rig.away||rig.resting||rig.waking||rig.bedJourney)return false;
   const companion=this.pets.find(pet=>pet.id===rig.petId);
   return Boolean(companion&&(destination==='room'||!companion.health&&(destination!=='garden'||companion.xp>=OUTING_XP)));
  });
 }

 travelGroup(destination){
  if(!this.ready||this.paused||this.contextLost||!this.activeRig||(this.action&&!this.automaticBoardingPlay)||
     this.state==='waking'||this.state==='sleepJourney'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  const travellers=this.groupTravellers(destination);
  if(!travellers.length)return false;
  const city=cityAreaName(destination)?destination:null;
  return this.travelParty(travellers,destination,city,true);
 }

 travelParty(travellers,destination,city,group=false){
  const outdoors=destination!=='room',movesActive=travellers.includes(this.activeRig);
  if(this.automaticBoardingPlay)this.area.residents.cancelGroup();
  this.social?.stop(this);
  if(movesActive){this.stopBall();this.area.target.visible=false;}
  for(const rig of travellers)this.setOutside(rig,outdoors,city);
  this.syncArea();
  if(movesActive){
   this.destination=null;this.route=[];this.state='idle';this.idleFor=4;this.anim=this.activeRig.anim;
   this.focusHome();if(city==='boarding')this.toggleOverview();this.firstView=true;
  }
  if(group){
   this.status(city?'Sortie en groupe · '+cityAreaName(city):
    outdoors?'Les compagnons disponibles se retrouvent au jardin.':'Les compagnons disponibles rentrent au salon.');
  }else this.status(outdoors?this.locationName:'De retour au salon');
  this.boardingVisit=city==='boarding'&&this.location==='boarding'?{round:0,delay:0,playing:false}:null;
  if(this.boardingVisit)this.startBoardingVisit();
  this.callbacks.outing?.(this.outside,outdoors);
  return true;
 }

 startBoardingVisit(dt=0){
  const visit=this.boardingVisit;
  if(!visit)return;
  if(this.location!=='boarding'){this.boardingVisit=null;return;}
  if(this.action||this.activeRig.away||this.resting)return;
  const {residents,playStart}=this.area;
  if(residents.loading||residents.busy||this.paused||!this.ready)return;
  visit.delay=Math.max(0,visit.delay-dt);
  if(visit.delay)return;
  if(residents.partners.length||this.rigs.some(r=>r!==this.activeRig&&r.cityPlace==='boarding'&&!r.away&&!r.resting)){
   if(!this.requestAction('boarding-arrival'))visit.delay=1;
   return;
  }
  this.boardingVisit=null;
  this.move(playStart,1.55,'roam',false);
  this.status('Il entre dans l’enclos pour explorer la pelouse.');
 }

 requestAction(kind,visitorId){
  if(kind==='groupRoom'||kind==='groupGarden')return this.travelGroup(kind==='groupRoom'?'room':'garden');
  if(!this.ready||this.paused||this.activeRig?.away||this.callbacks.canAction?.(kind)===false)return false;
  if(this.location==='boarding'&&['city-group','boarding-play','boarding-arrival'].includes(kind)){
   const residents=this.area.residents;
   const guests=this.rigs.filter(r=>r.cityPlace==='boarding'&&!r.away&&!r.resting&&!r.waking&&!r.bedJourney);
   if(kind==='boarding-arrival'||guests.length>1&&(kind==='boarding-play'||residents.partners.length||residents.loading)){
    if(this.action||this.resting||this.activeRig.strollVisit||!guests.includes(this.activeRig)||
       residents.loading||residents.busy||!['idle','travel','social'].includes(this.state)||
       this.state==='travel'&&this.arrival!=='roam')return false;
    let ids=visitorId?[visitorId]:residents.partners.map(({pet})=>pet.id);
    if(!ids.length&&guests.length<2)return false;
    this.social?.stop(this);
    const pathFor=(rig,goal)=>floorPath(rig.root.position,goal,this.obstacles(rig,false,false),this.walkingBounds(rig));
    const visit=kind==='boarding-arrival'?this.boardingVisit:null;
    let players=guests,partner=null,activity='run';
    if(visit){
     // Welcome the whole group, then let the active visitor meet one companion at a time.
     if(visit.round>0){
      const candidates=[...ids,...guests.filter(r=>r!==this.activeRig).map(r=>r.petId)];
      const others=candidates.filter(id=>id!==visit.lastPartner);
      const pool=others.length?others:candidates;
      partner=pool[Math.floor(Math.random()*pool.length)];
      players=guests.filter(r=>r===this.activeRig||r.petId===partner);
      ids=ids.filter(id=>id===partner);
     }
     if(!visit.games?.length)visit.games=['run','hops','mirror'];
     const choices=visit.games.filter(game=>game!==visit.lastGame);
     activity=choices[Math.floor(Math.random()*choices.length)];
    }
    const announce=()=>this.status({run:'Ils courent après la balle et se font des passes !',hops:'Ils sautent à tour de rôle !',mirror:'Ils imitent les gestes de leur camarade !'}[activity]);
    const finished=completed=>{
     this.action=null;this.state='idle';this.idleFor=4;this.play('idle');
     if(completed&&(!visit||visit.round===0))this.callbacks.cityActivity?.('city-group',guests.map(r=>r.petId));
     if(visit){visit.playing=false;visit.delay=2;if(completed)visit.round++;}
     this.status(completed?'Tout le monde a joué ensemble !':'La partie est terminée.');
    };
    if(!residents.playGroup(players,ids,this.area.groupCenter,pathFor,finished,activity,announce))return false;
    if(visit){
     visit.playing=true;visit.lastPartner=partner;visit.lastGame=activity;
     visit.games.splice(visit.games.indexOf(activity),1);
    }
    this.action='boarding-play';this.state='boarding-play';this.route=[];this.destination=null;this.area.target.visible=false;
    const buddy=partner&&(residents.partners.find(({pet})=>pet.id===partner)?.pet??this.pets.find(pet=>pet.id===partner));
    this.status(buddy?'Ton compagnon rejoint '+buddy.name+' pour la prochaine partie.':'Les compagnons se rejoignent dans l’enclos pour jouer ensemble.');
    return true;
   }
  }
  if(kind==='boarding-play'){
   const residents=this.area.residents;
   if(this.location!=='boarding'||this.action||this.resting||this.activeRig.strollVisit||
      !['idle','travel','social'].includes(this.state)||this.state==='travel'&&this.arrival!=='roam'||
      !residents?.partners.some(({pet})=>pet.id===visitorId)||residents.busy)return false;
   if(this.social?.participant(this.activeRig))this.social.stop(this);
   this.boardingPartner=visitorId;this.action=kind;
   this.move(this.area.playStart,1.55,'boarding-play',true);
   this.status('Il rejoint la pelouse de jeu dans l’enclos.');
   return true;
  }
  if(kind==='city-play')return this.playWithVisitor(visitorId);
  if(kind==='city-group'){
   const visitor=this.cityVisitors?.find(entry=>entry.pet.id===visitorId);
   if(visitorId&&!visitor)return false;
   return this.social.startGroup(this,visitor?.rig);
  }
  if(kind==='outing'||kind==='outingGroup')return this.toggleOuting(kind==='outingGroup');
  if(kind==='family-social')return Boolean(this.activeRig&&!this.activeRig.cityPlace&&this.social.start(this,null,this.activeRig));
  const furniture=kind==='garden-kaninhop'||Object.hasOwn(FURNITURE,kind)||this.area.visits[kind]?.seat?this.area.visits[kind]:null;
  if(this.outside&&!furniture&&!['play','love','call'].includes(kind))return false;
  if(furniture?.species&&!furniture.species.includes(this.species)){
   const animals={cat:'les chats',dog:'les chiens',pony:'les poneys',rabbit:'les lapins'};
   this.status('Pour '+new Intl.ListFormat('fr').format(furniture.species.map(species=>animals[species]))+'.');return false;
  }
  if(kind==='garden-kaninhop')return this.kaninhop?this.signalKaninhop():this.startKaninhop();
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
  if(kind==='kitchenMeal'||kind!=='play'&&!Object.hasOwn(ACTIONS,kind)&&!furniture)return false;
  if(kind==='city-lounger'&&furniture&&this.strollSpotOccupied(furniture)){this.status('Le transat est déjà occupé.');return false;}
  if(furniture?.wade&&this.strollSpotOccupied(furniture)){this.status('Un compagnon barbote déjà ici.');return false;}
  if(furniture?.sniff&&this.strollSpotOccupied(furniture)){this.status('Un compagnon explore déjà les coquillages.');return false;}
  if(furniture?.seat&&!furniture.steps&&this.species!=='pony'){
   if(this.startStrollVisit(this.activeRig,furniture))return true;
   this.status('Le banc est occupé ou inaccessible.');return false;
  }
  this.overview=false;this.callbacks.overview?.(false);this.action=kind;this.destination=null;this.area.target.visible=false;
  if(kind==='play'){this.throwsDone=0;this.aimBall();return true;}
  if(furniture){
   const approach=furniture.approach?.(this.activeRig)??furniture.point;
   const point=furniture.inside||furniture.steps?approach:this.safePoint(approach.x,approach.z);
   const obstacles=furniture.steps?this.obstacles(this.activeRig,false,false).filter(obstacle=>!furniture.enterProp||obstacle.id!==kind):[];
   const blocked=furniture.steps?.some((step,index)=>!clearSegment(index?furniture.steps[index-1]:point,step,obstacles));
   if(blocked||point.distanceTo(approach)>(furniture.approach ? .10 : .42)||!this.path(this.root.position,point).length){this.action=null;this.status('Le passage est bloqué.');return false;}
   this.status(FURNITURE[kind][0]);this.move(point,1,'furniture');return true;
  }
  this.status(kind==='wash'&&this.room.washStation?'Direction la salle de bain…':ACTIONS[kind][0]);
  if(kind==='food'){this.room.food.setLevel(1);this.move(this.bowlPoint(this.room.food,'food'),1.15,'action');}
  else if(kind==='water'){this.room.water.setLevel(1);this.callbacks.waterLevel?.(1);this.move(this.bowlPoint(this.room.water,'water'),1.15,'action');}
  else if(kind==='sleep')this.startBedJourney(this.activeRig);
  else if(kind==='wash')this.move(this.safePoint(this.room.washPoint.x,this.room.washPoint.z),1.02,'action');
  else if(kind==='call')this.move(this.bounded(Math.sin(this.angle)*1.8,2.1),2.1,'action');
  else this.beginCare();
  return true;
 }

 startKaninhop(){
  const course=this.area.visits['garden-kaninhop'];
  if(!course||this.species!=='rabbit'||this.action||this.state==='waking'||this.state==='travel'&&this.arrival==='wakeExit')return false;
  if(this.resting){this.beginWake(true,{kind:'garden-kaninhop'});return true;}
  if(!this.path(this.root.position,course.point).length)return false;
  if(this.social?.participant(this.activeRig))this.social.stop(this);
  this.overview=false;this.callbacks.overview?.(false);
  const cameraBounds=new T.Box3().setFromObject(course.object);
  cameraBounds.min.x-=.10;cameraBounds.max.x+=.10;
  cameraBounds.min.z-=.30;cameraBounds.max.z+=.30;
  cameraBounds.max.y=Math.max(cameraBounds.max.y,.92);
  this.kaninhop={course,index:0,phase:'approach',blocked:0,cameraBounds};
  this.action='garden-kaninhop';this.callbacks.kaninhop?.({ready:false});
  this.status('Il rejoint le parcours de kaninhop…');
  this.move(course.point,1,'kaninhop');
  return true;
 }

 signalKaninhop(){
  const practice=this.kaninhop;
  if(practice?.phase!=='ready'||this.paused||this.contextLost)return false;
  practice.phase='jump';
  this.callbacks.kaninhop?.({ready:false});
  this.play('hurdle');
  this.status('Il franchit la haie '+(practice.index+1)+' !');
  return true;
 }

 advanceKaninhop(dt){
  const practice=this.kaninhop;
  const hurdle=practice.course.hurdles[practice.index];
  if(practice.phase==='ready'){this.turnTo(hurdle.landing,dt);return;}
  const jumping=practice.phase==='jump',finishing=practice.phase==='finish';
  const goal=jumping?hurdle.landing:finishing?practice.course.finish:hurdle.takeoff;
  this.root.position.y=goal.y;
  const result=this.stepRig(this.activeRig,goal,jumping?1.30:.72,dt);
  practice.blocked=result==='blocked'?practice.blocked+dt:0;
  if(practice.blocked>4){this.finishKaninhop('Le passage est bloqué.');return;}
  if(jumping&&result!=='arrived'){
   const span=hurdle.takeoff.distanceTo(hurdle.landing);
   const progress=clamp(1-this.root.position.distanceTo(goal)/span,0,1);
   this.root.position.y+=Math.sin(Math.PI*progress)*hurdle.rise;
  }
  if(result!=='arrived')return;
  if(jumping){
   practice.index++;
   practice.phase=practice.index===practice.course.hurdles.length?'finish':'lineup';
   this.play('walk');
  }else if(finishing){
   this.finishKaninhop('Parcours terminé · 3 haies franchies !',true);
  }else{
   practice.phase='ready';this.play('idle');
   this.callbacks.kaninhop?.({ready:true});
   this.status('Haie '+(practice.index+1)+' sur 3 · Donne le signal « Saute ! »');
  }
 }

 finishKaninhop(message='Entraînement terminé.',completed=false){
  if(!this.kaninhop)return false;
  this.kaninhop=null;
  if(!completed)this.root.position.copy(this.safePoint(this.root.position.x,this.root.position.z));
  this.action=null;this.state='idle';this.destination=null;this.route=[];this.idleFor=4;
  this.area.target.visible=false;clearGrounding(this.activeRig);this.play(completed?'happy':'idle');
  this.callbacks.kaninhop?.(null);this.status(message);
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
  this.status((rig.bed.pony?{approach:'Vers sa litière…',enter:'Il rejoint son espace de repos…',settle:'Il se met à l’aise…',lie:'Il se repose tranquillement…'}:
   rig.bed.rabbit?{approach:'Il rejoint son coin douillet…',enter:'Il entre dans son couchage…',settle:'Il se met à l’aise…',lie:'Il se blottit sur son coussin…'}:
   {approach:'Il rejoint son panier…',enter:'Il monte dans son panier…',settle:'Il se met à l’aise…',lie:'Il se couche dans son panier…'})[rig.bedJourney.phase]);
 }

 startBedJourney(rig){
  rig.destination=null;rig.route=[];rig.bedJourney={phase:'approach',timer:0,route:[],destination:null,replan:0};
  this.state='sleepJourney';this.destination=null;this.route=[];this.area.target.visible=false;this.bedPose(rig,'walk');this.sleepJourneyStatus(rig);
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
   this.status(this.rigs.every(r=>r.resting)?'Il s’est endormi · lumière éteinte':(rig.bed.pony?'Il se repose sur sa litière':rig.bed.rabbit?'Il dort dans son coin douillet':'Il s’est endormi dans son panier'));
  }
  this.updateLighting();
  // Pass the actual animal's ID: the player may be caring for someone else.
  this.callbacks.complete?.('sleep',rig.petId);
 }

 beginCare(){
  this.state='care';this.careValue=0;this.careTimer=this.action==='wash'?45:20;this.strokeClock=0;this.carePoint=null;this.play(this.action==='love'?'happy':'idle');this.status(ACTIONS[this.action][1]);
  this.report(this.action==='love'?'Caresses':'Brossage',0);this.callbacks.mode?.(this.action);
  if(this.action==='wash'){this.washDirt(0);this.effects.brushAt(this.backPoint(),this.root,0,this.brushScale());this.status('Fais glisser ton doigt sur le pelage');}
 }

 washDirt(progress){
  if(!this.activeRig)return;
  this.activeRig.washProgress=progress;
  applyCoatDirt(this.activeRig,progress);
 }

 backPoint(){return this.root.localToWorld(new T.Vector3(0,(this.species==='pony'?1.04:this.species==='dog'?.82:.427)*this.growth.factor,-(this.species==='dog'?.14:.098)*this.growth.factor));}

 brushScale(){return this.species!=='cat'?Math.max(.7,this.growth.factor):Math.max(.48,.75*this.growth.factor);}

 headPoint(){return this.headBone?.getWorldPosition(new T.Vector3())||this.backPoint();}

 stroke(amount,point=null){
  if(this.state!=='care'||this.paused)return;
  this.careTimer=this.action==='wash'?45:20;this.careValue=Math.min(1,this.careValue+amount);const p=point||this.backPoint();this.carePoint=p.clone();
  if(this.action==='love'){
   this.play('happy');if(this.strokeClock<=0){this.effects.emitHeart(this.headPoint().add(new T.Vector3(0,.13,0)));this.strokeClock=.22;}
  }else{
   this.washDirt(this.careValue*.68);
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
  const furniture=this.area.visits[this.action];
  const steps=furniture.steps??(furniture.inside?[furniture.inside]:[]);
  this.state='furniture';this.visit={phase:'enter',steps:[...steps],timer:0,blocked:0,start:null,hop:0};
  if(steps.length){
   if(furniture.through)this.status(FURNITURE[this.action][1]);
   this.play(furniture.pose??'walk');return;
  }
  this.stayAtFurniture(furniture);
 }

 stayAtFurniture(furniture){
  const [,message,duration,pose]=FURNITURE[this.action];
  this.visit.phase='stay';this.visit.timer=duration;this.status(message);this.play(pose);
  if(this.action==='window'&&this.weather?.kind==='rain')this.status('Il regarde tomber la pluie.');
  if(this.action==='window'&&this.weather?.kind==='snow')this.status('Il regarde tomber la neige.');
  if(this.action==='cushion')this.root.position.y=furniture.point.y;
 }

 advanceFurniture(dt){
  const furniture=this.area.visits[this.action],visit=this.visit;
  if(visit.phase==='stay'){
   if(furniture.face)this.turnTo(furniture.face,dt);
   if(furniture.toy)updateSpeciesToy(furniture,FURNITURE[this.action][2]-visit.timer,visit.timer);
   if(furniture.lookAt)this.turnTo(furniture.lookAt,dt);
   visit.timer-=dt;if(visit.timer>0)return;
   if(!furniture.inside&&!furniture.steps){this.finishFurniture();return;}
   visit.phase='exit';visit.steps=[...(furniture.steps??[]).slice(0,-1).reverse(),furniture.point];
   this.play(furniture.pose??'walk');return;
  }
  this.root.position.y-=visit.hop;visit.hop=0;
  visit.start??=this.root.position.clone();
  const target=visit.steps[0];
  const result=this.stepRig(this.activeRig,target,furniture.hop?1.30:furniture.pose==='run'?1.65:.70,dt);
  visit.blocked=result==='blocked'?visit.blocked+dt:0;
  if(result==='moving'&&furniture.hop){
   const fraction=1-this.root.position.distanceTo(target)/Math.max(.001,visit.start.distanceTo(target));
   visit.hop=Math.sin(Math.PI*clamp(fraction,0,1))*.18;this.root.position.y+=visit.hop;
  }
  if(result==='arrived'){
   visit.steps.shift();visit.start=null;
   if(visit.steps.length)return;
   if(furniture.through){this.finishFurniture(FURNITURE[this.action][4],FURNITURE[this.action][3]);return;}
   if(visit.phase==='enter')this.stayAtFurniture(furniture);else this.finishFurniture();
  }
  else if(visit.blocked>5){
   if(!this.outside&&visit.phase==='enter'){visit.phase='exit';visit.steps=[furniture.point];visit.start=null;visit.blocked=0;return;}
   this.root.position.copy(this.safePoint(this.root.position.x,this.root.position.z));
   this.finishFurniture('Il attend que le passage se libère.','idle',false);
  }
 }

 finishFurniture(message=this.outside?'Il explore les alentours.':'Il explore sa maison.',pose='idle',completed=true){
  const action=this.action;
  const toy=this.area.visits[action];
  if(toy?.toy){
   finishSpeciesToy(toy,completed);
   if(completed)message='Il s’est bien amusé !';
  }
  if(completed&&action==='city-water')message='De retour sur le sable.';
  this.visit=null;this.action=null;this.state='idle';
  this.root.position.y=.015;this.idleFor=4;this.play(pose);this.status(message);
  if(completed&&action?.startsWith('city-'))this.callbacks.cityActivity?.(action,this.activeRig.petId);
  if(completed&&toy?.toy)this.callbacks.toyPlayed?.(action,this.activeRig.petId);
 }

 beginTimed(){
  this.area.target.visible=false;
  if(this.action==='wash'){this.beginCare();return;}
  const bowl=this.feedingBowl();
  this.state='interact';this.timer=ACTIONS[this.action][2];this.interactDuration=this.timer;this.status(ACTIONS[this.action][1]);this.play(bowl&&this.species!=='pony'?'idle':ACTIONS[this.action][3]);
  this.turnTarget=bowl?.group.position??(this.action==='call'?this.camera.position:null);
  if(bowl)this.root.rotation.y=Math.atan2(this.turnTarget.x-this.root.position.x,this.turnTarget.z-this.root.position.z);
 }

 aimBall(){
  this.state='aim';this.play('idle');this.status('Touche le sol pour lancer la balle');
  this.report('Lancer '+(this.throwsDone+1)+' sur '+SESSION_THROWS,this.throwsDone/SESSION_THROWS);
  this.callbacks.mode?.('play');
 }

 launch(point){
  if(this.state!=='aim')return;
  const dest=this.bounded(point.x,point.z);this.area.ball.scale.setScalar(ballScale(this.activeRig));this.area.ball.position.y=.12*this.area.ball.scale.x;this.playRound=0;this.ballMotion={from:this.area.ball.position.clone(),to:dest.clone(),elapsed:0,duration:.92,hop:.85};
  this.status('Il court après la balle !');this.report('Lancer '+(this.throwsDone+1)+' sur '+SESSION_THROWS,this.throwsDone/SESSION_THROWS,false);this.callbacks.mode?.(null);this.goBall(dest);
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
  if(!approach){this.stopBall();this.aimBall();this.status('Le passage est bloqué. Essaie un autre lancer.');return;}
  this.move(approach,this.species==='dog'?2.35:2.08,'ball');
 }

 grab(){
  // Wait for the thrown toy to actually land before pawing or picking it up.
  this.state='grab';this.timer=this.species==='dog'?1.0:1.25;this.play('idle');this.grabStarted=false;this.turnTarget=this.area.ball.position;
 }

 afterGrab(){
  this.turnTarget=null;this.ballPickup=null;
  if(this.species==='dog'){
   this.ballCarried=true;this.status('Il te rapporte la balle !');this.move(this.bounded(Math.sin(this.angle)*1.55,2.08),2.25,'returnBall');
  }else if(this.species!=='pony'&&this.playRound===0){
   this.playRound++;const dest=this.bounded(this.area.ball.position.x+(Math.random()>.5?1:-1)*1.1,this.area.ball.position.z+.55);
   this.ballMotion={from:this.area.ball.position.clone(),to:dest.clone(),elapsed:0,duration:.75,hop:.16};this.status('Il rebondit après son jouet !');this.goBall(dest);
  }else{this.state='careFinish';this.timer=.8;this.play('happy');this.status('Il a bien joué !');}
 }

 dropBall(){
  this.ballCarried=false;this.ballPickup=null;const from=this.area.ball.position.clone(),direction=new T.Vector3(Math.sin(this.root.rotation.y),0,Math.cos(this.root.rotation.y)),to=from.clone().addScaledVector(direction,.27);
  to.x=clamp(to.x,this.area.bounds.minX,this.area.bounds.maxX);to.z=clamp(to.z,this.area.bounds.minZ,this.area.bounds.maxZ);
  this.ballMotion={from,to,elapsed:0,duration:.42,hop:.07};this.state='careFinish';this.timer=.9;this.play('happy');this.status('Il te rend la balle !');
 }

 updateBall(dt){
  const floor=.12*this.area.ball.scale.x;
  if(this.ballMotion){const b=this.ballMotion;b.elapsed+=dt;const v=Math.min(1,b.elapsed/b.duration),ease=1-Math.pow(1-v,1.5);this.area.ball.position.lerpVectors(b.from,b.to,ease);this.area.ball.position.y=(1-v)*b.from.y+v*floor+Math.sin(Math.PI*v)*b.hop;this.area.ball.rotation.x+=dt*8;if(v>=1){this.area.ball.position.y=floor;this.ballMotion=null;}}
  if(this.ballPickup){const p=this.ballPickup;p.elapsed+=dt;const v=clamp(p.elapsed/.48,0,1),target=gripPosition(this.activeRig);this.area.ball.position.lerpVectors(p.from,target,v*v*(3-2*v));}
  if(this.ballCarried){this.area.ball.position.copy(gripPosition(this.activeRig));}
 }

 finishAction(completed=true){
  if(this.action==='play'&&++this.throwsDone<SESSION_THROWS){
   this.turnTarget=null;this.stopBall();this.aimBall();return;
  }
  const action=this.action;
  if(action==='wash'){this.washDirt(1);this.activeRig.washProgress=undefined;}
  this.action=null;this.turnTarget=null;this.state='idle';this.idleFor=3;if(action==='food')this.room.food.setLevel(0);if(action==='water'){this.room.water.setLevel(0);this.callbacks.waterLevel?.(0);}this.area.target.visible=false;this.effects.clearWash();this.ballCarried=false;this.ballPickup=null;if(action==='love'){this.effects.burstHearts(this.headPoint().add(new T.Vector3(0,.15,0)));this.play(Math.random()<(this.activeRig.temperament?.reaction??.70)?'happy':'idle');}else this.play('idle');this.feeding=null;this.clearReport();this.callbacks.mode?.(null);
  if(action==='kitchenMeal'){this.settleKitchenMeal(completed);this.status(completed?'Plat terminé !':'Repas interrompu.');}
  else{this.status(action==='wash'?'Tout propre !':'Tout content !');if(action)this.callbacks.complete?.(action);}
 }

 cancelAction(){
  if(!this.action||!['aim','care'].includes(this.state))return false;
  if(this.action==='wash'){this.washDirt(0);this.activeRig.washProgress=undefined;}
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
  if(this.state==='aim'){const target=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(target)this.launch(target);return;}
  if(this.state==='care'){const p=this.hitPet(e);if(p)this.stroke(.21,p);return;}
  if(!this.action){
   const waste=this.activeRig?.cityPlace?null:this.waste?.hit(this.ray,this.outside);
   if(waste){this.callbacks.cleanWaste?.(waste);return;}
  }
  for(const r of this.rigs)if(r.root.visible&&!r.away&&r!==this.activeRig&&(!this.action||this.action==='sleep')&&this.ray.intersectObject(r.model,true).length){this.callbacks.select?.(r.petId);return;}
  if(this.activeRig?.away)return;
  let guestHit=null;
  for(const visitor of this.cityVisitors??[]){
   const hit=this.ray.intersectObject(visitor.rig.model,true)[0];
   if(hit&&(!guestHit||hit.distance<guestHit.distance))guestHit={id:visitor.pet.id,distance:hit.distance};
  }
  if(guestHit){this.requestAction('city-play',guestHit.id);return;}
  if(this.ray.intersectObject(this.model,true).length){if(this.resting)this.beginWake(true);else if(this.requestAction('love'))this.stroke(.19);return;}
  if(this.ray.intersectObject(this.area.ball,true).length){this.requestAction('play');return;}
  if(this.outside){
   let closest=null;
   for(const [kind,furniture] of Object.entries(this.area.visits)){
    const hit=this.ray.intersectObject(furniture.object,true)[0];
    if(hit&&(!closest||hit.distance<closest.distance))closest={kind,distance:hit.distance};
   }
   if(closest){this.requestAction(closest.kind);return;}
   const point=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(point)this.walkTo(point);return;
  }
  if(this.room.kitchenStation&&this.ray.intersectObject(this.room.kitchenStation,true).length){
   if(typeof this.callbacks.kitchen==='function')this.callbacks.kitchen();
   return;
  }
  for(const [kind,furniture] of Object.entries(this.room.visits)){
   if((!furniture.species||furniture.species.includes(this.species))&&this.ray.intersectObject(furniture.object,true).length){this.requestAction(kind);return;}
  }
  if(this.room.washStation&&this.ray.intersectObject(this.room.washStation,true).length){
   this.requestAction('wash');return;
  }
  const point=this.ray.ray.intersectPlane(this.plane,new T.Vector3());if(!point||point.x<this.room.bounds.minX-.5||point.x>this.room.bounds.maxX+.5||point.z<-2.9||point.z>3.2)return;
  if(point.distanceTo(this.room.food.group.position)<.4){this.requestAction('food');return;}
  if(point.distanceTo(this.room.water.group.position)<.4){this.requestAction('water');return;}
  if(point.distanceTo(this.bedSlot.point)<.8){this.requestAction('sleep');return;}
  if(point.distanceTo(this.room.washPoint)<.64){this.requestAction('wash');return;}
  this.walkTo(point);
 }

 arrive(){
  const arrival=this.arrival;this.destination=null;this.area.target.visible=false;
  if(arrival==='wakeExit'){
   this.state='idle';this.play('idle');this.idleFor=3;this.status('Il est réveillé !');const next=this.pending;this.pending=null;if(next?.kind)this.requestAction(next.kind);else if(next?.point)this.walkTo(next.point);return;
  }
  if(arrival==='boarding-play'){
   const finish=completed=>{
    this.action=null;this.state='idle';this.idleFor=4;this.play('idle');
    if(completed)this.callbacks.cityActivity?.('boarding-play',this.activeRig.petId);
    this.status(completed?'Ils se sont bien amusés !':'Le pensionnaire est occupé.');
   };
   this.state='boarding-play';this.play('idle');this.status('Son partenaire le rejoint pour courir et jouer à la balle.');
   if(!this.area.residents.playOnLawn(this.boardingPartner,this.activeRig,this.area.playStart,()=>finish(true)))finish(false);
   this.boardingPartner=null;return;
  }
  if(arrival==='ball'){this.grab();return;}
  if(arrival==='returnBall'){this.dropBall();return;}
  if(arrival==='kaninhop'){this.kaninhop.phase='lineup';this.state='kaninhop';this.play('walk');return;}
  if(arrival==='action'){this.beginTimed();return;}
  if(arrival==='furniture'){this.beginFurniture();return;}
  const observation={
   garden:'Il observe le jardin',
   park:'Il observe le parc',
   square:'Il observe la place du village',
   beach:'Il observe la plage'
  };
  const pose=strollPose(this.activeRig);
  this.state='idle';this.idleFor=this.roamPause()+(pose==='idle'?0:4);this.play(pose);
  const message={sit:'Il s’assoit un moment.',eat:'Il broute tranquillement.',lie:'Il fait une pause.'}[pose];
  this.status(message??observation[this.location]??'Il observe les alentours');
 }

 animate(dt,now){
  if(this.boardingVisit)this.startBoardingVisit(dt);
  restoreFireworksPose(this.activeRig);
  if(this.activeRig){restoreFeedingPose(this.activeRig);applyGrowth(this.activeRig,this.growth,Math.min(1,dt*1.1));}
  const fireworks=this.area.fireworks;
  const fireworksTarget=fireworks&&newYearFireworksAt()?fireworks.lookTarget:null;
  if(!fireworksTarget||this.social?.session)this.social?.update(this,dt);
  this.advanceLitterVisit(dt);
  const roaming=this.state==='travel'&&this.arrival==='roam'&&!this.area.target.visible;
  const watching=fireworksTarget&&this.activeRig&&!this.activeRig.away&&!this.resting&&!this.action&&
   (this.state==='idle'||this.state==='fireworks'||roaming);
  if(this.state==='fireworks'&&!watching){
   this.state='idle';this.idleFor=this.roamPause();this.status('Il observe la place du village');
  }
  if(watching){
   if(this.state!=='fireworks'){
    this.destination=null;this.route=[];this.state='fireworks';this.play('idle');this.status('Il regarde le feu d’artifice');
   }
   this.turnTo(fireworksTarget,dt);
  }
  else if(this.state==='litter'){/* The litter visit handles movement. */}
  else if(this.state==='training'){this.advanceTraining(dt);}
  else if(this.state==='kaninhop'){this.advanceKaninhop(dt);}
  else if(this.state==='sleepJourney'){this.advanceBedJourney(this.activeRig,dt);}
  else if(this.state==='strollVisit'){this.advanceStrollVisit(this.activeRig,dt);}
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
    if(!this.grabStarted){this.grabStarted=true;this.play(this.species==='pony'?'idle':this.species==='dog'?'eat':'paw');this.status(this.species==='pony'?'Il observe la balle.':this.species==='dog'?'Il attrape la balle !':'Il donne un coup de patte !');}
    this.timer-=dt;
    if(this.species==='dog'&&this.timer<=.50&&!this.ballPickup){this.turnTarget=null;this.ballPickup={from:this.area.ball.position.clone(),elapsed:0};this.play('hold');}
    if(this.timer<=0)this.afterGrab();
   }
  }
  else if(this.state==='care'){
   this.strokeClock=Math.max(0,this.strokeClock-dt);this.careTimer-=dt;
   if(this.action==='wash'&&this.carePoint)this.effects.brushAt(this.carePoint,this.root,now*.001,this.brushScale());
   if(this.careTimer<=0)this.cancelAction();
  }else if(this.state==='rinse'){
   this.timer-=dt;const p=clamp(1-this.timer/2.3,0,1);this.washDirt(.68+.32*p);this.effects.rinse(this.backPoint(),p);this.report('Rinçage',.7+.2*p,false);
   if(this.timer<=0){this.effects.clearWash();this.state='dry';this.timer=1.25;this.play('shake');this.status('Il secoue ses dernières gouttes…');this.report('Séchage',.9,false);}
  }else if(this.state==='dry'){this.timer-=dt;this.report('Séchage',.9+.1*clamp(1-this.timer/1.25,0,1),false);if(this.timer<=0){this.state='careFinish';this.timer=.95;this.report('Toilette terminée',1,false);this.status('Tout propre !');}}
  else if(this.state==='careFinish'){this.timer-=dt;if(this.timer<=0)this.finishAction();}
  else if(this.state==='idle'&&!this.resting){
   this.idleFor-=dt;if(this.idleFor<=0&&!this.tryStrollActivity(this.activeRig)){
    const dest=this.roamPoint();
    if(dest.distanceTo(this.root.position)>.65){
     this.move(dest,.8+Math.random()*.32);
     if(this.destination)this.status(this.outside?'Il explore les alentours…':'Petite balade');
     else this.state='idle';
    }
    if(this.state==='idle')this.idleFor=this.roamPause();
   }
  }
  if(!this.activeRig?.away)updateRigAnimation(this.activeRig,dt);
  const feedingBowl=this.state==='interact'&&this.feeding?this.feedingBowl():null;
  if(feedingBowl){
   const elapsed=this.interactDuration-this.timer,blend=clamp(Math.min(elapsed/.34,this.timer/.38),0,1);
   if(this.species!=='pony'){clearGrounding(this.activeRig);snapshotFeedingPose(this.activeRig);applyFeedingPose(this.activeRig,this.feeding.weight,elapsed,this.action,blend,this.feeding.pitch);}
   const fraction=clamp(1-(elapsed-.25)/Math.max(.5,this.interactDuration-.6),0,1);
   feedingBowl.setLevel(fraction);
  }
  if(this.activeRig){
   const inBed=this.resting||this.state==='waking'||this.inLitter(this.activeRig)||(this.activeRig.bedJourney&&this.activeRig.bedJourney.phase!=='approach')||(this.state==='travel'&&this.arrival==='wakeExit');
   if(inBed||this.activeRig.strollVisit||feedingBowl&&this.species!=='pony'||this.state==='training'&&(this.trainingMotion?.pose==='jump'||this.trainingPose==='lie')||this.kaninhop?.phase==='jump'||this.state==='furniture'&&(this.area.visits[this.action]?.hop||this.action==='city-water'||this.action==='city-lounger'))clearGrounding(this.activeRig);else if(!this.activeRig.away)groundRig(this.activeRig,this.area,dt);
  }
  if(watching)aimAtFireworks(this.activeRig,fireworksTarget,dt);
  else if(this.activeRig)this.activeRig.fireworksBlend=0;
  this.animateOthers(dt,fireworksTarget);this.updateBall(dt);
  let bather=this.action==='city-water'?this.root.position:null;
  if(!bather&&this.location==='beach'){
   const swimmer=this.rigs.find(rig=>rig.strollVisit?.spot.wade)??this.cityVisitors?.find(({rig})=>rig.strollVisit?.spot.wade)?.rig;
   bather=swimmer?.root.position;
  }
  this.area.update?.(dt,bather);
  this.root.updateMatrixWorld(true);
  this.weather.update(dt,this.area.roofs);this.updateWeatherLabel();
  this.lighting.update(dt,this.weather.clouds,this.weather,Boolean(this.area.fireworks?.active));
  for(const rig of this.rigs){if(this.outside||rig.away||(!rig.resting&&!this.social?.napping(rig))){rig.zTimer=0;continue;}rig.zTimer=(rig.zTimer||0)-dt;if(rig.zTimer<=0){const p=rig.headBone.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.20,0));this.effects.emitSleep(p,rig.petId);rig.zTimer=.88;}}
  this.effects.update(dt);
 }

 capturePhoto(){
  if(!this.ready||this.disposed||this.contextLost||!this.canvas.width||!this.canvas.height)return null;
  // Copy the fresh WebGL frame before the browser clears the drawing buffer.
  if(this.contest){
   if(!this.contest.current&&!this.contest.ceremony)return null;
   this.contest.arena.render(this.renderer,this.camera.aspect,0);
  }
  else this.renderer.render(this.scene,this.camera);
  return encodePhoto(this.canvas);
 }

 scheduleFrame(){
  this.frame=requestAnimationFrame(time=>{
   try{this.tick(time);}
   catch(error){this.finishContest(false);console.error('Animation 3D',error);this.callbacks.error?.(error);}
  });
 }

 tick(now){
  if(this.disposed)return;const dt=Math.min(.22,Math.max(0,(now-this.clock)/1000));this.clock=now;
  if(this.contest){
   if((this.contest.current||this.contest.ceremony)&&!this.paused&&!this.contextLost&&document.visibilityState==='visible'){
    const session=this.contest,{arena}=session;
    if(arena.advance(dt)){
     if(session.ceremony)this.finishContest(true);
     else void this.nextContestRun(session);
    }
    else arena.render(this.renderer,this.camera.aspect,dt);
   }
  }else this.tickHome(dt,now);
  this.scheduleFrame();
 }

 kaninhopView(aspect){
  const {phase,cameraBounds}=this.kaninhop;
  const frame=cameraBounds.clone();
  if(phase==='approach'){
   const position=this.root.position;
   frame.expandByPoint(new T.Vector3(position.x-.30,position.y,position.z-.30));
   frame.expandByPoint(new T.Vector3(position.x+.30,position.y+.65,position.z+.30));
  }
  const target=frame.getCenter(new T.Vector3());
  const angle=aspect<.85?.64:1.04;
  const direction=new T.Vector3(Math.sin(angle),.87,Math.cos(angle)).normalize();
  const right=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
  const up=new T.Vector3().crossVectors(direction,right);
  const tangent=Math.tan(T.MathUtils.degToRad(this.camera.fov)*.5);
  let distance=2;
  const corner=new T.Vector3();
  for(const x of [frame.min.x,frame.max.x])for(const y of [frame.min.y,frame.max.y])for(const z of [frame.min.z,frame.max.z]){
   corner.set(x,y,z).sub(target);
   // Keep the outside corners away from the screen edges and from the jump controls.
   const horizontal=Math.abs(corner.dot(right))/(tangent*aspect*.78);
   const vertical=Math.abs(corner.dot(up))/(tangent*.70);
   distance=Math.max(distance,corner.dot(direction)+Math.max(horizontal,vertical));
  }
  return {target,offset:direction.multiplyScalar(distance)};
 }

 tickHome(dt,now){
  if(this.ready&&!this.paused&&!this.contextLost&&document.visibilityState==='visible')this.animate(dt,now);
  const aspect=this.camera.aspect||1;
  const courseView=this.kaninhop?this.kaninhopView(aspect):null;
  const bedFocus=this.resting||Boolean(this.activeRig?.bedJourney&&this.activeRig.bedJourney.phase!=='approach');
  const width=this.area.width,mid=this.outside?this.area.centerX:this.room.floor.position.x;
  const bowlFocus=this.state==='interact'?this.feedingBowl()?.group.position:null,mealFocus=Boolean(bowlFocus);
  const groomingFocus=this.action==='wash'&&['care','rinse','dry','careFinish'].includes(this.state),overview=this.overview&&!groomingFocus;
  const fireworksFocus=Boolean(this.area.fireworks?.active);
  const enteringFireworks=fireworksFocus&&(this.firstView||!this.fireworksCameraActive);
  this.fireworksCameraActive=fireworksFocus;
  const rinseOutlet=groomingFocus&&this.state==='rinse'?this.room.showerOutlet:null;
  const game=this.social?.session;
  const groupPlan=!overview&&game?.activity==='city-group'&&game.phase!=='meet'?game.plan:null;
  const groupCenter=groupPlan?.center;
  const followRabbit=this.species==='rabbit'&&!overview&&!mealFocus&&!groomingFocus&&!groupCenter&&!fireworksFocus;
  const wanted=courseView?courseView.target:rinseOutlet?this.backPoint().lerp(rinseOutlet.getWorldPosition(new T.Vector3()),.46):groomingFocus?this.root.position.clone().add(new T.Vector3(0,(this.species==='dog'?.40:.24)*this.growth.factor,.10)):overview?new T.Vector3(mid,.25,-.2):mealFocus?new T.Vector3((this.root.position.x+bowlFocus.x)/2,.40,(this.root.position.z+bowlFocus.z)/2+.13):groupCenter?new T.Vector3(groupCenter.x,.55,groupCenter.z):followRabbit
   ?this.root.position.clone().add(new T.Vector3(0,(bedFocus?.24:.31)*this.growth.factor,0))
   :new T.Vector3(this.root.position.x*(bedFocus?.93:.9),bedFocus?.54:.64,this.root.position.z*(bedFocus?.89:.65)+(bedFocus?.16:.25));
  const nightSky=this.lighting.outdoorNight;
  if(!courseView&&fireworksFocus)wanted.set(0,3.55,-.65);
  else if(!courseView&&!followRabbit)wanted.y+=nightSky*(overview?1.15:.56);
  if(!courseView&&!fireworksFocus&&!groomingFocus&&!mealFocus&&!this.action&&this.viewPan&&(!followRabbit||this.viewPan.lengthSq()>0)){
   const bounds=this.area.bounds;
   wanted.x=clamp(wanted.x+this.viewPan.x,bounds.minX,bounds.maxX);
   wanted.z=clamp(wanted.z+this.viewPan.y,bounds.minZ,bounds.maxZ);
  }
  this.center.lerp(wanted,enteringFireworks?1:1-Math.exp(-dt*(mealFocus||groomingFocus?8:4.5)));
  const groupDistance=groupPlan?(groupCenter.distanceTo(groupPlan.meet[0])+.65)/(Math.tan(43*Math.PI/360)*Math.min(aspect,1)):0;
  const careDistance=rinseOutlet?3.2:Math.min(this.radius,this.species==='dog'?2.65:2.05);
  const depth=this.area.bounds.maxZ-this.area.bounds.minZ;
  const projectedWidth=(width+2)*Math.abs(Math.cos(this.angle))+(depth+2)*Math.abs(Math.sin(this.angle));
  const overviewDistance=(Math.max(7.5,projectedWidth/(2*Math.tan(43*Math.PI/360)*aspect))+depth*.4)*(this.overviewScale??1);
  const normalDistance=(groomingFocus?careDistance:Math.max(this.radius,groupDistance))*(aspect<.75?1.12:1)*(followRabbit?.78:1);
  const distance=fireworksFocus?Math.max(9.8,10.2/aspect,overview?overviewDistance:this.radius):overview?overviewDistance:normalDistance;
  const angle=fireworksFocus?T.MathUtils.clamp(this.angle,-.12,.12):rinseOutlet?-.35:this.angle;
  const incline=fireworksFocus?.13:clamp(T.MathUtils.lerp(overview?.84:.45,overview?.48:.14,nightSky)+(this.viewTilt??0),.12,1.65);
  const desired=this.center.clone().add(courseView?.offset??this.cameraOffset.set(Math.sin(angle)*distance,distance*incline,Math.cos(angle)*distance));
  this.camera.position.lerp(desired,this.firstView||enteringFireworks?1:1-Math.exp(-dt*(mealFocus||groomingFocus?8:5)));this.firstView=false;this.camera.lookAt(this.center);
  const far=Math.max(55,Math.ceil(this.camera.position.distanceTo(this.center)+width+depth+20));
  if(this.camera.far!==far){this.camera.far=far;this.camera.updateProjectionMatrix();}
  if(this.ready&&document.visibilityState==='visible'&&!this.paused&&!this.contextLost)this.renderer.render(this.scene,this.camera);
 }

 dispose(){
  this.disposed=true;
  this.clearCityVisitors();
  this.finishContest(false);
  this.settleKitchenMeal(false);
  cancelAnimationFrame(this.frame);
  this.observer.disconnect();

  for(const rig of this.rigs)rig.mixer.stopAllAction();

  for(const [name,fn] of Object.entries({
   pointerdown:this.pointerDown,
   pointermove:this.pointerMove,
   pointerup:this.pointerUp,
   pointercancel:this.pointerCancel,
   lostpointercapture:this.pointerCancel,
   keydown:this.cameraKey,
   wheel:this.wheel
  }))this.canvas.removeEventListener(name,fn);

  this.effects.dispose();
  this.room.finishes.dispose();
  this.garden?.finishes.dispose();
  this.cityAreas?.get('boarding')?.disposeResidents?.();

  this.scene.traverse(o=>{
   o.geometry?.dispose();
   const mats=Array.isArray(o.material)?o.material:[o.material];

   for(const m of mats){
    if(!m)continue;

    for(const value of Object.values(m)){
     if(value?.isTexture)value.dispose();
    }

    m.dispose?.();
   }
  });

  this.canvas.removeEventListener('webglcontextlost',this.onContextLost);
  this.canvas.removeEventListener('webglcontextrestored',this.onContextRestored);

  this.renderer.dispose();
  this.canvas.remove();
 }
}
