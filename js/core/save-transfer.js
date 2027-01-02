import {normalizeHouse} from '../game/household.js?rev=catalogue-type';
import {itemById} from '../game/catalog.js?rev=boutique-jouets';

const FORMAT='animeo-save';
const VERSION=1;
export const MAX_BACKUP_SIZE=5_000_000;

function wheelPrize(value){
 if(typeof value?.item==='string'&&itemById(value.item))return {item:value.item};
 if(Number.isSafeInteger(value?.points)&&value.points>=0&&value.points<=1e9){
  return value.duplicate===true?{points:value.points,duplicate:true}:{points:value.points};
 }
 return null;
}

function backupWheel(spin){
 if(!Number.isSafeInteger(spin?.day)||spin.day<0||spin.day>=4_000_000||
    !Number.isInteger(spin.index)||spin.index<0||spin.index>=6)return null;
 const prizes=Array.isArray(spin.prizes)&&spin.prizes.length===6?spin.prizes.map(wheelPrize):null;
 return {day:spin.day,index:spin.index,reward:wheelPrize(spin.reward),...(prizes?.every(Boolean)?{prizes}:{})};
}

export function createBackup(house,spin,now=Date.now()){
 return JSON.stringify({format:FORMAT,version:VERSION,exportedAt:now,house,dailyWheel:backupWheel(spin)},null,2);
}

export function parseBackup(text){
 let input;
 try{input=JSON.parse(text);}catch{throw new Error('Ce fichier ne contient pas une sauvegarde Animéo lisible.');}
 const packaged=input?.format===FORMAT;
 if(packaged&&input.version!==VERSION)throw new Error('Cette version de sauvegarde nécessite une mise à jour d’Animéo.');
 const house=normalizeHouse(packaged?input.house:input);
 if(!house)throw new Error('Ce fichier ne contient pas une partie Animéo valide.');
 const exportedAt=packaged&&Number.isSafeInteger(input.exportedAt)&&input.exportedAt>0&&input.exportedAt<=8.64e15
  ?input.exportedAt:null;
 return {house,exportedAt,spin:packaged?backupWheel(input.dailyWheel):null};
}
