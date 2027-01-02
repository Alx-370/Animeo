const MINUTE=60000;
export const FIRST_WASTE_DELAY=20*MINUTE;
export const STALE_DELAY=60*MINUTE;
export const MAX_WASTE_PER_AREA=5;
const INTERVALS={cat:120*MINUTE,dog:100*MINUTE,pony:90*MINUTE,rabbit:100*MINUTE};
const AREAS=['room','garden','stable'];
// Public outings have a schedule but no persistent waste to collect.
const PUBLIC_AREA='city';
const cityPlaces=['park','square','beach','boarding'];
const outsideArea=pet=>pet.species==='pony'?'stable':'garden';
const usesLitter=pet=>pet.species==='cat'||pet.species==='rabbit';

export function savedCompanionLocation(schedule){
 if(schedule?.area===PUBLIC_AREA&&cityPlaces.includes(schedule.cityPlace))return schedule.cityPlace;
 return schedule?.area==='garden'||schedule?.area==='stable'?'garden':'room';
}

export function normalizeCleanliness(pets,data,now=Date.now()){
 const owners=new Map(pets.map(pet=>[pet.id,pet]));
 const schedules=Object.fromEntries(pets.map(pet=>{
  const saved=Object.hasOwn(data?.schedules??{},pet.id)?data.schedules[pet.id]:null;
  const next=Number.isSafeInteger(saved?.next)&&saved.next>0?Math.min(saved.next,now+INTERVALS[pet.species]):now+FIRST_WASTE_DELAY;
  const outside=saved?.area===outsideArea(pet)||saved?.area===PUBLIC_AREA;
  const area=outside&&!pet.health?.returnsAt?saved.area:'room';
  return [pet.id,{next,area,...(area===PUBLIC_AREA&&cityPlaces.includes(saved.cityPlace)?{cityPlace:saved.cityPlace}:{}),...(saved?.deferred===true?{deferred:true}:{})}];
 }));
 const used=new Set(),drops=[];
 for(const drop of Array.isArray(data?.drops)?data.drops:[]){
  const key=drop?.area+':'+drop?.slot,owner=owners.get(drop?.petId);
  if(!owner||!AREAS.includes(drop.area)||!Number.isInteger(drop.slot)||drop.slot<0||drop.slot>=MAX_WASTE_PER_AREA||used.has(key)||!Number.isSafeInteger(drop.created)||drop.created<0)continue;
  if(drop.area!=='room'&&drop.area!==outsideArea(owner))continue;
  used.add(key);
  const pendingLitter=drop.pendingLitter===true&&drop.area==='room'&&usesLitter(owner)&&!owner.deceasedAt;
  drops.push({area:drop.area,slot:drop.slot,petId:owner.id,created:Math.min(now,drop.created),...(pendingLitter?{pendingLitter}:{})});
  if(drops.length===AREAS.length*MAX_WASTE_PER_AREA)break;
 }
 return {schedules,drops};
}

export function updateCleanliness(house,now=Date.now(),sleepingPets){
 const state=house.cleanliness??=normalizeCleanliness(house.pets,null,now);
 const litterEquipped=house.equipped.includes('litter-tray');
 for(const pet of house.pets){
  if(!Object.hasOwn(state.schedules,pet.id)){
   Object.defineProperty(state.schedules,pet.id,{value:{next:now+FIRST_WASTE_DELAY,area:'room'},enumerable:true,writable:true,configurable:true});
  }
  const schedule=state.schedules[pet.id],interval=INTERVALS[pet.species];
  if(pet.deceasedAt||pet.health?.returnsAt){
   state.drops=state.drops.filter(drop=>!(drop.petId===pet.id&&drop.pendingLitter));
  }
  if(pet.deceasedAt)continue;
  if(pet.health?.returnsAt){
   schedule.area='room';schedule.next=Math.max(schedule.next,pet.health.returnsAt+FIRST_WASTE_DELAY);
   if(now<pet.health.returnsAt)continue;
  }
  if(schedule.next>now)continue;
  if(pet.resting||sleepingPets?.has(pet.id)){
   schedule.deferred=true;
   continue;
  }
  if(schedule.deferred){
   delete schedule.deferred;
   schedule.next=now;
  }
  const count=1+Math.floor((now-schedule.next)/interval);
  if(schedule.area===PUBLIC_AREA){
   schedule.next+=count*interval;
   continue;
  }
  const used=new Set(state.drops.filter(drop=>drop.area===schedule.area).map(drop=>drop.slot));
  for(let slot=0,produced=0;slot<MAX_WASTE_PER_AREA&&produced<count;slot++){
   if(used.has(slot))continue;
   const drop={area:schedule.area,slot,petId:pet.id,created:schedule.next+produced*interval};
   if(litterEquipped&&usesLitter(pet)&&schedule.area==='room')drop.pendingLitter=true;
   state.drops.push(drop);
   produced++;
  }
  schedule.next+=count*interval;
 }
 if(!litterEquipped){
  const asleep=new Set(house.pets.filter(pet=>pet.resting||sleepingPets?.has(pet.id)).map(pet=>pet.id));
  for(const drop of state.drops){
   if(drop.pendingLitter&&!asleep.has(drop.petId)){
    delete drop.pendingLitter;
    drop.created=now;
   }
  }
 }
 return state;
}

export function setCleanlinessLocation(house,petId,location,now=Date.now(),sleepingPets){
 const changed=recordCompanionLocation(house,petId,location,now);
 updateCleanliness(house,now,sleepingPets);
 return changed;
}

export function recordCompanionLocation(house,petId,location,now=Date.now()){
 const pet=house.pets.find(item=>item.id===petId);
 if(!pet||pet.deceasedAt)return false;
 const state=house.cleanliness??=normalizeCleanliness(house.pets,null,now);
 const schedule=state.schedules[petId]??={next:now+FIRST_WASTE_DELAY,area:'room'};
 const cityPlace=!pet.health?.returnsAt&&cityPlaces.includes(location)?location:undefined;
 const area=pet.health?.returnsAt?'room':cityPlace||location==='city'?PUBLIC_AREA:
  location===true||location==='garden'?outsideArea(pet):'room';
 if(schedule.area===area&&schedule.cityPlace===cityPlace)return false;
 if(area!=='room')state.drops=state.drops.filter(drop=>!(drop.petId===petId&&drop.pendingLitter));
 schedule.area=area;
 if(cityPlace)schedule.cityPlace=cityPlace;else delete schedule.cityPlace;
 return true;
}

export function finishLitterVisit(house,petId,now=Date.now()){
 let completed=false;
 for(const drop of house.cleanliness?.drops??[]){
  if(drop.petId!==petId||!drop.pendingLitter)continue;
  delete drop.pendingLitter;
  drop.created=now;
  completed=true;
 }
 return completed;
}

export function isLitterWaste(house,drop){
 return drop.area==='room'&&house.equipped.includes('litter-tray')&&house.pets.some(pet=>pet.id===drop.petId&&usesLitter(pet));
}
export function wasteRisk(house,now=Date.now()){
 let added=0;
 for(const drop of house.cleanliness?.drops??[]){
  if(drop.pendingLitter)continue;
  const age=Math.max(0,now-drop.created-STALE_DELAY);
  const exposure=(drop.area==='room'?1:drop.area==='stable'?.8:.55)*(isLitterWaste(house,drop)?.35:1);
  added+=Math.min(1,age/(4*STALE_DELAY))*.055*exposure;
 }
 return Math.min(.60,.18+added);
}

export function collectWaste(house,area,slot){
 const drops=house.cleanliness?.drops;
 const selected=drops?.find(drop=>!drop.pendingLitter&&drop.area===area&&drop.slot===slot);
 if(!selected)return 0;
 const kit=area==='stable'&&house.equipped.includes('stable-kit'),picker=house.equipped.includes('waste-picker');
 const nearby=drops.filter(drop=>!drop.pendingLitter&&drop!==selected&&drop.area===area);
 const remove=new Set([selected,...nearby.slice(0,kit?MAX_WASTE_PER_AREA:picker?1:0)]);
 house.cleanliness.drops=drops.filter(drop=>!remove.has(drop));
 return remove.size;
}
