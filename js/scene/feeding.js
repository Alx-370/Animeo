import * as T from '../../vendor/three.module.js';

// The source rigs point forward along local +Z, with the head's origin at the skull.
const AXIS=new T.Vector3(1,0,0),temp=new T.Vector3(),q=new T.Quaternion(),offset=new T.Quaternion();
export function prepareFeeding(rig){
 if(rig.species==='pony'){
  const muzzle=new T.Object3D();muzzle.name='MouthContact';muzzle.position.set(0,-.055,.16);
  rig.headBone?.add(muzzle);rig.feed={bones:[],muzzle};return rig;
 }
 if(rig.species==='rabbit'){
  const head=rig.headBone,hips=rig.model.getObjectByName('Hips'),neck=rig.model.getObjectByName('Neck2');
  const muzzle=new T.Object3D();muzzle.name='MouthContact';muzzle.position.set(0,-.071,.190);head.add(muzzle);
  const bones=[
   {name:'Spine',angle:.29,bone:hips},
   {name:'Neck1',angle:.98,bone:neck},
   {name:'Head',angle:-.27,bone:head}
  ].map(entry=>({...entry,base:entry.bone.quaternion.clone()}));
  rig.feed={bones,hips,hipBase:hips.position.clone(),drop:.039,muzzle};
  return rig;
 }
 const isDog=rig.species==='dog',angles={Spine:.015,Chest:.025,Neck1:1.04,Neck2:.67,Head:-.11,Jaw:.12};
 for(const side of ['L','R'])Object.assign(angles,{
  ['Front_Upper_'+side]:.56,['Front_Lower_'+side]:-1.88,['Front_Pastern_'+side]:.05,['Front_Paw_'+side]:1.27,
  ['Hind_Upper_'+side]:isDog?-.75:-.70,['Hind_Lower_'+side]:isDog?1.37:1.28,['Hind_Pastern_'+side]:isDog?-1.47:-1.38,['Hind_Paw_'+side]:isDog?.85:.8
 });
 const bones=Object.entries(angles).map(([name,angle])=>({name,angle,bone:rig.model.getObjectByName(name)})).filter(a=>a.bone).map(a=>({...a,base:a.bone.quaternion.clone()}));
 const hips=rig.model.getObjectByName('Hips'),muzzle=new T.Object3D();muzzle.name='MouthContact';
 // Derived from the original nose and mouth bounds, below the nose and at the tip of the muzzle.
 muzzle.position.set(0,isDog?-.058:-.021,isDog?.188:.086);
 rig.headBone?.add(muzzle);
 rig.feed={bones,hips,hipBase:hips?.position.clone(),drop:isDog?.285:.126,muzzle};
 return rig;
}
export function mouthPosition(rig){return rig.feed.muzzle.getWorldPosition(new T.Vector3());}
function targetAngle(bone,weight,phase,kind,pitch){
 const fast=kind==='water';
 switch(bone.name){
  case 'Neck1':return bone.angle*pitch+Math.sin(phase*(fast?10:4))*(fast?.013:.027);
  case 'Neck2':return bone.angle*pitch+Math.sin(phase*(fast?10:4)+.5)*(fast?.015:.023);
  case 'Head':return bone.angle+Math.sin(phase*(fast?10:4)+.4)*(fast?.018:.032);
  case 'Jaw':return fast?.045+.07*(1+Math.sin(phase*14)):.11+.13*(1+Math.sin(phase*7));
  default:return bone.angle*weight;
 }
}
export function applyFeedingPose(rig,weight,phase,kind,blend=1,pitch=1){
 const f=rig.feed;if(!f)return;
 for(const entry of f.bones){
  q.copy(entry.base).multiply(offset.setFromAxisAngle(AXIS,targetAngle(entry,weight,phase,kind,pitch)));
  entry.bone.quaternion.slerp(q,blend);
 }
 if(f.hips){temp.copy(f.hipBase);temp.y-=f.drop*weight;f.hips.position.lerp(temp,blend);}
 rig.root.updateMatrixWorld(true);
}

// Calculate the exact crouch and horizontal approach using the current animal size.
// The mouth reaches the interior of the bowl; the body is kept outside the rim clearance.
export function feedingTarget(rig,kind,bowlHeight=.115,radius=.25,inner=.19){
 if(rig.species==='pony')return {forward:Math.max(radius+.04,.81*rig.growth.factor)};
 const ground=rig.normalizer.position.y;rig.normalizer.position.y=0;
 const f=rig.feed,original=f.bones.map(b=>b.bone.quaternion.clone()),hip=f.hips?.position.clone();
 const paws=['Front_Paw_L','Front_Paw_R'].map(n=>rig.model.getObjectByName(n)).filter(Boolean);
 let best;
 try{
  // Different ages need different combinations of crouching and neck tilt.
  // Search a few plausible poses, preferring the mouth inside the bowl and paws outside.
  for(const pitch of [.58,.65,.72,.79,.86,.93,1.0,1.07,1.14]){
   applyFeedingPose(rig,0,0,kind,1,pitch);
   const local=rig.root.worldToLocal(mouthPosition(rig));
   const drop=f.drop*rig.normalizer.scale.y;
   const weight=T.MathUtils.clamp((local.y-(bowlHeight-.015))/Math.max(.001,drop),0,.92);
   applyFeedingPose(rig,weight,0,kind,1,pitch);
   const contact=rig.root.worldToLocal(mouthPosition(rig)),pawPoints=paws.map(b=>rig.root.worldToLocal(b.getWorldPosition(new T.Vector3())));
   const minPaw=Math.max(radius+.025,...pawPoints.map(p=>p.z+Math.sqrt(Math.max(0,(radius+.024)**2-p.x*p.x))));
   const forward=Math.max(minPaw,contact.z+.018);
   const outside=Math.max(0,forward-contact.z-inner+.018);
   const error=Math.abs(contact.y+.015-bowlHeight);
   const score=outside*40+error*40+Math.abs(weight-.48)*.06+Math.abs(pitch-.82)*.025;
   const candidate={weight,pitch,forward,contactY:contact.y,contactZ:contact.z,pawZ:Math.max(...pawPoints.map(p=>p.z)),score};
   if(!best||candidate.score<best.score)best=candidate;
  }
  return best;
 }finally{
  rig.normalizer.position.y=ground;f.bones.forEach((b,i)=>b.bone.quaternion.copy(original[i]));if(f.hips&&hip)f.hips.position.copy(hip);rig.root.updateMatrixWorld(true);
 }
}

// Restore the mixer-produced pose before its next update. Procedural meal poses
// must never leak into a later walk, idle or another animal's animation.
export function snapshotFeedingPose(rig){
 const f=rig.feed;
 if(!f.snapshot)f.snapshot={rotations:f.bones.map(b=>b.bone.quaternion.clone()),hip:f.hips?.position.clone()};
}
export function restoreFeedingPose(rig){
 const f=rig?.feed,s=f?.snapshot;if(!s)return;
 f.bones.forEach((b,i)=>b.bone.quaternion.copy(s.rotations[i]));if(f.hips&&s.hip)f.hips.position.copy(s.hip);f.snapshot=null;
}
