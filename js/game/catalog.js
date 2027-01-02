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
 ],
 rabbit:[
  {id:'fawn',label:'Fauve',color:'#ad7751'},
  {id:'gray',label:'Gris',color:'#797a82'},
  {id:'white',label:'Blanc',color:'#eee9e3'}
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
export const SPECIES={cat:'Chat',dog:'Golden retriever',pony:'Poney Shetland',rabbit:'Lapin'};
export const isSpecies=species=>typeof species==='string'&&Object.hasOwn(SPECIES,species);
export const ADOPTION_COST=55;
export const EXPANSIONS=[
 {name:'Coin détente',description:'Bibliothèque, banc au jardin et place pour un troisième compagnon.',price:95},
 {name:'Salle de jeux',description:'Salle de jeux, barre d’exercice au jardin et place pour un quatrième compagnon.',price:150},
 {name:'Verger des compagnons',description:'Agrandit le jardin à l’ouest et débloque le tunnel et l’arbre à chat dans la boutique.',price:210},
 {name:'Prairie des jeux',description:'Agrandit le jardin à l’est et débloque le parcours d’agilité dans la boutique.',price:290}
];
export const EXPANSION_COSTS=EXPANSIONS.map(expansion=>expansion.price);
export const KITCHEN_EXTENSION={expansion:2,price:145};
export const BATHROOM_EXTENSION={expansion:2,price:160};
/**
 * @typedef {object} CatalogItem
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {string} [section]
 * @property {number} [price]
 * @property {boolean} [bathroom]
 * @property {boolean} [cleaning]
 * @property {string} [seasonal]
 * @property {{body: string, stripe: string}} [ball]
 * @property {{species: string, pose: string, joy: number, message: string, duration?: number}} [toy]
 * @property {{x: number, z: number, width: number, depth: number, expansion?: number}} [garden]
 * @property {{slot: string, species: string[]}} [accessory]
 */

/** @type {Array<CatalogItem & {section: string, price: number}>} */
export const ITEMS=[
 {id:'bowls',section:'Soins',name:'Gamelles confort',description:'Faim et soif baissent 20 % moins vite. Gamelles en céramique claire.',price:30},
 {id:'bed',section:'Soins',name:'Panier douillet',description:'Récupération d’énergie +50 %. Un coussin moelleux pour chaque animal.',price:40},
 {id:'toys',section:'Soins',name:'Coffre à jouets',description:'Joie baisse 25 % moins vite. De nouveaux jouets décorent le salon.',price:35},
 {id:'groom',section:'Soins',name:'Kit de toilettage',description:'Les soins d’hygiène rendent 45 points au lieu de 35. Tapis et brosse améliorés.',price:30},
 {id:'bath-brush',section:'Soins',name:'Brosse de bain en bois',description:'Ajoute 5 points d’hygiène à chaque toilette. S’utilise dans la salle de bain.',price:34,bathroom:true},
 {id:'rug',section:'Décoration',name:'Tapis terracotta',description:'Remplace le tapis vert par une version chaleureuse.',price:25},
 {id:'plant',section:'Décoration',name:'Coin végétal',description:'Ajoute plantes et décoration au salon.',price:25},
 {id:'cushion',section:'Décoration',name:'Salon bleu nuit',description:'Une nouvelle couleur pour le canapé et les coussins.',price:35},
 {id:'season-fir',section:'Décoration',name:'Sapin étoilé',description:'Un petit sapin orné de boules et d’une étoile. Récompense de Noël.',price:25,seasonal:'christmas'},
 {id:'season-eggs',section:'Décoration',name:'Nid de Pâques',description:'Trois œufs pastel dans un nid tressé. Récompense de Pâques.',price:25,seasonal:'easter'},
 {id:'season-pumpkin',section:'Décoration',name:'Citrouille-lanterne',description:'Une citrouille souriante pour décorer le salon. Récompense d’Halloween.',price:25,seasonal:'halloween'},
 {id:'season-newyear-star',section:'Décoration',name:'Étoile dorée 2027',description:'Une étoile dorée qui souhaite « Bonne année 2027 ». Récompense du Nouvel An.',price:25,seasonal:'newyear'},
 {id:'season-midnight-hat',section:'Accessoires',name:'Chapeau 2027',description:'Un chapeau bleu nuit marqué 2027, pour tous les compagnons. Récompense du Nouvel An.',price:25,seasonal:'newyear',accessory:{slot:'hat',species:Object.keys(SPECIES)}},
 {id:'season-bell',section:'Accessoires',name:'Clochette de Noël',description:'Une clochette dorée sur un ruban rouge liseré d’or. Récompense de Noël.',price:25,seasonal:'christmas',accessory:{slot:'neck',species:Object.keys(SPECIES)}},
 {id:'season-egg-charm',section:'Accessoires',name:'Médaillon de Pâques',description:'Un œuf pastel monté sur un ruban lilas. Récompense de Pâques.',price:25,seasonal:'easter',accessory:{slot:'neck',species:Object.keys(SPECIES)}},
 {id:'season-pumpkin-charm',section:'Accessoires',name:'Breloque citrouille',description:'Une petite citrouille sur un ruban prune. Récompense d’Halloween.',price:25,seasonal:'halloween',accessory:{slot:'neck',species:Object.keys(SPECIES)}},
 {id:'bath-towels',section:'Décoration',name:'Étagère de serviettes',description:'Des serviettes pastel et un panier sur une étagère de la salle de bain.',price:28,bathroom:true},
 {id:'bath-tiles',section:'Décoration',name:'Carrelage lagon',description:'Habille le sol de la salle de bain d’une mosaïque bleu lagon.',price:32,bathroom:true},
 {id:'ball-mint',section:'Jouets',name:'Balle menthe',description:'Balle vert menthe à coutures crème, pour le salon et le jardin.',price:20,ball:{body:'#427f6c',stripe:'#f2dfa6'}},
 {id:'ball-berry',section:'Jouets',name:'Balle framboise',description:'Balle rose framboise à coutures lavande, pour le salon et le jardin.',price:20,ball:{body:'#b24c72',stripe:'#dbcaee'}},
 {id:'toy-cat-mouse',section:'Jouets',name:'Souris en feutre',description:'Pour les chats. Ils la font culbuter d’un coup de patte.',price:18,toy:{species:'cat',pose:'paw',joy:11,message:'Il fait culbuter la souris !'}},
 {id:'toy-cat-yarn',section:'Jouets',name:'Pelote violette',description:'Pour les chats. Ils la poussent et la font rouler.',price:22,toy:{species:'cat',pose:'paw',joy:12,message:'Il fait rouler la pelote !'}},
 {id:'toy-dog-bone',section:'Jouets',name:'Os à mâchouiller',description:'Pour les chiens. Un os cannelé qu’ils peuvent mâchouiller.',price:20,toy:{species:'dog',pose:'eat',joy:11,message:'Il mâchouille son os !'}},
 {id:'toy-dog-ring',section:'Jouets',name:'Anneau tressé',description:'Pour les chiens. Ils secouent l’anneau en jouant.',price:24,toy:{species:'dog',pose:'shake',joy:13,message:'Il secoue son anneau !'}},
 {id:'toy-pony-handle',section:'Jouets',name:'Ballon à poignée',description:'Pour les poneys. Ils font basculer le ballon du museau.',price:25,toy:{species:'pony',pose:'sniff',joy:12,message:'Il pousse le ballon du museau !'}},
 {id:'toy-pony-cube',section:'Jouets',name:'Cube d’écurie',description:'Pour les poneys. Un cube souple qu’ils font basculer.',price:28,toy:{species:'pony',pose:'sniff',joy:13,message:'Il fait basculer le cube !'}},
 {id:'toy-rabbit-wicker-ball',section:'Jouets',name:'Balle en osier',description:'Pour les lapins. Ils reniflent la balle, puis la font rouler d’un coup de museau.',price:20,toy:{species:'rabbit',pose:'nudge',joy:11,message:'Il fait rouler la balle du museau !',duration:1.75}},
 {id:'toy-rabbit-chew',section:'Jouets',name:'Jouet à ronger',description:'Pour les lapins. Un fagot de branches de saule qu’ils grignotent entre leurs pattes.',price:23,toy:{species:'rabbit',pose:'gnaw',joy:13,message:'Il grignote son jouet en saule !'}},
 {id:'garden-flowers',section:'Jardin',name:'Jardinière fleurie',description:'Des marguerites et des fleurs roses dans un bac en bois.',price:25,garden:{x:-4.8,z:-.85,width:1.55,depth:.70}},
 {id:'garden-fountain',section:'Jardin',name:'Fontaine en pierre',description:'Une petite fontaine bleue bordée de pierre claire.',price:40,garden:{x:-2.15,z:3.35,width:1.27,depth:1.27}},
 {id:'garden-pergola',section:'Jardin',name:'Pergola fleurie',description:'Un coin ombragé avec une banquette et des fleurs grimpantes.',price:55,garden:{x:1.40,z:-3.60,width:1.90,depth:1.32}},
 {id:'garden-kennel',section:'Jardin',name:'Niche en bois',description:'Touche la niche dans le jardin pour que ton chien s’y allonge à l’abri.',price:45,garden:{x:-.86,z:-3.76,width:1.52,depth:1.48}},
 {id:'garden-tunnel',section:'Jardin',name:'Tunnel en toile',description:'Touche le tunnel pour que ton chat, ton chien ou ton lapin le traverse.',price:55,garden:{x:-7.9,z:-.95,width:1.32,depth:1.92,expansion:3}},
 {id:'garden-cat-tree',section:'Jardin',name:'Arbre à chat',description:'Touche l’arbre à chat pour que ton chat grimpe et s’installe sur le perchoir.',price:65,garden:{x:-9.45,z:2.05,width:1.36,depth:1.82,expansion:3}},
 {id:'garden-agility',section:'Jardin',name:'Parcours d’agilité',description:'Touche le parcours pour que ton chien slalome entre les piquets.',price:85,garden:{x:9.78,z:.25,width:2.60,depth:4.52,expansion:4}},
 {id:'garden-birdbath',section:'Jardin',name:'Bain d’oiseaux',description:'Touche la vasque en céramique pour que ton compagnon observe l’eau.',price:30,garden:{x:1.75,z:3.35,width:.76,depth:.76}},
 {id:'garden-lavender',section:'Jardin',name:'Pot de lavande',description:'Touche le pot en terre cuite pour que ton compagnon renifle la lavande.',price:22,garden:{x:-3.28,z:-.83,width:.74,depth:.74}},
 {id:'litter-tray',section:'Propreté',name:'Bac à litière',description:'Les chats et les lapins utilisent le bac à la maison. Il est installé dans la salle de bain dès qu’elle est construite.',price:25,cleaning:true},
 {id:'waste-picker',section:'Propreté',name:'Pince ramasse-crottes',description:'Ramasse jusqu’à deux déjections de la même zone d’un seul geste.',price:30,cleaning:true},
 {id:'stable-kit',section:'Propreté',name:'Kit d’entretien de l’écurie',description:'Nettoie toute la litière de l’écurie en ramassant une déjection à l’intérieur.',price:45,cleaning:true},
 {id:'collar',section:'Accessoires',name:'Collier terracotta',description:'Un collier à boucle dorée pour chat ou chien.',price:15,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'bandana',section:'Accessoires',name:'Bandana sauge',description:'Un bandana noué pour chat ou chien.',price:20,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'medallion',section:'Accessoires',name:'Médaillon étoile',description:'Une médaille étoilée sur une fine sangle pour chat ou chien.',price:25,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'bow-tie',section:'Accessoires',name:'Nœud papillon minuit',description:'Un nœud bleu nuit avec une attache dorée pour chat ou chien.',price:22,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'pearl-collar',section:'Accessoires',name:'Collier de perles',description:'Des perles ivoire sur un ruban lilas pour chat ou chien.',price:26,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'moon-collar',section:'Accessoires',name:'Collier croissant de lune',description:'Un pendentif doré sur une sangle indigo pour chat ou chien.',price:27,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'rose-bow',section:'Accessoires',name:'Nœud papillon rose poudré',description:'Un nœud rose à cœur nacré pour chat ou chien.',price:24,accessory:{slot:'neck',species:['cat','dog']}},
 {id:'rabbit-carrot-ribbon',section:'Accessoires',name:'Ruban Carotte',description:'Un ruban vert sauge avec une petite carotte en émail, pour le lapin.',price:22,accessory:{slot:'neck',species:['rabbit']}},
 {id:'rabbit-flower-clip',section:'Accessoires',name:'Barrette Fleur de trèfle',description:'Une fleur mauve à cœur doré qui suit les mouvements de l’oreille du lapin.',price:26,accessory:{slot:'head',species:['rabbit']}},
 {id:'harness',section:'Accessoires',name:'Harnais bleu',description:'Un harnais rembourré pour le chien.',price:35,accessory:{slot:'body',species:['dog']}},
 {id:'halter',section:'Accessoires',name:'Licol vert forêt',description:'Un licol à boucles dorées pour le Shetland.',price:30,accessory:{slot:'head',species:['pony']}},
 {id:'pony-rosette',section:'Accessoires',name:'Rosette florale',description:'Une rosette rose et crème montée sur un ruban pour le Shetland.',price:32,accessory:{slot:'neck',species:['pony']}},
 {id:'ivory-halter',section:'Accessoires',name:'Licol ivoire',description:'Un licol crème à coutures noisette et boucles dorées pour le Shetland.',price:34,accessory:{slot:'head',species:['pony']}},
 {id:'saddle-pad',section:'Accessoires',name:'Tapis de selle prune',description:'Un tapis matelassé pour poney, à porter seul ou sous la selle.',price:35,accessory:{slot:'pad',species:['pony']}},
 {id:'emerald-pad',section:'Accessoires',name:'Tapis de selle émeraude',description:'Un tapis vert profond à bordure dorée pour le Shetland, avec ou sans selle.',price:38,accessory:{slot:'pad',species:['pony']}},
 {id:'saddle',section:'Accessoires',name:'Selle noisette',description:'Une selle en cuir avec étriers pour le Shetland.',price:55,accessory:{slot:'saddle',species:['pony']}}
];
export const AURORA_PENDANT={
 id:'aurora-pendant',name:'Pendentif Aurore',description:'Un cristal opalin monté sur un ruban turquoise.',
 accessory:{slot:'neck',species:Object.keys(SPECIES)}
};
/** @returns {CatalogItem | undefined} */
export const itemById=id=>id===AURORA_PENDANT.id?AURORA_PENDANT:ITEMS.find(i=>i.id===id);
export const toyFor=(equipped,species)=>ITEMS.find(item=>item.toy&&item.toy.species===species&&equipped.includes(item.id));
export const accessoryFits=(item,species)=>Boolean(item?.accessory?.species.includes(species));
export function normalizeAccessories(species,gear){
 return Object.fromEntries([...ITEMS,AURORA_PENDANT].filter(item=>accessoryFits(item,species)&&gear?.[item.accessory.slot]===item.id)
  .map(item=>[item.accessory.slot,item.id]));
}
export const ballFor=(equipped=[])=>ITEMS.find(item=>item.ball&&equipped.includes(item.id))?.ball??{body:'#d98752',stripe:'#f6d49a'};
export const capacity=house=>2+Math.min(house.expansion,2);
export function decayMultiplier(key,upgrades=[]){return (key==='food'||key==='water')&&upgrades.includes('bowls') ? .8 : key==='play'&&upgrades.includes('toys') ? .75 : 1;}
export const recoveryPerMinute=upgrades=>upgrades?.includes('bed')?1.5:1;
