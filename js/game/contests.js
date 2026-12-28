import {normalizeSkills} from './training.js?v=13.17';

const EVENTS={
 cat:{
  agility:{label:'Parcours d’agilité',description:'Enchaîne les virages et les sauts du parcours.',weights:{agility:3,jump:2}},
  precision:{label:'Saut de précision',description:'Réponds au rappel et atterris dans la zone demandée.',weights:{jump:3,recall:2}}
 },
 dog:{
  obedience:{label:'Concours d’obéissance',description:'Présente le rappel, l’assis, le couché et la patte.',weights:{sit:2,down:2,recall:2,paw:1}},
  retrieve:{label:'Relais de rapport',description:'Retrouve la balle et ramène-la au signal.',weights:{fetch:3,recall:2}}
 },
 pony:{
  dressage:{label:'Reprise de dressage',description:'Alterne la marche, le trot et l’arrêt avec précision.',weights:{walk:2,trot:3,halt:2}},
  jumping:{label:'Parcours d’obstacles',description:'Garde un trot régulier et franchis les barres au bon moment.',weights:{obstacles:3,trot:2,halt:1}}
 }
};

const NAMES={
 cat:['Plume','Nuage','Sésame','Miso','Prune','Biscotte','Éclipse'],
 dog:['Jazz','Tango','Rio','Perle','Oslo','Naya','Pixel'],
 pony:['Dune','Érable','Amande','Sirocco','Étoile','Flocon','Châtaigne']
};
const PODIUM=[null,{label:'Or',icon:'🥇',reward:24},{label:'Argent',icon:'🥈',reward:14},{label:'Bronze',icon:'🥉',reward:7}];
export const CONTEST_ENERGY=8;
export const eventsFor=species=>Object.hasOwn(EVENTS,species)?Object.entries(EVENTS[species]):[];
export const medalFor=place=>PODIUM[place]??null;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function normalizeContests(species,data){
 const result={};
 for(const [id] of eventsFor(species)){
  const record=Object.hasOwn(data??{},id)?data[id]:null;
  if(!Number.isSafeInteger(record?.entries)||record.entries<1||!Number.isSafeInteger(record.bestPlace)||record.bestPlace<1||record.bestPlace>4||!Number.isFinite(record.bestScore))continue;
  result[id]={entries:Math.min(record.entries,9999),bestPlace:record.bestPlace,bestScore:clamp(record.bestScore,0,100)};
 }
 return result;
}

function participationBlock(pet,minimumEnergy){
 if(pet?.deceasedAt)return 'Ton compagnon ne peut plus participer aux concours.';
 if(pet?.health?.returnsAt||['serious','critical'].includes(pet?.health?.kind))return 'Une visite chez le vétérinaire est nécessaire avant le concours.';
 if(!pet||pet.resting||pet.needs.sleep<minimumEnergy)return 'Ton compagnon doit être réveillé et avoir au moins '+minimumEnergy+' % d’énergie.';
 return '';
}

export const contestBlock=pet=>participationBlock(pet,20);

export function contestScore(pet,event,random=Math.random){
 const levels=normalizeSkills(pet.species,pet.profile?.skills);
 let total=0,weight=0;
 for(const [skill,value] of Object.entries(event.weights)){
  total+=levels[skill]*value;weight+=value;
 }
 const score=.76*total/weight+.10*pet.needs.sleep+.08*pet.needs.love+(pet.health?.kind==='mild'?2:6);
 return Math.round(clamp(score+(random()-.5)*8,0,100)*10)/10;
}

export function prepareContest(pet,eventId,random=Math.random){
 const event=eventsFor(pet?.species).find(([id])=>id===eventId)?.[1];
 if(!event||contestBlock(pet))return null;
 const names=NAMES[pet.species].filter(name=>name.toLowerCase()!==pet.name.trim().toLowerCase());
 const entrants=[];
 for(const [min,max] of [[43,64],[56,76],[70,92]]){
  const [name]=names.splice(Math.floor(random()*names.length),1);
  entrants.push({name,score:Math.round((min+random()*(max-min))*10)/10,player:false});
 }
 const score=contestScore(pet,event,random);
 entrants.push({name:pet.name,score,player:true});
 const ranking=[...entrants].sort((a,b)=>b.score-a.score);
 const place=ranking.findIndex(entry=>entry.player)+1,medal=medalFor(place);
 return {petId:pet.id,eventId,entrants,ranking,place,score,medal};
}

export function recordContest(house,performance){
 if(!performance)return null;
 const {petId,eventId,place,score,medal}=performance;
 const pet=house.pets.find(item=>item.id===petId);
 const event=eventsFor(pet?.species).find(([id])=>id===eventId)?.[1];
 if(!event||participationBlock(pet,CONTEST_ENERGY))return null;
 const records=normalizeContests(pet.species,pet.profile?.contests),previous=records[eventId];
 const bonus=Math.max(0,(medal?.reward??0)-(medalFor(previous?.bestPlace)?.reward??0));
 records[eventId]={
  entries:Math.min(9999,(previous?.entries??0)+1),
  bestPlace:Math.min(place,previous?.bestPlace??4),
  bestScore:Math.max(score,previous?.bestScore??0)
 };
 pet.profile??={};
 pet.profile.contests=records;
 pet.needs.sleep-=CONTEST_ENERGY;
 const earned=Math.min(bonus,1e9-house.wallet);
 house.wallet+=earned;
 pet.log=pet.name+' se classe '+(place===1?'en première position':'en '+place+'e position')+' dans l’épreuve « '+event.label+' ».';
 return {ranking:performance.ranking,place,score,medal,earned};
}

export function enterContest(house,petId,eventId,random=Math.random){
 const pet=house.pets.find(item=>item.id===petId);
 return recordContest(house,prepareContest(pet,eventId,random));
}
