export const COATS={
 cat:[
  {id:'black',label:'Noir',color:'#252527'},
  {id:'gray',label:'Gris bleu',color:'#848b92'},
  {id:'white',label:'Blanc',color:'#ffffff'},
  {id:'ginger',label:'Roux tigré',color:'#ce854d'},
  {id:'brown',label:'Chocolat',color:'#776052'}
 ],
 dog:[
  {id:'golden',label:'Doré',color:'#c48b45'},
  {id:'cream',label:'Crème',color:'#e4d6b8'},
  {id:'darkgold',label:'Doré foncé',color:'#aa6636'}
 ]
};
export const defaultCoat=species=>COATS[species][0].id;
export function coatFor(species,id){return COATS[species]?.find(c=>c.id===id)||COATS[species]?.[0];}
export const SPECIES={cat:'Chat',dog:'Golden retriever'};
export const ADOPTION_COST=55;
export const EXPANSION_COSTS=[95,150];
export const ITEMS=[
 {id:'bowls',section:'Soins',name:'Gamelles confort',description:'Faim et soif baissent 20 % moins vite. Gamelles en céramique claire.',price:30},
 {id:'bed',section:'Soins',name:'Panier douillet',description:'Récupération d’énergie +50 %. Un coussin moelleux pour chaque animal.',price:40},
 {id:'toys',section:'Soins',name:'Coffre à jouets',description:'Joie baisse 25 % moins vite. De nouveaux jouets décorent le salon.',price:35},
 {id:'groom',section:'Soins',name:'Kit de toilettage',description:'Les soins d’hygiène rendent 45 points au lieu de 35. Tapis et brosse améliorés.',price:30},
 {id:'rug',section:'Décoration',name:'Tapis terracotta',description:'Remplace le tapis vert par une version chaleureuse.',price:25},
 {id:'plant',section:'Décoration',name:'Coin végétal',description:'Ajoute plantes et décoration au salon.',price:25},
 {id:'cushion',section:'Décoration',name:'Salon bleu nuit',description:'Une nouvelle couleur pour le canapé et les coussins.',price:35}
];
export const itemById=id=>ITEMS.find(i=>i.id===id);
export const capacity=house=>2+house.expansion;
export function decayMultiplier(key,upgrades=[]){return (key==='food'||key==='water')&&upgrades.includes('bowls') ? .8 : key==='play'&&upgrades.includes('toys') ? .75 : 1;}
export const recoveryPerMinute=upgrades=>upgrades?.includes('bed')?1.5:1;
