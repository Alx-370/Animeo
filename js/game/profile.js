const DAY=86400000;
export const ADULT_MODEL_LENGTH=Object.freeze({cat:.98,dog:1.78});
export const AGE_RATE=7; // 1 real day = 7 game days, adjustable here.
export const isAdoptionSex=sex=>sex==='female'||sex==='male';
export const CARE_KEYS=['food','water','play','love','sleep','wash'];
export function ensureProfile(pet){
 const data=pet.profile||{};
 const age=Number.isFinite(data.adoptionMonths)?Math.min(240,Math.max(1,Math.floor(data.adoptionMonths))):3;
 pet.profile={
  adoptionMonths:age,
  sex:isAdoptionSex(data.sex)?data.sex:'unknown',
  ageOffsetDays:Number.isFinite(data.ageOffsetDays)?Math.min(7300,Math.max(0,Math.floor(data.ageOffsetDays))):0,
  counts:Object.fromEntries(CARE_KEYS.map(k=>[k,Number.isSafeInteger(data.counts?.[k])&&data.counts[k]>=0?data.counts[k]:0]))
 };
 return pet;
}
export function gameAgeDays(pet,now=Date.now()){
 const profile=pet.profile||{};return Math.max(0,(profile.adoptionMonths??3)*30+(profile.ageOffsetDays??0)+Math.max(0,now-pet.created)/DAY*AGE_RATE);
}
export function growth(pet,now=Date.now()){
 const age=gameAgeDays(pet,now),mature=pet.species==='dog'?540:360;
 const ratio=Math.min(1,Math.max(0,age/mature));
 const initial=pet.species==='cat'?.36:.40;
 const factor=initial+(1-initial)*Math.pow(ratio,.85);
 return {age,ratio,factor,headFactor:1+.16*(1-ratio),stage:ratio<.45?(pet.species==='dog'?'Chiot':'Chaton'):ratio<1?'Jeune':'Adulte'};
}
export function formatAge(days){
 const d=Math.floor(days),years=Math.floor(d/360),months=Math.floor(d%360/30),rest=d%30;
 const parts=[];if(years)parts.push(years+' an'+(years>1?'s':''));if(months)parts.push(months+' mois');if(rest||!parts.length)parts.push(rest+' j');
 return parts.join(' ');
}
export function recordCare(pet,key){if(!CARE_KEYS.includes(key))return;ensureProfile(pet);pet.profile.counts[key]++;}
