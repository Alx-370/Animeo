import * as T from '../../vendor/three.module.js';
import {clearSegment,pointBlocked} from './navigation.js?v=13.17';
import {petRadius,PET_GAP} from './animal-avoidance.js?v=13.17';
import {rigPlay} from './rig.js?v=13.17';
import {canSocialPlay,friendshipBetween,FRIENDSHIP_NAP_PLAYS} from '../game/household.js?v=13.17';
import {personalityOf} from '../game/personality.js?v=13.17';
const toward=(rig,p,dt)=>{const a=Math.atan2(p.x-rig.root.position.x,p.z-rig.root.position.z),d=a-rig.root.rotation.y;rig.root.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*9);};
function within(p,b){return p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ;}
function openPoint(p,obs,b){return within(p,b)&&!obs.some(o=>pointBlocked(p,o));}
export function findPlayPlan(world,a,b,nap=false){
 const gap=petRadius(a)+petRadius(b)+PET_GAP,rad=nap?gap*.5+.07:Math.max(.56,gap*.64+.12),bounds=world.walkingBounds(a);
 const centers=a.outside?[[0,1],[-1.7,-.85],[.9,-1.7],[4.4,.15]]:[[0,.60],[-.65,.55],[.75,.65],[0,1.15],[-1.2,.30]];
 if(!a.outside&&world.expansion>=1)centers.push([-4.55,-.28]);
 if(!a.outside&&world.expansion>=2)centers.push([4.90,-.55],[5.00,-.05]);
 const obstacles=rig=>world.obstacles(rig,false,false).concat(world.petObstacles(rig).filter(c=>c.rig!==a&&c.rig!==b));
 const obs=[obstacles(a),obstacles(b)];
 let fallback=null;
 const initialAngle=Math.atan2(a.root.position.z-b.root.position.z,a.root.position.x-b.root.position.x);
 for(const [x,z] of centers)for(const angle of [initialAngle,initialAngle+Math.PI/4,initialAngle-Math.PI/4,initialAngle+Math.PI/2,initialAngle-Math.PI/2,initialAngle+Math.PI]){
  const ring=Array.from({length:8},(_,i)=>new T.Vector3(x+Math.cos(angle+i*Math.PI/4)*rad,.015,z+Math.sin(angle+i*Math.PI/4)*rad));
  const meet=[ring[0],ring[4]];
  if(!meet.every((p,i)=>openPoint(p,obs[i],bounds)))continue;
  const fullRing=!nap&&ring.every(p=>obs.every(o=>openPoint(p,o,bounds)))&&ring.every((p,i)=>obs.every(o=>clearSegment(p,ring[(i+1)%8],o)));
  if(fallback&&!fullRing)continue;
  const routes=[world.path(a.root.position,meet[0],a),world.path(b.root.position,meet[1],b)];
  if(routes.some(r=>!r.length))continue;
  const plan={meet,routes,ring:null};
  if(!fallback)fallback=plan;
  if(nap)return plan;
  if(fullRing)return {...plan,ring};
 }
 return fallback;
}
export class SocialPlay {
 constructor(random=Math.random){this.random=random;this.cooldown=8+random()*5;this.session=null;}
 eligible(world,rig){
  if(rig.away||rig.resting||rig.waking||rig.bedJourney||rig.social||Boolean(rig.outside)!==Boolean(world.outside))return false;
  if(rig===world.activeRig&&(world.action||world.state!=='idle'||world.resting))return false;
  return canSocialPlay(world.pets.find(p=>p.id===rig.petId));
 }
 participant(rig){return !!this.session?.pair.includes(rig);}
 napping(rig){return this.session?.phase==='nap'&&this.participant(rig);}
 start(world){
  const pool=world.rigs.filter(r=>this.eligible(world,r));
  if(pool.length<2)return false;
  const pairs=[];
  for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
   const pair=[pool[i],pool[j]],pets=pair.map(r=>world.pets.find(p=>p.id===r.petId));
   const plays=friendshipBetween(world.friendships,...pair.map(r=>r.petId))?.plays??0;
   const canPlay=pets.some(p=>p.needs.play<98);
   const canNap=plays>=FRIENDSHIP_NAP_PLAYS&&pets.every(p=>p.needs.sleep<=70);
   const traits=pets.map(personalityOf);
   const play=(traits[0].play+traits[1].play)/2;
   const rest=(traits[0].rest+traits[1].rest)/2;
   const repeat=pair.every(rig=>this.lastPair?.includes(rig.petId));
   const score=pair[0].root.position.distanceTo(pair[1].root.position)/play-Math.min(plays,7)*.30+(repeat?.85:0);
   if(canPlay||canNap)pairs.push({pair,canPlay,canNap,score,rest,play});
  }
  pairs.sort((a,b)=>a.score-b.score);
  for(const {pair,canPlay,canNap,rest,play} of pairs){
   const nap=canNap&&(!canPlay||this.random()<.35+rest);
   const plan=findPlayPlan(world,...pair,nap);if(!plan)continue;
   this.session={pair,plan,nap,play,phase:'meet',routes:plan.routes.map(r=>r.slice()),timer:0,blocked:0,step:0};
   for(const rig of pair){rig.social=true;rig.destination=null;rig.route=[];rigPlay(rig,'walk');if(rig===world.activeRig){world.state='social';world.destination=null;world.route=[];world.anim=rig.anim;}}
   this.describe(world,nap?'se retrouvent pour une sieste':'se retrouvent pour jouer');return true;
  }
  return false;
 }
 describe(world,verb){if(!this.session||!this.participant(world.activeRig))return;const names=this.session.pair.map(r=>world.pets.find(p=>p.id===r.petId)?.name||'Compagnon');world.status(names.join(' et ')+' '+verb+' !');}
 pose(world,rig,state){rigPlay(rig,state);if(rig===world.activeRig)world.anim=rig.anim;}
 stop(world,completed=false){
  const s=this.session;if(!s)return;this.session=null;this.cooldown=(24+this.random()*20)/s.play;
  if(completed)this.lastPair=s.pair.map(rig=>rig.petId);
  for(const rig of s.pair){rig.social=false;rig.destination=null;rig.route=[];rig.idleFor=3+this.random()*3;this.pose(world,rig,rig.resting?'sleep':'idle');if(rig===world.activeRig&&world.state==='social'){world.state='idle';world.idleFor=3.5;world.status(completed?(s.nap?'Ils se réveillent ensemble.':'Ils se sont bien amusés !'):'Petite balade');}}
  if(completed&&!s.nap)world.callbacks.socialComplete?.(s.pair.map(r=>r.petId));
 }
 update(world,dt){
  if(!this.session){this.cooldown-=dt;if(this.cooldown<=0&&!this.start(world))this.cooldown=3;return;}
  const s=this.session;
  if(s.pair.some(r=>!world.rigs.includes(r)||r.resting||r.waking||r.bedJourney||!canSocialPlay(world.pets.find(p=>p.id===r.petId)))){this.stop(world);return;}
  s.timer+=dt;
  if(s.phase==='nap'){if(s.timer>=8)this.stop(world,true);return;}
  if(s.phase==='meet'||s.phase==='chase'){
   let done=0,blocked=false;
   for(let i=0;i<2;i++){
    const rig=s.pair[i],route=s.routes[i];
    if(!route.length){done++;continue;}
    const state=world.stepRig(rig,route[0],s.phase==='chase'?1.35:1.04,dt);
    if(state==='arrived'){route.shift();if(!route.length)done++;}
    else if(state==='blocked')blocked=true;
   }
   s.blocked=blocked?s.blocked+dt:Math.max(0,s.blocked-dt*2);
   if(s.blocked>.65&&s.phase==='meet'){
    s.routes=s.pair.map((r,i)=>world.path(r.root.position,s.plan.meet[i],r));
    if(s.routes.some((r,i)=>!r.length&&s.pair[i].root.position.distanceTo(s.plan.meet[i])>.06)){this.stop(world);return;}
    s.blocked=0;
   }
   if(s.blocked>2.5||s.timer>15){this.stop(world);return;}
   if(done===2){
    if(s.phase==='meet'&&s.nap){
     s.phase='nap';s.timer=0;
     const [a,b]=s.pair,angle=Math.atan2(b.root.position.z-a.root.position.z,a.root.position.x-b.root.position.x);
     for(const rig of s.pair){rig.root.rotation.y=angle;this.pose(world,rig,'sleep');}
     this.describe(world,'font la sieste côte à côte');
    }else if(s.phase==='meet'){s.phase='greet';s.timer=0;this.describe(world,'font connaissance');s.pair.forEach((r,i)=>this.pose(world,r,i?'paw':'happy'));}
    else if(++s.step>=8){s.phase='finish';s.timer=0;s.pair.forEach(r=>this.pose(world,r,'happy'));this.describe(world,'ont bien joué');}
    else{s.routes=[[s.plan.ring[s.step%8]],[s.plan.ring[(s.step+4)%8]]];}
   }
   return;
  }
  if(s.phase==='greet'||s.phase==='finish'){
   s.pair.forEach((r,i)=>toward(r,s.pair[1-i].root.position,dt));
   if(s.phase==='greet'&&s.timer>=2.1){
    if(s.plan.ring){s.phase='chase';s.timer=0;s.step=1;s.routes=[[s.plan.ring[1]],[s.plan.ring[5]]];s.pair.forEach(r=>this.pose(world,r,'run'));this.describe(world,'jouent à se poursuivre');}
    else{s.phase='finish';s.timer=0;s.pair.forEach((r,i)=>this.pose(world,r,i?'happy':'paw'));this.describe(world,'jouent ensemble');}
   }else if(s.phase==='finish'&&s.timer>=1.8)this.stop(world,true);
  }
 }
}
