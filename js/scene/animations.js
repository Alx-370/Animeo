import * as T from '../../vendor/three.module.js';

// The animal rigs share several named bones and face local +Z.
export function createCareClips(model,species){
 const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
 function rotation(name,angles,times,axis=X){
  const bone=model.getObjectByName(name);if(!bone)return null;
  const values=[];for(const angle of angles){const q=bone.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,angle));values.push(q.x,q.y,q.z,q.w);}
  return new T.QuaternionKeyframeTrack(name+'.quaternion',times,values);
 }
 function translation(name,offsets,times){const bone=model.getObjectByName(name);if(!bone)return null;return new T.VectorKeyframeTrack(name+'.position',times,offsets.flatMap(y=>[bone.position.x,bone.position.y+y,bone.position.z]));}
 function clip(name,duration,tracks){return new T.AnimationClip(name,duration,tracks.filter(Boolean));}
 const t=[0,.35,.75,1.1,1.5,1.9,2.2];
 const eat=clip('Care_Eat',2.2,[rotation('Neck1',[.96,1.06,1,1.07,1,1.06,.96],t),rotation('Neck2',[.62,.72,.63,.70,.63,.72,.62],t),rotation('Head',[-.27,-.23,-.27,-.22,-.27,-.22,-.27],t),rotation('Jaw',[.13,.36,.13,.34,.13,.35,.13],t)]);
 const sniff=clip('Garden_Sniff',2.2,[rotation('Neck1',[.10,.36,.55,.49,.56,.40,.10],t),rotation('Neck2',[.06,.19,.32,.28,.33,.23,.06],t),rotation('Head',[-.03,-.05,-.10,-.04,-.11,-.06,-.03],t)]);
 const happy=clip('Care_Happy',2.2,[rotation('Tail1',[-.38,.35,-.4,.32,-.35,.35,-.38],t,Y),rotation('Tail2',[-.24,.22,-.24,.22,-.24,.22,-.24],t,Y),rotation('Head',[.02,.16,-.08,.12,-.08,.14,.02],t,Z),rotation('Neck2',[-.10,-.18,-.07,-.12,-.08,-.16,-.10],t)]);
 const paw=clip('Care_Paw',1.25,[
  rotation('Neck1',[.15,.42,.55,.42,.15],[0,.3,.55,.8,1.25]),
  rotation('Front_Upper_L',[0,-.18,-.72,-.30,0],[0,.3,.55,.8,1.25]),
  rotation('Front_Lower_L',[0,.36,-.16,.22,0],[0,.3,.55,.8,1.25]),
  rotation('Front_Pastern_L',[0,-.08,.35,.04,0],[0,.3,.55,.8,1.25]),
  rotation('Tail1',[-.18,.25,-.2,.25,-.18],[0,.3,.55,.8,1.25],Y)]);
 const shake=clip('Care_Shake',1.2,[rotation('Head',[0,.24,-.24,.24,-.2,0],[0,.2,.4,.6,.8,1.2],Y),rotation('Neck2',[0,.12,-.12,.12,-.1,0],[0,.2,.4,.6,.8,1.2],Y),rotation('Tail1',[0,.35,-.35,.35,-.35,0],[0,.2,.4,.6,.8,1.2],Y),rotation('Chest',[0,.08,-.08,.08,-.08,0],[0,.2,.4,.6,.8,1.2],Z)]);
 if(species==='pony'){
  const rest=[['Neck1',.13],['Neck2',.14],['Neck3',.09],['Head',-.13]];
  const upright=(times,weights)=>rest.map(([name,angle])=>rotation(name,weights.map(weight=>weight*angle),times));
  const lie=clip('Care_Lie',1.45,upright([0,.42,1.45],[0,.35,1]));
  const sleep=clip('Care_Sleep',3.6,upright([0,.9,1.8,2.7,3.6],[1,.98,1,1.02,1]));
  const rise=clip('Care_Rise',1.1,upright([0,.4,1.1],[1,.6,0]));
  return [happy,shake,lie,sleep,rise,sniff];
 }
 const held=clip('Care_Hold',1,[rotation('Jaw',[.22,.22],[0,1]),rotation('Neck1',[-.12,-.12],[0,1]),rotation('Neck2',[-.08,-.08],[0,1])]);
 // Fold the legs into a sphinx-style rest pose. Values are specific to these rigs.
 const dog=species==='dog',drop=dog?.285:.126;
 const pose={Neck1:.18,Neck2:.19,Head:.10,Spine:.015,Chest:.025};
 for(const side of ['L','R']){
  Object.assign(pose,{['Front_Upper_'+side]:.56,['Front_Lower_'+side]:-1.88,['Front_Pastern_'+side]:.05,['Front_Paw_'+side]:1.27,
  ['Hind_Upper_'+side]:dog?-.75:-.70,['Hind_Lower_'+side]:dog?1.37:1.28,['Hind_Pastern_'+side]:dog?-1.47:-1.38,['Hind_Paw_'+side]:dog?.85:.8});
 }
 const poseTracks=(times,weights,breath=false)=>{
  /** @type {Array<T.QuaternionKeyframeTrack | T.VectorKeyframeTrack | null>} */
  const tracks=Object.entries(pose).map(([name,value])=>rotation(name,weights.map(w=>value*w),times));
  tracks.push(translation('Hips',weights.map((w,i)=>-drop*w+(breath?Math.sin(i*Math.PI/2)*(dog?.0028:.0014):0)),times));
  tracks.push(rotation('Tail1',weights.map(w=>.22*w),times,Y));
  return tracks;
 };
 const lie=clip('Care_Lie',1.45,poseTracks([0,.35,.85,1.45],[0,.18,.82,1]));
 const sleep=clip('Care_Sleep',3.6,poseTracks([0,.9,1.8,2.7,3.6],[1,1,1,1,1],true));
 const rise=clip('Care_Rise',1.1,poseTracks([0,.23,.7,1.1],[1,.85,.25,0]));
 const clips=[eat,happy,paw,shake,held,lie,sleep,rise,sniff];
 if(!dog){
  const times=[0,.34,1.10,1.48],weights=[0,1,1,0];
  const squat={
   Spine:.08,Chest:-.06,Tail1:-.7,Tail2:-.24,
   Hind_Upper_L:-.30,Hind_Upper_R:-.30,Hind_Lower_L:.58,Hind_Lower_R:.58,
   Hind_Pastern_L:-.39,Hind_Pastern_R:-.39
  };
  clips.push(clip('Care_Litter',1.48,[
   ...Object.entries(squat).map(([name,value])=>rotation(name,weights.map(weight=>value*weight),times)),
   translation('Hips',[0,-.055,-.055,0],times)
  ]));
 }
 return clips;
}
