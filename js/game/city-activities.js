import {isUnavailable} from './health.js?v=13.17';
import {update} from './pet.js?rev=paliers';
import {itemById} from './catalog.js?rev=jouets';
import {playEnergyCost} from './levels.js';

/** @type {Record<string, {log: string, effects: Record<string, number>}>} */
const ACTIVITIES={
 'boarding-play':{log:'a joué à la balle avec un pensionnaire.',effects:{play:16,love:4,sleep:-4}},
 'city-play':{log:'s’est amusé avec un visiteur.',effects:{play:16,love:4,sleep:-4}},
 'city-mirror':{log:'s’est amusé à imiter un visiteur.',effects:{play:13,love:6}},
 'city-hops':{log:'a fait des bonds avec un visiteur.',effects:{play:18,love:4,sleep:-5}},
 'city-group':{log:'a joué et fait des bonds en groupe.',effects:{play:12,sleep:-4}},
 'city-pond':{log:'a observé l’étang.',effects:{play:5}},
 'city-fountain':{log:'a écouté la fontaine.',effects:{play:6}},
 'city-shells':{log:'a exploré les coquillages.',effects:{play:7}},
 'city-lounger':{log:'s’est reposé sur le transat.',effects:{sleep:8}},
 'city-water':{log:'a barboté au bord de l’eau.',effects:{play:9,wash:12,sleep:-3}}
};

export function completeCityActivity(pet,kind,now=Date.now(),equipped=[]){
 const activity=Object.hasOwn(ACTIVITIES,kind)?ACTIVITIES[kind]:null;
 return completeActivity(pet,activity,now,equipped);
}

export function completeToyPlay(pet,id,now=Date.now(),equipped=[]){
 const item=itemById(id);
 if(!item||!('toy' in item))return null;
 const {toy}=item;
 if(!toy||toy.species!==pet?.species||!equipped.includes(id)||pet.needs.sleep<12)return null;
 return completeActivity(pet,{log:'a joué avec son jouet.',effects:{play:toy.joy,sleep:-3}},now,equipped);
}

function completeActivity(pet,activity,now,equipped){
 if(!activity||!pet||isUnavailable(pet)||pet.resting)return null;
 update(pet,now,equipped);
 /** @type {Record<string, number>} */
 const changes={};
 for(const [need,amount] of Object.entries(activity.effects)){
  const before=pet.needs[need];
  const effect=need==='sleep'&&amount<0?-playEnergyCost(pet,-amount):amount;
  pet.needs[need]=Math.max(0,Math.min(100,before+effect));
  changes[need]=pet.needs[need]-before;
 }
 pet.log=pet.name+' '+activity.log;
 return {message:pet.log,changes};
}
