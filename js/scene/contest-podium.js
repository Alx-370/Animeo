import * as T from '../../vendor/three.module.js';
import {clearGrounding,rigPlay} from './rig.js?v=13.17';
import {ADULT_MODEL_LENGTH} from '../game/profile.js?v=13.17';
import {attachContestRibbon} from './accessories.js?v=13.17';

const STEPS=[
 {x:0,height:.93,metal:'#e3ae50',edge:'#93632e'},
 {x:-1.76,height:.66,metal:'#bbced9',edge:'#567587'},
 {x:1.76,height:.49,metal:'#d68b66',edge:'#96523b'}
];
const CEREMONY_DURATION=5;
const PLATFORM_DEPTH=1.92;

function makeRibbon(metal,edge){
 const group=new T.Group();
 const main=new T.MeshStandardMaterial({color:metal,roughness:.48,metalness:.18});
 const border=new T.MeshStandardMaterial({color:edge,roughness:.54});
 const satin=new T.Shape();
 satin.moveTo(-.048,.025);satin.lineTo(.048,.025);satin.lineTo(.048,-.184);
 satin.lineTo(0,-.153);satin.lineTo(-.048,-.184);satin.closePath();
 const tailGeometry=new T.ShapeGeometry(satin);
 for(const side of [-1,1]){
  const tail=new T.Mesh(tailGeometry,border);
  tail.position.set(side*.037,-.055,0);tail.rotation.z=side*.29;group.add(tail);
 }
 const folds=new T.Shape();
 for(let i=0;i<48;i++){
  const angle=i*Math.PI/24,r=i%2?.129:.15;
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
  if(i===0)folds.moveTo(x,y);else folds.lineTo(x,y);
 }
 folds.closePath();
 const rosette=new T.Mesh(new T.ShapeGeometry(folds),main);rosette.position.z=.006;group.add(rosette);
 const rim=new T.Mesh(new T.RingGeometry(.094,.108,32),border);rim.position.z=.009;group.add(rim);
 const center=new T.Mesh(new T.CircleGeometry(.092,32),main);center.position.z=.01;group.add(center);
 return group;
}

function makePlaque(rank,name){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#f7e8ce';ctx.fillRect(0,0,256,112);
 ctx.strokeStyle='#c1a473';ctx.lineWidth=4;ctx.strokeRect(4,4,248,104);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#483625';
 ctx.font='bold 34px Georgia, serif';ctx.fillText(rank===1?'1re':rank+'e',128,36,234);
 ctx.font='bold 28px sans-serif';ctx.fillText(name,128,80,228);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 return new T.Mesh(new T.PlaneGeometry(.86,.376),new T.MeshBasicMaterial({map:texture}));
}

export function createContestPodium(scene,finalists){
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
 for(const [index,{entry,rig}] of finalists.entries()){
  const {x,height,metal}=STEPS[index];
  const block=box(1.67,height,PLATFORM_DEPTH,wood,x,height/2,0);
  block.name='podium-step-'+(index+1);
  const face=PLATFORM_DEPTH/2;
  box(1.54,height-.11,.048,panel,x,height/2,face+.012);
  box(1.73,.062,PLATFORM_DEPTH+.06,new T.MeshStandardMaterial({color:metal,roughness:.64}),x,height+.031,0);
  const plaque=makePlaque(index+1,entry.name);
  plaque.position.set(x,height*.50,face+.04);stage.add(plaque);
  scene.add(rig.root);
  rig.root.position.set(x*scale,(height+.062)*scale+.015,centerZ-.04*scale);
  rig.root.rotation.y=index===1?.15:index===2?-.15:0;
  clearGrounding(rig);rigPlay(rig,'happy');
 }
 try{
  for(const [index,{rig}] of finalists.entries()){
   const {metal,edge}=STEPS[index];
   const ribbon=makeRibbon(metal,edge);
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
   for(const {rig} of finalists)rig.mixer.update(dt);
   return elapsed>=CEREMONY_DURATION;
  }
 };
}
