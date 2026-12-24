import * as T from '../../vendor/three.module.js';
import {GLTFLoader} from '../../vendor/addons/loaders/GLTFLoader.js';
import {clone} from '../../vendor/addons/utils/SkeletonUtils.js';
import {createCareClips} from './animations.js?v=12';
import {coatFor} from '../game/catalog.js?v=12';
import {growth,ADULT_MODEL_LENGTH} from '../game/profile.js?v=12';
import {downloadModel} from './model-download.js?v=12';
import {prepareFeeding} from './feeding.js?v=12';
import {prepareBallGrip} from './ball.js?v=12';
const CLIPS={idle:['Idle'],walk:['Walk'],run:['Run','Trot','Walk'],eat:['Care_Eat','Idle'],happy:['Care_Happy','Idle'],paw:['Care_Paw','Idle'],shake:['Care_Shake','Idle'],lie:['Care_Lie'],sleep:['Care_Sleep','Sit'],rise:['Care_Rise'],hold:['Care_Hold','Idle']};
const names=(clips,n)=>clips.find(c=>c.name.toLowerCase()===n.toLowerCase())||clips.find(c=>c.name.split('|').at(-1).toLowerCase()===n.toLowerCase());
export function recolorFur(model,species,coat){
 const selected=coatFor(species,coat);
 if(['black','golden'].includes(selected.id))return;
 const base=new T.Color(selected.color),median=species==='cat'?.0125:.36;
 model.traverse(o=>{
  if(!o.isMesh||o.material?.name!=='Fur')return;
  const colors=o.geometry.getAttribute('color'),positions=o.geometry.getAttribute('position');if(!colors)return;
  // Only fur vertex colours change. The original fur/normal textures and eyes, paws, nose remain intact.
  o.geometry=o.geometry.clone();const attr=new T.Float32BufferAttribute(new Float32Array(colors.count*colors.itemSize),colors.itemSize);
  for(let i=0;i<colors.count;i++){
   const r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i),lum=.2126*r+.7152*g+.0722*b;
   // Preserve the model's pink inner ears and facial detail on the cat.
   if(species==='cat'&&r>g*1.65&&r>.027){attr.setXYZ(i,r,g,b);}
   else{
    let shade=selected.id==='white'?T.MathUtils.clamp(1.05+(lum/median-1)*.26,.83,1.15):T.MathUtils.clamp(.89+(lum/median-1)*.52,.38,1.12);
    if(selected.id==='ginger'){const t=Math.sin(positions.getZ(i)*39+Math.sin(positions.getY(i)*30)*.7);shade*=.87+.13*Math.tanh(t*2.7);}
    attr.setXYZ(i,Math.min(1,base.r*shade),Math.min(1,base.g*shade),Math.min(1,base.b*shade));
   }
   if(colors.itemSize===4)attr.setW(i,colors.getW(i));
  }
  o.geometry.setAttribute('color',attr);
 });
}
function deadline(promise,ms,message,onLate){
 return new Promise((resolve,reject)=>{
  let done=false;const timer=setTimeout(()=>{done=true;reject(new Error(message));},ms);
  promise.then(value=>{if(done){onLate?.(value);return;}done=true;clearTimeout(timer);resolve(value);},error=>{if(done)return;done=true;clearTimeout(timer);reject(error);});
 });
}
function disposeTemplate(gltf){gltf?.scene?.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose?.();}});}
async function fetchTemplate(species,progress){
 const [buffer,url]=await downloadModel(species,progress);
 progress?.('Préparation du modèle 3D…');
 // Use the ordinary HTML image decoder for embedded GLB textures. On some mobile WebViews,
 // ImageBitmap decode can stall after a context has been recreated. Fall back to the default decoder.
 const loader=new GLTFLoader().register(parser=>{parser.textureLoader=new T.TextureLoader(parser.options.manager);parser.textureLoader.setCrossOrigin(parser.options.crossOrigin);return {name:'CompagnonsImageDecoder'};});
 try{return await deadline(loader.parseAsync(buffer,new URL('.',url).href),15000,'Décodage des textures trop long.',disposeTemplate);}
 catch(e){return deadline(new GLTFLoader().parseAsync(buffer,new URL('.',url).href),15000,'Impossible de préparer le modèle 3D. Réessaie.',disposeTemplate);}
}
export function getTemplate(species,templates,progress){
 if(!templates.has(species)){const task=fetchTemplate(species,progress);templates.set(species,task);task.catch(()=>{if(templates.get(species)===task)templates.delete(species);});}
 return templates.get(species);
}
export async function makeRig(pet,templates,progress){
 const species=pet.species;
 const gltf=await getTemplate(species,templates,progress),model=clone(gltf.scene);model.updateMatrixWorld(true);
 let head=null,tail=null;model.traverse(o=>{const n=o.name.toLowerCase();if(n==='head')head=o;if(n==='tail'||n==='tail1')tail=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 if(head&&tail){const d=head.getWorldPosition(new T.Vector3()).sub(tail.getWorldPosition(new T.Vector3()));if(Math.hypot(d.x,d.z)>.001)model.rotation.y-=Math.atan2(d.x,d.z);}
 model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 const root=new T.Group(),normalizer=new T.Group();normalizer.add(model);root.add(normalizer);model.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
 recolorFur(model,species,pet.coat);
 const baseScale=ADULT_MODEL_LENGTH[species]/Math.max(size.x,size.z,.01),headBase=head?.scale.clone(),jaw=model.getObjectByName('Jaw'),mixer=new T.AnimationMixer(model),clips=[...gltf.animations,...createCareClips(model,species)],map={};
 for(const [state,options] of Object.entries(CLIPS)){const selected=options.map(n=>names(clips,n)).find(Boolean)||clips[0];if(selected)map[state]=mixer.clipAction(selected);}
 const rig={petId:pet.id,species,model,root,normalizer,baseScale,headBone:head,headBase,jaw,mixer,clips,map,anim:null,growth:growth(pet),resting:pet.resting,destination:null,idleFor:2+Math.random()*5};
 applyGrowth(rig,rig.growth,1);prepareFeeding(rig);prepareBallGrip(rig);prepareGrounding(rig);return rig;
}
export function applyGrowth(rig,g,amount){rig.growth=g;rig.normalizer.scale.setScalar(T.MathUtils.lerp(rig.normalizer.scale.x,rig.baseScale*g.factor,amount));if(rig.headBone&&rig.headBase)rig.headBone.scale.lerp(rig.headBase.clone().multiplyScalar(g.headFactor),amount);}
export function rigPlay(rig,state){const next=rig.map?.[state];if(!next||next===rig.anim)return;const once=state==='lie'||state==='rise';next.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity);next.clampWhenFinished=once;next.setEffectiveTimeScale(state==='walk'?.95:1).setEffectiveWeight(1).play();if(rig.anim)rig.anim.crossFadeTo(next,.22,false);rig.anim=next;}

// Sample the skinned paw pads, not the static bounding box. Their actual positions
// change with the animation, age and pose of each individual animal.
const pawPoint=new T.Vector3();
function prepareGrounding(rig){
 rig.pawSamples=[];rig.floorOffset=0;
 rig.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||mesh.material?.name!=='Pad')return;
  const pos=mesh.geometry.getAttribute('position'),indices=new Set();
  for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/96)))indices.add(i);
  // Retain the lowest rest-pose vertex of each of the four paw pad regions.
  const lowest=new Map();
  for(let i=0;i<pos.count;i++){const key=(pos.getX(i)>0?'R':'L')+(pos.getZ(i)>0?'F':'B');if(!lowest.has(key)||pos.getY(i)<pos.getY(lowest.get(key)))lowest.set(key,i);}
  for(const i of lowest.values())indices.add(i);
  rig.pawSamples.push({mesh,indices:[...indices]});
 });
}
export function clearGrounding(rig){rig.floorOffset=0;rig.normalizer.position.y=0;}
export function groundRig(rig,room,dt){
 if(!rig.pawSamples?.length)return;
 rig.root.updateMatrixWorld(true);
 let required=0;
 for(const {mesh,indices} of rig.pawSamples)for(const i of indices){
  mesh.getVertexPosition(i,pawPoint);pawPoint.applyMatrix4(mesh.matrixWorld);
  const x=pawPoint.x,z=pawPoint.z;
  let surface=-.005;
  if(!room.outdoor&&(x/2.15)**2+((z-.42)/1.65)**2<=1)surface=.017;
  const pad=room.cushionSurface;
  if(pad&&Math.abs(x-pad.x)<pad.hx&&Math.abs(z-pad.z)<pad.hz)surface=Math.max(surface,pad.y);
  if(room.washMat&&Math.abs(x-2.34)<.86&&Math.abs(z-1.72)<.625)surface=.044;
  for(const mat of room.extensionSurfaces||[]){const dx=(x-mat.x)/mat.hx,dz=(z-mat.z)/mat.hz;if(mat.shape==='rect'?Math.abs(dx)<1&&Math.abs(dz)<1:dx*dx+dz*dz<=1)surface=Math.max(surface,mat.y);}
  required=Math.max(required,surface+.004-pawPoint.y+rig.floorOffset);
 }
 const target=Math.min(.35,required);
 rig.floorOffset=target>rig.floorOffset?target:T.MathUtils.lerp(rig.floorOffset,target,Math.min(1,dt*11));
 rig.normalizer.position.y=rig.floorOffset;
}
