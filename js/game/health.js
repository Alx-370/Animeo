const HOUR=3600000;
const DAY=24*HOUR;
export const VET_STAY=2*HOUR;
export const MILD_DURATION=DAY;
export const SERIOUS_DURATION=2*DAY;
export const FINAL_GRACE=3*DAY;
export const SUPPORT_TIME=12*HOUR;
const RISKS=['food','water','wash','sleep'];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const isTime=value=>Number.isSafeInteger(value)&&value>0;
export const isDeceased=pet=>Boolean(pet?.deceasedAt);
export const atVet=pet=>Boolean(pet?.health?.returnsAt)&&!isDeceased(pet);
export const isUnavailable=pet=>isDeceased(pet)||atVet(pet);
export const healthValue=pet=>isDeceased(pet)?0:Number.isFinite(pet?.vitality)?clamp(pet.vitality,0,100):100;
export const deathDeadline=pet=>pet?.health?.kind==='critical'&&!atVet(pet)&&pet.health.acknowledgedAt?pet.health.acknowledgedAt+FINAL_GRACE:0;
export const neglect=pet=>RISKS.reduce((sum,key)=>sum+clamp((35-pet.needs[key])/35,0,1),0)/RISKS.length;

function clearRest(pet){pet.resting=false;delete pet.sleepStartedAt;}
function episode(kind,now,base,supported=false){
 const length=kind==='mild'?MILD_DURATION:SERIOUS_DURATION;
 return {kind,startedAt:now,stageAt:kind==='critical'?0:now+length,base,returnsAt:0,supported,acknowledgedAt:0};
}

export function normalizeHealth(pet,now=Date.now()){
 if(isTime(pet.deceasedAt)){
  pet.deceasedAt=Math.min(now,pet.deceasedAt);pet.vitality=0;delete pet.health;clearRest(pet);return;
 }
 delete pet.deceasedAt;
 pet.vitality=healthValue(pet);
 const saved=pet.health;
 if(!['mild','serious','critical'].includes(saved?.kind)){delete pet.health;return;}
 const kind=saved.kind,base=kind==='mild'?Math.min(78,pet.vitality):kind==='serious'?Math.min(44,pet.vitality):8;
 const startedAt=isTime(saved.startedAt)?Math.min(now,saved.startedAt):now;
 const data=episode(kind,startedAt,Number.isFinite(saved.base)?clamp(saved.base,1,100):base,saved.supported===true);
 if(kind!=='critical'&&isTime(saved.stageAt)&&saved.stageAt>=startedAt){
  data.stageAt=Math.min(saved.stageAt,data.stageAt+(kind==='mild'?SUPPORT_TIME:0));
 }
 if(kind==='critical'&&isTime(saved.acknowledgedAt)&&saved.acknowledgedAt>=startedAt)data.acknowledgedAt=Math.min(saved.acknowledgedAt,now);
 if(kind!=='mild'&&isTime(saved.returnsAt)){data.returnsAt=Math.min(saved.returnsAt,now+VET_STAY);clearRest(pet);}
 pet.health=data;
 if(!Number.isFinite(saved.base))pet.vitality=base;
}

export function startIllness(pet,kind,now){
 pet.vitality=Math.min(healthValue(pet),kind==='mild'?78:44);
 pet.health=episode(kind,now,pet.vitality);
 pet.log=pet.name+' ne se sent pas bien et a besoin d’une visite chez le vétérinaire.';
}

export function advanceHealth(pet,now,previous=pet.last){
 if(isDeceased(pet))return;
 if(pet.health&&!isTime(pet.health.startedAt))normalizeHealth(pet,now);
 let state=pet.health;
 if(!state){
  const pressure=neglect(pet),hours=clamp((now-previous)/HOUR,0,24);
  pet.vitality=clamp(healthValue(pet)+hours*(pressure>.05?-4.5*pressure:3.2),25,100);
  return;
 }
 if(atVet(pet)){
  if(now<state.returnsAt){
   pet.vitality=Math.min(92,state.base+(92-state.base)*clamp(1-(state.returnsAt-now)/VET_STAY,0,1));
   return;
  }
  pet.vitality=92;delete pet.health;
  pet.log=pet.name+' est de retour du vétérinaire !';
  return;
 }
 if(state.kind==='mild'&&now>=state.stageAt){
  const base=Math.min(state.base,44);
  state=pet.health=episode('serious',state.stageAt,base,state.supported);
  pet.log='La maladie de '+pet.name+' s’aggrave. Il faut aller chez le vétérinaire.';
 }
 if(state.kind==='serious'&&now>=state.stageAt){
  state=pet.health=episode('critical',state.stageAt,Math.min(state.base,8),state.supported);
  pet.log=pet.name+' est dans un état critique et a besoin de soins urgents.';
 }
 if(state.kind==='critical'){
  const deadline=deathDeadline(pet);
  if(deadline&&now>=deadline){
   pet.deceasedAt=deadline;pet.vitality=0;delete pet.health;clearRest(pet);
   pet.log=pet.name+' est décédé. Ses souvenirs restent dans sa fiche.';
  }else if(deadline){
   const fraction=clamp((now-state.acknowledgedAt)/FINAL_GRACE,0,1);
   pet.vitality=Math.max(1,state.base*(1-fraction));
  }else pet.vitality=state.base;
  return;
 }
 const fraction=clamp((now-state.startedAt)/Math.max(1,state.stageAt-state.startedAt),0,1);
 const floor=Math.min(state.base,state.kind==='mild'?45:12);
 pet.vitality=state.base+(floor-state.base)*fraction;
}

export function acknowledgeCritical(pet,now=Date.now()){
 if(isUnavailable(pet)||pet?.health?.kind!=='critical'||pet.health.acknowledgedAt)return false;
 pet.health.acknowledgedAt=now;
 return true;
}

export function giveSupport(pet,now=Date.now()){
 if(isUnavailable(pet)||pet?.health?.kind!=='mild'||pet.health.supported)return false;
 const stageAt=pet.health.stageAt+SUPPORT_TIME;
 pet.vitality=Math.min(85,healthValue(pet)+12);
 pet.health={...episode('mild',now,pet.vitality,true),stageAt};
 pet.log='Les soins à la maison soulagent '+pet.name+'. Une consultation reste nécessaire.';
 return true;
}

export function vetTreatment(pet,now){
 if(isUnavailable(pet)||(!pet.health&&healthValue(pet)>=70))return false;
 if(!pet.health||pet.health.kind==='mild'){
  pet.vitality=Math.max(healthValue(pet),90);delete pet.health;
  pet.log=pet.name+' va mieux après sa visite chez le vétérinaire.';
 }else{
  clearRest(pet);
  pet.health={...pet.health,base:healthValue(pet),returnsAt:now+VET_STAY};
  pet.log=pet.name+' reste en observation chez le vétérinaire.';
 }
 return true;
}
