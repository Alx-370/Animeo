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
 ],
 pony:[
  {id:'flaxen',label:'Alezan crins lavés',color:'#a36d42',hair:'#dac091'},
  {id:'bay',label:'Bai foncé',color:'#76422a',hair:'#26201f',darkPoints:true},
  {id:'black',label:'Noir',color:'#29272a',hair:'#1c1c20'},
  {id:'gray',label:'Gris argenté',color:'#b8b6b1',hair:'#d1d0ce'},
  {id:'palomino',label:'Palomino',color:'#c49456',hair:'#f2deb4'}
 ]
};
export const defaultCoat=species=>COATS[species][0].id;
export function coatFor(species,id){return COATS[species]?.find(c=>c.id===id)||COATS[species]?.[0];}
export const PONY_MANES=[
 {id:'long',label:'Longue'},
 {id:'short',label:'Courte'},
 {id:'tousled',label:'Ébouriffée'}
];
export const maneFor=id=>PONY_MANES.find(mane=>mane.id===id)||PONY_MANES[0];
export function portraitFor(species,coat,mane){
 const selectedCoat=coatFor(species,coat).id;
 const coatSuffix=selectedCoat===defaultCoat(species)?'':'-'+selectedCoat;
 const selectedMane=maneFor(mane).id;
 const maneSuffix=species==='pony'&&selectedMane!=='long'?'-'+selectedMane:'';
 return './assets/'+species+'-adoption'+coatSuffix+maneSuffix+'.jpg';
}
export const SPECIES={cat:'Chat',dog:'Golden retriever',pony:'Poney Shetland'};
export const isSpecies=species=>typeof species==='string'&&Object.hasOwn(SPECIES,species);
export const ADOPTION_COST=55;
export const EXPANSION_COSTS=[95,150];
export const ITEMS=[
 {id:'bowls',section:'Soins',name:'Gamelles confort',description:'Faim et soif baissent 20 % moins vite. Gamelles en céramique claire.',price:30},
 {id:'bed',section:'Soins',name:'Panier douillet',description:'Récupération d’énergie +50 %. Un coussin moelleux pour chaque animal.',price:40},
 {id:'toys',section:'Soins',name:'Coffre à jouets',description:'Joie baisse 25 % moins vite. De nouveaux jouets décorent le salon.',price:35},
 {id:'groom',section:'Soins',name:'Kit de toilettage',description:'Les soins d’hygiène rendent 45 points au lieu de 35. Tapis et brosse améliorés.',price:30},
 {id:'rug',section:'Décoration',name:'Tapis terracotta',description:'Remplace le tapis vert par une version chaleureuse.',price:25},
 {id:'plant',section:'Décoration',name:'Coin végétal',description:'Ajoute plantes et décoration au salon.',price:25},
 {id:'cushion',section:'Décoration',name:'Salon bleu nuit',description:'Une nouvelle couleur pour le canapé et les coussins.',price:35},
 {id:'ball-mint',section:'Balles',name:'Balle menthe',description:'Une balle verte à bandes crème, pour le salon et le jardin.',price:20,ball:{body:'#4b997f',stripe:'#f2dfa6'}},
 {id:'ball-berry',section:'Balles',name:'Balle framboise',description:'Une balle rose à bandes lavande, pour le salon et le jardin.',price:20,ball:{body:'#be5877',stripe:'#dbcaee'}},
 {id:'garden-flowers',section:'Jardin',name:'Jardinière fleurie',description:'Des marguerites et des fleurs roses dans un bac en bois.',price:25,garden:{x:-4.8,z:-.85,width:1.55,depth:.70}},
 {id:'garden-fountain',section:'Jardin',name:'Fontaine en pierre',description:'Une petite fontaine bleue bordée de pierre claire.',price:40,garden:{x:-2.15,z:3.35,width:1.27,depth:1.27}},
 {id:'garden-pergola',section:'Jardin',name:'Pergola fleurie',description:'Un coin ombragé avec une banquette et des fleurs grimpantes.',price:55,garden:{x:1.40,z:-3.60,width:1.90,depth:1.32}},
 {id:'litter-tray',section:'Propreté',name:'Bac à litière',description:'Les chats utilisent le bac au salon. Les déjections qu’il contient augmentent moins le risque de maladie.',price:25,cleaning:true},
 {id:'waste-picker',section:'Propreté',name:'Pince ramasse-crottes',description:'Ramasse jusqu’à deux déjections de la même zone d’un seul geste.',price:30,cleaning:true},
 {id:'stable-kit',section:'Propreté',name:'Kit d’entretien de l’écurie',description:'Nettoie toute la litière de l’écurie en ramassant une déjection à l’intérieur.',price:45,cleaning:true},
 {id:'collar',section:'Accessoires',name:'Collier terracotta',description:'Un collier à boucle dorée pour chat ou chien.',price:15,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'bandana',section:'Accessoires',name:'Bandana sauge',description:'Un bandana noué pour chat ou chien.',price:20,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'medallion',section:'Accessoires',name:'Médaillon étoile',description:'Une médaille étoilée sur une fine sangle pour chat ou chien.',price:25,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'harness',section:'Accessoires',name:'Harnais bleu',description:'Un harnais rembourré pour le chien.',price:35,accessory:{slot:'body',species:['dog']}},
 {id:'halter',section:'Accessoires',name:'Licol vert forêt',description:'Un licol à boucles dorées pour le Shetland.',price:30,accessory:{slot:'head',species:['pony']}},
 {id:'saddle-pad',section:'Accessoires',name:'Tapis de selle prune',description:'Un tapis matelassé pour poney, à porter seul ou sous la selle.',price:35,accessory:{slot:'pad',species:['pony']}},
 {id:'saddle',section:'Accessoires',name:'Selle noisette',description:'Une selle en cuir avec étriers pour le Shetland.',price:55,accessory:{slot:'saddle',species:['pony']}}
];
export const itemById=id=>ITEMS.find(i=>i.id===id);
export const accessoryFits=(item,species)=>Boolean(item?.accessory?.species.includes(species));
export function normalizeAccessories(species,gear){
 return Object.fromEntries(ITEMS.filter(item=>accessoryFits(item,species)&&gear?.[item.accessory.slot]===item.id)
  .map(item=>[item.accessory.slot,item.id]));
}
export const ballFor=(equipped=[])=>ITEMS.find(item=>item.ball&&equipped.includes(item.id))?.ball??{body:'#d98752',stripe:'#f6d49a'};
export const capacity=house=>2+house.expansion;
export function decayMultiplier(key,upgrades=[]){return (key==='food'||key==='water')&&upgrades.includes('bowls') ? .8 : key==='play'&&upgrades.includes('toys') ? .75 : 1;}
export const recoveryPerMinute=upgrades=>upgrades?.includes('bed')?1.5:1;
