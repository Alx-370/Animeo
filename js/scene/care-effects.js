import * as T from '../../vendor/three.module.js';
const STREAMS=10,DROPS_PER_STREAM=7;
const UP=new T.Vector3(0,1,0);
function heartTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d');c.fillStyle='#f58a94';c.beginPath();c.moveTo(32,53);c.bezierCurveTo(25,43,3,28,8,15);c.bezierCurveTo(13,3,26,8,32,18);c.bezierCurveTo(38,8,51,3,56,15);c.bezierCurveTo(61,28,39,43,32,53);c.fill();const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;
}
function sleepTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const c=canvas.getContext('2d');c.font='800 66px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=7;c.strokeStyle='#405a7d';c.strokeText('Z',48,51);c.fillStyle='#ddedff';c.fillText('Z',48,51);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;
}
export class CareEffects {
 constructor(scene,room){this.scene=scene;this.room=room;this.items=[];this.heart=heartTexture();this.letter=sleepTexture();this.foamGeometry=new T.SphereGeometry(.055,8,6);this.foamMaterial=new T.MeshStandardMaterial({color:0xf7fbf9,transparent:true,opacity:.88,roughness:.36});this.dropGeometry=new T.SphereGeometry(.025,7,5);this.dropMaterial=new T.MeshStandardMaterial({color:0x9bd6ee,transparent:true,opacity:.8,roughness:.17});this.foam=[];}
 sprite(point,texture,{size=.17,life=1.6,velocity=new T.Vector3(0,.3,0),kind='heart',id=null}={}){
  if(this.items.length>=58)return;
  const mesh=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,opacity:.94,depthWrite:false,toneMapped:false}));
  mesh.position.copy(point);mesh.scale.setScalar(size);mesh.renderOrder=5;this.scene.add(mesh);this.items.push({mesh,age:0,life,velocity,own:true,kind,id,size});
 }
 emitHeart(point){this.sprite(point,this.heart,{velocity:new T.Vector3((Math.random()-.5)*.11,.31,0)});}
 burstHearts(point){
  for(let i=0;i<17;i++){const a=i*2.399,r=.08+Math.random()*.16,p=point.clone().add(new T.Vector3(Math.cos(a)*r,.03+Math.random()*.18,Math.sin(a)*r));this.sprite(p,this.heart,{size:.105+Math.random()*.09,life:1.55+Math.random()*.65,velocity:new T.Vector3(Math.cos(a)*(.10+Math.random()*.19),.29+Math.random()*.27,Math.sin(a)*(.10+Math.random()*.19)),kind:'celebrate'});}
 }
 emitSleep(point,id){this.sprite(point,this.letter,{size:.19,life:2.55,velocity:new T.Vector3(.05,.20,0),kind:'sleep',id});}
 clearSleep(id){for(let i=this.items.length-1;i>=0;i--){const a=this.items[i];if(a.kind==='sleep'&&a.id===id){a.mesh.removeFromParent();a.mesh.material.dispose();this.items.splice(i,1);}}}
 scrub(point,root,scale=1){
  if(this.foam.length<48){for(let i=0;i<3;i++){const mesh=new T.Mesh(this.foamGeometry,this.foamMaterial);const offset=root.worldToLocal(point.clone()).add(new T.Vector3((Math.random()-.5)*.13,(Math.random()-.5)*.08,(Math.random()-.5)*.14));mesh.position.copy(offset);mesh.scale.setScalar((.75+Math.random()*.85)*scale);root.add(mesh);this.foam.push(mesh);}}
 }
 rinse(point,progress){
  const keep=Math.floor(this.foam.length*(1-progress));for(let i=0;i<this.foam.length;i++)this.foam[i].visible=i<keep;
  if(this.room.showerOutlet){this.showerSpray(point,progress);return;}
  if(this.items.length>24)return;for(let i=0;i<2;i++){const mesh=new T.Mesh(this.dropGeometry,this.dropMaterial);mesh.position.copy(point).add(new T.Vector3((Math.random()-.5)*.36,.2,(Math.random()-.5)*.4));this.scene.add(mesh);this.items.push({mesh,age:0,life:.65,velocity:new T.Vector3((Math.random()-.5)*.35,-.65,(Math.random()-.5)*.35),own:false});}
 }
 showerSpray(point,progress){
  if(!this.spray){
   this.spray=new T.InstancedMesh(
    new T.CylinderGeometry(.004,.006,1,6),
    new T.MeshBasicMaterial({color:'#d8f3fa',transparent:true,opacity:.72,depthWrite:false,toneMapped:false}),
    STREAMS*DROPS_PER_STREAM
   );
   this.spray.name='showerSpray';this.spray.frustumCulled=false;this.spray.visible=false;
   const instanceMatrix=this.spray.instanceMatrix;
   instanceMatrix.setUsage(
    /** @type {Parameters<typeof instanceMatrix.setUsage>[0]} */
    (T.DynamicDrawUsage)
   );
   this.scene.add(this.spray);
  }
  const outlet=this.room.showerOutlet.getWorldPosition(new T.Vector3());
  const previous=this.spray.visible?this.sprayProgress:progress;
  const start=new T.Vector3(),end=new T.Vector3(),direction=new T.Vector3();
  const drop=new T.Object3D();
  for(let stream=0;stream<STREAMS;stream++){
   const angle=stream*2.399,radius=stream===0?0:.038+.018*(stream%5);
   const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
   start.set(outlet.x+x,outlet.y,outlet.z+z);
   end.set(point.x+x*1.55,point.y-.015,point.z+z*1.55);
   direction.subVectors(end,start);
   const length=direction.length();
   drop.quaternion.setFromUnitVectors(UP,direction.normalize());
   for(let index=0;index<DROPS_PER_STREAM;index++){
    const rhythm=5.1+(stream%4)*.36;
    const stagger=(stream*.079+index/DROPS_PER_STREAM+Math.sin(index*2.399+angle)*.054)%1;
    const travel=progress*rhythm+stagger;
    if((stream+index)%3===0&&Math.floor(travel)>Math.floor(previous*rhythm+stagger)){
     this.splash(end);
    }
    const phase=travel%1;
    const fraction=phase*(.48+.52*phase);
    const lengthVariation=.77+((stream*3+index*5)%9)*.055;
    const halfLength=Math.min((.018+phase*.024)*lengthVariation,length*fraction,length*(1-fraction));
    drop.position.lerpVectors(start,end,fraction);
    drop.scale.set(lengthVariation,halfLength*2,lengthVariation);
    drop.updateMatrix();
    this.spray.setMatrixAt(stream*DROPS_PER_STREAM+index,drop.matrix);
   }
  }
  this.spray.instanceMatrix.needsUpdate=true;
  this.spray.visible=true;
  this.sprayProgress=progress;
 }
 splash(point){
  if(this.items.length>=30)return;
  const angle=Math.random()*Math.PI*2;
  const speed=.19+Math.random()*.32,size=.19+Math.random()*.17;
  const mesh=new T.Mesh(this.dropGeometry,this.dropMaterial);
  mesh.position.copy(point);mesh.position.y+=.025;
  mesh.scale.setScalar(size);
  const velocity=new T.Vector3(Math.cos(angle)*speed,.25+Math.random()*.30,Math.sin(angle)*speed);
  this.scene.add(mesh);this.items.push({mesh,age:0,life:.17+Math.random()*.12,velocity,own:false,kind:'splash',size});
 }
 brushAt(point,root,t,scale=1){this.room.brush.scale.setScalar(scale);this.room.brush.position.copy(point);this.room.brush.position.y+=.10*scale;this.room.brush.rotation.set(.24*Math.sin(t*7),root.rotation.y,Math.sin(t*9)*.18);}
 clearWash(){for(const mesh of this.foam)mesh.removeFromParent();this.foam=[];if(this.spray)this.spray.visible=false;this.room.brush.position.copy(this.room.brushHome);this.room.brush.rotation.set(0,0,0);this.room.brush.scale.setScalar(1);}
 update(dt){
  for(let i=this.items.length-1;i>=0;i--){
   const a=this.items[i];a.age+=dt;a.mesh.position.addScaledVector(a.velocity,dt);
   if(a.own){
    const t=a.age/a.life;
    a.mesh.material.opacity=.94*Math.min(1,.22+t*6,Math.max(0,(1-t)*2.6));
    a.mesh.scale.setScalar(a.size*(1+.35*t));
   }else if(a.kind==='splash'){
    a.velocity.y-=2.8*dt;
    a.mesh.scale.setScalar(a.size*Math.max(0,1-a.age/a.life));
   }
   if(a.age>=a.life){a.mesh.removeFromParent();if(a.own)a.mesh.material.dispose();this.items.splice(i,1);}
  }
 }
 dispose(){this.clearWash();for(const a of this.items){a.mesh.removeFromParent();if(a.own)a.mesh.material.dispose();}this.items=[];this.heart.dispose();this.letter.dispose();this.foamGeometry.dispose();this.foamMaterial.dispose();this.dropGeometry.dispose();this.dropMaterial.dispose();
  if(this.spray){this.spray.removeFromParent();this.spray.dispose();this.spray.geometry.dispose();this.spray.material.dispose();this.spray=null;}
 }
}
