import {createPet,validatePet,update,act,nextReminder,XP_PER_LEVEL} from './pet.js?v=12';
import {ensureProfile,isAdoptionSex} from './profile.js?v=12';
import {coatFor,ADOPTION_COST,EXPANSION_COSTS,ITEMS,itemById,capacity} from './catalog.js?v=12';
const coins=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const HEALTH_CHECK_INTERVAL=24*3600000;
export const OUTING_XP=XP_PER_LEVEL;
export const VET_STAY=2*3600000;
export const atVet=pet=>Boolean(pet?.health?.returnsAt);

function normalizeHealth(pet){
 const health=pet.health;
 if(health?.kind!=='mild'&&health?.kind!=='serious'){delete pet.health;return;}
 const returnsAt=health.kind==="serious"&&Number.isSafeInteger(health.returnsAt)&&health.returnsAt>0?
  Math.min(health.returnsAt,Date.now()+VET_STAY):0;
 pet.health={kind:health.kind,returnsAt};
 if(returnsAt){pet.resting=false;delete pet.sleepStartedAt;}
}

function id(){return globalThis.crypto?.randomUUID?.()||'pet-'+Date.now()+'-'+Math.random().toString(36).slice(2,12);}
export function normalizePet(p){ensureProfile(p);normalizeHealth(p);p.coat=coatFor(p.species,p.coat).id;if(typeof p.id!=='string'||!p.id||p.id.length>80)p.id=id();return p;}
export function createHouse(pet){normalizePet(pet);return {version:2,pets:[pet],activeId:pet.id,wallet:Math.min(1e9,pet.xp),expansion:0,owned:[],equipped:[],waterLevel:1,friendships:[],nextHealthCheck:Date.now()+HEALTH_CHECK_INTERVAL};}
export function normalizeHouse(input){
 if(validatePet(input))return createHouse(input);
 if(!input||input.version!==2||!Array.isArray(input.pets)||input.pets.length<1||input.pets.length>4||!input.pets.every(validatePet)||!coins(input.wallet)||!Number.isInteger(input.expansion)||input.expansion<0||input.expansion>2||input.pets.length>capacity(input))return null;
 const ids=new Set();for(const p of input.pets){normalizePet(p);if(ids.has(p.id))p.id=id();ids.add(p.id);}
 const allowed=new Set(ITEMS.map(i=>i.id)),owned=[...new Set((Array.isArray(input.owned)?input.owned:[]).filter(i=>allowed.has(i)))];
 const equipped=[...new Set((Array.isArray(input.equipped)?input.equipped:owned).filter(i=>owned.includes(i)))];
 return {version:2,pets:input.pets,activeId:ids.has(input.activeId)?input.activeId:input.pets[0].id,wallet:input.wallet,expansion:input.expansion,owned,equipped,nextHealthCheck:Number.isSafeInteger(input.nextHealthCheck)&&input.nextHealthCheck>0?Math.min(input.nextHealthCheck,Date.now()+HEALTH_CHECK_INTERVAL):Date.now()+HEALTH_CHECK_INTERVAL,friendships:normalizeFriendships(input.friendships,ids),waterLevel:Number.isFinite(input.waterLevel)?Math.max(0,Math.min(1,input.waterLevel)):1};
}
export function activePet(h){return h?.pets.find(p=>p.id===h.activeId)||null;}
export function updateHouse(h,now=Date.now(),random=Math.random){
 for(const pet of h.pets){
  if(atVet(pet)){
   if(now<pet.health.returnsAt){pet.last=Math.max(pet.last,now);continue;}
   pet.last=Math.max(pet.last,pet.health.returnsAt);delete pet.health;
   pet.log=pet.name+' est de retour du vétérinaire !';
  }
  update(pet,now,h.equipped);
 }
 h.nextHealthCheck??=now+HEALTH_CHECK_INTERVAL;
 if(now<h.nextHealthCheck)return h;
 h.nextHealthCheck=now+HEALTH_CHECK_INTERVAL;
 if(h.pets.some(p=>p.health)||random()>=.18)return h;
 const pet=h.pets[Math.floor(random()*h.pets.length)];
 pet.health={kind:random()<.25?'serious':'mild',returnsAt:0};
 pet.log=pet.name+' ne se sent pas bien et a besoin d’une visite chez le vétérinaire.';
 return h;
}

export function visitVet(h,id,now=Date.now()){
 const pet=h.pets.find(p=>p.id===id);
 if(!pet?.health||atVet(pet))return false;
 update(pet,now,h.equipped);
 if(pet.health.kind==='mild'){
  delete pet.health;pet.log=pet.name+' va mieux après sa visite chez le vétérinaire.';
 }else{
  pet.resting=false;delete pet.sleepStartedAt;pet.health.returnsAt=now+VET_STAY;
  pet.log=pet.name+' reste en observation chez le vétérinaire.';
 }
 return true;
}
export function care(h,id,key,now=Date.now()){
 const p=h.pets.find(x=>x.id===id);if(!p||atVet(p))throw new Error('Animal absent.');
 update(p,now,h.equipped);const before=p.needs[key],message=act(p,key,now,h.equipped);
 // Coins are awarded only for a meaningful completed care action, not repeated taps on full gauges.
 const gain=key==='sleep'?0:Math.max(0,p.needs[key]-before),earned=gain>=2?Math.min(9,Math.ceil(gain/4)):0;
 h.wallet=Math.min(1e9,h.wallet+earned);return {message,earned};
}
export function buy(h,key,now=Date.now()){
 updateHouse(h,now);
 const item=itemById(key);
 if(key==='expansion'){
  if(h.expansion>=EXPANSION_COSTS.length)throw new Error('Maison déjà agrandie au maximum.');
  const price=EXPANSION_COSTS[h.expansion];if(h.wallet<price)throw new Error('Points insuffisants.');
  h.wallet-=price;h.expansion++;return;
 }
 if(!item)throw new Error('Objet inconnu.');if(h.owned.includes(key))throw new Error('Objet déjà acheté.');if(h.wallet<item.price)throw new Error('Points insuffisants.');
 h.wallet-=item.price;h.owned.push(key);h.equipped.push(key);
}
export function toggleItem(h,key,now=Date.now()){
 if(!h.owned.includes(key))throw new Error('Objet non acheté.');
 updateHouse(h,now);
 if(h.equipped.includes(key))h.equipped=h.equipped.filter(x=>x!==key);else h.equipped.push(key);
}
export function adopt(h,{name,species,coat,adoptionMonths,sex},now=Date.now()){
 if(h.pets.length>=capacity(h))throw new Error('Plus de place : agrandis ta maison.');
 if(h.wallet<ADOPTION_COST)throw new Error('Points insuffisants.');
 if(!['cat','dog'].includes(species)||typeof name!=='string'||!name.trim()||name.trim().length>24)throw new Error('Animal invalide.');
 if(!isAdoptionSex(sex))throw new Error('Choisis le sexe de ton animal.');
 const p=normalizePet(createPet(name.trim(),species,now,{adoptionMonths,sex}));p.coat=coatFor(species,coat).id;
 h.wallet-=ADOPTION_COST;h.pets.push(p);h.activeId=p.id;return p;
}
export function householdReminder(h,quiet=true,now=Date.now()){
 return h.pets.map(p=>nextReminder(p,quiet,Math.max(now,p.health?.returnsAt||0),h.equipped)).sort((a,b)=>a.dueAt-b.dueAt)[0];
}

const MAX_FRIENDSHIP=12;
export const FRIENDSHIP_NAP_PLAYS=3;

function normalizeFriendships(entries,ids){
 const friendships=[];
 if(!Array.isArray(entries))return friendships;
 for(const entry of entries){
  const pair=entry?.pets;
  if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!pair.every(id=>ids.has(id))||!Number.isSafeInteger(entry.plays)||entry.plays<1)continue;
  const plays=Math.min(MAX_FRIENDSHIP,entry.plays),existing=friendshipBetween(friendships,...pair);
  if(existing)existing.plays=Math.max(existing.plays,plays);
  else friendships.push({pets:[...pair].sort(),plays});
 }
 return friendships;
}

export function friendshipBetween(friendships,a,b){
 return friendships?.find(({pets})=>pets[0]===a&&pets[1]===b||pets[0]===b&&pets[1]===a);
}

export function friendshipLabel(plays){
 if(plays>=7)return "Inséparables";
 if(plays>=FRIENDSHIP_NAP_PLAYS)return "Amis";
 return "Font connaissance";
}

export function canSocialPlay(p){return !!p&&!p.health&&!p.resting&&p.needs.sleep>=25&&p.needs.food>=25&&p.needs.water>=25;}
export function socialPlay(h,ids,now=Date.now()){
 if(!h||!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1])return false;
 const pair=ids.map(id=>h.pets.find(p=>p.id===id));
 for(const p of pair)if(p&&!atVet(p))update(p,now,h.equipped);
 if(!pair.every(canSocialPlay))return false;
 if(pair.every(p=>p.needs.play>=98))return false;
 const friendships=h.friendships??(h.friendships=[]),existing=friendshipBetween(friendships,...ids);
 if(existing)existing.plays=Math.min(MAX_FRIENDSHIP,existing.plays+1);
 else friendships.push({pets:[...ids].sort(),plays:1});
 for(let i=0;i<2;i++){const p=pair[i],other=pair[1-i];p.needs.play=Math.min(100,p.needs.play+6);p.needs.sleep=Math.max(0,p.needs.sleep-2);p.log=p.name+' a joué avec '+other.name+' !';}
 return true;
}
