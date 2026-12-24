import {MODELS} from './model-metadata.js?v=12';
import {inflate} from '../../vendor/pako-inflate.js';
const labels={cat:'chat',dog:'chien'};
function checkGlb(buffer){
 if(buffer.byteLength<20)throw new Error('fichier incomplet');
 const header=new DataView(buffer);
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==buffer.byteLength)throw new Error('fichier GLB incomplet ou invalide');
 return buffer;
}

// The compressed assets are part of the HTML. Both species can be adopted
// without asking any HTTP server for their model, even on a first adoption.
export function decodeModelData(species,encoded){
 const meta=MODELS[species];if(!meta)throw new Error('Espèce inconnue.');
 const raw=atob(encoded.replace(/\s/g,'')),compressed=new Uint8Array(raw.length);
 if(raw.length!==meta.packedLength)throw new Error('Données '+labels[species]+' incomplètes dans index.html.');
 for(let i=0;i<raw.length;i++)compressed[i]=raw.charCodeAt(i);
 const bytes=inflate(compressed);
 if(bytes.length!==meta.length)throw new Error('Taille du modèle intégré incorrecte.');
 for(const [start,size,stride] of meta.regions){
  const block=bytes.slice(start,start+size),rows=size/stride;
  for(let col=0;col<stride;col++){
   let prev=0,base=col*rows;
   for(let row=0;row<rows;row++){prev=(prev+block[base+row])&255;bytes[start+row*stride+col]=prev;}
  }
 }
 return checkGlb(bytes.buffer);
}
const tasks=new Map();
export function prepareEmbeddedModel(species){
 if(!MODELS[species])return Promise.reject(new Error('Espèce inconnue.'));
 if(!tasks.has(species)){
  const task=new Promise((resolve,reject)=>setTimeout(()=>{
   try{
    const node=document.getElementById(species+'ModelData');
    if(!node){
     reject(new Error('Les données intégrées du '+labels[species]+' sont absentes. Remplace index.html par celui de la version actuelle.'));
     return;
    }
    const buffer=decodeModelData(species,node.textContent);
    node.remove();
    resolve(buffer);
   }catch(error){reject(error);}
  },0));
  tasks.set(species,task);
  task.catch(()=>{if(tasks.get(species)===task)tasks.delete(species);});
 }
 return tasks.get(species);
}
export function prepareEmbeddedAnimals(){return Promise.allSettled(['cat','dog'].map(prepareEmbeddedModel));}
export async function downloadModel(species,progress){
 progress?.('Préparation du '+labels[species]+' intégré au jeu…');
 const buffer=await prepareEmbeddedModel(species);
 // The GLBs contain their textures. The URL is only a parser base, never fetched.
 const url=new URL('../../assets/models/'+species+'.glb',import.meta.url);
 return [buffer.slice(0),url];
}
