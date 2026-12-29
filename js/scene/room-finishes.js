import {CanvasTexture,MeshStandardMaterial,SRGBColorSpace} from '../../vendor/three.module.js';

export function finishParts(parent,id,start=0,end=parent.children.length){
 for(const part of parent.children.slice(start,end))part.userData.finishTarget=id;
}

export function tagFinish(mesh,id,part,base=true){
 Object.assign(mesh.userData,{finishTarget:id,finishPart:part,finishBase:base});
 return mesh;
}

function finishTexture(style){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#f0f0f0';
 ctx.fillRect(0,0,256,256);
 if(style==='wood'){
  for(let y=0;y<256;y+=32){
   ctx.fillStyle=y%64===0?'#e1e1e1':'#f5f5f5';
   ctx.fillRect(0,y,256,32);
   ctx.fillStyle='#a7a7a7';
   ctx.fillRect(0,y,256,2);
  }
  for(let i=0;i<164;i++){
   const y=(i*109)%256;
   ctx.strokeStyle=i%2?'#74747450':'#ffffff90';
   ctx.beginPath();
   ctx.moveTo(0,y);
   ctx.bezierCurveTo(78,y+Math.sin(i)*6,160,y-Math.sin(i)*5,256,y);
   ctx.stroke();
  }
 }else if(style==='fabric'){
  for(let i=0;i<256;i+=4){
   ctx.fillStyle=i%8?'#d0d0d0':'#bcbcbc';
   ctx.fillRect(i,0,1,256);
   ctx.fillRect(0,i,256,1);
  }
 }else if(style==='stone'){
  for(let i=0;i<3400;i++){
   ctx.fillStyle=i%3?'#8f8f8f55':'#ffffff';
   ctx.fillRect((i*97+Math.floor(i/256)*13)%256,(i*71)%251,1+i%3,1+i%2);
  }
 }else if(style==='tile'){
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
   ctx.fillStyle='#acacac';
   ctx.fillRect(col*32,row*32,32,32);
   ctx.fillStyle=(row+col)%2?'#f7f7f7':'#dadada';
   ctx.fillRect(col*32+2,row*32+2,29,29);
  }
 }
 const texture=new CanvasTexture(canvas);
 texture.colorSpace=SRGBColorSpace;
 texture.name=style;
 texture.anisotropy=4;
 return texture;
}

export function createRoomFinishes(group,finishes){
 const textures=new Map();
 const originalColors=new Map();
 const parts=new Map();
 group.traverse(mesh=>{
  const {finishTarget:id,finishPart,finishBase=true}=mesh.userData;
  if(!id||!(mesh.material instanceof MeshStandardMaterial))return;
  const {material}=mesh;
  if(finishBase&&!originalColors.has(id))originalColors.set(id,'#'+material.color.getHexString());
  const key=finishPart?id+':'+finishPart:id;
  if(!originalColors.has(key))originalColors.set(key,'#'+material.color.getHexString());
  if(!parts.has(id))parts.set(id,[]);
  parts.get(id).push({mesh,key,base:finishBase,color:material.color.clone(),map:material.map,roughness:material.roughness});
 });

 function styleMaterial(material,original,{color,texture}){
  if(texture&&texture!=='mat'&&!textures.has(texture))textures.set(texture,finishTexture(texture));
  material.color.copy(original.color);
  if(color)material.color.set(color);
  const map=texture?textures.get(texture)??null:original.map;
  if(material.map!==map)material.needsUpdate=true;
  material.map=map;
  material.roughness=texture?(texture==='tile'?.38:.86):original.roughness;
 }
 function styleFor(id,part,selections){
  return selections[part.key]??(part.base?selections[id]:undefined)??{};
 }
 function apply(id,selections){
  for(const part of parts.get(id)??[])styleMaterial(part.mesh.material,part,styleFor(id,part,selections));
 }
 for(const id of parts.keys())apply(id,finishes);

 function dispose(){
  const active=new Set(),detached=new Set(textures.values());
  for(const list of parts.values())for(const {mesh,map} of list){
   active.add(mesh.material.map);
   if(map)detached.add(map);
  }
  for(const texture of detached)if(!active.has(texture))texture.dispose();
 }
 return {originalColors,parts,styleMaterial,styleFor,apply,dispose};
}
