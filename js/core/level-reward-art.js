import {ACCESSORY_LEVEL,BED_LEVEL,LEGEND_LEVEL} from '../game/levels.js';

export function levelRewardImage(level,species){
 let artwork;
 if(level===ACCESSORY_LEVEL){
  artwork=['pendentif-aurore','Pendentif Aurore avec ruban turquoise, anneau doré et cristal opalin.'];
 }else if(level===BED_LEVEL){
  artwork=species==='pony'
   ?['couchage-aurore-poney','Couchage turquoise du poney, garni de paille et orné de losanges dorés.']
   :species==='rabbit'
   ?['couchage-aurore-lapin','Couchage bas du lapin, avec un coussin vert menthe et un petit tapis doré.']
   :['couchage-aurore','Panier turquoise avec matelas vert menthe, coussin doré et trois losanges dorés.'];
 }else if(level===LEGEND_LEVEL){
  artwork=['trophee-compagnon-legendaire','Coupe dorée à deux anses, ornée d’une empreinte de patte sur un socle vert foncé.'];
 }else return null;
 return rewardImage(...artwork,level===ACCESSORY_LEVEL?480:640,480);
}

function rewardImage(file,description,width,height){
 const image=document.createElement('img');
 image.className='level-reward-image';
 image.src='./assets/shop/'+file+'.png';
 image.alt=description;
 image.width=width;
 image.height=height;
 image.loading='lazy';
 image.decoding='async';
 return image;
}
