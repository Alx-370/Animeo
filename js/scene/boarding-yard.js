import * as T from '../../vendor/three.module.js';

import {addTreeCrown,createRabbitBed} from './room.js?v=13.17';
import {ITEMS} from '../game/catalog.js?rev=jouets';
import {createSpeciesToy} from './species-toys.js?rev=finitions-jouets';

export function fitBoardingShadows(sun,bounds){
 const camera=/** @type {T.OrthographicCamera & {position: T.Vector3, matrixWorldInverse: T.Matrix4}} */ (sun.shadow.camera);
 const center=new T.Vector3((bounds.minX+bounds.maxX)/2,2.4,(bounds.minZ+bounds.maxZ)/2);
 const distance=Math.hypot(bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ,5);
 const direction=sun.position.clone().sub(sun.target.position).normalize();
 sun.position.copy(center).addScaledVector(direction,distance);
 sun.target.position.copy(center);sun.target.updateMatrixWorld();
 camera.position.copy(sun.position);camera.lookAt(center);camera.updateMatrixWorld();
 const box=new T.Box3();
 for(const x of [bounds.minX,bounds.maxX])for(const z of [bounds.minZ,bounds.maxZ])for(const y of [-.2,5])
  box.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse));
 Object.assign(camera,{left:box.min.x-.2,right:box.max.x+.2,bottom:box.min.y-.2,top:box.max.y+.2,near:-box.max.z-.2,far:-box.min.z+.2});
 camera.updateProjectionMatrix();
}

export function buildBoardingYard(scene,pets){
 const count=pets.length;
 const pairs=Math.max(1,Math.ceil(count/2)),cols=Math.ceil(Math.sqrt(pairs)),rows=Math.ceil(pairs/cols);
 // Allow room for the four visiting household slots as well as every resident.
 const groupRadius=Math.max(1.35,.92/Math.sin(Math.PI/(count+4)));
 const width=Math.max(cols*7+10.2,groupRadius*3+9),depth=rows*5.4+11.8+Math.max(0,4*groupRadius-3);
 const feedingPad={offset:2.75,width:.92,depth:2,dz:.03};
 const courtLayout=Array.from({length:pairs},(_,index)=>{
  const column=index%cols;
  const x=(column%2===0?1:-1)*(4.60+Math.floor(column/2)*7);
  const z=(Math.floor(index/cols)-(rows-1)/2)*5.4+1.25;
  const sides=[1,-1].slice(0,Math.min(2,count-index*2));
  return {x,z,sides};
 });

 const materials=new Map(),geometries=new Map();
 function put(shape,key,build,color,x,y,z){
  if(!geometries.has(key))geometries.set(key,build());
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.8}));
  const mesh=new T.Mesh(geometries.get(key),materials.get(color));
  mesh.name=shape;mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);return mesh;
 }
 function box(w,h,d,color,x,y,z){
  const mesh=put('bois','box',()=>new T.BoxGeometry(1,1,1),color,x,y,z);mesh.scale.set(w,h,d);return mesh;
 }
 function oval(w,h,d,color,x,y,z){
  const mesh=put('volume','oval',()=>new T.SphereGeometry(1,12,8),color,x,y,z);mesh.scale.set(w,h,d);return mesh;
 }
 function cylinder(top,bottom,height,color,x,y,z){
  return put('poterie',[top,bottom,height].join(','),()=>new T.CylinderGeometry(top,bottom,height,20),color,x,y,z);
 }
 function flowers(x,z,tint){
  const colors=['#efd896','#eaa3a8','#a6aedc'];
  const cluster=new T.Group();
  cluster.name='massif fleuri';
  scene.add(cluster);
  cluster.add(oval(.51,.21,.33,'#6b8c50',x,.16,z));
  for(let i=0;i<7;i++){
   const a=i*2.4;
   cluster.add(oval(.088,.063,.078,i%3===0?'#fff0ce':colors[tint],x+Math.cos(a)*.37,.32+(i%3)*.035,z+Math.sin(a)*.22));
  }
 }
 const rear=-depth/2+2.35;
 const cream='#eed7af',trim='#fff0ce',green='#758c72',roofGreen='#668271',darkGreen='#4b6854';
 const fence='#d8b484',post='#bc9363';
 function slab(name,points,color,y){
  const shape=new T.Shape(points.map(p=>new T.Vector2(p.x,-p.z)));
  const mesh=put(name,name,()=>new T.ShapeGeometry(shape),color,0,y,0);
  mesh.rotation.x=-Math.PI/2;mesh.castShadow=false;return mesh;
 }
 function outline(angle,margin=0){
  const s=Math.sin(angle),c=Math.cos(angle);
  return new T.Vector3((width/2+margin)*Math.sign(s)*Math.abs(s)**.64,0,
   (depth/2-.48+margin)*Math.sign(c)*Math.abs(c)**.64);
 }
 function landscape(name,margin,y,color){
  const points=Array.from({length:96},(_,i)=>outline(i*Math.PI/48,margin));
  return slab(name,points,color,y);
 }
 box(width+7,.18,depth+7,'#8fa76a',0,-.116,0).castShadow=false;
 landscape('promenade',2,-.019,'#d7bd93');
 landscape('bordure-herbeuse',.24,-.01,'#8fa766');
 const lawn=landscape('cour',0,.001,'#a5b875');
 // World-space UVs keep the lawn stripes and fine grass flecks the same size in every yard.
 const tileSize=128,pixels=new Uint8Array(tileSize*tileSize*4);
 let seed=127;
 for(let row=0;row<tileSize;row++)for(let col=0;col<tileSize;col++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const stripe=Math.tanh(3*Math.sin((col+row)*2*Math.PI/tileSize));
  const tone=Math.round(229+9*stripe+16*(seed/4294967296-.5));
  pixels.set([tone,tone+3,tone-8,255],4*(row*tileSize+col));
 }
 const grass=new T.DataTexture(pixels,tileSize,tileSize,T.RGBAFormat,T.UnsignedByteType,T.UVMapping,
  T.RepeatWrapping,T.RepeatWrapping,T.LinearFilter,T.LinearMipmapLinearFilter);
 grass.repeat.set(.22,.22);
 grass.generateMipmaps=true;
 grass.needsUpdate=true;lawn.material.map=grass;

 function triangle(name,w,h,d,color,x,y,z){
  const shape=new T.Shape();
  shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,h);shape.closePath();
  const options=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({depth:d,bevelEnabled:false});
  return put(name,[name,w,h,d].join(':'),()=>new T.ExtrudeGeometry(shape,options),color,x,y,z);
 }
 function gable(w,h,d,x,y,z){
  const length=Math.hypot(w/2,h),slope=Math.atan2(h,w/2);
  for(const side of [-1,1]){
   const panel=box(length+.16,.095,d,roofGreen,x+side*w/4,y+h/2,z);
   panel.rotation.z=-side*slope;
   box(length+.17,.072,.10,green,panel.position.x,panel.position.y,z+d/2).rotation.z=panel.rotation.z;
  }
 }
 function hipRoof(w,d,ridge,h,x,y,z){
  const points=[
   [-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2],
   [-ridge/2,h,0],[ridge/2,h,0]
  ];
  put('toit-à-croupes',[w,d,ridge,h].join(':'),()=>{
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
   geometry.setIndex([0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4]);
   const faces=geometry.toNonIndexed();
   faces.computeVertexNormals();
   return faces;
  },roofGreen,x,y,z);
  for(const side of [-1,1]){
   box(w,.09,.11,darkGreen,x,y,z+side*d/2);
   for(let i=1;i<20;i++){
    const u=i/20-.5;
    const seam=box(.026,.026,Math.hypot(u*(w-ridge),h,d/2),'#829985',x+u*(w+ridge)/2,y+h/2+.011,z+side*d/4);
    seam.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(u*(w-ridge),-h,side*d/2).normalize());
   }
  }
  box(ridge+.1,.085,.12,darkGreen,x,y+h,z);
 }

 function arch(w,h,color,x,y,z){
  const shape=new T.Shape(),r=w/2;
  shape.moveTo(-r,0);shape.lineTo(r,0);shape.lineTo(r,h-r);
  shape.absarc(0,h-r,r,0,Math.PI,false);shape.closePath();
  return put('arc',['arc',w,h].join(':'),()=>new T.ShapeGeometry(shape,16),color,x,y,z);
 }
 function window(w,h,x,y,z,shutters=false){
  arch(w+.15,h+.11,trim,x,y-.045,z);
  arch(w,h,'#986f48',x,y,z+.007);
  arch(w-.09,h-.055,'#b9cbb6',x,y+.035,z+.014);
  box(.035,h-.05,.035,trim,x,y+h/2,z+.031);
  box(w,.041,.035,trim,x,y+h*.54,z+.031);
  box(w+.19,.07,.17,cream,x,y-.05,z);
  if(shutters)for(const side of [-1,1]){
   const shutterX=x+side*(w/2+.17);
   box(.23,h*.82,.075,green,shutterX,y+h*.39,z);
   for(const dy of [.2,.41,.62])box(.25,.035,.086,darkGreen,shutterX,y+h*dy,z);
  }
 }
 function planter(x,y,z,r,color){
  cylinder(r,r*.75,r*.90,'#b87949',x,y+r*.45,z);
  cylinder(r*1.08,r*1.08,.055,'#d39861',x,y+r*.87,z);
  oval(r,r*.66,r*.86,'#718954',x,y+r*1.10,z);
  for(let i=0;i<5;i++){
   const a=i*2.39;
   oval(r*.23,r*.22,r*.23,color,x+r*.66*Math.cos(a),y+r*(1.48-.08*(i%3)),z+r*.64*Math.sin(a));
  }
 }
 const crowns=[];
 function orchardTree(x,z,scale,angle,leaves,bloom){
  const tree=new T.Group();
  scene.add(tree);tree.position.set(x,0,z);tree.rotation.y=angle;tree.scale.setScalar(scale);
  const crown=addTreeCrown(tree,-.14,leaves,angle,true);
  crowns.push(crown);
  for(const [cx,cy,cz] of [[-.67,.73,.36],[.48,.84,.42],[.21,1.31,.30],[-.34,1.12,-.40]]){
   for(let j=0;j<4;j++){
    const a=j*2.4+angle;
    const bud=oval(.061,.047,.058,bloom,0,0,0);
    crown.add(bud);bud.position.set(cx+.10*Math.cos(a),cy+.065*Math.sin(a),cz+.075*Math.sin(a));
   }
  }
 }

 // Cream pavilion with a central projecting gable, two dormers and a lantern cupola.
 box(7.05,.17,2.64,'#c7ab83',.36,.083,rear);
 box(6.85,2.55,2.50,cream,.36,1.275,rear);
 box(7.0,.13,.11,trim,.36,2.48,rear+1.26);
 hipRoof(7.45,3.04,4.90,1.13,.36,2.56,rear);
 box(2.44,2.64,.52,cream,.36,1.32,rear+1.34);
 triangle('fronton',2.52,1.03,.96,cream,.36,2.62,rear+.76);
 gable(2.77,1.08,1.22,.36,2.62,rear+1.23);
 for(const x of [-1.57,2.29]){
  const dormerZ=rear+.93;
  box(.70,.61,.52,cream,x,3.17,dormerZ);
  triangle('lucarne',.76,.39,.56,cream,x,3.45,dormerZ-.26);
  gable(.91,.42,.71,x,3.44,dormerZ);
  window(.37,.51,x,2.92,dormerZ+.269);
  window(.71,1.24,x,.64,rear+1.266,true);
  box(.93,.18,.28,'#b47a56',x,.63,rear+1.33);
  for(const offset of [-.29,0,.29])oval(.16,.12,.17,'#d9969b',x+offset,.77,rear+1.40);
 }
 put('lanterne','lanterne',()=>new T.CylinderGeometry(.52,.56,.67,8,1,false,Math.PI/8),trim,.36,3.88,rear);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  const pane=box(.24,.43,.042,'#718a78',.36+.495*Math.sin(a),3.89,rear+.495*Math.cos(a));
  pane.rotation.y=a;
 }
 cylinder(.018,.64,.47,roofGreen,.36,4.43,rear);
 oval(.09,.09,.09,'#cdb48b',.36,4.71,rear);
 arch(1.43,2.16,'#c3a27c',.36,.17,rear+1.607);
 arch(1.26,2.04,darkGreen,.36,.19,rear+1.616);
 for(const x of [.095,.625]){
  box(.48,1.55,.068,green,x,.99,rear+1.64);
  box(.32,.68,.032,'#b6c4a4',x,1.32,rear+1.685);
  box(.033,.68,.043,darkGreen,x,1.32,rear+1.703);
  box(.32,.037,.043,darkGreen,x,1.31,rear+1.703);
 }
 oval(.038,.038,.038,'#e3bf75',.27,.96,rear+1.70);
 oval(.038,.038,.038,'#e3bf75',.45,.96,rear+1.70);
 for(const [w,h,z] of [[2.93,.10,2.12],[2.65,.18,1.99],[2.39,.26,1.86]])
  box(w,h,.57,'#d9bfa0',.36,h/2,rear+z);
 for(const side of [-1,1]){
  const x=.36+side*.96;
  planter(.36+side*1.17,.264,rear+1.92,.23,'#f1da91');
  box(.16,.35,.105,'#544e3a',x,1.64,rear+1.646);
  box(.105,.18,.12,'#f1cf82',x,1.63,rear+1.695);
 }
 for(let i=0;i<24;i++){
  const a=i*Math.PI/23;
  const x=.36+1.20*Math.cos(a),y=1.53+1.21*Math.sin(a);
  oval(.18,.17,.13,'#6d8957',x,y,rear+1.71);
  oval(.11,.095,.095,i%3?'#fff0ce':'#eccd82',x+.046*Math.sin(i),y+.055,rear+1.81);
 }

 // A lower sleeping wing connects to the east wall beneath the eaves.
 const wingX=4.88;
 box(2.42,.20,2.38,'#b99f7b',wingX,.10,rear);
 box(2.42,1.85,2.22,cream,wingX,1.12,rear);
 hipRoof(2.79,2.57,.82,.72,wingX,2.05,rear);
 for(const dx of [-.61,.61]){
  window(.57,.98,wingX+dx,.65,rear+1.12);
  box(.76,.14,.24,'#ae7757',wingX+dx,.57,rear+1.19);
  flowers(wingX+dx,rear+1.55,dx<0?1:2);
 }

 // The annex opens onto the left side of the garden.
 const porchX=-4.14;
 box(2.45,.15,1.95,'#d4b895',porchX,.075,rear+.59);
 box(2.49,.12,2.19,roofGreen,porchX,1.92,rear+.54).rotation.x=.20;
 box(2.48,.08,.07,darkGreen,porchX,1.72,rear+1.61);
 for(const offset of [-1.10,0,1.10]){
  box(.125,1.63,.13,trim,porchX+offset,.945,rear+1.45);
 }

 // A low rounded fence encloses the garden, with its double gate on axis with the front path.
 const gateHalfWidth=1.6;
 const gateAngle=Math.asin((gateHalfWidth/(width/2))**(1/.64));
 const fenceCurve=new T.CatmullRomCurve3(Array.from({length:97},(_,i)=>outline(gateAngle+i*(Math.PI*2-2*gateAngle)/96)));
 const railPoints=fenceCurve.getSpacedPoints(Math.ceil(fenceCurve.getLength()/.49));
 for(const [i,p] of railPoints.entries()){
  const end=i===0||i===railPoints.length-1, h=end?1.15:i%4===0?.85:.68;
  box(end?.21:.105,h,.12,i%4===0?post:fence,p.x,h/2,p.z);
  oval(end?.12:.062,end?.095:.061,end?.105:.059,fence,p.x,h,p.z);
  if(i===0)continue;
  const prev=railPoints[i-1],dx=p.x-prev.x,dz=p.z-prev.z;
  for(const y of [.23,.49]){
   box(Math.hypot(dx,dz)+.035,.069,.077,fence,(p.x+prev.x)/2,y,(p.z+prev.z)/2).rotation.y=-Math.atan2(dz,dx);
  }
 }
 const gateZ=railPoints[0].z;
 // Both leaves stand open against the inside of the fence.
 for(const side of [-1,1]){
  const hinge=side*gateHalfWidth;
  for(let i=0;i<10;i++){
   const h=.68+.20*(i/9);
   box(.10,h,.088,fence,hinge,h/2,gateZ-.09-i*.14);
   oval(.05,.06,.044,fence,hinge,h,gateZ-.09-i*.14);
  }
  for(const y of [.23,.49])box(.075,.075,1.43,post,hinge,y,gateZ-.7);
  planter(side*(gateHalfWidth+.38),0,gateZ+.21,.25,'#98a9de');
 }
 const pathLength=gateZ-rear-2.4,pathRows=Math.ceil(pathLength/.48);
 const stoneShape=new T.Shape();
 stoneShape.moveTo(-.29,-.15);stoneShape.lineTo(.18,-.21);stoneShape.lineTo(.29,-.10);
 stoneShape.lineTo(.26,.12);stoneShape.lineTo(.08,.19);stoneShape.lineTo(-.26,.14);stoneShape.closePath();
 const stoneOptions=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({
  depth:.012,bevelThickness:.012,bevelSize:.02,bevelSegments:1
 });
 const stones=new T.InstancedMesh(new T.ExtrudeGeometry(stoneShape,stoneOptions),
  new T.MeshStandardMaterial({roughness:.96}),pathRows*2);
 stones.name='allée de pierre';stones.receiveShadow=true;scene.add(stones);
 const stone=new T.Object3D(),stoneTints=['#cebfa7','#dbcbb0','#c8b79e','#d4c6b0'];
 for(let row=0;row<pathRows;row++)for(let lane=0;lane<2;lane++){
  const u=(row+.5)/pathRows,index=row*2+lane;
  stone.position.set(.36*(1-u)+.36*Math.sin(2*Math.PI*u)+(lane-.5)*.64,.008,rear+2.4+u*pathLength);
  stone.rotation.set(-Math.PI/2,0,.10*Math.sin(index*3.71)+(index%3===0?Math.PI:0));
  stone.updateMatrix();stones.setMatrixAt(index,stone.matrix);stones.setColorAt(index,new T.Color(stoneTints[(row+lane*2)%4]));
 }

 const gardenSide=width/2-1.10;
 orchardTree(-gardenSide,rear+2.9,1.22,-.65,['#687f50','#899c5e','#a6b975','#bdc987'],'#fff2cb');
 orchardTree(gardenSide,rear+3.45,1.35,.8,['#876f68','#bb8583','#d79d99','#e9b9ab'],'#ffe2d2');
 for(const [i,p] of railPoints.entries()){
  if(i%4!==2)continue;
  const x=p.x*.91,z=p.z*.93;
  const nearBowls=courtLayout.some(court=>court.sides.some(side=>
   Math.abs(x-court.x-side*feedingPad.offset)<feedingPad.width/2+.63&&
   Math.abs(z-court.z-feedingPad.dz)<feedingPad.depth/2+.45));
  if(nearBowls)continue;
  flowers(x,z,i%3);
 }
 for(const [x,z,c] of [[-2.65,rear+1.91,0],[2.48,rear+2.21,1],[-1.95,rear+2.37,2],[3.16,rear+1.67,2]])
  flowers(x,z,c);

 // Kennel and tunnel are tucked to the left of the play lawn, with a small rock-edged pond.
 const kennelX=-width/2+1.46,kennelZ=rear+3.58;
 box(.98,.67,.91,'#b78d59',kennelX,.335,kennelZ);
 arch(.60,.54,'#654e36',kennelX,.04,kennelZ+.46);
 triangle('niche',1.0,.37,.87,'#cda674',kennelX,.66,kennelZ-.44);
 gable(1.23,.42,1.11,kennelX,.67,kennelZ);
 const tunnelZ=kennelZ+1.73;
 const tunnel=put('tunnel','tunnel',()=>new T.CylinderGeometry(.50,.50,1.04,24,1,true,Math.PI/2,Math.PI),'#c4a06e',kennelX,.065,tunnelZ);
 tunnel.rotation.x=Math.PI/2;
 const tunnelMaterial=tunnel.material.clone();
 tunnelMaterial.setValues({side:T.DoubleSide});
 tunnel.material=tunnelMaterial;
 for(let i=0;i<6;i++)put('arceau','arceau',()=>new T.TorusGeometry(.493,.027,6,24,Math.PI),'#e1c194',kennelX,.065,tunnelZ-.52+i*.208);
 const pondX=-2.56,pondZ=rear+3.75;
 function shore(a){
  const r=1+.14*Math.cos(3*a+.4)-.08*Math.sin(2*a);
  return {x:1.55*r*Math.cos(a),z:.88*r*Math.sin(a)};
 }
 const rim=Array.from({length:64},(_,i)=>shore(i*Math.PI/32));
 // Vertex colors blend the deep pool into the shallow shelf and its grassy bank.
 const water=put('mare','mare',()=>{
  const positions=[-.21,.052,0],indices=[],colors=new T.Color('#528d89').toArray();
  for(const [radius,y,tint] of [[.60,.052,'#639f99'],[.86,.052,'#90c3af'],[1,.052,'#b4ceb0'],[1.07,.064,'#a29773'],[1.16,.009,'#97a16b']]){
   const color=new T.Color(tint);
   for(const p of rim){
    positions.push(radius*p.x-(1-radius)*.21,y,radius*p.z);
    colors.push(color.r,color.g,color.b);
   }
  }
  for(let i=0;i<rim.length;i++){
   const j=(i+1)%rim.length;
   indices.push(0,1+j,1+i);
   for(let k=0;k<4;k++){
    const a=1+k*rim.length+i,b=1+k*rim.length+j,c=a+rim.length,d=b+rim.length;
    indices.push(a,b,c,b,d,c);
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
 },'#ffffff',pondX,0,pondZ);
 water.material.vertexColors=true;water.material.roughness=.38;water.castShadow=false;
 for(const a of [.2,.48,.69,2.5,2.78,3.04,4.35,4.61]){
  const p=shore(a);
  oval(.18+.05*Math.sin(a),.093,.13,'#b7ac97',pondX+p.x,.076,pondZ+p.z).rotation.y=-a;
 }
 for(let i=0;i<11;i++){
  const p=shore(3.55+i*.066),h=.31+.23*(.5+.5*Math.sin(i*2.4));
  const x=pondX+.96*p.x,z=pondZ+.96*p.z;
  cylinder(.013,.018,h,'#78844d',x,.05+h/2,z);
  oval(.028,.075,.028,'#876341',x,.05+h,z);
 }
 for(const [dx,dz,r] of [[.48,-.10,.17],[.68,.06,.12],[.36,.16,.13]]){
  const pad=put('nenuphar','feuille',()=>new T.CircleGeometry(1,24,.25,5.88),'#708e57',pondX+dx,.061,pondZ+dz);
  pad.rotation.x=-Math.PI/2;pad.scale.set(r,r*.85,1);
 }
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3;
  oval(.041,.032,.024,'#ffe0ce',pondX+.48+.041*Math.cos(a),.087,pondZ-.10+.041*Math.sin(a)).rotation.y=-a;
 }
 const ripples=[.23,.38].map(radius=>{
  const ring=put('ride','ride'+radius,()=>new T.RingGeometry(radius-.014,radius,40,1,.4,4.9),'#b2d8c8',pondX-.48,.059,pondZ+.12);
  ring.rotation.x=-Math.PI/2;ring.castShadow=false;return ring;
 });
 function updateGarden(time){
  crowns.forEach((crown,i)=>{crown.rotation.z=.016*Math.sin(time*.95+i*2);});
  ripples.forEach((ring,i)=>{
   const swell=1+.13*Math.sin(time*1.6-i*.8);
   ring.scale.set(swell,.72*swell,1);
  });
 }
 const courts=[];
 const beds={
  cat:{length:.75,width:.46,surface:.175,base:'#b98468',cushion:'#dfb698',edge:'#e5c4a6'},
  dog:{length:1.04,width:.62,surface:.24,base:'#838b76',cushion:'#b4c9ae',edge:'#879c88'},
  pony:{length:1.11,width:.64,surface:.13,base:'#a47750',cushion:'#e0bd7e',edge:'#c9a06d'}
 };
 function residentBed(pet,x,z){
  if(pet.species==='rabbit'){
   const bed=createRabbitBed();
   bed.name='couchage-lapin';
   bed.position.set(x,0,z);scene.add(bed);
   return {bed,surface:.111};
  }
  const {length,width,surface,base,cushion,edge}=beds[pet.species];
  const bed=new T.Group();
  bed.name='couchage-'+pet.species;
  scene.add(bed);
  const horses=pet.species==='pony';
  bed.add(oval(length,.075,width,base,x,.072,z));
  bed.add(oval(length*.94,.069,width*.90,cushion,x,surface-.069,z));
  if(horses){
   for(let i=0;i<18;i++){
    const straw=box(.23,.007,.015,i%3?'#ebd199':'#b38d56',x-.76+(i%6)*.30,.117,z-.29+Math.floor(i/6)*.28);
    straw.rotation.y=.72*Math.sin(i*2.1);bed.add(straw);
   }
  }else{
   const bolster=put('bourrelet','panier',()=>new T.TorusGeometry(1,.14,10,40),edge,x,surface-.044,z);
   bolster.rotation.x=Math.PI/2;bolster.scale.set(length*.88,width*.92,.47);bed.add(bolster);
  }
  return {bed,surface};
 }

 for(const [i,{x,z,sides}] of courtLayout.entries()){
  const spots=[];
  for(const [slot,side] of sides.entries()){
   const pet=pets[2*i+slot];
   const bx=x+side*feedingPad.offset;
   box(feedingPad.width,.04,feedingPad.depth,'#d5c7ab',bx,.02,z+feedingPad.dz).name='tapis-gamelles';
   for(const [kind,dz] of [['food',-.54],['water',.68]]){
    put('gamelle','bol-creux',()=>new T.LatheGeometry([
     [.01,.042],[.18,.042],[.21,.06],[.244,.19],[.232,.207],[.202,.202],[.153,.103],[0,.098]
    ].map(([radius,height])=>new T.Vector2(radius,height)),32),kind==='food'?'#bc8467':'#6d9d9a',bx,0,z+dz);
    const lip=put('rebord émaillé','rebord-gamelle',()=>new T.TorusGeometry(.221,.026,8,32),'#ede1c5',bx,.203,z+dz);
    lip.rotation.x=Math.PI/2;
    cylinder(.197,.19,.016,kind==='food'?'#916443':'#9cd9df',bx,.201,z+dz);
    if(kind==='food')for(let k=0;k<8;k++)oval(.038,.03,.035,'#b98955',bx+.12*Math.cos(k*2.4),.224,z+dz+.12*Math.sin(k*2.4));
   }
   const bedX=x+side*1.40,bedZ=z-1.83;
   const {bed,surface}=residentBed(pet,bedX,bedZ);
   const toys=ITEMS.filter(item=>item.toy?.species===pet.species).map((item,index)=>{
    const object=createSpeciesToy(item.id);
    const toyX=side*(1.72+index*.76),toyZ=1.48;
    object.position.set(x+toyX,.023,z+toyZ);
    scene.add(object);
    return {object,pose:item.toy.pose,duration:item.toy.duration??2.3,x:toyX,z:toyZ,homeZ:z+toyZ,rolled:false};
   });
   spots.push({bed,rest:[side*1.4,surface,-1.83],toys});
  }
  const ball=oval(.15,.15,.15,'#d38752',x,.15,z);
  const stripe=put('bande de balle','bande-balle',()=>new T.SphereGeometry(1.012,24,4,0,Math.PI*2,1.31,.48),'#fff0c8',0,0,0);
  ball.add(stripe);stripe.rotation.z=.62;
  courts.push({x,z,ball,spots});
 }
 return {width,depth,courts,gateHalfWidth,gateZ,groupRadius,updateGarden};
}
