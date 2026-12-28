const MINUTE=60000;
export const FIRST_WASTE_DELAY=20*MINUTE;
export const STALE_DELAY=60*MINUTE;
export const MAX_WASTE_PER_AREA=5;
const INTERVALS={cat:120*MINUTE,dog:100*MINUTE,pony:90*MINUTE};
const AREAS=['room','garden','stable'];
const outsideArea=pet=>pet.species==='pony'?'stable':'garden';

export function normalizeCleanliness(pets,data,now=Date.now()){
 const owners=new Map(pets.map(pet=>[pet.id,pet]));
 const schedules=Object.fromEntries(pets.map(pet=>{
  const saved=Object.hasOwn(data?.schedules??{},pet.id)?data.schedules[pet.id]:null;
  const next=Number.isSafeInteger(saved?.next)&&saved.next>0?Math.min(saved.next,now+INTERVALS[pet.species]):now+FIRST_WASTE_DELAY;
  return [pet.id,{next,area:saved?.area===outsideArea(pet)&&!pet.health?.returnsAt?saved.area:'room'}];
 }));
 const used=new Set(),drops=[];
 for(const drop of Array.isArray(data?.drops)?data.drops:[]){
  const key=drop?.area+':'+drop?.slot,owner=owners.get(drop?.petId);
  if(!owner||!AREAS.includes(drop.area)||!Number.isInteger(drop.slot)||drop.slot<0||drop.slot>=MAX_WASTE_PER_AREA||used.has(key)||!Number.isSafeInteger(drop.created)||drop.created<0)continue;
  if(drop.area!=='room'&&drop.area!==outsideArea(owner))continue;
  used.add(key);
  drops.push({area:drop.area,slot:drop.slot,petId:owner.id,created:Math.min(now,drop.created)});
  if(drops.length===AREAS.length*MAX_WASTE_PER_AREA)break;
 }
 return {schedules,drops};
}

export function updateCleanliness(house,now=Date.now()){
 const state=house.cleanliness??=normalizeCleanliness(house.pets,null,now);
 for(const pet of house.pets){
  if(!Object.hasOwn(state.schedules,pet.id)){
   Object.defineProperty(state.schedules,pet.id,{value:{next:now+FIRST_WASTE_DELAY,area:'room'},enumerable:true,writable:true,configurable:true});
  }
  const schedule=state.schedules[pet.id],interval=INTERVALS[pet.species];
  if(pet.deceasedAt)continue;
  if(pet.health?.returnsAt){
   schedule.area='room';schedule.next=Math.max(schedule.next,pet.health.returnsAt+FIRST_WASTE_DELAY);
   if(now<pet.health.returnsAt)continue;
  }
  if(schedule.next>now)continue;
  const count=1+Math.floor((now-schedule.next)/interval),used=new Set(state.drops.filter(drop=>drop.area===schedule.area).map(drop=>drop.slot));
  for(let slot=0,produced=0;slot<MAX_WASTE_PER_AREA&&produced<count;slot++){
   if(used.has(slot))continue;
   state.drops.push({area:schedule.area,slot,petId:pet.id,created:schedule.next+produced*interval});
   produced++;
  }
  schedule.next+=count*interval;
 }
 return state;
}

export function setCleanlinessLocation(house,petId,outside,now=Date.now()){
 const pet=house.pets.find(item=>item.id===petId);
 if(!pet||pet.deceasedAt)return false;
 const state=updateCleanliness(house,now),area=outside&&!pet.health?.returnsAt?outsideArea(pet):'room';
 if(state.schedules[petId].area===area)return false;
 state.schedules[petId].area=area;return true;
}

export function isLitterWaste(house,drop){
 return drop.area==='room'&&house.equipped.includes('litter-tray')&&house.pets.some(pet=>pet.id===drop.petId&&pet.species==='cat');
}
export function wasteRisk(house,now=Date.now()){
 let added=0;
 for(const drop of house.cleanliness?.drops??[]){
  const age=Math.max(0,now-drop.created-STALE_DELAY);
  const exposure=(drop.area==='room'?1:drop.area==='stable'?.8:.55)*(isLitterWaste(house,drop)?.35:1);
  added+=Math.min(1,age/(4*STALE_DELAY))*.055*exposure;
 }
 return Math.min(.60,.18+added);
}

export function collectWaste(house,area,slot){
 const drops=house.cleanliness?.drops;
 const selected=drops?.find(drop=>drop.area===area&&drop.slot===slot);
 if(!selected)return 0;
 const kit=area==='stable'&&house.equipped.includes('stable-kit'),picker=house.equipped.includes('waste-picker');
 const nearby=drops.filter(drop=>drop!==selected&&drop.area===area);
 const remove=new Set([selected,...nearby.slice(0,kit?MAX_WASTE_PER_AREA:picker?1:0)]);
 house.cleanliness.drops=drops.filter(drop=>!remove.has(drop));
 return remove.size;
}
