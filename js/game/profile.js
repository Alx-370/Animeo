import {normalizeSkills,normalizeTrainingBonus} from './training.js?v=13.17';
import {hasLevel,ACCESSORY_LEVEL,hasAuroraBed,displaysLegendTrophy} from './levels.js';
import {normalizeContests,normalizeContestRibbon,normalizeContestXp} from './contests.js?v=13.17';
import {normalizeAccessories,AURORA_PENDANT} from './catalog.js?v=13.17';
import {normalizePersonality} from './personality.js?v=13.17';
const DAY=86400000;
export const ADULT_MODEL_LENGTH=Object.freeze({cat:.98,dog:1.78,pony:1.82,rabbit:.56});
const MATURITY={cat:360,dog:540,pony:1080,rabbit:240};
const ADOPTION_SCALE={cat:.36,dog:.40,pony:.46,rabbit:.46};
const YOUNG_STAGE={cat:'Chaton',dog:'Chiot',pony:'Poulain',rabbit:'Lapereau'};
export const AGE_RATE=7; // 1 real day = 7 game days, adjustable here.
export const isAdoptionSex=sex=>sex==='female'||sex==='male';
export const CARE_KEYS=['food','water','play','love','sleep','wash'];
export function ensureProfile(pet){
 const data=pet.profile||{};
 const age=Number.isFinite(data.adoptionMonths)?Math.min(240,Math.max(1,Math.floor(data.adoptionMonths))):3;
 const contests=normalizeContests(pet.species,data.contests);
 const accessories=normalizeAccessories(pet.species,data.accessories);
 if(accessories.neck===AURORA_PENDANT.id&&!hasLevel(pet,ACCESSORY_LEVEL))delete accessories.neck;
 pet.profile={
  adoptionMonths:age,
  sex:isAdoptionSex(data.sex)?data.sex:'unknown',
  ageOffsetDays:Number.isFinite(data.ageOffsetDays)?Math.min(7300,Math.max(0,Math.floor(data.ageOffsetDays))):0,
  counts:Object.fromEntries(CARE_KEYS.map(k=>[k,Number.isSafeInteger(data.counts?.[k])&&data.counts[k]>=0?data.counts[k]:0])),
  skills:normalizeSkills(pet.species,data.skills),
  trainingBonus:normalizeTrainingBonus(pet.species,data.trainingBonus),
  auroraBed:hasAuroraBed(pet),
  legendTrophy:displaysLegendTrophy(pet),
  contests,
  contestXp:normalizeContestXp(data.contestXp),
  wornRibbon:normalizeContestRibbon(contests,data.wornRibbon),
  coatCleanAt:Number.isFinite(data.coatCleanAt)?Math.max(1,Math.min(100,data.coatCleanAt)):85,
  personality:normalizePersonality(pet),
  accessories
 };
 return pet;
}
export function gameAgeDays(pet,now=Date.now()){
 const profile=pet.profile||{};return Math.max(0,(profile.adoptionMonths??3)*30+(profile.ageOffsetDays??0)+Math.max(0,now-pet.created)/DAY*AGE_RATE);
}
export function growth(pet,now=Date.now()){
 const age=gameAgeDays(pet,now),mature=MATURITY[pet.species]??MATURITY.cat;
 const ratio=Math.min(1,Math.max(0,age/mature));
 const initial=ADOPTION_SCALE[pet.species]??ADOPTION_SCALE.cat;
 const factor=initial+(1-initial)*Math.pow(ratio,.85);
 return {age,ratio,factor,headFactor:1+(pet.species==='pony'?.09:.16)*(1-ratio),stage:ratio<.45?(YOUNG_STAGE[pet.species]??YOUNG_STAGE.cat):ratio<1?'Jeune':'Adulte'};
}
export function formatAge(days){
 const d=Math.floor(days),years=Math.floor(d/360),months=Math.floor(d%360/30),rest=d%30;
 const parts=[];if(years)parts.push(years+' an'+(years>1?'s':''));if(months)parts.push(months+' mois');if(rest||!parts.length)parts.push(rest+' j');
 return parts.join(' ');
}
export function recordCare(pet,key){if(!CARE_KEYS.includes(key))return;ensureProfile(pet);pet.profile.counts[key]++;}
