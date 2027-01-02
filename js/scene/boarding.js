import * as T from '../../vendor/three.module.js';
import {makeRig,rigPlay,updateRigAnimation} from './rig.js?rev=chapeau-volume';

import {buildBoardingYard,fitBoardingShadows} from './boarding-yard.js';
import {feedingTarget,applyFeedingPose,snapshotFeedingPose,restoreFeedingPose} from './feeding.js?v=13.17';
import {ADULT_MODEL_LENGTH} from '../game/profile.js?v=13.17';
import {finishSpeciesToy,updateSpeciesToy} from './species-toys.js?rev=finitions-jouets';

// Local coordinates keep animals on their own side of the feeding stations.
export function boardingActivity(time,side,foodReach,waterReach,game='run',rest,play){
 const t=time%46,home=[side*1.40,.015,.25],bed=rest??[side*1.4,.258,-1.83];
 const food=[side*(2.75-foodReach),.015,-.54],water=[side*(2.75-waterReach),.015,.68];
 const first=side>0?food:water,second=side>0?water:food;
 const face=side*Math.PI/2;
 function stay(point,yaw,pose,kind){return {point,yaw,pose,kind};}
 function walk(a,b,f){
  return stay(a.map((value,i)=>value+(b[i]-value)*f),Math.atan2(b[0]-a[0],b[2]-a[2]),'walk');
 }
 if(t<10){
  if(game==='hops'){
   const beat=t/.8,turn=Math.floor(beat),jump=turn%2===(side>0?0:1);
   return stay([home[0],home[1]+(jump?.24*Math.sin(Math.PI*(beat-turn)):0),home[2]],-face,jump?'happy':'idle');
  }
  if(game==='mirror'){
   const beat=t/1.6,turn=Math.floor(beat),leader=turn%2===(side>0?0:1);
   return stay(home,-face,(beat-turn<.5)===leader?(turn%2?'happy':'sniff'):'idle');
  }
  const angle=t*Math.PI/5+(side<0?Math.PI:0);
  return stay([1.4*Math.cos(angle),.015,.25+.85*Math.sin(angle)],Math.atan2(-1.4*Math.sin(angle),.85*Math.cos(angle)),'run');
 }
 if(t<14){
  if(!play)return stay(home,-face,'happy');
  if(t<11)return walk(home,play.point,t-10);
  const elapsed=t-11;
  if(elapsed<play.toy.duration)return {...stay(play.point,play.yaw,play.toy.pose),playing:true,elapsed};
  return walk(play.point,home,(elapsed-play.toy.duration)/(3-play.toy.duration));
 }
 if(t<17)return walk(home,first,(t-14)/3);
 if(t<21)return stay(first,face,'eat',side>0?'food':'water');
 if(t<24)return walk(first,second,(t-21)/3);
 if(t<28)return stay(second,face,'eat',side>0?'water':'food');
 if(t<30)return walk(second,home,(t-28)/2);
 if(t<33)return walk(home,bed,(t-30)/3);
 if(t<42)return stay(bed,-face,t<34?'lie':t<41?'sleep':'rise');
 return walk(bed,home,(t-42)/4);
}

function release(root){
  root?.traverse(o=>{
   o.geometry?.dispose();o.skeleton?.dispose();
   for(const m of [].concat(o.material??[])){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}
  });
 }

// Opposite sides of one oval leave space for even two adult ponies.
export function runBoardingLap(rig,start,angle){
 const rx=1.65,rz=.91,centerX=start.x-rx;
 rig.root.position.set(centerX+rx*Math.cos(angle),.015,start.z+rz*Math.sin(angle));
 rig.root.rotation.y=Math.atan2(-rx*Math.sin(angle),rz*Math.cos(angle));
 rigPlay(rig,'run');
}

function personalPlay(rig,spot,cycle,courtZ){
 if(!spot?.toys.length)return null;
 if(rig.boardingToy?.cycle===cycle)return rig.boardingToy;
 const toy=spot.toys[cycle%spot.toys.length];
 const reach=rig.species==='rabbit'
  ?.34*rig.normalizer.scale.x+(toy.pose==='nudge'?.08:.055)
  :ADULT_MODEL_LENGTH[rig.species]*rig.growth.factor*.45+.10;
 rig.boardingToy={cycle,toy,point:[toy.x,.015,toy.object.position.z-courtZ+(toy.rolled?-reach:reach)],
  yaw:toy.rolled?0:Math.PI,playing:false};
 return rig.boardingToy;
}

function followRoute(rig,route,dt){
 const next=route[0];
 if(!next)return true;
 const pos=rig.root.position,dx=next.x-pos.x,dz=next.z-pos.z,d=Math.hypot(dx,dz);
 const step=Math.min(1,2.4*dt/(d||1));
 pos.x+=step*dx;pos.z+=step*dz;pos.y=.015;
 rig.root.rotation.y=Math.atan2(dx,dz);rigPlay(rig,'run');
 if(step===1||d<.001)route.shift();
 if(route.length)return false;
 rigPlay(rig,'idle');return true;
}

export function boardingResidents(group,courts,pets,onError,onLoaded){
 /** @type {Map<string, Promise<{scene: T.Group}>>} */
 const templates=new Map();
 const actors=[];
 let closed=false,time=0,game=null;
 const partners=[],returning=new Set();
 const games=['run','mirror','hops'];
 const courtGames=courts.map(()=>games[Math.floor(Math.random()*games.length)]);
 let party=null,loading=true;
 function releaseParty(completed){
  const current=party;
  if(!current)return;
  party=null;
  current.ball.position.set(courts[0].x,.15,courts[0].z+.25);
  for(const rig of current.players)rig.root.position.y=.015;
  for(const rig of current.guests){
   rig.social=false;rig.idleFor=3;rigPlay(rig,'idle');
  }
  for(const rig of current.residents)returning.add(rig);
  if(!closed)current.finished(completed);
 }
 function advanceParty(dt){
  const {players,guests,routes,center,radius,ball}=party;
  if(guests.some(r=>r.away||r.cityPlace!=='boarding')){releaseParty(false);return;}
  if(party.phase==='meet'){
   let ready=true;
   // Visitors file through the opening, each walking the route from its own position.
   let entering=false;
   players.forEach((rig,i)=>{
    if(!routes[i].length)return;
    if(guests.includes(rig)&&entering){ready=false;return;}
    if(guests.includes(rig))entering=true;
    if(!followRoute(rig,routes[i],dt))ready=false;
   });
   if(ready){party.phase=party.activity;party.elapsed=0;party.onStart?.();}
   return;
  }
  party.elapsed+=dt;
  const stride=2*Math.PI/players.length,lap=2*Math.PI*radius/2.5;
  if(party.phase==='run'){
   const angle=Math.min(2*Math.PI,party.elapsed*2*Math.PI/lap);
   players.forEach((rig,i)=>{
    const a=angle+i*stride;
    rig.root.position.set(center.x+radius*Math.cos(a),.015,center.z+radius*Math.sin(a));
    rig.root.rotation.y=Math.atan2(-Math.sin(a),Math.cos(a));rigPlay(rig,'run');
   });
   ball.position.set(center.x+radius*Math.cos(angle+.25),.15,center.z+radius*Math.sin(angle+.25));
   if(party.elapsed>=lap){party.phase='pass';party.elapsed=0;}
   return;
  }
  if(party.phase==='hops'||party.phase==='mirror'){
   const beat=party.elapsed/.8,turn=Math.floor(beat);
   if(turn>=Math.max(6,players.length*2)){releaseParty(true);return;}
   const leader=turn%players.length;
   players.forEach((rig,i)=>{
    const pos=rig.root.position;
    rig.root.rotation.y=Math.atan2(center.x-pos.x,center.z-pos.z);
    if(party.phase==='hops'){
     // A wave of jumps travels around the circle.
     pos.y=.015+(i===leader?.24*Math.sin(Math.PI*(beat-turn)):0);
     rigPlay(rig,i===leader?'happy':'idle');
    }else{
     // The leader demonstrates, then the others copy the same movement.
     const copying=beat-turn>=.45,pose=['sniff','happy','paw'][turn%3];
     rigPlay(rig,(i===leader)!==copying?(pose==='paw'&&rig.species==='pony'?'happy':pose):'idle');
    }
   });
   return;
  }
  const beat=party.elapsed/.85,pass=Math.floor(beat);
  if(pass>=players.length){releaseParty(true);return;}
  const sender=players[pass],receiver=players[(pass+1)%players.length],fraction=beat-pass;
  for(const rig of players){
   const pos=rig.root.position;
   rig.root.rotation.y=Math.atan2(center.x-pos.x,center.z-pos.z);
   rigPlay(rig,rig===sender?'happy':'idle');
  }
  ball.position.lerpVectors(sender.root.position,receiver.root.position,fraction);
  ball.position.y=.26+.76*Math.sin(Math.PI*fraction);
 }
 const loaded=(async()=>{
  for(const [i,pet] of pets.entries()){
   if(closed)break;
   try{const rig=await makeRig(pet,templates);rig.meal={food:feedingTarget(rig,'food',.21,.245),water:feedingTarget(rig,'water',.21,.245)};
    actors[i]=rig;group.add(rig.root);if(!closed){partners.push({pet});onLoaded?.();}}
   catch{if(!closed)onError('Le modèle de '+pet.name+' n’a pas pu être affiché.');}
  }
 })().finally(()=>{loading=false;if(!closed)onLoaded?.();});
 return {
  partners,
  get busy(){return Boolean(game||party||returning.size);},
  get loading(){return loading;},
  cancelGroup(){releaseParty(false);},
  playGroup(guests,ids,center,pathFor,finished,activity='run',onStart){
   if(closed||loading||this.busy||!guests.length)return false;
   const residents=actors.filter(r=>r&&ids.includes(r.petId));
   if(!residents.length&&(ids.length||guests.length<2))return false;
   const players=[];
   for(let i=0;i<Math.max(guests.length,residents.length);i++){
    if(guests[i])players.push(guests[i]);
    if(residents[i])players.push(residents[i]);
   }
   const radius=Math.max(1.35,.92/Math.sin(Math.PI/players.length));
   const routes=players.map((rig,i)=>{
    const a=2*Math.PI*i/players.length;
    const goal=new T.Vector3(center.x+radius*Math.cos(a),.015,center.z+radius*Math.sin(a));
    return guests.includes(rig)?pathFor(rig,goal):[goal];
   });
   if(routes.some(route=>!route.length))return false;
   for(const rig of guests){rig.social=true;rig.destination=null;rig.route=[];rigPlay(rig,'idle');}
   for(const rig of residents)restoreFeedingPose(rig);
   party={players,residents,guests,center,radius,routes,ball:courts[0].ball,phase:'meet',elapsed:0,finished,activity,onStart};
   return true;
  },
  playOnLawn(id,guest,start,finished){
   const index=actors.findIndex(rig=>rig?.petId===id);
   if(closed||this.busy||!actors[index])return false;
   game={rig:actors[index],guest,start,finished,phase:'approach',elapsed:0};
   return true;
  },
  update(dt){
   const previousTime=time;
   time+=dt;
  for(const [pair,{x,z,ball,spots}] of courts.entries()){
   const clock=time+pair*4,cycle=clock%46;
   if(cycle<(previousTime+pair*4)%46){
    const options=games.filter(game=>game!==courtGames[pair]);
    courtGames[pair]=options[Math.floor(Math.random()*options.length)];
   }
   const angle=Math.min(cycle,10)*Math.PI/5+.38;
   const passing=cycle>=10&&cycle<14;
   if(actors[2*pair]&&ball!==party?.ball){
    if(courtGames[pair]==='run')ball.position.set(x+(passing?1.12*Math.cos((cycle-10)*Math.PI):1.12*Math.cos(angle)),.15,z+.25+(passing?0:.85*Math.sin(angle)));
    else ball.position.set(x,.15,z+.25);
   }
   for(let j=0;j<2;j++){
    const rig=actors[2*pair+j];if(!rig)continue;
    const spot=spots?.[j];
    const prior=rig.boardingToy;
    const play=personalPlay(rig,spot,Math.floor(clock/46),z);
    const activity=boardingActivity(cycle,j===0?1:-1,rig.meal.food.forward,rig.meal.water.forward,courtGames[pair],spot?.rest,play);
    const [dx,y,dz]=activity.point;
    const interrupted=party?.residents.includes(rig)||returning.has(rig)||game?.rig===rig;
    if(prior?.playing&&(prior!==play||!activity.playing||interrupted)){
     finishSpeciesToy(prior.toy,!interrupted);
     prior.playing=false;
    }
    if(party?.residents.includes(rig)){updateRigAnimation(rig,dt);continue;}
    if(returning.has(rig)){
     if(followRoute(rig,[{x:x+dx,z:z+dz}],dt))returning.delete(rig);
     updateRigAnimation(rig,dt);continue;
    }
    if(game?.rig===rig){
     const {guest,start,phase}=game;
     const returning=phase==='return';
     const targetX=returning?x+dx:start.x-3.30,targetZ=returning?z+dz:start.z;
     const pos=rig.root.position,offsetX=targetX-pos.x,offsetZ=targetZ-pos.z;
     const distance=Math.hypot(offsetX,offsetZ);
     restoreFeedingPose(rig);
     if((phase==='approach'||returning)&&distance>.09){
      const step=Math.min(1,2.4*dt/distance);
      pos.x+=step*offsetX;pos.z+=step*offsetZ;pos.y=.015;
      rig.root.rotation.y=Math.atan2(offsetX,offsetZ);rigPlay(rig,'run');
     }else if(returning){
      game=null;
     }else if(phase==='approach'||phase==='run'){
      game.phase='run';game.elapsed=Math.min(8,game.elapsed+dt);
      const angle=game.elapsed*Math.PI/2;
      runBoardingLap(guest,start,angle);runBoardingLap(rig,start,angle+Math.PI);
      ball.position.set(start.x-1.65+1.65*Math.cos(angle+.38),.15,start.z+.91*Math.sin(angle+.38));
      if(game.elapsed>=8){game.phase='pass';game.elapsed=0;}
     }else{
      game.elapsed+=dt;
      const beat=game.elapsed/1.05,leg=Math.floor(beat),fraction=beat-leg;
      const u=leg%2?1-fraction:fraction;
      const visitor=guest.root.position;
      rig.root.rotation.y=Math.atan2(visitor.x-pos.x,visitor.z-pos.z);
      guest.root.rotation.y=rig.root.rotation.y+Math.PI;
      rigPlay(rig,leg%2?'idle':'happy');rigPlay(guest,leg%2?'happy':'idle');
      ball.position.lerpVectors(pos,visitor,u);
      ball.position.y=.32+1.36*Math.sin(Math.PI*fraction);
      if(leg>=6){
       game.phase='return';game.finished();
      }
     }
     updateRigAnimation(rig,dt);continue;
    }
    rig.root.position.set(x+dx,y,z+dz);
    const delta=activity.yaw-rig.root.rotation.y;
    rig.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*9);
    restoreFeedingPose(rig);rigPlay(rig,activity.pose);updateRigAnimation(rig,dt);
    if(play&&activity.playing){
     play.playing=true;
     updateSpeciesToy(play.toy,activity.elapsed,play.toy.duration-activity.elapsed);
    }
    if(activity.kind&&rig.species!=='pony'){
     const target=rig.meal[activity.kind];snapshotFeedingPose(rig);
     applyFeedingPose(rig,target.weight,time,activity.kind,1,target.pitch);
    }
   }
  }
   if(party)advanceParty(dt);
  },
  dispose(){
   closed=true;releaseParty(false);
   // Pending loaders own these rigs and templates, even if the player leaves immediately.
   void loaded.then(async()=>{
    for(const rig of actors)if(rig){rig.mixer.stopAllAction();rig.root.removeFromParent();release(rig.root);}
    for(const result of await Promise.allSettled(templates.values()))if(result.status==='fulfilled')release(result.value.scene);
   });
  }
 };
}

// Each pair shares a play area. A larger family opens additional areas of the yard.
export function watchBoarding(canvas,pets,onError){
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.shadowMap.enabled=true;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,150);
 scene.background=new T.Color('#8fa76a');
 scene.add(new T.HemisphereLight('#fff8e9','#a3ac85',2));
 const sun=new T.DirectionalLight('#fff0cb',2.2);sun.position.set(-5,12,8);sun.castShadow=true;scene.add(sun);
 const {width,depth,courts,updateGarden}=buildBoardingYard(scene,pets);
 fitBoardingShadows(sun,{minX:-width/2-2,maxX:width/2+2,minZ:-depth/2-2,maxZ:depth/2+2});
 sun.shadow.normalBias=.012;
 sun.shadow.mapSize.set(1024,1024);
 const residents=boardingResidents(scene,courts,pets,onError);
 let frame=0,last=0;
 let yaw=-.14,drag=null,aspect=1;
 function placeCamera(){
  const distance=depth*1.38+5;
  const rotationPadding=1+.16*T.MathUtils.smoothstep(Math.abs(yaw),.14,.75);
  const span=Math.max((width+depth*.14+1.6)/aspect,depth*.80+3.1)*rotationPadding;
  camera.left=-span*aspect/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-span/2;
  camera.position.set(distance*Math.sin(yaw),depth+5,distance*Math.cos(yaw));
  camera.lookAt(0,.65,0);camera.updateProjectionMatrix();
 }
 canvas.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  yaw=T.MathUtils.clamp(yaw-(e.clientX-drag.x)*.008,-.75,.75);drag.x=e.clientX;placeCamera();
 };
 canvas.onlostpointercapture=()=>{drag=null;};
 function resize(){
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
  aspect=w/h;
  camera.far=(depth+width)*5+30;placeCamera();renderer.setSize(w,h,false);
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function tick(now){
  const dt=last?Math.min(.08,(now-last)/1000):0;last=now;
  updateGarden(now/1000);
  residents.update(dt);
  renderer.render(scene,camera);frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
 return ()=>{
  canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
  cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();renderer.forceContextLoss();
  residents.dispose();release(scene);
 };
}
