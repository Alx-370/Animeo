
import {normalizeRoomFinishes} from './room-customization.js?rev=jouets-salon';
import {hasLevel,ACCESSORY_LEVEL,playEnergyCost} from './levels.js';

import {
 createPet,
 validatePet,
 update,
 act,
 baseCareGain,
 nextReminder,
 XP_PER_LEVEL
} from './pet.js?rev=paliers';

import {
 ensureProfile,
 isAdoptionSex
} from './profile.js?v=13.17';

import {
 coatFor,
 maneFor,
 isSpecies,
 ADOPTION_COST,
 EXPANSION_COSTS,
 KITCHEN_EXTENSION,
 BATHROOM_EXTENSION,
 ITEMS,
 AURORA_PENDANT,
 itemById,
 accessoryFits,
 capacity
} from './catalog.js?rev=jouets';

import {
 normalizeCleanliness,
 updateCleanliness,
 wasteRisk
} from './cleanliness.js?rev=sommeil';

import {
 advanceHealth,
 atVet,
 isDeceased,
 isUnavailable,
 normalizeHealth,
 neglect,
 startIllness,
 vetTreatment,
 healthValue
} from './health.js?v=13.17';

import {
 drawPersonality
} from './personality.js?v=13.17';

import {
 normalizeDaily,
 recordDaily
} from './daily.js?rev=rail-quetes';
import {normalizeKitchen} from './kitchen.js';

export {
 atVet,
 VET_STAY
} from './health.js?v=13.17';

// ==========================================
// CONSTANTES
// ==========================================

const coins = n =>
    Number.isSafeInteger(n) &&
    n >= 0 &&
    n <= 1e9;

const HEALTH_CHECK_INTERVAL = 24 * 3600000;
const MAX_FRIENDSHIP = 12;

export const OUTING_XP = XP_PER_LEVEL;
export const FRIENDSHIP_NAP_PLAYS = 3;

// ==========================================
// IDENTIFIANTS DES ANIMAUX
// ==========================================

function id() {
 return globalThis.crypto?.randomUUID?.() ||
     'pet-' +
     Date.now() +
     '-' +
     Math.random().toString(36).slice(2, 12);
}

// ==========================================
// NORMALISATION DES ANIMAUX
// ==========================================

export function normalizePet(p) {
 ensureProfile(p);
 normalizeHealth(p);

 p.coat = coatFor(p.species, p.coat).id;

 if (p.species === 'pony') {
  p.mane = maneFor(p.mane).id;
 }

 if (
     typeof p.id !== 'string' ||
     !p.id ||
     p.id.length > 80
 ) {
  p.id = id();
 }

 return p;
}

// ==========================================
// CRÉATION DU FOYER
// ==========================================

export function createHouse(pet) {
 normalizePet(pet);

 return {
  version: 2,
  pets: [pet],
  boarded: [],
  memorials: [],
  activeId: pet.id,
  wallet: Math.min(1e9, pet.xp),
  expansion: 0,
  kitchen: null,
  bathroom: false,
  roomFinishes: {},
  owned: [],
  equipped: [],
  waterLevel: 1,
  friendships: [],

  daily: normalizeDaily(null, pet.id),

  cleanliness: normalizeCleanliness(
      [pet],
      undefined
  ),

  nextHealthCheck:
      Date.now() + HEALTH_CHECK_INTERVAL
 };
}

// ==========================================
// NORMALISATION DU FOYER
// ==========================================

export function normalizeHouse(input) {
 if (validatePet(input)) {
  return createHouse(input);
 }

 if (
     !input ||
     input.version !== 2 ||
     !Array.isArray(input.pets) ||
     (!input.pets.length && !input.boarded?.length) ||
     (input.boarded!==undefined&&(!Array.isArray(input.boarded)||!input.boarded.every(validatePet))) ||
     !input.pets.every(validatePet) ||
     !coins(input.wallet) ||
     !Number.isInteger(input.expansion) ||
     input.expansion < 0 ||
     input.expansion > EXPANSION_COSTS.length ||
     input.pets.length > capacity(input)
 ) {
  return null;
 }

 const ids = new Set();

 const boarded=input.boarded??[],family=[...input.pets,...boarded];
 for (const p of family) {
  normalizePet(p);

  if (ids.has(p.id)) {
   p.id = id();
  }

  ids.add(p.id);
 }

 const allowed = new Set(
     ITEMS.map(i => i.id)
 );
 const bathroom = input.expansion>=BATHROOM_EXTENSION.expansion&&input.bathroom===true;

 const owned = [
  ...new Set(
      (
          Array.isArray(input.owned)
              ? input.owned
              : []
      ).filter(i => allowed.has(i))
  )
 ];

 const equipped = [
  ...new Set(
      (
          Array.isArray(input.equipped)
              ? input.equipped
              : owned
      ).filter(i =>
          owned.includes(i) &&
          !itemById(i)?.accessory &&
          (bathroom||!itemById(i)?.bathroom)
      )
  )
 ];

 // Vérification des accessoires équipés.

 for (const pet of family) {
  for (
      const [slot, key] of
      Object.entries(pet.profile.accessories)
      ) {
   if (!ownsAccessory(owned,pet,key)) {
    delete pet.profile.accessories[slot];
   }
  }
 }

 // Une seule balle peut être équipée.

 const ball = equipped.find(
     id => itemById(id)?.ball
 );

 if (ball) {
  for (let i = equipped.length - 1; i >= 0; i--) {
   if (
       equipped[i] !== ball &&
       itemById(equipped[i])?.ball
   ) {
    equipped.splice(i, 1);
   }
  }
 }
 const toySpecies=new Set();
 for(let i=0;i<equipped.length;i++){
  const species=itemById(equipped[i])?.toy?.species;
  if(!species)continue;
  if(toySpecies.has(species))equipped.splice(i--,1);
  else toySpecies.add(species);
 }

 // Gestion des anciens compagnons.

 const memorials = [];
 const archived = new Set(ids);

 for (
     const entry of
     (
         Array.isArray(input.memorials)
             ? input.memorials
             : []
     )
     ) {
  if (
      !validatePet(entry) ||
      !isDeceased(entry) ||
      typeof entry.id !== 'string' ||
      archived.has(entry.id)
  ) {
   continue;
  }

  const companion = normalizePet(entry);

  if (isDeceased(companion)) {
   memorials.push(companion);
   archived.add(companion.id);
  }
 }

 return {
  version: 2,

  pets: input.pets,
  boarded,

  memorials,

  activeId: input.pets.some(p=>p.id===input.activeId)
      ? input.activeId
      : input.pets[0]?.id??null,

  wallet: input.wallet,

  expansion: input.expansion,

  kitchen: input.expansion>=KITCHEN_EXTENSION.expansion?normalizeKitchen(input.kitchen,ids):null,
  bathroom,
  roomFinishes:normalizeRoomFinishes(input.roomFinishes),

  owned,

  equipped,

  daily: normalizeDaily(
      input.daily,
      family[0].id
  ),

  nextHealthCheck:
      Number.isSafeInteger(input.nextHealthCheck) &&
      input.nextHealthCheck > 0
          ? Math.min(
              input.nextHealthCheck,
              Date.now() + HEALTH_CHECK_INTERVAL
          )
          : Date.now() + HEALTH_CHECK_INTERVAL,

  friendships: normalizeFriendships(
      input.friendships,
      ids
  ),

  waterLevel: Number.isFinite(input.waterLevel)
      ? Math.max(
          0,
          Math.min(1, input.waterLevel)
      )
      : 1,

  cleanliness: normalizeCleanliness(
      family,
      input.cleanliness
  )
 };
}

// ==========================================
// ANIMAL ACTIF
// ==========================================

export function activePet(h) {
 return h?.pets.find(
     p => p.id === h.activeId
 ) || null;
}

// ==========================================
// ACTUALISATION DU FOYER
// ==========================================

export function updateHouse(
    h,
    now = Date.now(),
    random = Math.random,
    sleepingPets
) {
 updateCleanliness(h, now, sleepingPets);
 for(const pet of h.boarded??[])boardingCare(pet,now);

 for (const pet of h.pets) {
  if (isDeceased(pet)) {
   continue;
  }

  const previous = pet.last;

  const returnAt = atVet(pet)
      ? pet.health.returnsAt
      : 0;

  if (!returnAt) {
   update(pet, now, h.equipped);
  }

  advanceHealth(
      pet,
      now,
      previous
  );

  if (isUnavailable(pet)) {
   pet.last = Math.max(
       pet.last,
       now
   );

   continue;
  }

  if (returnAt) {
   pet.last = Math.max(
       pet.last,
       returnAt
   );

   update(
       pet,
       now,
       h.equipped
   );
  }
 }

 h.nextHealthCheck ??=
     now + HEALTH_CHECK_INTERVAL;

 if (now < h.nextHealthCheck) {
  return h;
 }

 h.nextHealthCheck =
     now + HEALTH_CHECK_INTERVAL;

 const living = h.pets.filter(
     p => !isDeceased(p)
 );

 const pressure = Math.max(
     0,
     ...living.map(neglect)
 );

 if (
     !living.length ||
     living.some(p => p.health) ||
     random() >= Math.min(
         .80,
         wasteRisk(h, now) + .24 * pressure
     )
 ) {
  return h;
 }

 const pet = living[
     Math.floor(random() * living.length)
     ];

 startIllness(
     pet,
     random() < .25 ? 'serious' : 'mild',
     now
 );

 return h;
}

// ==========================================
// VÉTÉRINAIRE
// ==========================================

export function visitVet(
    h,
    id,
    now = Date.now()
) {
 const pet = h.pets.find(
     x => x.id === id
 );

 if (!pet || isUnavailable(pet)) {
  return false;
 }

 advanceHealth(pet, now);

 if (!vetTreatment(pet, now)) {
  return false;
 }

 update(
     pet,
     now,
     h.equipped
 );

 updateCleanliness(h, now);

 return true;
}

// ==========================================
// SOINS ET POINTS D'AFFECTION
// ==========================================

export function care(
    h,
    id,
    key,
    now = Date.now()
) {
 const p = h.pets.find(
     x => x.id === id
 );

 if (!p || isUnavailable(p)) {
  throw new Error('Animal absent.');
 }

 update(p, now, h.equipped);

 const before = p.needs[key];

 const message = act(
     p,
     key,
     now,
     h.equipped
 );

 // Récompense uniquement les soins utiles.
 // Empêche de gagner des points en répétant
 // une action sur une jauge déjà pleine.

 const gain = key === 'sleep'
     ? 0
     : Math.max(
         0,
         p.needs[key] - before
     );

 const earned = gain >= 2
     ? Math.min(
         9,
         Math.ceil(Math.min(gain,baseCareGain(key,h.equipped)) / 4)
     )
     : 0;

 h.wallet = Math.min(
     1e9,
     h.wallet + earned
 );

 // Progression des missions quotidiennes.

 if (key === 'play' || key === 'wash') {
  recordDaily(h, key, now);

 } else if (
     earned &&
     ['food', 'water', 'love'].includes(key)
 ) {
  recordDaily(h, 'care', now);
  recordDaily(h, {food:'meal',water:'drink',love:'bond'}[key], now);
 }

 return {
  message,
  earned
 };
}

// ==========================================
// ÉQUIPEMENT DES OBJETS
// ==========================================

function equipItem(h, key) {
 if (itemById(key)?.ball) {
  h.equipped = h.equipped.filter(
      id => !itemById(id)?.ball
  );
 }
 const toy=itemById(key)?.toy;
 if(toy)h.equipped=h.equipped.filter(id=>itemById(id)?.toy?.species!==toy.species);

 h.equipped.push(key);
}

// ==========================================
// BOUTIQUE ET AGRANDISSEMENTS
// ==========================================

export function buy(
    h,
    key,
    now = Date.now()
) {
 updateHouse(h, now);

 const item = itemById(key);

 // Agrandissement du foyer.

 if (key === 'kitchen') {
  if (h.kitchen) throw new Error('La cuisine est déjà construite.');
  if (h.expansion<KITCHEN_EXTENSION.expansion) throw new Error('Construis d’abord la Salle de jeux.');
  if (h.wallet<KITCHEN_EXTENSION.price) throw new Error('Points insuffisants.');
  h.wallet -= KITCHEN_EXTENSION.price;
  h.kitchen = {spent:KITCHEN_EXTENSION.price,meals:{}};
  return;
 }

 if (key === 'bathroom') {
  if (h.bathroom) throw new Error('La salle de bain est déjà construite.');
  if (h.expansion<BATHROOM_EXTENSION.expansion) throw new Error('Construis d’abord la Salle de jeux.');
  if (h.wallet<BATHROOM_EXTENSION.price) throw new Error('Points insuffisants.');
  h.wallet -= BATHROOM_EXTENSION.price;
  h.bathroom = true;
  return;
 }

 if (key === 'expansion') {
  if (
      h.expansion >= EXPANSION_COSTS.length
  ) {
   throw new Error(
       'Maison déjà agrandie au maximum.'
   );
  }

  const price =
      EXPANSION_COSTS[h.expansion];

  if (h.wallet < price) {
   throw new Error(
       'Points insuffisants.'
   );
  }

  h.wallet -= price;
  h.expansion++;

  return;
 }

 // Achat d'un objet.

 if (!item || item.price===undefined) {
  throw new Error('Objet inconnu.');
 }
 if (item.seasonal) throw new Error('Cet objet se gagne pendant son événement.');

 if (item.bathroom&&!h.bathroom) throw new Error('Construis d’abord la salle de bain.');

 if (h.expansion < (item.garden?.expansion ?? 0)) {
  throw new Error('Agrandis d’abord le jardin.');
 }

 if (h.owned.includes(key)) {
  throw new Error('Objet déjà acheté.');
 }

 if (h.wallet < item.price) {
  throw new Error('Points insuffisants.');
 }

 h.wallet -= item.price;

 h.owned.push(key);

 if (!item.accessory) {
  equipItem(h, key);
 }
}

// ==========================================
// ACTIVER OU DÉSACTIVER UN OBJET
// ==========================================

export function toggleItem(
    h,
    key,
    now = Date.now()
) {
 if (!h.owned.includes(key)) {
  throw new Error('Objet non acheté.');
 }

 if (itemById(key)?.bathroom&&!h.bathroom) throw new Error('Construis d’abord la salle de bain.');

 if (itemById(key)?.accessory) {
  throw new Error(
      'Équipe cet accessoire sur un compagnon.'
  );
 }

 updateHouse(h, now);

 if (h.equipped.includes(key)) {
  h.equipped = h.equipped.filter(
      x => x !== key
  );

 } else {
  equipItem(h, key);
 }
}

// ==========================================
// ACCESSOIRES DES ANIMAUX
// ==========================================

export const ownsAccessory=(owned,pet,key)=>key===AURORA_PENDANT.id?hasLevel(pet,ACCESSORY_LEVEL):owned.includes(key);

export function toggleAccessory(
    h,
    petId,
    key
) {
 const companion = h.pets.find(
     pet => pet.id === petId
 );

 const item = itemById(key);

 if (
     !companion ||
     isDeceased(companion)
 ) {
  throw new Error(
      'Ce compagnon ne peut pas porter d’accessoires.'
  );
 }

 if (!ownsAccessory(h.owned,companion,key)) {
  throw new Error(
      key===AURORA_PENDANT.id?'Disponible au niveau '+ACCESSORY_LEVEL+'.':'Accessoire non acheté.'
  );
 }

 if (!accessoryFits(item, companion.species)) {
  throw new Error(
      'Cet accessoire ne convient pas à cette espèce.'
  );
 }

 ensureProfile(companion);

 const equipment =
     companion.profile.accessories;

 const slot = item.accessory.slot;

 if (equipment[slot] === key) {
  delete equipment[slot];

  return false;
 }

 equipment[slot] = key;

 return true;
}

// ==========================================
// DISPONIBILITÉ DES ADOPTIONS
// ==========================================

export const availableAdoption = h =>
    h.pets.filter(
        p => !isDeceased(p)
    ).length < capacity(h);

function boardingCare(pet,now){
 if(isDeceased(pet))return;
 const previous=pet.last;
 const hours=Math.max(0,now-previous)/3600000;
 for(const key of Object.keys(pet.needs))pet.needs[key]=Math.min(100,pet.needs[key]+hours*24);
 pet.last=Math.max(now,previous);
 advanceHealth(pet,now,previous);
}

export function boardingDepositBlock(h,p){
 if(isUnavailable(p))return 'Ce compagnon ne peut pas rejoindre la pension actuellement.';
 if(!h.pets.some(other=>other.id!==p.id&&!isUnavailable(other)))return 'Garde au moins un compagnon disponible à la maison.';
 return '';
}

export function transferBoarding(h,petId,deposit,now=Date.now()){
 const boarded=h.boarded??=[],from=deposit?h.pets:boarded;
 const index=from.findIndex(p=>p.id===petId);
 if(index<0)throw new Error('Ce compagnon a déjà changé de lieu.');
 const p=from[index];
 const reason=deposit&&boardingDepositBlock(h,p);
 if(reason)throw new Error(reason);
 if(!deposit&&!availableAdoption(h))throw new Error('La maison est complète. Libère une place pour son retour.');
 if(deposit){
  update(p,now,h.equipped);p.resting=false;delete p.sleepStartedAt;
  from.splice(index,1);boarded.push(p);
  if(h.activeId===p.id)h.activeId=h.pets.find(other=>!isDeceased(other))?.id??h.pets[0]?.id??null;
 }else{
  boardingCare(p,now);
  from.splice(index,1);
  const replacement=h.pets.length>=capacity(h)?h.pets.findIndex(isDeceased):-1;
  if(replacement>=0)(h.memorials??=[]).push(...h.pets.splice(replacement,1,p));
  else h.pets.push(p);
  h.activeId=p.id;
 }
 const state=h.cleanliness;
 if(state){
  delete state.schedules[p.id];
  state.drops=state.drops.filter(drop=>!(drop.petId===p.id&&drop.pendingLitter));
 }
 return p;
}

export const adoptionFee = h =>
    h.pets.every(isDeceased)&&!(h.boarded?.length)
        ? 0
        : ADOPTION_COST;

// ==========================================
// ADOPTION D'UN NOUVEL ANIMAL
// ==========================================

export function adopt(
    h,
    {
     name,
     species,
     coat,
     mane,
     adoptionMonths,
     sex
    },
    now = Date.now()
) {
 const replacement =
     h.pets.findIndex(isDeceased);

 const fee = adoptionFee(h);

 if (!availableAdoption(h)) {
  throw new Error(
      'Plus de place : agrandis ta maison.'
  );
 }

 if (h.wallet < fee) {
  throw new Error(
      'Points insuffisants.'
  );
 }

 if (
     !isSpecies(species) ||
     typeof name !== 'string' ||
     !name.trim() ||
     name.trim().length > 24
 ) {
  throw new Error('Animal invalide.');
 }

 if (!isAdoptionSex(sex)) {
  throw new Error(
      'Choisis le sexe de ton animal.'
  );
 }

 const p = createPet(
     name.trim(),
     species,
     now,
     {
      adoptionMonths,
      sex
     }
 );

 // Diversification des personnalités.

 const used = h.pets
     .filter(pet =>
         pet.species === species &&
         !isDeceased(pet)
     )
     .map(pet =>
         pet.profile?.personality
     );

 if (used.includes(p.profile.personality)) {
  p.profile.personality =
      drawPersonality(used);
 }

 p.coat = coat;

 if (species === 'pony') {
  p.mane = mane;
 }

 normalizePet(p);

 // Ajout ou remplacement d'un compagnon.

 if (replacement < 0) {
  h.pets.push(p);

 } else {
  const deceased = h.pets[replacement];

  (h.memorials ??= []).push(deceased);

  h.pets[replacement] = p;

  h.friendships = h.friendships.filter(
      bond => !bond.pets.includes(deceased.id)
  );

  h.cleanliness = normalizeCleanliness(
      h.pets,
      h.cleanliness,
      now
  );
 }

 h.wallet -= fee;
 h.activeId = p.id;

 return p;
}

// ==========================================
// HORAIRES SILENCIEUX
// ==========================================

function respectQuietHours(dueAt, quiet) {
 if (!quiet) {
  return dueAt;
 }

 const date = new Date(dueAt);

 if (date.getHours() >= 22) {
  date.setDate(
      date.getDate() + 1
  );
 }

 if (
     date.getHours() >= 22 ||
     date.getHours() < 8
 ) {
  date.setHours(8, 0, 0, 0);
 }

 return date.getTime();
}

// ==========================================
// RAPPELS ET NOTIFICATIONS
// ==========================================

export function householdReminder(
    h,
    quiet = true,
    now = Date.now()
) {
 const living = h.pets.filter(
     p => !isDeceased(p)
 );

 const reminders = [];

 for (const pet of living) {
  // Retour du vétérinaire.

  if (atVet(pet)) {
   reminders.push({
    kind: 'vetBack',

    dueAt: respectQuietHours(
        Math.max(
            now + 60000,
            pet.health.returnsAt
        ),
        quiet
    )
   });

   continue;
  }

  // Problèmes de santé prioritaires.

  if (
      pet.health ||
      healthValue(pet) < 45
  ) {
   reminders.push({
    kind: pet.health?.kind === 'critical'
        ? 'urgent'
        : 'health',

    dueAt: respectQuietHours(
        now + 5 * 60000,
        quiet
    )
   });

  } else {
   reminders.push(
       nextReminder(
           pet,
           quiet,
           now,
           h.equipped
       )
   );
  }
 }

 const priorities = {
  urgent: 3,
  health: 2,
  vetBack: 1
 };

 return reminders.sort(
     (a, b) =>
         (priorities[b.kind] ?? 0) -
         (priorities[a.kind] ?? 0) ||
         a.dueAt - b.dueAt
 )[0] ?? null;
}

// ==========================================
// NORMALISATION DES AMITIÉS
// ==========================================

function normalizeFriendships(entries, ids) {
 const friendships = [];

 if (!Array.isArray(entries)) {
  return friendships;
 }

 for (const entry of entries) {
  const pair = entry?.pets;

  if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      pair[0] === pair[1] ||
      !pair.every(id => ids.has(id)) ||
      !Number.isSafeInteger(entry.plays) ||
      entry.plays < 1
  ) {
   continue;
  }

  const plays = Math.min(
      MAX_FRIENDSHIP,
      entry.plays
  );

  const existing = friendshipBetween(
      friendships,
      ...pair
  );

  if (existing) {
   existing.plays = Math.max(
       existing.plays,
       plays
   );

  } else {
   friendships.push({
    pets: [...pair].sort(),
    plays
   });
  }
 }

 return friendships;
}

// ==========================================
// RECHERCHE D'UNE AMITIÉ
// ==========================================

export function friendshipBetween(
    friendships,
    a,
    b
) {
 return friendships?.find(
     ({ pets }) =>
         (
             pets[0] === a &&
             pets[1] === b
         ) ||
         (
             pets[0] === b &&
             pets[1] === a
         )
 );
}

// ==========================================
// NIVEAUX D'AMITIÉ
// ==========================================

export function friendshipLabel(plays) {
 if (plays >= 7) {
  return 'Inséparables';
 }

 if (plays >= FRIENDSHIP_NAP_PLAYS) {
  return 'Amis';
 }

 return 'Font connaissance';
}

// ==========================================
// DISPONIBILITÉ DES JEUX SOCIAUX
// ==========================================

export function canSocialPlay(p) {
 return (
     !!p &&
     !isDeceased(p) &&
     !p.health &&
     !p.resting &&
     p.needs.sleep >= 25 &&
     p.needs.food >= 25 &&
     p.needs.water >= 25
 );
}

// ==========================================
// INTERACTIONS ENTRE LES ANIMAUX
// ==========================================

export function socialPlay(
    h,
    ids,
    now = Date.now()
) {
 if (
     !h ||
     !Array.isArray(ids) ||
     ids.length !== 2 ||
     ids[0] === ids[1]
 ) {
  return false;
 }

 const pair = ids.map(
     id => h.pets.find(p => p.id === id)
 );

 // Actualisation des besoins.

 for (const p of pair) {
  if (p && !isUnavailable(p)) {
   update(
       p,
       now,
       h.equipped
   );
  }
 }

 if (!pair.every(canSocialPlay)) {
  return false;
 }

 if (
     pair.every(
         p => p.needs.play >= 98
     )
 ) {
  return false;
 }

 // Progression de l'amitié.

 const friendships =
     h.friendships ?? (h.friendships = []);

 const existing = friendshipBetween(
     friendships,
     ...ids
 );

 if (existing) {
  existing.plays = Math.min(
      MAX_FRIENDSHIP,
      existing.plays + 1
  );

 } else {
  friendships.push({
   pets: [...ids].sort(),
   plays: 1
  });
 }

 // Mise à jour des besoins des compagnons.

 for (let i = 0; i < 2; i++) {
  const p = pair[i];
  const other = pair[1 - i];

  p.needs.play = Math.min(
      100,
      p.needs.play + 6
  );

  p.needs.sleep = Math.max(
      0,
      p.needs.sleep - playEnergyCost(p,2)
  );

  p.log =
      p.name +
      ' a joué avec ' +
      other.name +
      ' !';
 }

 return true;
}
