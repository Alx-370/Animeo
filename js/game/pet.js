import {drawPersonality} from './personality.js?v=13.17';
import {ensureProfile,recordCare} from './profile.js?v=13.17';
import {decayMultiplier,recoveryPerMinute,isSpecies} from './catalog.js?v=13.17';
export const NEEDS={food:['Satiété',5],water:['Hydratation',6],play:['Joie',3],love:['Affection',2],sleep:['Énergie',4],wash:['Hygiène',2]};
export const XP_PER_LEVEL=40;
export const CARE_XP=4;
export const LEVEL_PERKS=[
 {level:2,label:'Accès au jardin'},
 {level:3,label:'Joie · baisse 10 % moins vite'},
 {level:5,label:'Repos · récupération 15 % plus rapide'},
 {level:8,label:'Hygiène · baisse 15 % moins vite'}
];
export function levelProgress(pet){const xp=pet.xp||0;return {level:1+Math.floor(xp/XP_PER_LEVEL),current:xp%XP_PER_LEVEL,next:XP_PER_LEVEL};}
export function recoveryFor(pet,upgrades=[]){
 return recoveryPerMinute(upgrades)*(levelProgress(pet).level>=5?1.15:1);
}
function needDecay(pet,key,upgrades){
 const {level}=levelProgress(pet);
 const bonus=key==='play'&&level>=3?.90:key==='wash'&&level>=8?.85:1;
 const species=key==='play'&&pet.species==='dog'?1.5:1;
 return NEEDS[key][1]*species*bonus*decayMultiplier(key,upgrades);
}
export function needPercent(value){return value>=100?100:Math.min(99,Math.round(value));}
const clamp=n=>Math.min(100,Math.max(0,n));
export function createPet(name,species,now=Date.now(),profile={}){profile={...profile,personality:drawPersonality(),adoptionMonths:Math.max(3,Number.isFinite(profile.adoptionMonths)?Math.floor(profile.adoptionMonths):3)};return ensureProfile({version:1,name,species,created:now,last:now,needs:Object.fromEntries(Object.keys(NEEDS).map(k=>[k,85])),xp:0,log:'Tu as accueilli '+name+' à la maison !',resting:false,profile});}
export function update(pet,now=Date.now(),upgrades=[]){
 const elapsed=Math.max(0,Math.min(24,(now-pet.last)/3600000));if(pet.resting&&!Number.isFinite(pet.sleepStartedAt))pet.sleepStartedAt=pet.last;
 for(const key of Object.keys(NEEDS)){
  const rate=key==='sleep'&&pet.resting?recoveryFor(pet,upgrades)*60:-needDecay(pet,key,upgrades);
  pet.needs[key]=clamp(pet.needs[key]+rate*elapsed);
 }
 if(pet.resting&&pet.needs.sleep>=100){pet.resting=false;delete pet.sleepStartedAt;pet.log=pet.name+" a récupéré toute son énergie et se réveille.";}
 pet.last=Math.max(now,pet.last);return pet;
}
export function act(pet,key,now=Date.now(),upgrades=[]){
 if(!Object.hasOwn(NEEDS,key))throw new Error('Action inconnue');
 update(pet,now,upgrades);
 const start=pet.needs[key],washGain=35+(upgrades.includes('groom')?10:0)+(upgrades.includes('bath-brush')?5:0);
 const gain={food:32,water:36,play:26,love:24,sleep:0,wash:washGain}[key];
 if(key==='sleep'){pet.resting=true;pet.sleepStartedAt=now;}
 else if(key==='play'){pet.resting=false;delete pet.sleepStartedAt;if(pet.needs.sleep<12)return 'Il a besoin de repos avant de jouer.';pet.needs.sleep=clamp(pet.needs.sleep-8);pet.needs.food=clamp(pet.needs.food-3);}
 pet.needs[key]=clamp(start+gain);if(pet.needs[key]>start+1)pet.xp+=CARE_XP;recordCare(pet,key);
 if(key==='wash')pet.profile.coatCleanAt=pet.needs.wash;
 const msg={food:'a bien mangé.',water:'s’est désaltéré.',play:'s’est bien amusé !',love:'a apprécié tes câlins.',sleep:'se repose tranquillement.',wash:'est tout propre !'}[key];pet.log=pet.name+' '+msg;return pet.log;
}
export function mood(pet){const worst=Object.entries(pet.needs).sort((a,b)=>a[1]-b[1])[0];return pet.resting?'Se repose':worst[1]<35?({food:'A faim',water:'A soif',play:'S’ennuie',love:'Veut un câlin',sleep:'Fatigué',wash:'À toiletter'}[worst[0]]):'En forme';}
export function nextReminder(pet,quiet=true,now=Date.now(),upgrades=[]){
 const delays=Object.keys(NEEDS).filter(k=>!(k==='sleep'&&pet.resting)).map(k=>[k,Math.max(0,(pet.needs[k]-40)/needDecay(pet,k,upgrades))*3600000]);delays.sort((a,b)=>a[1]-b[1]);
 let dueAt=now+Math.max(3600000,delays[0][1]); if(quiet){const d=new Date(dueAt);if(d.getHours()>=22)d.setDate(d.getDate()+1);if(d.getHours()>=22||d.getHours()<8)d.setHours(8,0,0,0);dueAt=d.getTime();}
 return {kind:delays[0][0],dueAt};
}
export function validatePet(p){return p&&p.version===1&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=24&&isSpecies(p.species)&&Number.isFinite(p.created)&&p.created>=0&&Number.isFinite(p.last)&&p.last>=p.created&&p.last<=Date.now()+60000&&Number.isSafeInteger(p.xp)&&p.xp>=0&&typeof p.log==='string'&&p.log.length<=200&&typeof p.resting==='boolean'&&Object.keys(NEEDS).every(k=>Number.isFinite(p.needs?.[k])&&p.needs[k]>=0&&p.needs[k]<=100);}
