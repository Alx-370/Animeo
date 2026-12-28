import * as T from '../../vendor/three.module.js';

// Match the real model's muzzle geometry rather than attaching the ball to the
// jaw pivot (which sits inside the skull). Store the nose tip in head-local space
// so it tracks walk/run, turns, head motion, and growth without a per-frame scan.
export function prepareBallGrip(rig){
 const head=rig.headBone;if(!head)return;
 rig.root.updateMatrixWorld(true);
 let front=-Infinity,low=Infinity,totalX=0,count=0;
 rig.model.traverse(mesh=>{
  if(!mesh.isMesh||mesh.material?.name!=='Nose')return;
  const pos=mesh.geometry.getAttribute('position'),p=new T.Vector3();
  for(let i=0;i<pos.count;i++){
   mesh.getVertexPosition(i,p);head.worldToLocal(p.applyMatrix4(mesh.matrixWorld));
   front=Math.max(front,p.z);low=Math.min(low,p.y);totalX+=p.x;count++;
  }
 });
 const tip=new T.Object3D();tip.name='BallGrip';
 if(count)tip.position.set(totalX/count,low,front);
 else tip.position.copy(rig.feed.muzzle.position);
 head.add(tip);rig.ballGrip=tip;
}
export function ballScale(rig){
 return T.MathUtils.clamp((rig.species==='pony'?1:rig.species==='dog'?.96:.63)*(rig.growth?.factor??1),.36,1);
}
export function ballRadius(rig){return .131*ballScale(rig);} // includes the decorative stripes
export function gripPosition(rig,radius=ballRadius(rig)){
 const tip=rig.ballGrip||rig.feed.muzzle;
 const origin=tip.getWorldPosition(new T.Vector3()),center=origin.clone(),axis=new T.Vector3(0,0,1).applyQuaternion(rig.headBone.getWorldQuaternion(new T.Quaternion()));
 // Place the *back* of the sphere in front of the real nose plane, just
 // below the nose. The ball cannot be centred inside the head.
 center.addScaledVector(axis,radius+.004);
 const down=new T.Vector3(0,-1,0).applyQuaternion(rig.headBone.getWorldQuaternion(new T.Quaternion()));
 center.addScaledVector(down,radius*.35);
 center.y=Math.max(radius,center.y);
 // Lifting a floor-level sphere can push it back through a downward-facing
 // nose. Move horizontally forward as needed to preserve clearance.
 const deficit=radius+.004-center.clone().sub(origin).dot(axis),horizontal=axis.x*axis.x+axis.z*axis.z;
 if(deficit>0&&horizontal>.0001)center.addScaledVector(new T.Vector3(axis.x,0,axis.z),deficit/horizontal);
 return center;
}
export function approachDistance(rig){
 const tip=(rig.ballGrip||rig.feed.muzzle).getWorldPosition(new T.Vector3());
 const local=rig.root.worldToLocal(tip);
 // The standing head and paws remain behind the toy while the animal approaches.
 return Math.max(Math.hypot(local.x,local.z)+ballRadius(rig)+.045,(rig.species==='pony'?.94:rig.species==='dog'?.82:.48)*(rig.growth?.factor??1)+ballRadius(rig));
}
