import {localDay} from './local-day.js';

export const NEW_YEAR_EVENT_ID='newyear';

export const SEASONAL_EVENTS={
 [NEW_YEAR_EVENT_ID]:{id:NEW_YEAR_EVENT_ID,name:'Nouvel An',item:'season-newyear-star',accessory:'season-midnight-hat',goals:{wash:1,bond:2},
  bonus:{meal:{target:2,points:8},training:{target:1,points:12}}},
 christmas:{id:'christmas',name:'Noël',item:'season-fir',accessory:'season-bell',goals:{care:3,play:2},
  bonus:{drink:{target:2,points:8},bond:{target:2,points:10}}},
 easter:{id:'easter',name:'Pâques',item:'season-eggs',accessory:'season-egg-charm',goals:{meal:3,bond:2},
  bonus:{wash:{target:1,points:10},play:{target:1,points:12}}},
 halloween:{id:'halloween',name:'Halloween',item:'season-pumpkin',accessory:'season-pumpkin-charm',goals:{play:2,wash:2},
  bonus:{training:{target:1,points:12},meal:{target:2,points:8}}}
};

function easterSunday(year){
 const century=Math.floor(year/100),yearInCentury=year%100;
 const moon=(19*(year%19)+century-Math.floor(century/4)-Math.floor((century-Math.floor((century+8)/25)+1)/3)+15)%30;
 const sunday=(32+2*(century%4)+2*Math.floor(yearInCentury/4)-moon-yearInCentury%4)%7;
 const correction=Math.floor((year%19+11*moon+22*sunday)/451);
 const date=moon+sunday-7*correction+114;
 return Date.UTC(year,Math.floor(date/31)-1,date%31+1)/86400000;
}

export function seasonalEventsAt(now=Date.now()){
 const date=new Date(now),year=date.getFullYear(),today=localDay(now),month=date.getMonth();
 const day=(y,m,d)=>Date.UTC(y,m,d)/86400000;
 const newYear=month===0?year:year+1;
 const easter=easterSunday(year);
 const windows=[
  [NEW_YEAR_EVENT_ID,newYear,day(newYear-1,11,30),day(newYear,0,2)],
  ['christmas',year,day(year,11,15),day(year,11,27)],
  ['easter',year,easter-7,easter+7],
  ['halloween',year,day(year,9,24),day(year,10,3)]
 ];
 return windows.filter(([, ,start,end])=>today>=start&&today<=end)
  .map(([id,eventYear,,end])=>({...SEASONAL_EVENTS[id],key:id+'-'+eventYear,end}));
}

export const seasonalEventAt=(now=Date.now())=>seasonalEventsAt(now)[0]??null;

export const seasonalQuestTargets=event=>({
 ...event.goals,...Object.fromEntries(Object.entries(event.bonus).map(([id,{target}])=>[id,target]))
});

export function seasonalProgress(saved,event){
 if(!event)return null;
 const same=saved?.key===event.key;
 const targets=seasonalQuestTargets(event);
 const progress=Object.fromEntries(Object.entries(targets).map(([id,target])=>{
  const amount=same?saved.progress?.[id]:0;
  return [id,Number.isSafeInteger(amount)?Math.min(target,Math.max(0,amount)):0];
 }));
 const bonusClaimed=same&&Array.isArray(saved.bonusClaimed)
  ?Object.entries(event.bonus).filter(([id,quest])=>saved.bonusClaimed.includes(id)&&progress[id]>=quest.target).map(([id])=>id)
  :[];
 return {key:event.key,progress,bonusClaimed,claimed:same&&saved.claimed===true&&
  Object.entries(event.goals).every(([id,target])=>progress[id]>=target)};
}

export const seasonalBonusReady=(progress,event,id)=>Boolean(event&&progress?.key===event.key&&Object.hasOwn(event.bonus,id)&&
 !progress.bonusClaimed.includes(id)&&progress.progress[id]>=event.bonus[id].target);

export function seasonalClaim(progress,event,owned){
 if(!event||progress?.key!==event.key||!Object.entries(seasonalQuestTargets(event)).every(([id,target])=>progress.progress[id]>=target))return [];
 // Saves from the decoration-only release can claim the new accessory once.
 if(progress.claimed)return owned.includes(event.accessory)?[]:[event.accessory];
 const missing=[event.item,event.accessory].filter(id=>!owned.includes(id));
 return missing.length?missing:[event.item];
}
