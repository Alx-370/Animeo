import {Vector3} from '../../vendor/three.module.js';
import {clearSegment,pointBlocked} from './navigation.js?v=13.17';
import {petRadius,PET_GAP} from './animal-avoidance.js?v=13.17';
import {rigPlay} from './rig.js?v=13.17';
import {canSocialPlay,friendshipBetween,FRIENDSHIP_NAP_PLAYS} from '../game/household.js?v=13.17';
import {personalityOf} from '../game/personality.js?v=13.17';
const SOCIAL_GAMES=['city-play','city-mirror','city-hops'];
const toward=(rig,p,dt)=>{const a=Math.atan2(p.x-rig.root.position.x,p.z-rig.root.position.z),d=a-rig.root.rotation.y;rig.root.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*9);};
function within(p,b){return p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ;}
function openPoint(p,obs,b){return within(p,b)&&!obs.some(o=>pointBlocked(p,o));}
function visitorFor(world,rig){return world.cityVisitors?.find(visitor=>visitor.rig===rig);}
function petFor(world,rig){return visitorFor(world,rig)?.pet??world.pets.find(pet=>pet.id===rig.petId);}
export function findPlayPlan(world,a,b,nap=false,rendezvous=false){
 const gap=petRadius(a)+petRadius(b)+PET_GAP,rad=nap?gap*.5+.07:Math.max(.56,gap*.64+.12),bounds=world.walkingBounds(a);
 const centers=a.outside?[[0,1],[-1.7,-.85],[.9,-1.7],[4.4,.15]]:[[0,.60],[-.65,.55],[.75,.65],[0,1.15],[-1.2,.30]];
 if(rendezvous)centers.unshift([(a.root.position.x+b.root.position.x)/2,(a.root.position.z+b.root.position.z)/2]);
 const rabbit=nap&&!a.outside&&[a,b].some(rig=>rig.species==='cat')&&[a,b].find(rig=>rig.species==='rabbit');
 if(rabbit)centers.unshift([rabbit.root.position.x,rabbit.root.position.z]);
 if(!a.outside&&world.expansion>=1)centers.push([-4.55,-.28]);
 if(!a.outside&&world.expansion>=2)centers.push([4.90,-.55],[5.00,-.05]);
 const obstacles=rig=>world.obstacles(rig,false,false).concat(world.petObstacles(rig).filter(c=>c.rig!==a&&c.rig!==b));
 const obs=[obstacles(a),obstacles(b)];
 let fallback=null;
 const initialAngle=Math.atan2(a.root.position.z-b.root.position.z,a.root.position.x-b.root.position.x);
 for(const [x,z] of centers)for(const angle of [initialAngle,initialAngle+Math.PI/4,initialAngle-Math.PI/4,initialAngle+Math.PI/2,initialAngle-Math.PI/2,initialAngle+Math.PI]){
  const ring=Array.from({length:8},(_,i)=>new Vector3(x+Math.cos(angle+i*Math.PI/4)*rad,.015,z+Math.sin(angle+i*Math.PI/4)*rad));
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

function findGroupPlan(world,players){
 const bounds=world.walkingBounds(players[0]);
 const center=new Vector3();
 for(const rig of players)center.add(rig.root.position);
 center.divideScalar(players.length);
 const largest=players.map(petRadius).sort((a,b)=>b-a);
 const radius=Math.max(.65,(largest[0]+largest[1]+PET_GAP+.16)/(2*Math.sin(Math.PI/players.length)));
 const obstacles=players.map(rig=>world.obstacles(rig,false,false)
  .concat(world.petObstacles(rig).filter(obstacle=>!players.includes(obstacle.rig))));
 const stride=2*Math.PI/players.length;
 const layouts=[];
 for(const [x,z] of [[center.x,center.z],[0,2.4],[-1.7,2.3],[1.6,2.35],[0,1.4],[-1.8,1.25],[1.9,1.7],[-3.4,1.6],[3.4,1.55],[-2.8,-.4],[2.8,-.5]]){
  const order=players.map((rig,index)=>({index,angle:Math.atan2(rig.root.position.z-z,rig.root.position.x-x)}))
   .sort((a,b)=>a.angle-b.angle);
  for(const offset of [0,.5,-.5,1,-1]){
   const meet=[];
   order.forEach(({index},seat)=>{
    const angle=order[0].angle+(seat+offset)*stride;
    meet[index]=new Vector3(x+Math.cos(angle)*radius,.015,z+Math.sin(angle)*radius);
   });
   if(!meet.every((point,i)=>openPoint(point,obstacles[i],bounds)))continue;
   const distance=players.reduce((total,rig,i)=>total+rig.root.position.distanceTo(meet[i]),0);
   layouts.push({meet,center:new Vector3(x,.015,z),distance});
  }
 }
 layouts.sort((a,b)=>a.distance-b.distance);
 for(const {meet,center} of layouts){
  const routes=players.map((rig,i)=>world.path(rig.root.position,meet[i],rig));
  if(routes.every(route=>route.length))return {meet,routes,center};
 }
 return null;
}

export class SocialPlay {
 constructor(random=Math.random){this.random=random;this.cooldown=8+random()*5;this.session=null;}
 eligible(world,rig,allowRoaming=false){
  if(rig.away||rig.resting||rig.waking||rig.bedJourney||rig.strollVisit||rig.usingLitter||rig.social||Boolean(rig.outside)!==Boolean(world.outside))return false;
  if((rig.cityPlace??null)!==(world.activeRig?.cityPlace??null))return false;
  if(rig===world.activeRig&&(world.action||world.resting||
     world.state!=='idle'&&!(allowRoaming&&world.state==='travel'&&world.arrival==='roam')))return false;
  return canSocialPlay(petFor(world,rig));
 }
 participant(rig){return !!this.session?.pair.includes(rig);}
 napping(rig){return this.session?.phase==='nap'&&this.participant(rig);}
 start(world,requestedPair=null,initiator=null){
  if(this.session)return false;
  const pool=(requestedPair??world.rigs).filter(r=>this.eligible(world,r,Boolean(initiator)));
  if(pool.length<2)return false;
  const pairs=[];
  for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
   const pair=[pool[i],pool[j]],pets=pair.map(r=>petFor(world,r));
   if(initiator&&!pair.includes(initiator))continue;
   const plays=friendshipBetween(world.friendships,...pair.map(r=>r.petId))?.plays??0;
   const canPlay=pets.some(p=>p.needs.play<98);
   const family=pair.every(rig=>world.rigs.includes(rig));
   const species=pair.map(rig=>rig.species).sort().join('/');
   const catRabbit=family&&!pair[0].outside&&species==='cat/rabbit';
   const dogPony=family&&species==='dog/pony';
   const gardenFriends=family&&pair[0].outside&&!pair[0].cityPlace&&plays>=FRIENDSHIP_NAP_PLAYS;
   const canNap=(catRabbit||plays>=FRIENDSHIP_NAP_PLAYS)&&pets.every(p=>p.needs.sleep<=70);
   const traits=pets.map(personalityOf);
   const play=(traits[0].play+traits[1].play)/2;
   const rest=(traits[0].rest+traits[1].rest)/2;
   const repeat=pair.every(rig=>this.lastPair?.includes(rig.petId));
   const score=pair[0].root.position.distanceTo(pair[1].root.position)/play-Math.min(plays,7)*.30+(repeat?.85:0);
   if(canPlay||canNap)pairs.push({pair,canPlay,canNap,score,rest,play,catRabbit,dogPony,gardenFriends});
  }
  pairs.sort((a,b)=>a.score-b.score);
  for(const {pair,canPlay,canNap,rest,play,catRabbit,dogPony,gardenFriends} of pairs){
   const nap=canNap&&(!canPlay||catRabbit||this.random()<.35+rest);
   const rendezvous=gardenFriends&&!nap;
   const plan=findPlayPlan(world,...pair,nap,rendezvous);if(!plan)continue;
   const activity=nap?null:dogPony||rendezvous?'city-play':SOCIAL_GAMES[Math.floor(this.random()*SOCIAL_GAMES.length)];
   const greeting=nap&&catRabbit?'cat-rabbit':!nap&&dogPony?'dog-pony':null;
   return this.begin(world,{pair,plan,nap,play,activity,greeting,rendezvous});
  }
  return false;
 }
 startGroup(world,visitor){
  if(this.session||!world.activeRig?.cityPlace||!this.eligible(world,world.activeRig,true))return false;
  const family=world.rigs.filter(rig=>this.eligible(world,rig,true));
  if(family.length<2||visitor&&!this.eligible(world,visitor,true))return false;
  const pair=visitor?[...family,visitor]:family;
  const plan=findGroupPlan(world,pair);if(!plan)return false;
  return this.begin(world,{pair,plan,play:1,activity:'city-group'});
 }
 /**
  * @param world The active scene.
  * @param {{pair: any[], plan: {meet: Vector3[], routes: Vector3[][], ring?: Vector3[] | null, center?: Vector3}, nap?: boolean, play: number, activity: string | null, greeting?: string | null, rendezvous?: boolean}} options
  */
 begin(world,options){
  const {pair,plan,nap=false,play,activity,greeting=null,rendezvous=false}=options;
  this.session={pair,plan,nap,play,activity,greeting,phase:'meet',routes:plan.routes.map(r=>r.slice()),timer:0,blocked:0,step:0};
  for(const rig of pair){
   rig.social=true;rig.destination=null;rig.route=[];rigPlay(rig,'walk');
   if(rig===world.activeRig){world.state='social';world.destination=null;world.route=[];world.area.target.visible=false;world.anim=rig.anim;}
  }
  this.describe(world,nap?'se retrouvent pour une sieste':rendezvous?'se cherchent au jardin':'se retrouvent pour jouer');return true;
 }
 describe(world,verb){
  if(!this.participant(world.activeRig))return;
  const names=this.session.pair.map(r=>petFor(world,r)?.name||'Compagnon');
  world.status(names.slice(0,-1).join(', ')+' et '+names.at(-1)+' '+verb+' !');
 }
 pose(world,rig,state){rigPlay(rig,state);if(rig===world.activeRig)world.anim=rig.anim;}
 stop(world,completed=false){
  const s=this.session;if(!s)return;this.session=null;this.cooldown=(24+this.random()*20)/s.play;
  if(completed)this.lastPair=s.pair.map(rig=>rig.petId);
  for(const rig of s.pair){if(s.activity==='city-hops'||s.activity==='city-group')rig.root.position.y=.015;rig.social=false;rig.destination=null;rig.route=[];rig.idleFor=3+this.random()*3;this.pose(world,rig,rig.resting?'sleep':'idle');if(rig===world.activeRig&&world.state==='social'){world.state='idle';world.idleFor=3.5;world.status(completed?(s.nap?'Ils se réveillent ensemble.':'Ils se sont bien amusés !'):'Petite balade');}}
  if(completed&&!s.nap){
   if(s.activity==='city-group'){
    world.callbacks.cityActivity?.(s.activity,s.pair.filter(rig=>world.rigs.includes(rig)).map(rig=>rig.petId));
   }else if(s.pair.some(rig=>visitorFor(world,rig))){
    const companion=s.pair.find(rig=>!visitorFor(world,rig));
    if(companion)world.callbacks.cityActivity?.(s.activity,companion.petId);
   }else world.callbacks.socialComplete?.(s.pair.map(r=>r.petId));
  }
 }
 duet(world,session,dt){
  const beat=Math.floor(session.timer/.72);
  const progress=(session.timer%.72)/.72;
  const group=session.activity==='city-group';
  for(const [index,rig] of session.pair.entries()){
   toward(rig,group?session.plan.center:session.pair[1-index].root.position,dt);
   const leading=index===beat%session.pair.length;
   if(group||session.activity==='city-hops'){
    rig.root.position.y=.015+(leading?Math.sin(Math.PI*progress)*.20*rig.growth.factor:0);
    this.pose(world,rig,leading?'happy':'idle');
   }else{
    this.pose(world,rig,leading?(beat%4<2?'sniff':rig.species==='pony'?'happy':'paw'):'idle');
   }
  }
  if(beat>=(group?session.pair.length*2:6)){
   for(const rig of session.pair){rig.root.position.y=.015;this.pose(world,rig,'happy');}
   session.phase='finish';session.timer=0;
   this.describe(world,'ont bien joué');
  }
 }
 update(world,dt){
  if(!this.session){this.cooldown-=dt;if(this.cooldown<=0&&!this.start(world))this.cooldown=3;return;}
  const s=this.session;
  if(s.pair.some(r=>(!world.rigs.includes(r)&&!visitorFor(world,r))||r.resting||r.waking||r.bedJourney||!canSocialPlay(petFor(world,r)))){this.stop(world);return;}
  s.timer+=dt;
  if(s.phase==='nap'){if(s.timer>=8)this.stop(world,true);return;}
  if(s.phase==='duet'){this.duet(world,s,dt);return;}
  if(s.phase==='meet'||s.phase==='chase'){
   let done=0,blocked=false;
   for(let i=0;i<s.pair.length;i++){
    const rig=s.pair[i],route=s.routes[i];
    if(!route.length){done++;continue;}
    const state=world.stepRig(rig,route[0],s.phase==='chase'?1.35:1.04,dt);
    if(state==='arrived'){route.shift();if(!route.length)done++;}
    else if(state==='blocked')blocked=true;
   }
   s.blocked=blocked?s.blocked+dt:Math.max(0,s.blocked-dt*2);
   if(s.blocked>.65&&s.phase==='meet'&&s.activity==='city-group'){
    const plan=findGroupPlan(world,s.pair);
    if(plan){s.plan=plan;s.routes=plan.routes;s.blocked=0;}
   }else if(s.blocked>.65&&s.phase==='meet'){
    s.routes=s.pair.map((r,i)=>world.path(r.root.position,s.plan.meet[i],r));
    if(s.routes.some((r,i)=>!r.length&&s.pair[i].root.position.distanceTo(s.plan.meet[i])>.06)){this.stop(world);return;}
    s.blocked=0;
   }
   if(s.blocked>2.5||s.timer>15){this.stop(world);return;}
   if(done===s.pair.length){
    if(s.phase==='meet'&&s.greeting){
     s.phase='invite';s.timer=0;
     const [a,b]=s.pair;
     for(const [rig,other] of [[a,b],[b,a]])toward(rig,other.root.position,1);
     if(s.greeting==='dog-pony'){
      const dog=s.pair.find(rig=>rig.species==='dog'),pony=s.pair.find(rig=>rig.species==='pony');
      this.pose(world,dog,'paw');this.pose(world,pony,'sniff');
      if(this.participant(world.activeRig))world.status(petFor(world,dog).name+' invite '+petFor(world,pony).name+' à jouer.');
     }else{
      s.pair.forEach(rig=>this.pose(world,rig,rig.species==='cat'?'sniff':'sit'));
      this.describe(world,'se préparent à dormir côte à côte');
     }
    }else if(s.phase==='meet'&&s.nap){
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
  if(s.phase==='invite'&&s.timer>=1.15){
   s.timer=0;
   if(s.nap){
    s.phase='nap';
    const [a,b]=s.pair,angle=Math.atan2(b.root.position.x-a.root.position.x,b.root.position.z-a.root.position.z);
    for(const rig of s.pair){rig.root.rotation.y=angle;this.pose(world,rig,'sleep');}
    this.describe(world,'font la sieste côte à côte');
   }else{
    s.phase='greet';
    s.pair.forEach(rig=>this.pose(world,rig,'happy'));
   }
   return;
  }
  if(s.phase==='greet'||s.phase==='finish'){
   s.pair.forEach((r,i)=>toward(r,s.plan.center??s.pair[1-i].root.position,dt));
   if(s.phase==='greet'&&s.timer>=2.1){
    if(!s.plan.ring||s.activity!=='city-play'){
     if(s.activity==='city-play')s.activity='city-mirror';
     s.phase='duet';s.timer=0;
     this.describe(world,s.activity==='city-group'?'font des bonds à tour de rôle':s.activity==='city-hops'?'font de petits bonds':'jouent à s’imiter');
    }
    else{s.phase='chase';s.timer=0;s.step=1;s.routes=[[s.plan.ring[1]],[s.plan.ring[5]]];s.pair.forEach(r=>this.pose(world,r,'run'));this.describe(world,'jouent à se poursuivre');}
   }else if(s.phase==='finish'&&s.timer>=1.8)this.stop(world,true);
  }
 }
}
