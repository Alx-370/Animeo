export const PERSONALITIES=Object.freeze({
 playful:{label:'Joueur',idle:.90,reach:1.04,play:1.20,rest:-.04,reaction:.80},
 calm:{label:'Calme',idle:1.23,reach:.87,play:.86,rest:.10,reaction:.44},
 curious:{label:'Curieux',idle:.91,reach:1.17,play:1.03,rest:-.02,reaction:.71},
 affectionate:{label:'Affectueux',idle:1,reach:.94,play:1.11,rest:.04,reaction:.94},
 shy:{label:'Timide',idle:1.14,reach:.81,play:.88,rest:.06,reaction:.35},
 energetic:{label:'Énergique',idle:.80,reach:1.13,play:1.15,rest:-.07,reaction:.78}
});
const ids=Object.keys(PERSONALITIES);

export function drawPersonality(excluded=[],random=Math.random){
 const available=ids.filter(id=>!excluded.includes(id));
 const choices=available.length?available:ids;
 return choices[Math.floor(random()*choices.length)];
}

export function normalizePersonality(pet){
 const id=pet.profile?.personality;
 if(typeof id==='string'&&Object.hasOwn(PERSONALITIES,id))return id;
 // Legacy saves use identity, even when loaded before an adoption ID is assigned.
 const seed=JSON.stringify([pet.id??'',pet.species,pet.created,pet.name]);
 let hash=2166136261;
 for(const character of seed)hash=Math.imul(hash^character.codePointAt(0),16777619);
 return ids[(hash>>>0)%ids.length];
}

export function personalityOf(pet){
 return PERSONALITIES[normalizePersonality(pet)];
}

export function roamDelay(pet,random=Math.random){
 return (3+random()*5)*personalityOf(pet).idle;
}
