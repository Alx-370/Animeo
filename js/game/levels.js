export const XP_PER_LEVEL=40;
export const ACCESSORY_LEVEL=30;
export const BED_LEVEL=40;
export const BOND_LEVEL=45;
export const LEGEND_LEVEL=50;
export const LEGEND_TITLE='Compagnon légendaire';

export const LEVEL_PERKS=[
 {level:2,label:'Accès au jardin'},
 {level:3,label:'Joie · baisse 10 % moins vite'},
 {level:5,label:'Repos · récupération 15 % plus rapide'},
 {level:8,label:'Hygiène · baisse 15 % moins vite'},
 {level:10,label:'Satiété · baisse 10 % moins vite'},
 {level:12,label:'Affection · baisse 10 % moins vite'},
 {level:15,label:'Dressage · progression 10 % plus rapide'},
 {level:18,label:'Hydratation · baisse 10 % moins vite'},
 {level:20,label:'Dressage · dépense d’énergie réduite de 10 %'},
 {level:25,label:'Soins · efficacité augmentée de 15 %'},
 {level:ACCESSORY_LEVEL,label:'Pendentif Aurore exclusif'},
 {level:35,label:'Jeux · dépense d’énergie réduite de 15 %'},
 {level:BED_LEVEL,label:'Couchage Aurore exclusif'},
 {level:BOND_LEVEL,label:'Lien affectif · gain augmenté de 10 %'},
 {level:LEGEND_LEVEL,label:'Titre et trophée de compagnon légendaire'}
];

export function levelProgress(pet){
 const xp=pet.xp||0;
 return {level:1+Math.floor(xp/XP_PER_LEVEL),current:xp%XP_PER_LEVEL,next:XP_PER_LEVEL};
}

export function levelUpNotice(previousXp,pet){
 const {level}=levelProgress(pet);
 const previousLevel=levelProgress({xp:previousXp}).level;
 if(level<=previousLevel)return null;
 const unlocked=LEVEL_PERKS.filter(perk=>perk.level>previousLevel&&perk.level<=level);
 const next=LEVEL_PERKS.find(perk=>perk.level>level);
 return {name:pet.name,species:pet.species,level,unlocked,next,xpToNext:next?(next.level-1)*XP_PER_LEVEL-pet.xp:0};
}

export const hasLevel=(pet,level)=>Boolean(pet&&levelProgress(pet).level>=level);
export const playEnergyCost=(pet,cost)=>cost*(hasLevel(pet,35)?.85:1);
export const careGain=(pet,gain)=>gain*(hasLevel(pet,25)?1.15:1);
export const hasAuroraBed=pet=>Boolean(pet?.profile?.auroraBed&&hasLevel(pet,BED_LEVEL));
export const displaysLegendTrophy=pet=>Boolean(pet?.profile?.legendTrophy&&hasLevel(pet,LEGEND_LEVEL));

export function bondPoints(pet){
 const xp=pet.xp||0;
 const bonusXp=Math.max(0,xp-(BOND_LEVEL-1)*XP_PER_LEVEL);
 return xp+Math.floor(bonusXp/10);
}
