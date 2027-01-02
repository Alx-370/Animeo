import {normalizeSkills} from './training.js?v=13.17';
import {healthValue} from './health.js?v=13.17';
import {ITEMS,accessoryFits,normalizeAccessories} from './catalog.js?v=13.17';
import {localDay} from './local-day.js';

export const BEAUTY_EVENT_ID='beauty';
const BEAUTY_EVENT={
 kind:BEAUTY_EVENT_ID,
 label:'Concours de beauté',
 description:'Défile devant le jury, puis présente ton compagnon de face et de profil. Une bonne toilette améliore sa note.'
};
const BEAUTY_CRITERIA=[
 {label:'Hygiène',weight:60,measure:pet=>pet.needs.wash},
 {label:'Santé',weight:15,measure:healthValue},
 {label:'Énergie',weight:15,measure:pet=>pet.needs.sleep},
 {label:'Affection',weight:10,measure:pet=>pet.needs.love}
];
export function beautyCriteria(pet){
 return BEAUTY_CRITERIA.map(({label,weight,measure})=>({label,weight,value:measure(pet)}));
}
export const BEAUTY_ACCESSORY_MAX=6;
export function beautyAccessoryBonus(pet){
 const gear=normalizeAccessories(pet.species,pet.profile?.accessories);
 return Math.min(BEAUTY_ACCESSORY_MAX,Object.keys(gear).length*3);
}
export function beautyScore(pet){
 const base=beautyCriteria(pet).reduce((total,{value,weight})=>total+value*weight/100,0);
 return base+beautyAccessoryBonus(pet);
}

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
 },
 rabbit:{
  agility:{label:'Parcours d’agilité',description:'Enchaîne les virages et franchis la haie.',weights:{agility:3,jump:2}},
  precision:{label:'Saut de précision',description:'Réponds au rappel et bondis jusqu’à la cible.',weights:{jump:3,recall:2}}
 }
};

const NAMES={
 cat:['Plume','Nuage','Sésame','Miso','Prune','Biscotte','Éclipse'],
 dog:['Jazz','Tango','Rio','Perle','Oslo','Naya','Pixel'],
 pony:['Dune','Érable','Amande','Sirocco','Étoile','Flocon','Châtaigne'],
 rabbit:['Noisette','Pistache','Nacre','Moka','Trèfle','Cannelle','Bambou']
};
const PODIUM=[null,{label:'Or',icon:'🥇',reward:24},{label:'Argent',icon:'🥈',reward:14},{label:'Bronze',icon:'🥉',reward:7}];
export const CONTEST_ENERGY=8;
export const CONTEST_XP_BY_PLACE=[0,10,8,6,4];
export const DAILY_CONTEST_XP_CAP=18;
export const eventsFor=species=>Object.hasOwn(EVENTS,species)?[...Object.entries(EVENTS[species]),[BEAUTY_EVENT_ID,BEAUTY_EVENT]]:[];
export const medalFor=place=>PODIUM[place]??null;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function normalizeContestXp(input){
 const day=Number.isSafeInteger(input?.day)&&input.day>=0&&input.day<4000000?input.day:0;
 const total=Number.isSafeInteger(input?.total)&&input.total>=0?input.total:0;
 const earned=day&&Number.isSafeInteger(input?.earned)?clamp(input.earned,0,Math.min(total,DAILY_CONTEST_XP_CAP)):0;
 return {day,earned,total};
}

export function contestXpToday(pet,now=Date.now()){
 const progress=normalizeContestXp(pet.profile?.contestXp);
 const today=localDay(now);
 return progress.day>=today?progress:{...progress,day:today,earned:0};
}

export function mergeContestXp(house,stored){
 if(!Array.isArray(stored?.pets))return;
 for(const pet of house.pets){
  const saved=stored.pets.find(companion=>companion.id===pet.id);
  if(!saved?.profile?.contestXp)continue;
  const current=normalizeContestXp(pet.profile?.contestXp);
  const previous=normalizeContestXp(saved.profile.contestXp);
  const carried=Math.max(0,previous.total-current.total);
  const day=Math.max(previous.day,current.day);
  const earned=previous.day===current.day?Math.max(previous.earned,current.earned):
   day===previous.day?previous.earned:current.earned;
  pet.profile??={};
  pet.profile.contestXp={day,earned,total:Math.max(current.total,previous.total)};
  pet.xp=Math.min(Number.MAX_SAFE_INTEGER,pet.xp+carried);
 }
}

export function normalizeContests(species,data){
 const result={};
 for(const [id] of eventsFor(species)){
  const record=Object.hasOwn(data??{},id)?data[id]:null;
  if(!Number.isSafeInteger(record?.entries)||record.entries<1||!Number.isSafeInteger(record.bestPlace)||record.bestPlace<1||record.bestPlace>4||!Number.isFinite(record.bestScore))continue;
  result[id]={entries:Math.min(record.entries,9999),bestPlace:record.bestPlace,bestScore:clamp(record.bestScore,0,100)};
  const medals=Array.isArray(record.medals)?record.medals:[];
  result[id].medals=[1,2,3].filter(place=>place===record.bestPlace||medals.includes(place)&&place>=record.bestPlace);
 }
 return result;
}

export function normalizeContestRibbon(contests,ribbon){
 const {eventId,place}=ribbon??{};
 if(typeof eventId!=='string'||!Object.hasOwn(contests??{},eventId)||!contests[eventId].medals.includes(place))return null;
 return {eventId,place};
}

export function toggleContestRibbon(pet,eventId,place){
 if(!pet||pet.deceasedAt)throw new Error('Ce compagnon ne peut pas porter de ruban.');
 const records=normalizeContests(pet.species,pet.profile?.contests);
 const ribbon=normalizeContestRibbon(records,{eventId,place});
 if(!ribbon)throw new Error('Ce compagnon n’a pas gagné ce ruban.');
 const current=pet.profile.wornRibbon;
 const equip=current?.eventId!==eventId||current?.place!==place;
 pet.profile.wornRibbon=equip?ribbon:null;
 return equip;
}

function participationBlock(pet,minimumEnergy){
 if(pet?.deceasedAt)return 'Ton compagnon ne peut plus participer aux concours.';
 if(pet?.health?.returnsAt||['serious','critical'].includes(pet?.health?.kind))return 'Une visite chez le vétérinaire est nécessaire avant le concours.';
 if(!pet||pet.resting||pet.needs.sleep<minimumEnergy)return 'Ton compagnon doit être réveillé et avoir au moins '+minimumEnergy+' % d’énergie.';
 return '';
}

export const contestBlock=pet=>participationBlock(pet,20);

export function contestScore(pet,event,random=Math.random){
 if(event.kind===BEAUTY_EVENT_ID){
  return Math.round(clamp(beautyScore(pet)+(random()-.5)*8,0,100)*10)/10;
 }
 const levels=normalizeSkills(pet.species,pet.profile?.skills);
 let total=0,weight=0;
 for(const [skill,value] of Object.entries(event.weights)){
  total+=levels[skill]*value;weight+=value;
 }
 const score=.76*total/weight+.10*pet.needs.sleep+.08*pet.needs.love+(pet.health?.kind==='mild'?2:6);
 return Math.round(clamp(score+(random()-.5)*8,0,100)*10)/10;
}

function beautyOutfitsFor(species){
 const choices=ITEMS.filter(item=>!item.seasonal&&accessoryFits(item,species));
 const outfits=[];
 for(const [index,first] of choices.entries()){
  outfits.push({[first.accessory.slot]:first.id});
  for(const second of choices.slice(index+1)){
   if(first.accessory.slot!==second.accessory.slot){
    outfits.push({[first.accessory.slot]:first.id,[second.accessory.slot]:second.id});
   }
  }
 }
 return outfits;
}

export function prepareContest(pet,eventId,random=Math.random,previousOutfits=[]){
 const event=eventsFor(pet?.species).find(([id])=>id===eventId)?.[1];
 if(!event||contestBlock(pet))return null;
 const names=NAMES[pet.species].filter(name=>name.toLowerCase()!==pet.name.trim().toLowerCase());
 const beauty=eventId===BEAUTY_EVENT_ID;
 const outfits=beauty?beautyOutfitsFor(pet.species):[];
 const entrants=[];
 for(const [min,max] of [[43,64],[56,76],[70,92]]){
  const [name]=names.splice(Math.floor(random()*names.length),1);
  const score=min+random()*(max-min);
  if(beauty){
   const fresh=entrants.length===0?outfits.filter(outfit=>!previousOutfits.includes(JSON.stringify(outfit))):[];
   const pool=fresh.length?fresh:outfits;
   const accessories=pool[Math.floor(random()*pool.length)];
   outfits.splice(outfits.indexOf(accessories),1);
   const accessoryBonus=beautyAccessoryBonus({species:pet.species,profile:{accessories}});
   entrants.push({name,score:Math.round(clamp(score+accessoryBonus,0,100)*10)/10,player:false,accessories,accessoryBonus});
  }else entrants.push({name,score:Math.round(score*10)/10,player:false});
 }
 const score=contestScore(pet,event,random);
 const player={name:pet.name,score,player:true};
 entrants.push(beauty?{...player,accessoryBonus:beautyAccessoryBonus(pet)}:player);
 const ranking=[...entrants].sort((a,b)=>b.score-a.score);
 const place=ranking.findIndex(entry=>entry.player)+1,medal=medalFor(place);
 return {petId:pet.id,eventId,entrants,ranking,place,score,medal};
}

export function recordContest(house,performance,now=Date.now()){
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
 records[eventId].medals=[1,2,3].filter(rank=>rank===place||previous?.medals.includes(rank));
 pet.profile??={};
 pet.profile.contests=records;
 const progress=contestXpToday(pet,now);
 const earnedXp=Math.min(CONTEST_XP_BY_PLACE[place]??0,DAILY_CONTEST_XP_CAP-progress.earned,Number.MAX_SAFE_INTEGER-Math.max(pet.xp,progress.total));
 pet.profile.contestXp={day:progress.day,earned:progress.earned+earnedXp,total:progress.total+earnedXp};
 pet.xp+=earnedXp;
 pet.needs.sleep-=CONTEST_ENERGY;
 const earned=Math.min(bonus,1e9-house.wallet);
 house.wallet+=earned;
 pet.log=pet.name+' se classe '+(place===1?'en première position':'en '+place+'e position')+' dans l’épreuve « '+event.label+' ».';
 return {eventId,ranking:performance.ranking,place,score,medal,earned,earnedXp,contestXpToday:pet.profile.contestXp.earned};
}

export function enterContest(house,petId,eventId,random=Math.random){
 const pet=house.pets.find(item=>item.id===petId);
 return recordContest(house,prepareContest(pet,eventId,random));
}
