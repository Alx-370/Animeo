import * as T from '../../vendor/three.module.js';
import {createToyBall,addTreeCrown,createOutdoorBench} from './room.js?v=13.17';
import {seasonalEventAt} from '../game/seasonal-events.js?rev=rail-quetes';
import {createCityFestivities} from './salon-rewards.js?rev=geometries-fetes';
import {createNewYearFireworks} from './new-year-fireworks.js?rev=activites-place';
import {daylightAt} from './lighting.js?rev=ciel-etoile';

import {buildBoardingYard} from './boarding-yard.js';
import {boardingResidents} from './boarding.js';

const NAMES={boarding:'Pension des compagnons',park:'Parc',square:'Place du village',beach:'Plage'};
export const cityAreaName=id=>NAMES[id]??'';

/**
 * @param {T.Scene} scene The scene that will contain the area.
 * @param {string} id The destination identifier.
 * @param {string[]} [equipped] Equipped item identifiers.
 * @param [boarded] Companions staying at the boarding house.
 * @param {(message: string) => void} [onError] Reports a resident model that could not be loaded.
 * @param {() => void} [onResidentLoaded] Notifies the caller when a resident is ready.
 */
export function createCityArea(scene,id,equipped=[],boarded=[],onError=()=>{},onResidentLoaded){
 const group=new T.Group();group.name=id;
 const furniture=[],visits={},motions=[];
 let residents,entrance,playStart,groupCenter;
 const bounds={minX:-5.5,maxX:id==='beach'?3.45:5.5,minZ:-3.75,maxZ:3.85};
 const materials=new Map();
 function put(geometry,color,x,y,z,parent=group){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.83}));
  const mesh=new T.Mesh(geometry,materials.get(color));
  mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 }
 const box=(w,h,d,color,x,y,z,target)=>put(new T.BoxGeometry(w,h,d),color,x,y,z,target);
 const disk=(r,h,color,x,y,z,target)=>put(new T.CylinderGeometry(r,r,h,36),color,x,y,z,target);
 function oval(rx,ry,rz,color,x,y,z){
  const mesh=put(new T.SphereGeometry(1,12,8),color,x,y,z);mesh.scale.set(rx,ry,rz);return mesh;
 }
 function circle(key,x,z,r){furniture.push({id:key,x,z,r});}
 function tree(x,z,size,lean,tints){
  const treeGroup=new T.Group();
  treeGroup.name=id==='park'?'park-tree':'village-tree';treeGroup.position.set(x,0,z);treeGroup.scale.setScalar(size);group.add(treeGroup);
  if(id==='square'){
   disk(.54,.034,'#a69b83',0,.024,0,treeGroup);
   disk(.47,.032,'#796c54',0,.031,0,treeGroup);
  }else{
   treeGroup.rotation.y=x*1.7+z;
   const spread=.99+.17*Math.sin(x+z);
   treeGroup.scale.set(size*spread,size,size*spread);
  }
  const canopy=addTreeCrown(treeGroup,lean,tints,x,id==='park');
  motions.push(time=>{canopy.rotation.z=.019*Math.sin(time*1.15+x)+.009*Math.sin(time*2.1+x);});
  circle('tree-'+x+':'+z,x,z,.23);
 }
 function landmark(key,x,z,r,descriptionZ,build){
  const prop=new T.Group();prop.name=key;prop.position.set(x,0,z);group.add(prop);
  build(prop);circle(key,x,z,r);
  visits[key]={object:prop,point:new T.Vector3(x,.015,z+descriptionZ),face:prop.position};
 }
 function bench(x,z,angle){
  const seat=createOutdoorBench(id==='park');seat.name=id+'-bench-'+(x<0?'west':'east');
  seat.position.set(x,0,z);seat.rotation.y=angle;seat.scale.z=1.48;group.add(seat);
  const front=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
  visits[seat.name]={object:seat,species:['cat','dog'],
   point:new T.Vector3(x,.015,z).addScaledVector(front,1.25),
   seat:new T.Vector3(x,.466,z).addScaledVector(front,.035)};
  // Follow the rotated seat with overlapping circles for the walking routes.
  for(const offset of [-.49,0,.49])circle('bench-'+x+'-'+offset,x+offset*Math.cos(angle),z-offset*Math.sin(angle),.34);
 }
 function flowers(x,z,color){
  for(const [dx,dz,dy] of [[-.19,.06,.12],[.04,-.11,.20],[.23,.09,.16]]){
   box(.028,dy,.028,'#688453',x+dx,dy*.5,z+dz);
   oval(.076,.049,.069,color,x+dx,dy,z+dz);
  }
 }
 function waterRing(parent,x,y,z,radius,phase){
  const ring=put(new T.RingGeometry(radius*.83,radius,30),'#d0ebe1',x,y,z,parent);
  ring.rotation.x=-Math.PI/2;ring.castShadow=false;
  motions.push(time=>{ring.scale.setScalar(.68+.28*(1+Math.sin(time*1.7+phase)));});
 }
 const floorColor={park:'#a3b87a',square:'#d8c6a9',beach:'#e9cb9a'}[id];
 if(id!=='boarding')box(25,.14,20,floorColor,0,-.077,0).castShadow=false;

 if(id==='boarding'){
  const {width,depth,courts,gateHalfWidth,gateZ,groupRadius,updateGarden}=buildBoardingYard(group,boarded);
  motions.push(updateGarden);
  residents=boardingResidents(group,courts,boarded,onError,onResidentLoaded);
  Object.assign(bounds,{minX:-width/2-1.95,maxX:width/2+1.95,minZ:-depth/2-1.95,maxZ:depth/2+1.95});
  // Keep the sleeping quarters reserved and open the front lawn through the gate.
  const outer=width/2+.16,lawnHalfWidth=Math.max(4.2,groupRadius+1.3),lawnBack=gateZ-3.85-2*groupRadius;
  function barrier(id,minX,maxX,minZ,maxZ){
   furniture.push({id,shape:'rect',minX,maxX,minZ,maxZ});
  }
  const walkHalfWidth=1.28,stepsZ=-depth/2+4.75;
  barrier('boarding-pavilion',-outer,outer,-depth/2-.16,stepsZ);
  barrier('boarding-quarters-left',-outer,-walkHalfWidth,stepsZ,lawnBack);
  barrier('boarding-quarters-right',walkHalfWidth,outer,stepsZ,lawnBack);
  for(const side of [-1,1]){
   const wing=side<0?[-outer,-lawnHalfWidth]:[lawnHalfWidth,outer];
   const fence=side<0?[-lawnHalfWidth,-gateHalfWidth+.10]:[gateHalfWidth-.10,lawnHalfWidth];
   barrier('boarding-side-'+side,...wing,lawnBack,gateZ+.08);
   barrier('boarding-fence-'+side,...fence,gateZ-1.48,gateZ+.08);
  }
  groupCenter=new T.Vector3(0,.015,gateZ-2.65-groupRadius);
  playStart=new T.Vector3(1.65,.015,gateZ-3.18);
  entrance=new T.Vector3(0,.015,depth/2+1.28);
 }else if(id==='park'||id==='square'){
  const positions=id==='park'?[[-3.72,.62],[3.96,-2.36]]:[[-4.8,-1.85],[4.92,-1.85]];
  const glass=new T.MeshStandardMaterial({color:'#eddfbf',emissive:'#ffbe70',emissiveIntensity:0,roughness:.43});
  const lights=[];
  for(const [x,z] of positions){
   const iron=id==='park'?'#43584b':'#495157';
   disk(.15,.14,iron,x,.07,z);
   put(new T.CylinderGeometry(.039,.065,1.77,10),iron,x,.98,z);
   disk(.158,.058,iron,x,1.88,z);
   const lantern=new T.Mesh(new T.CylinderGeometry(.149,.113,.32,4),glass);
   lantern.rotation.y=Math.PI/4;lantern.position.set(x,2.06,z);group.add(lantern);
   for(const dx of [-.09,.09])for(const dz of [-.09,.09])box(.017,.32,.017,iron,x+dx,2.06,z+dz);
   put(new T.ConeGeometry(.221,.17,4),iron,x,2.30,z).rotation.y=Math.PI/4;
   const light=new T.PointLight('#ffd29a',0,4.6,2);light.position.set(x,2.02,z);group.add(light);lights.push(light);
   circle('lamp-'+x,x,z,.15);
  }
  let lastMinute=-1;
  function updateLamps(time,now){
   const minute=Math.floor(now/60000);if(minute===lastMinute)return;
   lastMinute=minute;
   const local=new Date(now),night=daylightAt(local.getHours()+local.getMinutes()/60).night;
   const glow=T.MathUtils.smoothstep(night,.4,.82);
   glass.emissiveIntensity=glow*1.6;
   for(const light of lights){light.intensity=glow*6;light.visible=glow>0;}
  }
  updateLamps(0,Date.now());motions.push(updateLamps);
 }

 if(id==='park'){
  // Carry the gravel and its worn grassy verges around the same curve.
  function path(points,closed,height){
   const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),closed);
   const vertices=[],colors=[],faces=[];
   const verge=[[-.62,'#a3b87a'],[-.50,'#c7bd92'],[-.39,'#dfceab'],[.39,'#dfceab'],[.50,'#c7bd92'],[.62,'#a3b87a']];
   for(let i=0;i<=80;i++){
    const t=i/80,p=curve.getPointAt(t),d=curve.getTangentAt(t);
    verge.forEach(([offset,tint],j)=>{
     const w=offset*(1+.055*Math.sin(t*Math.PI*10));
     vertices.push(p.x-w*d.z,height,p.z+w*d.x);
     new T.Color(tint).toArray(colors,colors.length);
     if(i&&j){
      const k=i*verge.length+j,a=k-verge.length;
      faces.push(a-1,a,k-1,a,k,k-1);
     }
    });
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geometry.setIndex(faces);geometry.computeVertexNormals();
   const gravel=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
   gravel.receiveShadow=true;group.add(gravel);
  }
  path([[-6,10],[-4.5,4.7],[-2.8,2],[-1.95,.76],[-2.1,-.28]],false,-.004);
  path([[-2.15,-.6],[-1.25,-2.91],[.54,-3.65],[2.65,-3.34],[3.56,-1.7],[3.22,-.37],[1.05,.59],[-.96,.97]],true,.001);
  landmark('city-pond',.75,-1.55,1.33,2.14,prop=>{
   const radius=a=>1.15+.09*Math.sin(3*a+.6)+.06*Math.cos(5*a);
   for(const [scale,y,tint] of [[1.05,.007,'#a4a17b'],[1,.015,'#9cc9ae'],[.82,.017,'#80b7a3'],[.60,.019,'#69a699']]){
    const outline=new T.Shape();
    for(let i=0;i<72;i++){
     const a=i*Math.PI/36,r=radius(a)*scale,x=r*Math.cos(a),z=r*Math.sin(a)*.87;
     if(i===0)outline.moveTo(x,-z);else outline.lineTo(x,-z);
    }
    outline.closePath();
    const layer=put(new T.ShapeGeometry(outline),tint,0,y,0,prop);
    layer.rotation.x=-Math.PI/2;layer.castShadow=false;
   }
   for(const [x,z,r] of [[-.61,.32,.14],[-.45,.48,.10],[.61,-.32,.13],[.76,-.18,.084]]){
    const pad=put(new T.CircleGeometry(r,20,.32,5.87),'#719355',x,.029,z,prop);
    pad.rotation.set(-Math.PI/2,0,x*3);pad.castShadow=false;
   }
   waterRing(prop,-.26,.032,-.21,.17,0);waterRing(prop,.44,.032,.24,.13,2);
   for(const a of [-2.9,-2.7,-2.5,-1.32,-1.1,.22,.44,.56,2.34]){
    const r=radius(a);
    const pebble=put(new T.DodecahedronGeometry(.13,0),'#a6a790',Math.cos(a)*r,.042,Math.sin(a)*r*.87,prop);
    pebble.scale.set(1+.22*Math.sin(3*a),.57,.79);pebble.rotation.y=a;
   }
   for(const a of [-2.8,-2.63,-1.85,-1.7,.3,.45]){
    const r=radius(a)*.97,x=r*Math.cos(a),z=r*Math.sin(a)*.87,h=.36+.08*Math.cos(7*a);
    const reed=new T.Group();reed.position.set(x,.015,z);prop.add(reed);
    put(new T.CylinderGeometry(.011,.016,h,6),'#768953',0,h/2,0,reed);
    put(new T.CapsuleGeometry(.024,.084,2,6),'#8c6844',0,h,0,reed);
    const leaf=put(new T.ConeGeometry(.035,h*.8,3),'#899b60',.045,h*.35,0,reed);
    leaf.rotation.z=-.29;
    motions.push(time=>{reed.rotation.z=.06+.07*Math.sin(time*1.6+a);});
   }
   const dragonfly=new T.Group();prop.add(dragonfly);
   const body=put(new T.SphereGeometry(1,8,6),'#387f85',0,0,0,dragonfly);
   body.scale.set(.021,.022,.097);
   for(const side of [-1,1])for(const z of [-.023,.024]){
    const wing=put(new T.SphereGeometry(1,8,4),'#d0e7dc',side*.065,.013,z,dragonfly);
    wing.scale.set(.083,.007,.021);wing.rotation.y=side*z*10;wing.castShadow=false;
   }
   motions.push(time=>{
    const t=time*.7;
    dragonfly.position.set(.66*Math.sin(t),.27+.06*Math.cos(2*t),.40*Math.sin(2*t));
    dragonfly.rotation.y=Math.atan2(.66*Math.cos(t),.8*Math.cos(2*t));
   });
  });
  const pond=visits['city-pond'].face;
  for(const [x,z] of [[-3.55,-.82],[3.45,2.10]])bench(x,z,Math.atan2(pond.x-x,pond.z-z));
  const greens=[
   ['#617e51','#73905c','#829d63','#93ab70'],
   ['#708951','#849960','#98aa68','#a5b774'],
   ['#5d805f','#709367','#82a074','#93ae80']
  ];
  for(const [i,[x,z,size]] of [
   [-5,-2.8,1.14],[-3.9,-3.65,.88],[3.8,-3.45,1.07],[5,-2.25,.84],[-5.25,2.05,.94],
   [-6.7,-5.7,1.12],[-4.9,-6.2,.96],[-2.5,-6.8,1.18],[.5,-6.4,1.05],[2.15,-6.8,.89],[5.7,-5.7,1.19]
  ].entries())tree(x,z,size,.15*Math.sin(x+z),greens[i%greens.length]);
  for(const [i,[x,z,size]] of [[-4.9,-2.05,.94],[-4.42,-2.26,.70],[-3.95,-2.21,.58],[5.16,-2.91,.88],[5.61,-2.74,.63],[4.95,2.43,.93],[4.41,2.67,.66],[-4.96,2.75,.71]].entries()){
   oval(size*.62,.34*size,.44*size,'#79955f',x,size*.20,z);
   flowers(x+.05,z+size*.37,['#e7d19c','#e6b5ba','#bdadcc'][i%3]);
   circle('shrub-'+i,x,z,size*.49);
  }
 }else if(id==='square'){
  const rows=42,columns=36,palette=['#d8c6ae','#e1cfb8','#d2c1aa','#deceb9','#e4d4bd'];
  const paving=new T.InstancedMesh(new T.BoxGeometry(.423,.015,.218),new T.MeshStandardMaterial({roughness:.98}),rows*columns);
  const matrix=new T.Matrix4(),tint=new T.Color();
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const k=row*columns+col;
   matrix.makeTranslation((col-columns/2+(row%2)*.5)*.435,-.003,(row-19)*.23);
   paving.setMatrixAt(k,matrix);
   paving.setColorAt(k,tint.set(palette[Math.floor((1+Math.sin(k*57.31+row))*2.49)]));
  }
  paving.receiveShadow=true;group.add(paving);
  for(const [x,height,wall,roof,joinery,bakery] of [
   [-4.1,2.12,'#f0d7b1','#b66e56','#738e79',true],[-1.4,2.52,'#e1c4a0','#736e71','#6f8991',false],
   [1.45,2.24,'#f1dcc1','#b07358','#788c69',false],[4.2,1.98,'#e6c1a8','#8e695c','#698b90',false]
  ]){
   box(2.27,height,1.4,wall,x,height/2,-4.53);
   box(2.29,.19,1.42,'#baab96',x,.095,-4.53);
   const gable=new T.Shape();
   gable.moveTo(-1.135,0);gable.lineTo(1.135,0);gable.lineTo(0,.64);gable.closePath();
   const gableOptions=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({depth:1.4,bevelEnabled:false});
   put(new T.ExtrudeGeometry(gable,gableOptions),wall,x,height,-5.23);
   for(const side of [-1,1]){
    const slope=box(1.45,.09,1.69,roof,x+side*.61,height+.30,-4.53);
    slope.rotation.z=-side*Math.atan2(.64,1.135);
   }
   box(.18,.58,.21,'#aa806b',x+.56,height+.62,-4.72);
   box(.23,.075,.26,'#d0ac90',x+.56,height+.93,-4.72);
   const doorX=x+(bakery?-.63:0);
   box(.56,1.02,.08,'#c6af92',doorX,.51,-3.80);
   box(.44,.94,.06,joinery,doorX,.47,-3.74);
   oval(.024,.024,.021,'#d3ad66',doorX+.14,.45,-3.70);
   for(const off of [-.66,.66]){
    const y=height-.46;
    box(.48,.57,.07,'#799399',x+off,y,-3.80);
    box(.032,.56,.035,'#f5e4c9',x+off,y,-3.75);
    box(.47,.032,.035,'#f5e4c9',x+off,y+.02,-3.75);
    box(.56,.065,.15,'#c2a88f',x+off,y-.30,-3.78);
    for(const side of [-1,1])box(.13,.56,.048,joinery,x+off+side*.32,y,-3.80);
   }
   if(bakery){
    box(1.12,.62,.06,'#657978',x+.33,.62,-3.79);
    box(1.17,.085,.24,'#a47b56',x+.33,.32,-3.68);
    for(let i=0;i<3;i++)oval(.13,.074,.072,'#dba35d',x-.03+i*.32,.42,-3.68);
    for(let i=0;i<7;i++){
     const color=i%2?'#f8eaca':'#ad6050',sx=x-.32+i*.21;
     const stripe=box(.21,.045,.58,color,sx,1.19,-3.53);
     stripe.rotation.x=.22;
     box(.21,.115,.035,color,sx,1.09,-3.25);
    }
   }else{
    const side=x<0?-1:1;
    box(.45,.15,.25,'#b1795b',x+side*.7,.075,-3.61);
    flowers(x+side*.7,-3.60,'#d78e98');
   }
   furniture.push({id:'facade-'+x,shape:'rect',minX:x-1.14,maxX:x+1.14,minZ:-5.23,maxZ:-3.82});
  }
  // The clock sits on the taller gable, facing the square.
  const clockFace=disk(.274,.052,'#705e50',-1.4,2.72,-3.80);
  clockFace.rotation.x=Math.PI/2;
  const dial=disk(.23,.02,'#f3e5c4',-1.4,2.72,-3.762);dial.rotation.x=Math.PI/2;
  const hands=[.126,.185].map(length=>{
   const pivot=new T.Group();pivot.position.set(-1.4,2.72,-3.738);group.add(pivot);
   box(.023,length,.016,'#5c5851',0,length/2,0,pivot);return pivot;
  });
  let clockMinute=-1;
  motions.push((time,now)=>{
   const minute=Math.floor(now/60000);
   if(minute===clockMinute)return;
   clockMinute=minute;
   const date=new Date(now),m=date.getMinutes();
   hands[0].rotation.z=-(date.getHours()%12+m/60)*Math.PI/6;
   hands[1].rotation.z=-m*Math.PI/30;
  });
  landmark('city-fountain',0,-.83,1.08,1.9,prop=>{
   disk(1.39,.02,'#b6a48c',0,.015,0,prop);
   disk(1.32,.022,'#e7d8bd',0,.018,0,prop);
   const profile=[[.01,.028],[.98,.028],[1.04,.083],[1.01,.21],[1.08,.24],[1.08,.30],[.96,.30],[.91,.24],[.89,.12]];
   put(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),'#b6aa99',0,0,0,prop);
   disk(.94,.018,'#82bbb5',0,.221,0,prop);
   put(new T.CylinderGeometry(.15,.23,.70,20),'#c9ba9e',0,.54,0,prop);
   disk(.41,.084,'#c9ba9e',0,.9,0,prop);
   disk(.34,.023,'#9cc8bf',0,.953,0,prop);
   waterRing(prop,0,.24,0,.74,1);
   for(let i=0;i<4;i++){
    const angle=Math.PI*(.25+i*.5),dx=Math.cos(angle),dz=Math.sin(angle);
    const stream=new T.QuadraticBezierCurve3(new T.Vector3(dx*.29,.956,dz*.29),new T.Vector3(dx*.58,1.04,dz*.58),new T.Vector3(dx*.72,.238,dz*.72));
    put(new T.TubeGeometry(stream,14,.017,5,false),'#b5ded8',0,0,0,prop).castShadow=false;
    waterRing(prop,dx*.72,.241,dz*.72,.105,i);
   }
   for(let i=0;i<11;i++){
    const droplet=put(new T.SphereGeometry(.021,7,5),'#d0ece2',0,1,0,prop);
    droplet.castShadow=false;
    motions.push(time=>{
     const t=(time*.85+i/11)%1,angle=i*2.399;
     droplet.position.set(Math.cos(angle)*t*.24,.97+.96*t-.98*t*t,Math.sin(angle)*t*.24);
    });
   }
  });
  bench(-3.85,-.94,1.12);bench(3.9,-.94,-1.12);
  const mailX=5.1,mailZ=.85;
  disk(.11,.82,'#575e58',mailX,.41,mailZ);
  box(.45,.48,.30,'#d7a338',mailX,.99,mailZ);
  box(.49,.07,.35,'#c38b31',mailX,1.25,mailZ);
  box(.29,.048,.015,'#574d40',mailX,1.08,mailZ+.156);
  box(.18,.075,.016,'#f3e5c7',mailX,.94,mailZ+.156);
  circle('mailbox',mailX,mailZ,.24);
  for(const [x,size,lean,tints] of [
   [-5.65,1.03,-.12,['#758f53','#839e5c','#96ab68','#a4b876']],
   [5.65,.96,.16,['#678754','#76965d','#89a46a','#97ae72']]
  ])tree(x,-2.8,size,lean,tints);
 }else if(id==='beach'){
  const shore=z=>3.79+.19*Math.sin(z*.81)+.08*Math.sin(z*1.92);
  const bands=[[0,'#e2bf90'],[.18,'#efd5aa'],[.24,'#c4e6d9'],[.72,'#86d2cd'],[1.9,'#52b9bd'],[4.8,'#348fa5'],[9,'#357d99']];
  const positions=[],colors=[],indices=[];
  for(let row=0;row<=80;row++){
   const z=-10+row*.25;
   bands.forEach(([offset,tint],col)=>{
    positions.push(shore(z)+offset,.009,z);
    new T.Color(tint).toArray(colors,colors.length);
    if(row&&col){
     const i=row*bands.length+col,j=i-bands.length;
     indices.push(j-1,i-1,j,j,i-1,i);
    }
   });
  }
  const seaGeometry=new T.BufferGeometry();
  seaGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  seaGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  seaGeometry.setIndex(indices);seaGeometry.computeVertexNormals();
  const shallow=new T.Mesh(seaGeometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.65}));
  shallow.receiveShadow=true;group.add(shallow);
  for(let i=0;i<32;i++){
   const near=i<16,z=-9+(i%16)*1.17+(near?0:.53);
   const length=.68+.28*Math.sin(i*2.4),offset=near?.23:.95+.55*Math.cos(i*2);
   const vertices=[],faces=[];
   for(let j=0;j<=12;j++){
    const u=j/12,dz=(u-.5)*length;
    const x=shore(z+dz)+offset+.045*Math.sin(u*Math.PI);
    const width=.003+.043*Math.sin(u*Math.PI);
    vertices.push(x,.018,dz,x+width,.018,dz);
    if(j){const k=j*2;faces.push(k-2,k,k-1,k-1,k,k+1);}
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geometry.setIndex(faces);geometry.computeVertexNormals();
   const foam=put(geometry,near?'#fff5dc':'#c3eee4',0,0,z);
   foam.castShadow=false;
   motions.push(time=>{
    const phase=time*1.25+z*.48;
    foam.position.x=.13*Math.sin(phase);
    foam.scale.z=.72+.27*Math.cos(phase);
   });
  }
  for(const [x,z,color] of [[-3.85,-1.67,'#df795e'],[1.32,-2.44,'#368f9c']]){
   const parasol=new T.Group();parasol.name='beach-parasol';parasol.position.set(x,0,z);group.add(parasol);
   put(new T.CylinderGeometry(.026,.034,1.78,12),'#af8862',0,.89,0,parasol);
   const frame=new T.Group();frame.position.y=1.77;frame.rotation.z=x<0?.075:-.045;parasol.add(frame);
   disk(.048,.078,'#846c54',0,-.32,0,frame);
   const panels=8,radius=.88,vertices=[],colors=[],faces=[];
   const ribHeight=t=>-.11*t-.22*t*t;
   for(let panel=0;panel<panels;panel++){
    const angle=panel*Math.PI*2/panels,end=(panel+1)*Math.PI*2/panels;
    const cx=Math.cos(angle),cz=Math.sin(angle),tint=new T.Color(panel%2?'#fff1d3':color);
    const ribPoint=t=>new T.Vector3(radius*t*cx,ribHeight(t)-.012,radius*t*cz);
    const rib=new T.CatmullRomCurve3([ribPoint(0),ribPoint(.5),ribPoint(1)]);
    put(new T.TubeGeometry(rib,8,.009,5,false),'#9c856b',0,0,0,frame);
    const brace=new T.LineCurve3(new T.Vector3(0,-.32,0),ribPoint(.49));
    put(new T.TubeGeometry(brace,1,.009,5,false),'#9c856b',0,0,0,frame);
    const first=vertices.length/3;
    for(let row=0;row<6;row++)for(let col=0;col<=6;col++){
     const t=Math.min(1,row/4),u=col/6,fold=Math.sin(Math.PI*u);
     const px=radius*t*(cx+(Math.cos(end)-cx)*u),pz=radius*t*(cz+(Math.sin(end)-cz)*u);
     const hem=row===5?.045+.057*fold:0;
     vertices.push(px,ribHeight(t)-.043*t*fold-hem,pz);colors.push(tint.r,tint.g,tint.b);
     if(row&&col){
      const k=first+row*7+col;
      faces.push(k-8,k-7,k-1,k-7,k,k-1);
     }
    }
   }
   const fabric=new T.BufferGeometry();
   fabric.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   fabric.setAttribute('color',new T.Float32BufferAttribute(colors,3));fabric.setIndex(faces);fabric.computeVertexNormals();
   const canvas=new T.Mesh(fabric,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96}));
   canvas.castShadow=true;canvas.receiveShadow=true;frame.add(canvas);
   disk(.05,.055,'#a37b52',0,.018,0,frame);
   const towel=new T.Group();towel.position.set(x+.78,0,z+.31);towel.rotation.y=.25;group.add(towel);
   box(.58,.018,1.12,color,0,.012,0,towel);
   for(const end of [-.45,-.39,.39,.45])box(.58,.006,.026,'#fff0cf',0,.024,end,towel);
   circle('parasol-'+x,x,z,.14);
  }
  landmark('city-shells',2.45,.42,.27,1.12,prop=>{
   const star=new T.Shape();
   for(let tip=0;tip<10;tip++){
    const angle=tip*Math.PI/5+.28,r=tip%2?.052:.14;
    const x=r*Math.cos(angle),y=r*Math.sin(angle);
    if(tip===0)star.moveTo(x,y);else star.lineTo(x,y);
   }
   star.closePath();
   const starOptions=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({depth:.014,bevelEnabled:false});
   const starfish=put(new T.ExtrudeGeometry(star,starOptions),'#de8969',-.22,.005,-.07,prop);
   starfish.rotation.x=-Math.PI/2;
   for(const [x,z,color] of [[0,0,'#e2ab83'],[.16,.09,'#f4dfc3'],[-.13,.14,'#db997d']]){
    const shell=put(new T.SphereGeometry(.09,10,6),color,x,.032,z,prop);
    shell.scale.set(1,.38,.72);
   }
  });
  visits['city-shells'].sniff=true;
  // Shells washed up along the high-water line, in uneven little clusters.
  const fanVertices=[0,.03,0],fanFaces=[];
  for(let row=1;row<=3;row++)for(let j=0;j<=20;j++){
   const r=row/3,angle=(j/20-.5)*2.34,ridge=j%2?.92:1;
   fanVertices.push(r*Math.sin(angle)*ridge,.26*Math.sin(Math.PI*r)+r*(j%2?.025:.12),r*Math.cos(angle)*ridge);
   const k=fanVertices.length/3-1;
   if(j&&row===1)fanFaces.push(0,k-1,k);
   else if(j)fanFaces.push(k-22,k-1,k,k-22,k,k-21);
  }
  const fan=new T.BufferGeometry();fan.setAttribute('position',new T.Float32BufferAttribute(fanVertices,3));fan.setIndex(fanFaces);fan.computeVertexNormals();
  const shells=new T.InstancedMesh(fan,new T.MeshStandardMaterial({roughness:.72}),12);
  const shellPose=new T.Object3D(),shellTint=new T.Color();
  for(let i=0;i<shells.count;i++){
   const z=-3.6+Math.floor(i/3)*1.95+.38*Math.sin(i*2.7),x=shore(z)-.36-.61*(.5+.5*Math.cos(i*2.39));
   const r=.072+.065*(.5+.5*Math.sin(i*1.8));
   shellPose.position.set(x,.004,z);shellPose.rotation.y=i*2.4;shellPose.scale.set(r,r,r*(i%3===0?1.32:1));shellPose.updateMatrix();
   shells.setMatrixAt(i,shellPose.matrix);shells.setColorAt(i,shellTint.set(['#f5dfc2','#dbb09e','#eee3d1','#cd997e'][i%4]));
  }
  shells.receiveShadow=true;group.add(shells);
  for(const i of [0,2,3,5,7]){
   const z=-3.8+i*1.03,x=shore(z)-.13+.15*Math.sin(i);
   for(let j=0;j<3;j++){
    const a=i*1.6+j*.7,blade=new T.Shape();
    blade.moveTo(0,0);blade.bezierCurveTo(.12,.06,-.07,.23,.06,.36);
    blade.bezierCurveTo(.045,.23,.16,.09,0,0);
    const frond=put(new T.ShapeGeometry(blade,8),j%2?'#7c8158':'#657754',x,.022+j*.001,z);
    frond.rotation.set(-Math.PI/2,0,a);frond.scale.setScalar(.68+.15*j);frond.castShadow=false;
   }
  }
  const chair=new T.Group();chair.name='city-lounger';chair.position.set(-3.75,0,1.10);group.add(chair);
  for(const x of [-.56,.56]){
   box(.076,.085,2.02,'#b38960',x,.33,0,chair);
   for(const z of [-.66,.68])box(.08,.31,.095,'#947353',x,.155,z,chair);
  }
  for(let i=0;i<7;i++){
   const x=(i-3)*.153,color=i%2?'#fff0cf':'#70a6a2';
   box(.153,.06,1.70,color,x,.37,.11,chair);
   const back=box(.153,.065,.63,color,x,.528,-1.01,chair);back.rotation.x=.52;
  }
  furniture.push({id:chair.name,shape:'rect',minX:-4.35,maxX:-3.15,minZ:-.21,maxZ:2.11});
  const loungerSeat=new T.Vector3(-3.75,.415,1.18);
  visits[chair.name]={object:chair,point:new T.Vector3(-3.75,.015,3.18),enterProp:true,seat:loungerSeat,
   steps:[new T.Vector3(-3.75,.415,1.78),loungerSeat]};
  for(const [x,z,size] of [[-4.7,-4.25,1.2],[-2.8,-4.52,.98],[-5.65,2.4,.74]]){
   oval(size,.28*size,size*.58,'#dfbd8c',x,.02,z);
   const grass=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
   for(const [dx,dz,scale] of [[-.46,-.08,.86],[.03,.12,1],[.48,-.04,.67]]){
    const base=.02+.28*size*Math.sqrt(1-dx*dx-(dz/.58)**2)-.018;
    const tuft=new T.Group();tuft.name='dune-grass';tuft.position.set(x+dx*size,base,z+dz*size);
    tuft.scale.setScalar(scale);group.add(tuft);
    const vertices=[],colors=[],faces=[];
    for(let blade=0;blade<27;blade++){
     const a=blade*2.4+x+dx*4,s=Math.sin(a),c=Math.cos(a);
     const h=.29+.18*Math.cos(blade*1.7),reach=.10+.14*(1+Math.sin(blade*2.1));
     const tint=new T.Color(['#809664','#a0ab72','#bac08a','#c8b87d'][blade%4]);
     for(let j=0;j<=5;j++){
      const t=j/5,bend=.055+t*t*reach,w=.015*(1-t)+.001;
      const px=c*bend+.076*t*t,pz=s*bend,py=h*t*(1.24-.24*t);
      vertices.push(px-s*w,py,pz+c*w,px+s*w,py,pz-c*w);
      const shade=.68+.32*t;
      for(let edge=0;edge<2;edge++)colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      if(j){const k=vertices.length/3-2;faces.push(k-2,k,k-1,k-1,k,k+1);}
     }
    }
    const blades=new T.BufferGeometry();blades.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    blades.setAttribute('color',new T.Float32BufferAttribute(colors,3));blades.setIndex(faces);blades.computeVertexNormals();
    const leaves=new T.Mesh(blades,grass);leaves.receiveShadow=true;tuft.add(leaves);
    motions.push(time=>{tuft.rotation.z=-.048*Math.sin(time*1.55+x+dx)-.026*Math.sin(time*2.3+z);});
   }
   // Low cushions of sea thrift shelter on the front slope of each dune.
   for(const [dx,dz] of [[-.26,.35],[.35,.31]]){
    const px=x+dx*size,pz=z+dz*size,y=.02+.28*size*Math.sqrt(1-dx*dx-(dz/.58)**2);
    oval(.17,.067,.14,'#82916a',px,y,pz);
    for(let i=0;i<4;i++){
     const a=i*2.4+x,h=.14+.045*Math.cos(a),sx=px+.088*Math.cos(a),sz=pz+.074*Math.sin(a);
     put(new T.CylinderGeometry(.006,.009,h,5),'#888e60',sx,y+h/2,sz);
     oval(.039,.032,.038,i%2?'#ce9eaa':'#dfb6bf',sx,y+h,sz);
    }
   }
  }
  for(let i=0;i<2;i++){
   const gull=new T.Group();group.add(gull);
   const body=put(new T.SphereGeometry(1,10,6),'#fff7e2',0,0,0,gull);body.scale.set(.07,.061,.16);
   const wings=[];
   for(const side of [-1,1]){
    const pivot=new T.Group();gull.add(pivot);wings.push(pivot);
    const wing=put(new T.SphereGeometry(1,8,5),'#d9e0db',side*.17,.018,0,pivot);
    wing.scale.set(.19,.024,.077);wing.rotation.y=side*.19;
   }
   motions.push(time=>{
    const angle=time*.22+i*2.6;
    gull.position.set(3.2+2.25*Math.cos(angle),2.65+.21*Math.sin(angle*2),-3.4+1.32*Math.sin(angle));
    gull.rotation.y=Math.atan2(-2.25*Math.sin(angle),1.32*Math.cos(angle));
    const flap=.16+.31*Math.sin(time*4.8+i)*Math.max(0,Math.sin(angle*2));
    wings[0].rotation.z=-flap;wings[1].rotation.z=flap;
   });
  }
  shallow.name='city-water';shallow.castShadow=false;
  visits['city-water']={
   object:shallow,wade:true,point:new T.Vector3(3.12,.015,2.55),
   steps:[new T.Vector3(3.73,.008,2.55),new T.Vector3(4.44,-.049,2.55),new T.Vector3(4.44,-.049,1.26)]
  };
 }

 const ball=createToyBall(equipped);ball.position.set(-1.32,.12,entrance?.z??1.72);group.add(ball);
 const target=new T.Mesh(new T.RingGeometry(.16,.19,32),new T.MeshBasicMaterial({color:'#48785d',side:T.DoubleSide}));
 target.rotation.x=-Math.PI/2;target.visible=false;group.add(target);
 const splashes=id==='beach'?Array.from({length:3},()=>put(new T.RingGeometry(.105,.13,24),'#e2efe5',0,0,0)):[];
 for(const splash of splashes){splash.rotation.x=-Math.PI/2;splash.visible=false;splash.castShadow=false;}
 const fireworks=id==='square'?createNewYearFireworks():null;
 if(fireworks)group.add(fireworks.group);
 scene.add(group);
 let time=0;
 let displayedSeason=null,festivities=null;
 function refreshSeason(now=Date.now()){
  if(id==='boarding')return;
  const active=seasonalEventAt(now)?.id??null;
  if(active===displayedSeason)return;
  if(festivities){
   festivities.group.removeFromParent();
   festivities.group.traverse(object=>{
    object.geometry?.dispose();object.material?.dispose();
   });
   for(const obstacle of festivities.obstacles)furniture.splice(furniture.indexOf(obstacle),1);
  }
  displayedSeason=active;
  festivities=active?createCityFestivities(id,active):null;
  if(!festivities)return;
  group.add(festivities.group);furniture.push(...festivities.obstacles);
 }
 refreshSeason();
 return {group,outdoor:true,width:bounds.maxX-bounds.minX,centerX:(bounds.minX+bounds.maxX)/2,furniture,visits,roofs:[],ball,target,bounds,
  refreshSeason,fireworks,entrance,playStart,groupCenter,residents,disposeResidents:residents?.dispose,
  update(dt,bather,now=Date.now()){
   residents?.update(dt);
   fireworks?.update(dt,now);
   time+=dt;
   for(const motion of motions)motion(time,now);
   for(const [i,splash] of splashes.entries()){
    splash.visible=Boolean(bather&&bather.x>3.97);
    if(!splash.visible)continue;
    const pulse=(time*1.65+i/3)%1;
    splash.position.set(bather.x,.026,bather.z);
    splash.scale.setScalar(.7+2.6*pulse);
   }
  }
 };
}
