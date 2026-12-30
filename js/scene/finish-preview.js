import * as T from '../../vendor/three.module.js';

export function pickFinish(camera,meshes,x,y){
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1),camera.near,camera.far);
 ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);
 for(const {object,face} of ray.intersectObjects(meshes,false)){
  const material=Array.isArray(object.material)?object.material[face?.materialIndex??0]:object.material;
  if(material?.visible===false||material?.transparent&&material.opacity<.6)continue;
  const {finishTarget:id,finishPart:part}=object.userData;
  return id?{id,part}:null;
 }
 return null;
}

export function drawFinishPreview(renderer,canvas,room,id,selections){
 const parts=room.finishes.parts.get(id);
 if(!parts?.length||renderer.getContext().isContextLost())return null;
 const {width,height}=canvas;
 const scene=new T.Scene();
 scene.background=new T.Color('#c7bcaa');
 const group=new T.Group();
 const materials=[];
 for(const {mesh} of parts)mesh.updateWorldMatrix(true,false);
 for(const part of parts){
  const model=part.mesh.clone(false);
  model.matrixAutoUpdate=false;
  model.matrix.copy(part.mesh.matrixWorld);
  model.visible=true;
  model.material=part.mesh.material.clone();
  room.finishes.styleMaterial(model.material,part,room.finishes.styleFor(id,part,selections));
  materials.push(model.material);
  group.add(model);
 }
 scene.add(group);
 const bounds=new T.Box3().setFromObject(group);
 const center=bounds.getCenter(new T.Vector3());
 const size=bounds.getSize(new T.Vector3());
 const distance=Math.max(size.length(),.1);
 const aspect=width/height;
 const camera=new T.OrthographicCamera(-aspect,aspect,1,-1,.01,distance*6);
 const flat=size.y<Math.max(size.x,size.z)*.18;
 const wide=size.x>size.z*2;
 camera.position.copy(center).add(new T.Vector3(wide?.24:.65,flat?1.8:.72,1.15).normalize().multiplyScalar(distance*2));
 camera.lookAt(center);
 camera.updateMatrixWorld();
 const viewBounds=new T.Box3();
 for(const x of [bounds.min.x,bounds.max.x]){
  for(const y of [bounds.min.y,bounds.max.y]){
   for(const z of [bounds.min.z,bounds.max.z]){
    viewBounds.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse));
   }
  }
 }
 const projected=viewBounds.getSize(new T.Vector3());
 camera.zoom=1.64/Math.max(projected.x/aspect,projected.y);
 camera.updateProjectionMatrix();
 scene.add(new T.HemisphereLight('#fff8eb','#9f917f',2.45));
 const light=new T.DirectionalLight('#fff3db',2.0);
 light.position.copy(center).add(new T.Vector3(-3,6,5));
 scene.add(light);

 try{
  drawFrame(renderer,canvas,scene,camera);
  const meshes=parts.map(({mesh})=>mesh);
  return (x,y)=>pickFinish(camera,meshes,x,y);
 }finally{
  for(const model of group.children)if(model instanceof T.InstancedMesh)model.dispose();
  for(const material of materials)material.dispose();
 }
}

export function drawRoomPreview(world,canvas,{roomId,angle,pitch,zoom,focusId,panX,panZ,values,saved,affected}){
 const {renderer,scene,room}=world;
 const center=room.floor.position.x,halfWidth=room.width/2;
 const start=center-halfWidth+(room.kitchenStation?3.2:0);
 const end=center+halfWidth-(room.washStation?3.2:0);
 const view={
  salon:[(start+end)/2,end-start],
  cuisine:[room.kitchenStation?.position.x,3.8],
  bathroom:[room.washPoint.x,3.8]
 }[roomId];
 const [x,width]=view;
 const aspect=canvas.width/canvas.height;
 const parts=room.finishes.parts.get(focusId)??[];
 const focus=new T.Vector3(x,.85,-.35);
 if(zoom>1&&parts.length){
  const bounds=new T.Box3();
  for(const {mesh} of parts){
   mesh.updateWorldMatrix(true,false);
   bounds.expandByObject(mesh);
  }
  const target=bounds.getCenter(new T.Vector3());
  if(roomId!=='salon')target.x=x;
  target.y=Math.max(.65,target.y);
  focus.lerp(target,Math.min(1,(zoom-1)/1.2));
 }
 const radius=Math.max(width*.58,4.1)/zoom;
 focus.x=T.MathUtils.clamp(focus.x+panX,x-width/2,x+width/2);
 focus.z=T.MathUtils.clamp(focus.z+panZ,-2.8,2.6);
 const camera=new T.OrthographicCamera(-radius,radius,radius/aspect,-radius/aspect,.05,60);
 const horizontal=15*Math.cos(pitch);
 camera.position.set(Math.min(center+halfWidth-.25,focus.x+Math.sin(angle)*horizontal),focus.y+15*Math.sin(pitch),focus.z+Math.cos(angle)*horizontal);
 camera.lookAt(focus);
 try{
  for(const id of affected)room.finishes.apply(id,values);
  drawFrame(renderer,canvas,scene,camera);
  return (x,y)=>{
   const meshes=[];
   scene.traverseVisible(object=>{if(object.isMesh)meshes.push(object);});
   return pickFinish(camera,meshes,x,y);
  };
 }finally{
  for(const id of affected)room.finishes.apply(id,saved);
 }
}

function drawFrame(renderer,canvas,scene,camera){
 const {width,height}=canvas;
 const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,samples:2});
 const previousTarget=renderer.getRenderTarget();
 try{
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  const pixels=new Uint8Array(width*height*4);
  renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
  const context=canvas.getContext('2d');
  const image=context.createImageData(width,height);
  const stride=width*4;
  for(let row=0;row<height;row++){
   image.data.set(pixels.subarray(row*stride,(row+1)*stride),(height-row-1)*stride);
  }
  context.putImageData(image,0,0);
 }finally{
  renderer.setRenderTarget(previousTarget);
  target.dispose();
 }
}
