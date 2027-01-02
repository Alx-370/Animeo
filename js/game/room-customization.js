import {ITEMS} from './catalog.js?rev=jouets';

const toyNames=Object.fromEntries(
 ITEMS.filter(item=>'toy' in item && item.toy).map(({id,name})=>[id,name])
);

/** @type {Record<string, {name:string, objects:Record<string,string>}>} */
export const ROOM_FINISHES = {
 salon:{name:'Salon',objects:{
  floor:'Parquet',walls:'Murs',window:'Encadrement de fenêtre',curtains:'Rideaux',rail:'Tringle',
  sofa:'Canapé',pillows:'Coussins du canapé',throw:'Plaid',pictures:'Cadres',table:'Table d’appoint',
  tableBooks:'Livres sur la table',plants:'Pots du salon',rug:'Tapis',floorCushion:'Coussin de sol',
  lamp:'Applique',chest:'Coffre à jouets',ball:'Balle',toys:'Jouets',carton:'Carton',
  cartonPlant:'Pot sur le carton',washMat:'Tapis de toilette',washTowels:'Serviettes de toilette',
  brush:'Brosse',foodBowl:'Gamelle de nourriture',waterBowl:'Gamelle d’eau','litter-tray':'Bac à litière',
  bed1:'Couchage 1',bed2:'Couchage 2',bed3:'Couchage 3',bed4:'Couchage 4',
  readingRug:'Tapis du coin détente',bookcase:'Bibliothèque',readingBooks:'Livres de la bibliothèque',
  readingPlant:'Pot du coin détente',playRug:'Tapis de la salle de jeux',playStorage:'Meuble à jouets',
  playToys:'Jouets de la salle de jeux',
  ...toyNames
 }},
 cuisine:{name:'Cuisine',objects:{
  kitchenFloor:'Sol de la cuisine',kitchenWall:'Mur de la cuisine',cabinets:'Meuble de cuisine',counter:'Plan de travail',
  kitchenHandles:'Poignées',kitchenShelf:'Étagère',jars:'Bocaux',prepBowl:'Bol de préparation',
  cuttingBoard:'Planche à découper',kitchenPlant:'Pot de la cuisine',mealBowl:'Bol du plat',
  foodBowl:'Gamelle de nourriture',waterBowl:'Gamelle d’eau'
 }},
 bathroom:{name:'Salle de bain',objects:{
  bathFloor:'Sol de la salle de bain',bathWalls:'Murs de la salle de bain',showerWall:'Paroi de douche',
  showerTray:'Receveur',showerMetal:'Robinetterie',soapShelf:'Porte-savon',brush:'Brosse','litter-tray':'Bac à litière',
  towelShelf:'Étagère des serviettes',towels:'Serviettes',towelBox:'Boîte de rangement'
 }}
};

export const FINISH_TEXTURES = {mat:'Mat',wood:'Bois',fabric:'Tissu',stone:'Pierre',tile:'Carrelage'};
const finishIds = new Set(Object.values(ROOM_FINISHES).flatMap(room=>Object.keys(room.objects)));
/** @type {Record<string, Record<string,string>>} */
const PARTS={
 'toy-cat-mouse':{body:'Corps',head:'Tête',ears:'Oreilles',eyes:'Yeux',nose:'Museau',tail:'Queue'},
 'toy-cat-yarn':{body:'Pelote',wrap:'Brins enroulés',tail:'Fil déroulé'},
 'toy-dog-bone':{body:'Corps',ends:'Extrémités',ridges:'Reliefs'},
 'toy-dog-ring':{body:'Anneau',light:'Brin clair',warm:'Brin orange',dark:'Brin foncé'},
 'toy-pony-handle':{body:'Ballon',bands:'Bandes',handle:'Poignée'},
 'toy-pony-cube':{body:'Cube',top:'Dessus',marks:'Pastilles'},
 'toy-rabbit-wicker-ball':{body:'Brins en osier',weave:'Tressage clair'},
 'toy-rabbit-chew':{body:'Branches de saule',wrap:'Liens tressés'},
 'litter-tray':{body:'Bac',rim:'Rebord',sand:'Litière',mat:'Tapis de sortie'},
 curtains:{left:'Pan gauche',right:'Pan droit'},
 playStorage:{body:'Structure',left:'Façade gauche',middle:'Façade centrale',right:'Façade droite'},
 playToys:{large:'Grande balle',small:'Petite balle',block:'Bloc'},
 toys:{mouse:'Souris',bone:'Os',ball:'Balle'},
 window:{frame:'Cadre',bars:'Montants',sill:'Appui'},
 pictures:{frame:'Cadres',background:'Fonds',mountains:'Montagnes',sun:'Soleils'},
 tableBooks:{lower:'Livre du bas',upper:'Livre du haut'},
 readingBooks:{lower:'Rangée du bas',upper:'Rangée du haut',basket:'Panier'},
 bookcase:{body:'Structure',shelves:'Tablettes'},
 readingRug:{body:'Tapis',stripes:'Rayures'},
 carton:{body:'Carton',lid:'Dessus',tape:'Ruban adhésif'},
 lamp:{shade:'Abat-jour',mount:'Support'},
 washTowels:{bottom:'Serviette du bas',lower:'Deuxième serviette',upper:'Troisième serviette',top:'Serviette du haut'},
 sofa:{seat:'Assise',back:'Dossier',arms:'Accoudoirs',base:'Base',legs:'Pieds'},
 pillows:{left:'Coussin gauche',right:'Coussin droit'},
 table:{top:'Plateau',legs:'Pieds'},
 rug:{center:'Centre',edge:'Bordure'},playRug:{center:'Centre',edge:'Bordure'},
 chest:{body:'Coffre',lid:'Couvercle',handle:'Poignée'},
 ball:{body:'Balle',stripe:'Bandes'},
 cabinets:{body:'Caisson',doors:'Portes'},
 kitchenShelf:{board:'Tablette',brackets:'Supports'},
 kitchenFloor:{tile:'Carreaux',grout:'Joints'},
 jars:{left:'Bocal gauche',middle:'Bocal central',right:'Bocal droit',lids:'Couvercles'},
 towels:{bottom:'Serviette du bas',middle:'Serviette du milieu',top:'Serviette du haut'},
 towelBox:{body:'Boîte',lid:'Couvercle'},
 brush:{handle:'Manche',bristles:'Poils'},
 bathWalls:{back:'Mur du fond',side:'Mur de droite',trim:'Plinthes'},
 kitchenWall:{back:'Mur',trim:'Plinthe'},
 walls:{back:'Mur du fond',trim:'Plinthes'},
 bathFloor:{tile:'Carreaux',grout:'Joints'},
 showerWall:{tile:'Carreaux',grout:'Joints'},
 showerTray:{tray:'Receveur',drain:'Bonde'},
 showerMetal:{mount:'Fixations',pipe:'Tuyau',head:'Pommeau'},
 soapShelf:{shelf:'Porte-savon',soap:'Savon'},
 towelShelf:{board:'Tablette',brackets:'Supports'}
};
const BED_PARTS={base:'Structure',cushion:'Couchage',detail:'Garniture'};
for(let slot=1;slot<=4;slot++)PARTS['bed'+slot]=BED_PARTS;
for(const id of ['foodBowl','waterBowl','prepBowl','mealBowl'])PARTS[id]={body:'Bol',rim:'Rebord'};
for(const id of ['plants','readingPlant','cartonPlant'])PARTS[id]={pot:'Pot',leaves:'Feuillage',soil:'Terre'};
PARTS.kitchenPlant={pot:'Pot',leaves:'Feuillage',rim:'Rebord'};
/** @returns {[string,string][]} */
export function finishPartOptions(id){
 return Object.entries(PARTS[id]??{});
}

export function normalizeRoomFinish(finish){
 const result={};
 if(typeof finish?.color==='string'&&/^#[0-9a-f]{6}$/i.test(finish.color))result.color=finish.color.toLowerCase();
 if(typeof finish?.texture==='string'&&Object.hasOwn(FINISH_TEXTURES,finish.texture))result.texture=finish.texture;
 return result;
}

export function normalizeRoomFinishes(finishes){
 const result={};
 for(const id of finishIds){
  const finish=normalizeRoomFinish(finishes?.[id]);
  if(finish.color||finish.texture)result[id]=finish;
  for(const [part] of finishPartOptions(id)){
   const key=id+':'+part;
   if(Object.hasOwn(finishes??{},key)&&finishes[key]&&typeof finishes[key]==='object'){
    result[key]=normalizeRoomFinish(finishes[key]);
   }
  }
 }
 return result;
}

/** @returns {[string,string][]} */
export function roomFinishObjects(room,house){
 const {expansion,equipped,kitchen,bathroom,pets}=house;
 const requirements={
  salon:{
   toys:equipped.includes('toys'),cartonPlant:expansion>=2,'litter-tray':!bathroom&&equipped.includes('litter-tray'),
   washMat:!bathroom,washTowels:!bathroom,brush:!bathroom,foodBowl:!kitchen,waterBowl:!kitchen,
   bed1:pets.length>=1,bed2:pets.length>=2,bed3:pets.length>=3,bed4:pets.length>=4,
   readingRug:expansion>=1,bookcase:expansion>=1,readingBooks:expansion>=1,readingPlant:expansion>=1,
   playRug:expansion>=2,playStorage:expansion>=2,playToys:expansion>=2
  },
  bathroom:{
   'litter-tray':equipped.includes('litter-tray'),
   towelShelf:equipped.includes('bath-towels'),towels:equipped.includes('bath-towels'),towelBox:equipped.includes('bath-towels')
  }
 };
 return Object.entries(ROOM_FINISHES[room].objects).filter(([id])=>
   requirements[room]?.[id]!==false&&(!Object.hasOwn(toyNames,id)||equipped.includes(id))
 );
}
