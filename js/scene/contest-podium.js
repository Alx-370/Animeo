import * as T from '../../vendor/three.module.js';
import {clearGrounding,rigPlay,updateRigAnimation} from './rig.js?v=13.17';
import {ADULT_MODEL_LENGTH} from '../game/profile.js?v=13.17';
import {attachContestRibbon} from './accessories.js?rev=chapeau-volume';
import {createRibbonModel,ribbonMetal,ribbonBandColors} from './contest-ribbon.js';

const STEPS=[{x:0,height:.93},{x:-1.76,height:.66},{x:1.76,height:.49}];
const CEREMONY_DURATION=5;
const PLATFORM_DEPTH=1.92;

export function createContestPodium(scene,finalists,beauty=false){
 const length=Math.max(...finalists.map(({rig})=>ADULT_MODEL_LENGTH[rig.species]*rig.growth.factor));
 const scale=length/1.45;
 const centerZ=-1.05;
 const stage=new T.Group();stage.name='contestPodium';stage.position.z=centerZ;stage.scale.setScalar(scale);scene.add(stage);
 const wood=new T.MeshStandardMaterial({color:'#846044',roughness:.65});
 const panel=new T.MeshStandardMaterial({color:'#37605a',roughness:.75});
 const box=(width,height,depth,material,x,y,z)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(width,height,depth),material);
  mesh.position.set(x,y,z);mesh.receiveShadow=true;mesh.castShadow=true;stage.add(mesh);
  return mesh;
 };
 let elapsed=0;
 const removeRibbons=[];
 for(const [index,{rig}] of finalists.entries()){
  const {x,height}=STEPS[index];
  const {metal}=ribbonMetal(index+1);
  const block=box(1.67,height,PLATFORM_DEPTH,wood,x,height/2,0);
  block.name='podium-step-'+(index+1);
  const face=PLATFORM_DEPTH/2;
  box(1.54,height-.11,.048,panel,x,height/2,face+.012);
  box(1.73,.062,PLATFORM_DEPTH+.06,new T.MeshStandardMaterial({color:metal,roughness:.64}),x,height+.031,0);
  const decoration=createRibbonModel(index+1,beauty);decoration.name='podium-ribbon-'+(index+1);
  decoration.position.set(x,height*.50+.058,face+.048);
  decoration.scale.setScalar(1.16);stage.add(decoration);
  scene.add(rig.root);
  rig.root.position.set(x*scale,(height+.062)*scale+.015,centerZ-.04*scale);
  rig.root.rotation.y=index===1?.15:index===2?-.15:0;
  clearGrounding(rig);rigPlay(rig,'happy');
 }
 try{
  for(const [index,{rig}] of finalists.entries()){
   const {metal,edge}=ribbonBandColors(index+1,beauty);
   const ribbon=createRibbonModel(index+1,beauty);
   ribbon.name='contest-ribbon-'+(index+1);
   removeRibbons.push(attachContestRibbon(rig,ribbon,metal,edge));
  }
 }catch(error){
  for(const remove of removeRibbons)remove();
  throw error;
 }
 return {
  scale,centerZ,
  removeRibbons(){for(const remove of removeRibbons.splice(0))remove();},
  advance(dt){
   elapsed+=dt;
   for(const {rig} of finalists)updateRigAnimation(rig,dt);
   return elapsed>=CEREMONY_DURATION;
  }
 };
}
