import {itemById} from './catalog.js?v=13.17';
import {XP_PER_LEVEL} from './pet.js?rev=xp-fenetre';
import {localDay} from './local-day.js';
export {localDay};

export const MISSIONS={
 care:{name:'Prendre soin',detail:'Donne un repas, de l’eau ou un câlin qui améliore un besoin.',target:2,reward:{points:12}},
 play:{name:'Jouer à la balle',detail:'Termine une partie complète de trois lancers.',target:1,reward:{points:14}},
 wash:{name:'Faire une toilette',detail:'Termine le brossage, le rinçage et le séchage.',target:1,reward:{points:12}},
 training:{name:'S’entraîner ensemble',detail:'Termine les trois essais d’une séance de dressage.',target:1,reward:{points:16}},
 outing:{name:'Prendre l’air',detail:'Fais sortir un compagnon au jardin. La sortie se débloque à '+XP_PER_LEVEL+' XP.',target:1,reward:{item:'ball-mint'}},
 meal:{name:'À table !',detail:'Donne un repas à un compagnon qui a faim.',target:1,reward:{points:10}},
 drink:{name:'Une pause fraîcheur',detail:'Donne de l’eau à un compagnon qui a soif.',target:1,reward:{points:10}},
 bond:{name:'Un moment de tendresse',detail:'Fais un câlin qui fait monter la jauge d’affection.',target:1,reward:{points:10}},
 city:{name:'Une activité en ville',detail:'Termine une activité au parc, à la plage ou sur la place. Les sorties se débloquent à '+XP_PER_LEVEL+' XP.',target:1,reward:{points:14}},
 contest:{name:'En piste !',detail:'Termine un concours de dressage ou de beauté, quelle que soit ta place.',target:1,reward:{points:16}}
};
const legacyRotation=[['play','wash'],['training','outing'],['wash','training'],['play','outing'],['training','play'],['wash','outing']];
const rotations=[
 {care:['care','meal'],activities:['play','training','city']},
 {care:['drink','bond'],activities:['wash','outing','contest']}
];
const LEGACY_WHEEL_PRIZES=[{points:8},{item:'bandana'},{points:14},{item:'rug'},{points:20},{item:'garden-flowers'}];
const WHEEL_ITEMS=['bandana','garden-flowers','ball-berry','rug','garden-lavender','collar','plant','garden-birdbath','medallion','cushion','ball-mint','bath-brush','bath-towels','bath-tiles'];
const itemPrizes=new Set([...WHEEL_ITEMS,...Object.values(MISSIONS).flatMap(({reward})=>reward.item?[reward.item]:[])]);

/** @returns {string[]} */
export function dailyMissionIds(day,rotationVersion=2){
 if(rotationVersion===1)return ['care',...legacyRotation[day%legacyRotation.length]];
 const {care,activities}=rotations[day%rotations.length];
 const index=Math.floor(day/rotations.length);
 const first=index%activities.length;
 const missionIds=[care[index%care.length],activities[first],activities[(first+1)%activities.length]];
 // An existing save may still be showing the previous schedule on its last day.
 if(day>0&&dailyMissionIds(day-1,1).every(id=>missionIds.includes(id)))missionIds[0]='meal';
 return missionIds;
}

export function canClaimDaily(daily,id){
 return Object.hasOwn(daily.progress,id)&&!daily.claimed.includes(id)&&daily.progress[id]>=MISSIONS[id].target;
}

export function wheelPrizes(day,spin){
 // Keep the board that was shown when the result was first saved, including V15 results.
 if(spin?.day>=day)return Array.isArray(spin.prizes)&&spin.prizes.length===6?spin.prizes:LEGACY_WHEEL_PRIZES;
 const first=(day*2)%WHEEL_ITEMS.length;
 return [
  {points:8+day%5},{item:WHEEL_ITEMS[first]},
  {points:14+day%6},{item:WHEEL_ITEMS[(first+3)%WHEEL_ITEMS.length]},
  {points:20+day%8},{item:WHEEL_ITEMS[(first+7)%WHEEL_ITEMS.length]}
 ];
}
export function normalizeDaily(input,family,now=Date.now()){
 const today=localDay(now),savedDay=input?.day;
 const day=Number.isSafeInteger(savedDay)&&savedDay>=today&&savedDay<4000000?savedDay:today;
 const sameDay=savedDay===day;
 const rotationVersion=sameDay&&input.progress&&input.rotationVersion!==2?1:2;
 const keys=dailyMissionIds(day,rotationVersion);
 const progress=Object.fromEntries(keys.map(id=>{
  const value=sameDay?input.progress?.[id]:0;
  return [id,Number.isSafeInteger(value)?Math.min(MISSIONS[id].target,Math.max(0,value)):0];
 }));
 return {
  family:typeof input?.family==='string'&&input.family.length>0&&input.family.length<=80?input.family:family,
  day,rotationVersion,progress,
  claimed:sameDay&&Array.isArray(input.claimed)?keys.filter(id=>input.claimed.includes(id)&&progress[id]===MISSIONS[id].target):[],
  pointsEarned:Number.isSafeInteger(input?.pointsEarned)&&input.pointsEarned>=0?Math.min(input.pointsEarned,1e9):0,
  itemsEarned:Array.isArray(input?.itemsEarned)?[...new Set(input.itemsEarned.filter(id=>itemPrizes.has(id)))]:[]
 };
}

export function recordDaily(house,id,now=Date.now()){
 const daily=house.daily=normalizeDaily(house.daily,house.pets[0].id,now);
 if(!Object.hasOwn(daily.progress,id)||daily.progress[id]>=MISSIONS[id].target)return false;
 daily.progress[id]++;
 return true;
}

export function rewardLabel(reward){
 return reward.item?itemById(reward.item).name:reward.points+' pts d’affection'+(reward.duplicate?' · objet déjà possédé':'');
}

function grantReward(house,reward){
 if(reward.item&&!house.owned.includes(reward.item)){
  house.owned.push(reward.item);
  if(!house.daily.itemsEarned.includes(reward.item))house.daily.itemsEarned.push(reward.item);
  return reward;
 }
 const points=reward.item?itemById(reward.item).price:reward.points;
 house.wallet=Math.min(1e9,house.wallet+points);
 house.daily.pointsEarned=Math.min(1e9,house.daily.pointsEarned+points);
 return reward.item?{points,duplicate:true}:reward;
}

export function claimDaily(house,id,now=Date.now()){
 const daily=house.daily=normalizeDaily(house.daily,house.pets[0].id,now);
 if(!canClaimDaily(daily,id))return null;
 daily.claimed.push(id);
 return grantReward(house,MISSIONS[id].reward);
}

export function spinDaily(house,lastSpin,now=Date.now(),random=Math.random){
 const day=localDay(now);
 if(lastSpin?.day>=day)return null;
 house.daily=normalizeDaily(house.daily,house.pets[0].id,now);
 const prizes=wheelPrizes(day);
 const index=Math.floor(random()*prizes.length);
 return {day,index,prizes,reward:grantReward(house,prizes[index])};
}

// Keep rewards earned in another tab when an ordinary game save writes an older snapshot.
export function mergeDaily(house,stored,now=Date.now()){
 house.daily=normalizeDaily(house.daily,house.pets[0].id,now);
 if(!stored?.daily||stored.daily.family!==house.daily.family)return;
 const previous=normalizeDaily(stored.daily,house.daily.family,now);
 if(previous.day>house.daily.day){
  Object.assign(house.daily,{day:previous.day,rotationVersion:previous.rotationVersion,progress:{...previous.progress},claimed:[...previous.claimed]});
 }
 const current=house.daily;
 if(previous.day===current.day){
  for(const id of Object.keys(current.progress))current.progress[id]=Math.max(current.progress[id],previous.progress[id]??0);
  current.claimed=[...new Set([...current.claimed,...previous.claimed.filter(id=>Object.hasOwn(current.progress,id))])];
 }
 house.wallet=Math.min(1e9,house.wallet+Math.max(0,previous.pointsEarned-current.pointsEarned));
 current.pointsEarned=Math.max(current.pointsEarned,previous.pointsEarned);
 for(const id of previous.itemsEarned){
  if(!current.itemsEarned.includes(id))current.itemsEarned.push(id);
  if(!house.owned.includes(id))house.owned.push(id);
 }
}
