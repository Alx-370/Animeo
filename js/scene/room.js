
import * as T from '../../vendor/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import {ballFor,ITEMS} from '../game/catalog.js?rev=jouets';
import {createRoomFinishes,finishParts,tagFinish} from './room-finishes.js?rev=selection-3d';
import {createCleaningItem,LITTER} from './cleaning.js?rev=litiere-visite';
import {placeSpeciesToys} from './species-toys.js?rev=finitions-jouets';

import {createWindowView} from './window-view.js';
import {createSeasonDecoration,createLegendTrophy} from './salon-rewards.js?rev=geometries-fetes';
import {SEASONAL_EVENTS,seasonalEventAt} from '../game/seasonal-events.js?rev=rail-quetes';

const colors={cream:'rgb(249, 238, 220)',wood:'rgb(183, 133, 87)',sage:'rgb(142, 170, 141)',clay:'rgb(197, 113, 83)',white:'rgb(251, 248, 237)',wall:'rgb(230, 225, 211)'};

const material=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});

function rounded(w,h,d,r,color,x,y,z,parent){
 const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/3,h/3,d/3)),material(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}

function box(w,h,d,color,x,y,z,parent){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}

function sphere(rx,ry,rz,color,x,y,z,parent){const m=new T.Mesh(new T.SphereGeometry(1,16,12),material(color));m.scale.set(rx,ry,rz);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}

function cyl(rt,rb,h,color,x,y,z,parent,segments=32){const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,segments),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}

function torus(r,t,color,x,y,z,parent){const m=new T.Mesh(new T.TorusGeometry(r,t,10,40),material(color));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=true;parent.add(m);return m;}

export function createRabbitBed({upgraded=false,aurora=false}={}){
 const bed=new T.Group();
 const wicker=aurora?'#255e55':'#a97b54';
 const trim=aurora?'#73aa93':'#d0a578';
 const cushion=aurora?'#a2d9bf':upgraded?'#bfd6c9':'#d2b69a';
 const blanket=aurora?'#e7bd77':upgraded?'#779d91':'#91a17d';
 const finish=(mesh,part)=>{mesh.userData.bedPart=part;return mesh;};
 finish(sphere(.43,.012,.27,blanket,0,.012,.43,bed),'detail');
 finish(rounded(1.02,.083,.80,.042,wicker,0,.044,0,bed),'base');
 finish(rounded(.89,.068,.66,.033,cushion,0,.079,0,bed),'cushion');
 finish(rounded(.21,.031,.58,.015,blanket,-.305,.118,-.02,bed),'detail');
 for(const x of [-.380,-.235])finish(box(.007,.005,.54,aurora?'#fff0af':'#e4dbac',x,.135,-.02,bed),'detail');

 const arc=(t,rise=1)=>{
  const angle=.93+t*(Math.PI*2-1.86);
  return new T.Vector3(.507*Math.sin(angle),.058+rise*(.088+.133*(1-Math.cos(angle))/2),.410*Math.cos(angle));
 };
 for(let i=0;i<=24;i++){
  const point=arc(i/24);
  finish(cyl(.013,.014,point.y-.045,i%2?trim:wicker,point.x,(point.y+.045)/2,point.z,bed,8),'base');
 }
 for(const [rise,thickness,color] of [[.24,.015,wicker],[.52,.012,trim],[.74,.013,wicker],[1,.023,trim]]){
  const path=new T.CatmullRomCurve3(Array.from({length:25},(_,i)=>arc(i/24,rise)));
  const mesh=new T.Mesh(new T.TubeGeometry(path,48,thickness,6,false),material(color));
  mesh.castShadow=mesh.receiveShadow=true;bed.add(mesh);finish(mesh,'base');
 }
 if(aurora)for(const x of [-.18,0,.18]){
  finish(box(.046,.046,.008,'#f0ca82',x,.048,.403,bed),'detail').rotation.z=Math.PI/4;
 }
 return bed;
}

export function createToyBall(equipped=[]){
 const {body,stripe}=ballFor(equipped);
 const ball=new T.Mesh(new T.SphereGeometry(.12,40,28),material(body,.36));ball.castShadow=true;
 const stripeMaterial=material(stripe,.52);
 for(const angle of [0,Math.PI/2]){
  const points=Array.from({length:96},(_,i)=>{
   const azimuth=i/96*Math.PI*2,latitude=.30*Math.sin(azimuth*2),r=.119;
   return new T.Vector3(r*Math.cos(latitude)*Math.cos(azimuth),r*Math.sin(latitude),r*Math.cos(latitude)*Math.sin(azimuth));
  });
  const seam=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points,true),96,.0044,7,true),stripeMaterial);
  seam.rotation.z=angle;
  ball.add(seam);
 }
 const inset=new T.Mesh(new T.CircleGeometry(.022,30),stripeMaterial);
 inset.rotation.x=-Math.PI/2;inset.position.y=.118;
 ball.add(inset);
 const button=new T.Mesh(new T.SphereGeometry(.013,16,10),stripeMaterial);
 button.position.y=.119;button.scale.y=.19;ball.add(button);
 return ball;
}

function woodTexture(){const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');const tones=['#cda57d','#d5b08a','#c8a07b','#d9b791','#cba37d'];let seed=17;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 for(let y=0;y<512;y+=64){ctx.fillStyle=tones[(y/64)%tones.length];ctx.fillRect(0,y,512,64);ctx.fillStyle='#946d4b44';ctx.fillRect(0,y,512,2);for(let i=0;i<35;i++){let yy=y+rand()*62;ctx.strokeStyle=rand()>.5?'#946c4530':'#fff4d82a';ctx.lineWidth=rand()+.4;ctx.beginPath();ctx.moveTo(0,yy);ctx.bezierCurveTo(170,yy+(rand()-.5)*8,340,yy+(rand()-.5)*5,512,yy);ctx.stroke();}const x=(y%128===0?170:380);ctx.fillStyle='#8c65444a';ctx.fillRect(x,y,1.7,64);}
 const t=new T.CanvasTexture(c,undefined,T.RepeatWrapping,T.RepeatWrapping);t.colorSpace=T.SRGBColorSpace;t.repeat.set(2.5,1.6);t.anisotropy=4;return t;}

function rugTexture(){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#d5debc';ctx.fillRect(0,0,256,256);for(let i=0;i<256;i+=4){ctx.fillStyle=i%8?'#dce4c7':'#bccaa3';ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}

function plant(x,z,parent,finish){
 const pot=cyl(.23,.18,.31,colors.clay,x,.155,z,parent);
 const soil=cyl(.21,.21,.025,'rgb(104, 77, 52)',x,.32,z,parent);
 if(finish){tagFinish(pot,finish,'pot');tagFinish(soil,finish,'soil',false);}
 for(let i=0;i<11;i++){
  const a=i*2.399,y=.57+(i%4)*.085,r=.14+(i%3)*.06;
  const leaf=sphere(.105,.025,.23,i%2?'rgb(98, 143, 97)':'rgb(121, 156, 101)',x+Math.cos(a)*r,y,z+Math.sin(a)*r,parent);
  leaf.rotation.set(.45*Math.sin(a),a,.6*Math.cos(a));
  const stem=cyl(.012,.012,y-.31,'rgb(101, 124, 78)',x+Math.cos(a)*r*.35,(y+.31)/2,z+Math.sin(a)*r*.35,parent,8);
  stem.rotation.z=-Math.cos(a)*.25;
  if(finish){tagFinish(leaf,finish,'leaves',false);tagFinish(stem,finish,'leaves',false);}
 }
}

/** @typedef {ReturnType<typeof bowl>} FeedingBowl */
function bowl(x,z,color,parent,water=false,finish){
 const group=new T.Group();group.position.set(x,0,z);group.scale.set(.80,1,.80);parent.add(group);
 const pts=[new T.Vector2(.03,.02),new T.Vector2(.23,.02),new T.Vector2(.31,.075),new T.Vector2(.32,.14),new T.Vector2(.29,.145),new T.Vector2(.24,.065),new T.Vector2(.03,.065)];
 const mesh=new T.Mesh(new T.LatheGeometry(pts,40),material(color,.4));mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 const rim=torus(.30,.017,color,0,.137,0,group);
 if(finish){tagFinish(mesh,finish,'body');tagFinish(rim,finish,'rim');}
 const fill=new T.Group();group.add(fill);let surface=null;
 if(water){surface=cyl(.236,.23,.012,'rgb(148, 207, 226)',0,.097,0,fill);surface.material.roughness=.15;surface.material.metalness=.05;}
 else for(let i=0;i<21;i++){const a=i*2.399,r=.20*Math.sqrt(i/21);sphere(.035,.024,.027,i%3?'rgb(179, 123, 72)':'rgb(132, 84, 49)',Math.cos(a)*r,.082+(i%3)*.008,Math.sin(a)*r,fill);}
 const result={
  group,fill,level:0,radius:.256,inner:.192,point:new T.Vector3(x,0,z+.55),
  /** @param {number} value */
  setLevel(value){
   this.level=T.MathUtils.clamp(value,0,1);fill.visible=this.level>.015;
   if(surface){surface.position.y=.069+.035*this.level;surface.scale.x=surface.scale.z=.92+.08*this.level;}
   else{const count=Math.ceil(this.level*fill.children.length);fill.children.forEach((pellet,i)=>pellet.visible=i<count);}
  }
 };
 result.setLevel(water?1:0);return result;
}

function picture(x,y,w,h,parent,color){
 tagFinish(box(w+.07,h+.07,.045,'rgb(146, 106, 73)',x,y,-3.04,parent),'pictures','frame');
 tagFinish(box(w,h,.048,'rgb(252, 243, 223)',x,y,-3.008,parent),'pictures','background',false);
 const shape=new T.Shape();shape.moveTo(-w*.38,-h*.33);shape.lineTo(-w*.16,h*.2);shape.lineTo(w*.03,-h*.05);shape.lineTo(w*.19,h*.13);shape.lineTo(w*.39,-h*.33);shape.closePath();
 const art=new T.Mesh(new T.ShapeGeometry(shape),material(color));art.position.set(x,y,-2.974);parent.add(art);
 const sun=new T.Mesh(new T.CircleGeometry(w*.085,28),material('rgb(215, 172, 96)'));sun.position.set(x+w*.16,y+h*.24,-2.968);parent.add(sun);
 tagFinish(art,'pictures','mountains',false);
 tagFinish(sun,'pictures','sun',false);
}

// ==========================================
// CREATION DE LA MAISON
// ==========================================

export function createKitchenStation(){
 const group=new T.Group();group.name='kitchenStation';
 const sage='#78928a',wood='#c99564',cream='#eedfc7',brass='#dfb575';
 tagFinish(rounded(2.42,.84,.69,.045,sage,0,.42,0,group),'cabinets','body');
 rounded(2.50,.095,.77,.033,wood,0,.86,0,group).userData.finishTarget='counter';
 for(const x of [-.80,0,.80]){
  tagFinish(rounded(.72,.63,.055,.028,'#92a59a',x,.44,.355,group),'cabinets','doors');
  rounded(.19,.035,.038,.011,brass,x,.63,.392,group).userData.finishTarget='kitchenHandles';
 }
 tagFinish(rounded(1.94,.075,.36,.025,wood,0,1.52,-.19,group),'kitchenShelf','board');
 for(const x of [-.79,.79])tagFinish(box(.065,.20,.09,wood,x,1.41,-.29,group),'kitchenShelf','brackets');
 for(const [x,color,h] of [[-.64,'#b67e64',.23],[-.29,'#7fa2a8',.29],[.08,'#d7ad72',.18]]){
  tagFinish(cyl(.08,.084,h,color,x,1.56+h/2,-.18,group,20),'jars',x<-.4?'left':x<0?'middle':'right');
  tagFinish(cyl(.086,.086,.036,cream,x,1.57+h,-.18,group,20),'jars','lids',false);
 }
 const dish=bowl(-.69,.06,'#d1886d',group,false,'prepBowl');dish.group.position.y=.905;
 const boardStart=group.children.length;
 rounded(.61,.037,.39,.015,cream,.03,.927,.095,group);
 rounded(.11,.038,.15,.02,cream,.385,.927,.095,group);
 finishParts(group,'cuttingBoard',boardStart);
 for(const x of [-.08,.05,.16])sphere(.045,.037,.051,'#d78549',x,.977,.085,group);
 const pot=cyl(.15,.115,.22,'#bb886a',.78,1.02,-.025,group,20);
 tagFinish(pot,'kitchenPlant','pot');
 tagFinish(torus(.148,.013,cream,pot.position.x,1.12,pot.position.z,group),'kitchenPlant','rim',false);
 for(let i=0;i<6;i++){
  const angle=i*2.399;
  const leaf=sphere(.046,.018,.13,i%2?'#709061':'#89a46f',.78+Math.cos(angle)*.081,1.20+i*.018,-.025+Math.sin(angle)*.066,group);
  leaf.rotation.set(.34,angle,.21);
  tagFinish(leaf,'kitchenPlant','leaves',false);
 }
 return group;
}

const MEAL_COLORS={
 chicken:['#e9c79d','#f4e1ba'], 'fish-broth':['#e6b874','#f5e4bd'],
 turkey:['#e9c49e','#dd873a'], 'chicken-rice':['#f2e0bd','#e3bc94'],
 'hay-carrot':['#a3ac60','#e58944'], 'soaked-fibres':['#8b914f','#e8a871']
};

function createBrush(parent,color,bristles){
 const brush=new T.Group();brush.name='washBrush';parent.add(brush);
 rounded(.30,.075,.17,.025,color,0,0,0,brush);
 rounded(.17,.065,.08,.022,color,.19,0,0,brush);
 for(const mesh of brush.children)tagFinish(mesh,'brush','handle');
 for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++)tagFinish(cyl(.009,.009,.05,bristles,x*.045,-.06,z*.045,brush,6),'brush','bristles',false);
 return brush;
}

const REAR_WALL_Z=-3.24;
const SHOWER_DEPTH=.14,SHOWER_REAR=REAR_WALL_Z+.08;
const SHOWER_FRONT=.96,SHOWER_CENTER=(SHOWER_REAR+SHOWER_FRONT)/2;
const SHOWER_HALF_LENGTH=(SHOWER_FRONT-SHOWER_REAR)/2;
const SHOWER_PANEL_Z=SHOWER_REAR+SHOWER_DEPTH/2;
const SHOWER_PIPE_Z=SHOWER_PANEL_Z+.17;

function createShower(parent,x,washZ){
 const shower=new T.Group();shower.name='bathroomShower';shower.position.x=x;parent.add(shower);
 tagFinish(rounded(2.36,.045,SHOWER_HALF_LENGTH*2,.04,'#c7dedb',0,.014,SHOWER_CENTER,shower),'showerTray','tray');
 const backdrop=new T.Group();backdrop.position.z=SHOWER_PANEL_Z;shower.add(backdrop);
 const panel=box(2.36,1.96,SHOWER_DEPTH,'#b3d2cc',0,.98,0,backdrop);
 tagFinish(panel,'showerWall','tile');
 for(let row=1;row<=5;row++)tagFinish(box(2.33,.012,.007,'#e1ece1',0,row*.32,.073,backdrop),'showerWall','grout',false);
 for(let column=-2;column<=2;column++)tagFinish(box(.012,1.84,.007,'#e1ece1',column*.38,.95,.075,backdrop),'showerWall','grout',false);
 const brass='#cda979';
 const pipeZ=SHOWER_PIPE_Z;
 for(const y of [.85,1.56])tagFinish(cyl(.068,.068,.14,brass,0,y,pipeZ-.075,shower,20),'showerMetal','mount').rotation.x=Math.PI/2;
 tagFinish(cyl(.026,.026,.87,brass,0,1.25,pipeZ,shower,16),'showerMetal','pipe');
 const arm=tagFinish(cyl(.027,.027,washZ-pipeZ,brass,0,1.68,(pipeZ+washZ)/2,shower,16),'showerMetal','pipe');
 arm.rotation.x=Math.PI/2;
 tagFinish(cyl(.17,.14,.062,brass,0,1.65,washZ,shower,24),'showerMetal','head');
 const outlet=new T.Object3D();outlet.position.set(0,1.615,washZ);shower.add(outlet);
 tagFinish(rounded(.32,.08,.20,.03,'#edd5a9',-.56,.89,.17,backdrop),'soapShelf','shelf');
 tagFinish(rounded(.17,.06,.10,.03,'#dfaf85',-.56,.96,.17,backdrop),'soapShelf','soap',false);
 tagFinish(cyl(.12,.12,.009,'#8aaba8',0,.039,-.76,shower,20),'showerTray','drain',false);
 for(const offset of [-.045,0,.045])tagFinish(box(.012,.006,.13,'#657d7b',offset,.046,-.76,shower),'showerTray','drain',false);
 return {shower,outlet};
}

function createBathroomTiles(parent,x,lagoon){
 const tiles=new T.Group();tiles.name='bathroomTiles';tiles.position.x=x;parent.add(tiles);
 tagFinish(box(3.20,.012,6.51,lagoon?'#a5c2c0':'#bfcfc1',0,.005,-.05,tiles),'bathFloor','grout',false);
 const tones=lagoon?['#93b7b7','#74a6a6','#a8c9c4']:['#e1ebe0','#cfdfd3','#d8e6d9'];
 const geometry=new T.BoxGeometry(.510,.004,.525),offset=new T.Matrix4();
 for(const [index,tone] of tones.entries()){
  const mosaic=new T.InstancedMesh(geometry,material(tone),24);
  let tile=0;
  for(let row=0;row<12;row++)for(let column=0;column<6;column++){
   if((row*2+column)%tones.length!==index)continue;
   mosaic.setMatrixAt(tile++,offset.makeTranslation(-1.325+column*.53,.013,-3.02+row*.54));
  }
  mosaic.receiveShadow=true;tiles.add(mosaic);
  tagFinish(mosaic,'bathFloor','tile');
 }
 return tiles;
}

function createTowelShelf(parent,x,z){
 const shelf=new T.Group();shelf.name='bathroomTowels';shelf.position.set(x,0,z);parent.add(shelf);
 shelf.rotation.y=-Math.PI/2;
 tagFinish(rounded(1.25,.075,.36,.025,'#cba77e',0,1.19,0,shelf),'towelShelf','board');
 for(const offset of [-.48,.48])tagFinish(box(.05,.20,.28,'#b28b66',offset,1.09,-.02,shelf),'towelShelf','brackets');
 for(const [i,tone] of ['#e7dcbf','#8bb7b5','#d8aa96'].entries()){
  tagFinish(rounded(.56,.085,.29,.035,tone,-.24,1.27+i*.085,.01,shelf),'towels',['bottom','middle','top'][i]);
 }
 tagFinish(rounded(.33,.21,.29,.047,'#ac8662',.40,1.34,.005,shelf),'towelBox','body');
 tagFinish(rounded(.34,.045,.30,.02,'#dfbc89',.40,1.46,.005,shelf),'towelBox','lid');
}

export function createRoom(scene,{expansion=0,equipped=[],count=1,speciesBySlot=[],auroraBeds=[],legendTrophies=[],kitchen=false,bathroom=false,roomFinishes={}}={}){
 const group=new T.Group();scene.add(group);const has=id=>equipped.includes(id);
 const left=(expansion>=1?2.8:0)+(kitchen?3.2:0),playWidth=expansion>=2?3.6:0;
 const right=playWidth+(bathroom?3.2:0),width=7.5+left+right,mid=(right-left)/2;
 const floor=new T.Mesh(new T.BoxGeometry(width,.16,6.6),new T.MeshStandardMaterial({map:woodTexture(),roughness:.88}));floor.position.set(mid,-.085,-.05);floor.receiveShadow=true;group.add(floor);
 floor.userData.finishTarget='floor';
 box(width+.05,.18,6.65,'rgb(162, 123, 86)',mid,-.24,-.05,group);

 // Open-front room, with a bright window on the rear wall.
 const salonWall=width-(kitchen?3.2:0)-(bathroom?3.2:0);
 for(const [id,length,x] of [
  ['walls',salonWall,(playWidth-(expansion>=1?2.8:0))/2],
  ['kitchenWall',kitchen?3.2:0,mid-width/2+1.6],
  ['bathWalls',bathroom?3.2:0,mid+width/2-1.6]
 ]){
  if(!length)continue;
  const wall=box(length,2.95,.16,colors.wall,x,1.48,REAR_WALL_Z,group);
  wall.castShadow=false;
  tagFinish(wall,id,'back');
  tagFinish(box(length,.14,.08,'rgb(245, 235, 217)',x,.068,-3.12,group),id,'trim',false);
 }
 const sideId=bathroom?'bathWalls':'walls';
 const side=box(.16,2.95,6.5,'rgb(211, 220, 203)',3.8+right,1.48,-.05,group);side.castShadow=false;
 tagFinish(side,sideId,bathroom?'side':'back');
 tagFinish(box(.07,.14,6.5,'rgb(245, 235, 217)',3.68+right,.068,-.05,group),sideId,'trim',false);

 // Animated view behind the divided window frame.
 tagFinish(box(2.08,1.45,.065,'rgb(234, 227, 210)',1.11,1.85,-3.065,group),'window','frame');
 const windowView=createWindowView(),sky=windowView.mesh;
 group.add(sky);
 tagFinish(box(.055,1.25,.04,'rgb(248, 242, 231)',1.11,1.85,-2.98,group),'window','bars');
 tagFinish(box(1.88,.055,.04,'rgb(248, 242, 231)',1.11,1.85,-2.98,group),'window','bars');
 tagFinish(rounded(2.19,.075,.22,.025,'rgb(247, 240, 226)',1.11,1.11,-2.98,group),'window','sill');

 // Curtains hung at both sides.
 const curtains=[];
 for(const [part,x] of [['left',.02],['right',2.20]]){
  const curtain=new T.Group();curtain.position.set(x,0,0);group.add(curtain);
  for(let i=0;i<5;i++){
   const mesh=rounded(.10,1.54,.12,.04,i%2?'rgb(212, 166, 116)':'rgb(226, 190, 144)',(i-2)*.085,1.83,-2.91,curtain);
   tagFinish(mesh,'curtains',part);
  }
  curtains.push(curtain);
 }
 const rail=cyl(.029,.029,2.52,'rgb(162, 124, 82)',1.11,2.64,-2.85,group);rail.rotation.z=Math.PI/2;
 rail.userData.finishTarget='rail';

 // Sofa, upholstered in sage green, cushions and a knitted accent throw.
 const sofa=new T.Group();sofa.position.set(-1.65,0,-2.34);group.add(sofa);
 for(const x of [-.88,.88])for(const z of [-.3,.3])cyl(.045,.055,.17,'rgb(141, 103, 67)',x,.09,z,sofa,12);
 rounded(2.26,.39,.87,.12,(has('cushion')?'rgb(66, 100, 122)':'rgb(113, 143, 115)'),0,.31,0,sofa);
 rounded(2.17,.73,.26,.12,(has('cushion')?'rgb(88, 123, 144)':'rgb(132, 159, 130)'),0,.66,-.34,sofa);
 for(const x of [-.52,.52])rounded(1.03,.22,.67,.085,(has('cushion')?'rgb(115, 148, 166)':'rgb(155, 177, 147)'),x,.60,.05,sofa);
 for(const x of [-1.03,1.03])rounded(.28,.50,.84,.105,(has('cushion')?'rgb(82, 118, 139)':'rgb(120, 151, 117)'),x,.65,0,sofa);
 for(const [index,mesh] of sofa.children.entries()){
  tagFinish(mesh,'sofa',['legs','legs','legs','legs','base','back','seat','seat','arms','arms'][index],index>=4);
 }
 const pillow=rounded(.43,.43,.15,.10,'rgb(224, 181, 127)',-.58,.87,-.23,sofa);pillow.rotation.z=.17;
 const pillow2=rounded(.38,.38,.16,.10,'rgb(233, 223, 202)',.63,.84,-.23,sofa);pillow2.rotation.z=-.2;
 tagFinish(pillow,'pillows','left');
 tagFinish(pillow2,'pillows','right');
 rounded(.50,.055,.65,.02,'rgb(201, 139, 101)',.40,.73,.08,sofa).userData.finishTarget='throw';
 picture(-2.2,1.94,.69,.65,group,'rgb(131, 161, 125)');picture(-1.32,1.94,.61,.53,group,'rgb(191, 142, 105)');

 if(legendTrophies.some(Boolean)){
  const shelf=new T.Group();shelf.name='legendary-trophy-shelf';
  shelf.position.set(-1.65,2.32,-2.83);group.add(shelf);
  rounded(2.30,.075,.49,.022,'#a97b54',0,0,0,shelf);
  for(const x of [-.88,.88])box(.095,.12,.19,'#78553e',x,-.08,-.13,shelf);
  const displayed=legendTrophies.filter(Boolean).length;
  for(let i=0;i<displayed;i++){
   const trophy=createLegendTrophy();
   trophy.scale.setScalar(.28);trophy.position.set((i-(displayed-1)/2)*.52,.038,0);
   shelf.add(trophy);
  }
 }

 const seasonalShelf=new T.Group();seasonalShelf.name='seasonal-decoration-shelf';
 seasonalShelf.position.set(3.04,1.41,-2.82);group.add(seasonalShelf);
 rounded(1.38,.075,.49,.022,'#a97b54',0,0,0,seasonalShelf);
 const seasonalDecor=Object.values(SEASONAL_EVENTS).map(({id,item},index)=>{
  const model=createSeasonDecoration(id);
  model.position.set((index-1.5)*.34,.038,0);
  model.scale.setScalar(.51);
  seasonalShelf.add(model);
  return {id,item,model};
 });
 let displayedSeason;
 function refreshSeason(){
  const active=seasonalEventAt()?.id??null;
  if(active===displayedSeason)return;
  displayedSeason=active;
  for(const {id,item,model} of seasonalDecor)model.visible=id===active||has(item);
  seasonalShelf.visible=seasonalDecor.some(({model})=>model.visible);
 }
 refreshSeason();

 // Small table, plant, books.
 const tableStart=group.children.length;
 cyl(.37,.37,.075,'rgb(182, 135, 86)',-3.0,.62,-1.7,group);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;cyl(.035,.045,.58,'rgb(170, 121, 75)',-3+Math.cos(a)*.23,.29,-1.7+Math.sin(a)*.23,group,12);}
 for(const [index,mesh] of group.children.slice(tableStart).entries())tagFinish(mesh,'table',index?'legs':'top');
 tagFinish(rounded(.27,.065,.19,.015,'rgb(232, 200, 143)',-2.98,.70,-1.68,group),'tableBooks','lower');
 tagFinish(rounded(.23,.055,.17,.015,'rgb(114, 151, 141)',-2.95,.75,-1.69,group),'tableBooks','upper');
 plant(3.2,-2.68,group,'plants');if(has('plant')){plant(-3.35,-2.74,group,'plants');plant(3.02,2.64,group,'plants');picture(-.58,1.94,.45,.32,group,'rgb(106, 156, 116)');}

 // Woven elliptical rug.
 const rug=new T.Mesh(new T.CircleGeometry(1,80),new T.MeshStandardMaterial({map:rugTexture(),color:has('rug')?'rgb(221, 147, 109)':'rgb(255, 255, 255)',roughness:1}));rug.rotation.x=-Math.PI/2;rug.scale.set(2.15,1.65,1);rug.position.set(0,.012,.42);rug.receiveShadow=true;group.add(rug);
 const ring=new T.Mesh(new T.RingGeometry(.93,.975,80),material(has('rug')?'rgb(184, 126, 91)':'rgb(185, 201, 156)'));ring.rotation.x=-Math.PI/2;ring.scale.set(2.15,1.65,1);ring.position.set(0,.016,.42);group.add(ring);
 tagFinish(rug,'rug','center');
 tagFinish(ring,'rug','edge',false);

 // A larger soft bed: the animal can enter from the front and actually lie on it.
 const beds=[],extensionFurniture=[],extensionSurfaces=[];

 function makeBed(x,z,rotation=0){
  const rabbit=speciesBySlot[beds.length]==='rabbit';
  const aurora=auroraBeds[beds.length]===true;
  const bedId='bed'+(beds.length+1);
  if(rabbit){
   const bed=createRabbitBed({upgraded:has('bed'),aurora});
   bed.position.set(x,0,z);bed.rotation.y=rotation;group.add(bed);
   for(const mesh of bed.children)tagFinish(mesh,bedId,mesh.userData.bedPart,mesh.userData.bedPart==='cushion');
   beds.push({group:bed,pony:false,rabbit:true,point:new T.Vector3(x,.111,z),
    approach:new T.Vector3(x+Math.sin(rotation)*.96,.015,z+Math.cos(rotation)*.96),
    angle:-Math.PI/2+rotation,rotation});
   return;
  }
  const bed=new T.Group();bed.position.set(x,0,z);bed.rotation.y=rotation;group.add(bed);
  const pony=speciesBySlot[beds.length]==='pony';
  const base=aurora?'#24585d':has('bed')?'#718d9e':'#b78d68';
  const edge=aurora?'#367d79':has('bed')?'#607b8b':'#a77b58';
  const cushion=aurora?'#a2d9bf':has('bed')?'#d4e5e8':'#e3c7a5';

  if(pony){
   rounded(2.04,.17,1.22,.13,aurora?base:'#976e4b',0,.085,0,bed);
   rounded(1.86,.13,1.05,.10,'rgb(218, 180, 103)',0,.205,0,bed);
   for(let i=0;i<16;i++){
    const straw=box(.26,.008,.022,i%2?'rgb(232, 199, 129)':'rgb(188, 144, 78)',-.70+(i%5)*.33,.274,-.40+Math.floor(i/5)*.25,bed);
    straw.rotation.y=(i%4-1.5)*.32;
   }
   rounded(2,.23,.22,.07,aurora?edge:'#aa7f4e',0,.26,-.53,bed);
   for(const a of [-.94,.94])rounded(.20,.20,1.07,.07,aurora?edge:'#aa7f4e',a,.24,0,bed);
  }else{
   rounded(2.04,.17,1.22,.22,base,0,.085,0,bed);
   rounded(1.86,.13,1.05,.20,cushion,0,.205,0,bed);
   rounded(2.00,.23,.22,.085,edge,0,.26,-.53,bed);
   for(const a of [-.94,.94])rounded(.20,.20,1.07,.08,edge,a,.24,0,bed);
   rounded(.41,.07,.45,.045,aurora?'#f0ca82':has('bed')?'#adcbd1':'#cca47d',-.58,.29,-.16,bed);
  }
  const firstInlay=bed.children.length;
  if(aurora)for(const x of [-.23,0,.23]){
   const inlay=box(.067,.067,.012,'#f0ca82',x,.13,.614,bed);
   inlay.rotation.z=Math.PI/4;
  }

  for(const [index,mesh] of bed.children.entries()){
   const detail=index>=firstInlay||(pony?index>=2&&index<18:index===5);
   tagFinish(mesh,bedId,index===1?'cushion':detail?'detail':'base',index===1);
  }
  beds.push({group:bed,pony,point:new T.Vector3(x,.263,z),approach:new T.Vector3(x+Math.sin(rotation)*1.36,.015,z+Math.cos(rotation)*1.36),angle:-Math.PI/2+rotation,rotation});
 }

 makeBed(1.88,-2.02);if(count>=2)makeBed(-1.65,2.60,Math.PI);
 const extensionVisits={};

 if(expansion>=1){
  // Extension 1: a narrow, warm reading/rest nook with an orthogonal woven rug.
  const mat=rounded(2.14,.026,2.50,.06,'rgb(154, 181, 173)',-4.88,.006,-.34,group);mat.receiveShadow=true;
  extensionVisits['reading-nook']={object:mat,point:new T.Vector3(-4.88,.015,-.22)};
  tagFinish(mat,'readingRug','body');
  for(let k=0;k<8;k++)tagFinish(box(2.02,.005,.028,'rgb(192, 208, 193)',-4.88,.022,-1.43+k*.30,group),'readingRug','stripes',false);
  extensionSurfaces.push({shape:'rect',x:-4.88,z:-.34,hx:1.07,hz:1.25,y:.025});
  const shelf=new T.Group();shelf.position.set(-5.0,0,-2.76);group.add(shelf);
  rounded(2.05,1.15,.08,.025,'rgb(157, 115, 79)',0,.61,-.18,shelf);
  for(const x of [-.98,.98])rounded(.09,1.15,.44,.03,'rgb(157, 115, 79)',x,.61,0,shelf);
  rounded(2.05,.08,.44,.025,'rgb(157, 115, 79)',0,1.17,0,shelf);
  for(const mesh of shelf.children)tagFinish(mesh,'bookcase','body');
  for(const yy of [.27,.65,1.03])tagFinish(rounded(1.90,.055,.47,.02,'rgb(192, 153, 106)',0,yy,.04,shelf),'bookcase','shelves');
  const books=['rgb(146, 116, 95)','rgb(121, 150, 141)','rgb(198, 152, 108)','rgb(132, 152, 173)','rgb(215, 203, 176)'];
  for(let row=0;row<2;row++)for(let k=0;k<7;k++){
   tagFinish(rounded(.15,.23+(k%3)*.035,.25,.018,books[(row+k)%books.length],-.79+k*.20,.40+row*.38,.10,shelf),'readingBooks',row?'upper':'lower');
  }
  tagFinish(rounded(.45,.23,.33,.06,'rgb(217, 199, 170)',.64,.40,.10,shelf),'readingBooks','basket',false);
  picture(-5.0,2.07,1.22,.84,group,'rgb(115, 151, 136)');
  plant(-6.02,-1.90,group,'readingPlant');
  extensionFurniture.push({id:'readingShelf',shape:'rect',minX:-6.025,maxX:-3.975,minZ:-3.00,maxZ:-2.50},{id:'readingPlant',x:-6.02,z:-1.90,r:.29});
  if(count>=3)makeBed(-4.75,1.84,Math.PI);
 }

 if(expansion>=2){
  // Extension 2: a wider, open play area, round rug and colorful toy storage.
  const rugPlay=new T.Mesh(new T.CircleGeometry(1,64),material('rgb(215, 174, 118)'));rugPlay.rotation.x=-Math.PI/2;rugPlay.scale.set(1.55,1.23,1);rugPlay.position.set(4.99,.016,-.63);rugPlay.receiveShadow=true;group.add(rugPlay);
  extensionVisits['play-room']={object:rugPlay,point:new T.Vector3(5.55,.015,-.08)};
  tagFinish(rugPlay,'playRug','center');
  const border=new T.Mesh(new T.RingGeometry(.87,.94,64),material('rgb(241, 215, 168)'));border.rotation.x=-Math.PI/2;border.scale.set(1.55,1.23,1);border.position.set(4.99,.020,-.63);group.add(border);
  tagFinish(border,'playRug','edge',false);
  extensionSurfaces.push({shape:'ellipse',x:4.99,z:-.63,hx:1.55,hz:1.23,y:.021});
  tagFinish(rounded(1.78,.53,.58,.08,'rgb(140, 170, 171)',5.55,.29,-2.66,group),'playStorage','body');
  for(const [index,[part,color]] of [['left','rgb(226, 194, 147)'],['middle','rgb(200, 136, 110)'],['right','rgb(220, 205, 164)']].entries()){
   tagFinish(rounded(.43,.34,.12,.04,color,5.55+(index-1)*.54,.30,-2.32,group),'playStorage',part);
  }
  tagFinish(sphere(.16,.16,.16,'rgb(223, 164, 87)',5.03,.72,-2.61,group),'playToys','large');
  tagFinish(sphere(.13,.13,.13,'rgb(134, 168, 179)',5.41,.69,-2.61,group),'playToys','small');
  tagFinish(rounded(.39,.15,.23,.04,'rgb(199, 108, 89)',5.90,.65,-2.62,group),'playToys','block');
  picture(5.47,1.90,.95,.76,group,'rgb(194, 139, 107)');picture(6.52,2.21,.56,.58,group,'rgb(125, 157, 137)');
  extensionFurniture.push({id:'playStorage',shape:'rect',minX:4.64,maxX:6.45,minZ:-2.99,maxZ:-2.28});
  if(count>=4)makeBed(6.08,1.10,-Math.PI/2);
 }

 const kitchenX=-8.12;
 let kitchenStation=null,kitchenBowl=null;
 if(kitchen){
  const x=kitchenX,z=-2.56;
  const tiles=box(3.2,.012,6.51,'#d9ddd0',x,.005,-.05,group);tiles.name='kitchenTiles';
  tagFinish(tiles,'kitchenFloor','tile');
  for(let i=0;i<7;i++)tagFinish(box(.014,.004,6.47,'#b9c3b4',x-1.6+i*.53,.013,-.05,group),'kitchenFloor','grout',false);
  for(let i=0;i<12;i++)tagFinish(box(3.19,.004,.014,'#b9c3b4',x,.013,-3.22+i*.57,group),'kitchenFloor','grout',false);
  kitchenStation=createKitchenStation();kitchenStation.position.set(x,0,z);group.add(kitchenStation);
  const dish=bowl(x,-.78,'#f1dfbd',group,false,'mealBowl');
  dish.group.visible=false;
  kitchenBowl=Object.assign(dish,{
   showMeal(id){
    const colors=MEAL_COLORS[id];
    if(colors)dish.fill.children.forEach((piece,i)=>{
     if(piece instanceof T.Mesh&&piece.material instanceof T.MeshStandardMaterial){
      piece.material.color.set(colors[i%3===0?1:0]);
     }
    });
    dish.group.visible=true;dish.setLevel(1);
   }
  });
  extensionFurniture.push({id:kitchenStation.name,shape:'rect',minX:x-1.25,maxX:x+1.25,minZ:z-.385,maxZ:z+.385});
 }

 // A small wall lamp: a visible shade that switches off at bedtime.
 const lampHeight=2.38;
 tagFinish(box(.18,.22,.07,'rgb(157, 119, 81)',2.87,lampHeight+.09,-3.02,group),'lamp','mount',false);
 const lampShade=new T.Mesh(new T.CylinderGeometry(.15,.26,.30,24,1,true),new T.MeshStandardMaterial({color:'rgb(245, 223, 186)',emissive:'rgb(255, 204, 137)',emissiveIntensity:.75,side:T.DoubleSide,roughness:.8}));lampShade.position.set(2.87,lampHeight,-2.88);group.add(lampShade);
 tagFinish(lampShade,'lamp','shade');

 let washMat=null,washStation=null,showerOutlet=null;
 const washX=bathroom ? 3.75+playWidth+1.6 : 2.34;
 const washPoint=new T.Vector3(washX,.045,bathroom ? -.38 : 1.72);
 const woodBrush=bathroom&&has('bath-brush');
 const brush=createBrush(group,woodBrush?'#826349':'#d3a16f',woodBrush?'#e4ceaa':'#e4ddca');
 if(bathroom){
  createBathroomTiles(group,washX,has('bath-tiles'));
  const {shower,outlet}=createShower(group,washX,washPoint.z);
  washStation=shower;showerOutlet=outlet;
  if(has('bath-towels'))createTowelShelf(group,3.8+right-.08-.18,-.72);
  brush.position.set(washX-.67,1.0,SHOWER_PIPE_Z);
  extensionFurniture.push({id:'showerWall',shape:'rect',minX:washX-1.18,maxX:washX+1.18,minZ:SHOWER_REAR,maxZ:SHOWER_REAR+SHOWER_DEPTH});
  extensionSurfaces.push({shape:'rect',x:washX,z:SHOWER_CENTER,hx:1.18,hz:SHOWER_HALF_LENGTH,y:.0365});
 }else{
  washMat=rounded(1.72,.035,1.25,.04,has('groom')?'#8db7d0':'#aac6c5',washX,.025,1.72,group);
  washMat.userData.finishTarget='washMat';
  for(const [i,part] of ['bottom','lower','upper','top'].entries()){
   tagFinish(rounded(.33,.075,.39,.025,i%2?'#eaf0df':'#90b9be',3.04,.073+i*.071,2.33,group),'washTowels',part);
  }
  brush.position.set(3.04,.43,2.33);
 }

 // Toy chest and small blanket.
 tagFinish(rounded(.75,.40,.48,.06,'rgb(178, 139, 97)',3.13,.21,.5,group),'chest','body');
 tagFinish(rounded(.76,.11,.5,.04,'rgb(209, 173, 127)',3.13,.45,.5,group),'chest','lid');
 tagFinish(rounded(.19,.08,.04,.018,'rgb(240, 221, 169)',3.13,.36,.755,group),'chest','handle',false);
 const bowlX=kitchen ? kitchenX-.50 : -2.42;
 const food=bowl(bowlX,kitchen ? .35 : -.45,has('bowls')?'rgb(228, 198, 169)':'rgb(197, 120, 89)',group,false,'foodBowl');
 const water=bowl(bowlX,kitchen ? 1.65 : 1.20,has('bowls')?'rgb(180, 216, 220)':'rgb(106, 155, 158)',group,true,'waterBowl');
 const ball=createToyBall(equipped);ball.position.set(1.35,.12,1.65);group.add(ball);
 tagFinish(ball,'ball','body');
 // The bands share their material and always receive the same finish.
 for(const band of ball.children)tagFinish(band,'ball','stripe',false);

 if(has('toys')){
  tagFinish(sphere(.18,.12,.17,'rgb(228, 182, 93)',2.78,.13,.92,group),'toys','mouse');
  tagFinish(rounded(.34,.10,.12,.04,'rgb(183, 209, 229)',2.97,.075,1.12,group),'toys','bone');
  tagFinish(sphere(.095,.095,.095,'rgb(243, 219, 186)',2.78,.085,1.12,group),'toys','ball');
 }

 const target=new T.Mesh(new T.RingGeometry(.16,.19,32),new T.MeshBasicMaterial({color:'rgb(107, 150, 107)',transparent:true,opacity:.8,side:T.DoubleSide}));target.rotation.x=-Math.PI/2;target.position.y=.024;target.visible=false;group.add(target);

 // Keep the passage to the reading nook clear for the larger animals.
 const carton=new T.Group();
 carton.position.set((bathroom?3.46:3.32)+playWidth,0,bathroom?-2.50:-.90);
 carton.rotation.y=bathroom?-Math.PI/2:Math.PI;group.add(carton);
 const cardboard='rgb(183, 135, 85)',trim='rgb(210, 165, 108)';
 box(1.05,.035,1.08,cardboard,0,.005,0,carton);
 box(.045,.76,1.08,cardboard,-.50,.38,0,carton);
 for(const z of [-.52,.52])box(1.05,.76,.045,cardboard,0,.38,z,carton);
 for(const mesh of carton.children)tagFinish(mesh,'carton','body');
 tagFinish(box(1.05,.045,1.08,trim,0,.76,0,carton),'carton','lid');
 tagFinish(box(.17,.007,1.05,cardboard,-.18,.786,0,carton),'carton','tape');
 if(expansion>=2){
  const cartonPlant=new T.Group();cartonPlant.name='cartonPlant';
  cartonPlant.position.set(.13,.783,-.10);cartonPlant.scale.setScalar(.68);
  carton.add(cartonPlant);plant(0,0,cartonPlant,'cartonPlant');
 }

 const cushion=rounded(1.68,.09,1.10,.044,has('cushion')?'rgb(144, 176, 191)':'rgb(222, 168, 130)',.16,.045,1.90,group);
 cushion.userData.finishTarget='floorCushion';

 // ==========================================
 // ANIMATION DE LA PLUIE
 // ==========================================

 const visits={
  carton:{species:['cat'],object:carton,point:new T.Vector3(carton.position.x+(bathroom?0:-1.24),.015,carton.position.z+(bathroom?1.24:0)),inside:new T.Vector3(carton.position.x,.027,carton.position.z)},
  cushion:{species:['dog'],object:cushion,point:new T.Vector3(.16,.103,1.90)},
  window:{object:sky,point:new T.Vector3(.18,.015,-.88),lookAt:sky.position},
  ...extensionVisits
 };
 placeSpeciesToys(group,visits,equipped,'room');

 const cushionSurface={x:.16,z:1.90,hx:.78,hz:.49,y:.09};

 // Footprints match actual furniture dimensions; padding depends on animal size.
 const rect=(id,x,z,hx,hz)=>({id,shape:'rect',minX:x-hx,maxX:x+hx,minZ:z-hz,maxZ:z+hz});

 const furniture=[rect('carton',carton.position.x,carton.position.z,.525,.54),rect('toyChest',3.13,.5,.38,.28),rect('sofa',-1.65,-2.34,1.17,.46),{id:'table',x:-3,z:-1.7,r:.37},{id:'plant',x:3.2,z:-2.68,r:.29},...beds.map((b,i)=>{
  const depth=b.rabbit?.44:.61,span=b.rabbit?.10:.41;
  return rect('bed'+i,b.point.x,b.point.z,depth+span*Math.abs(Math.cos(b.rotation)),depth+span*Math.abs(Math.sin(b.rotation)));
 }),...extensionFurniture];
 if(!bathroom)furniture.push(rect('towels',3.04,2.33,.18,.21));

 if(has('plant'))furniture.push({id:'plantLeft',x:-3.35,z:-2.74,r:.29},{id:'plantRight',x:3.02,z:2.64,r:.29});

 if(has('toys'))furniture.push(rect('toys',2.88,1.02,.22,.21));

 const litterTray=has('litter-tray')?createCleaningItem('litter-tray'):null;
 if(litterTray){
  litterTray.position.set(bathroom?washX+.88:LITTER.x,LITTER.y,bathroom?2.73:LITTER.z);
  litterTray.rotation.y=Math.PI;
  group.add(litterTray);
 }
 const finishes=createRoomFinishes(group,roomFinishes);
 return {
  group,
  originalColors:finishes.originalColors,
  finishes,
  litterTray,
  floor,
  width,
  food,
  water,
  ball,
  beds,
  furniture,
  extensionSurfaces,
  kitchenStation,
  kitchenBowl,
  visits,
  cushionSurface,
  bounds:{
   minX:-2.70-left,
   maxX:2.70+right,
   minZ:-1.55,
   maxZ:2.37
  },
  washMat,
  washStation,
  showerOutlet,
  washPoint,
  brush,
  brushHome:brush.position.clone(),
  windowView,
  refreshSeason,
  curtains,
  lampShade,
  target
 };
}

// ==========================================
// CREATION DES FLEURS
// ==========================================

function flower(x,y,z,color,group,height=.22){
 cyl(.015,.021,height,'#547344',x,y+height/2,z,group,6);
 const bloom=new T.Group();bloom.position.set(x,y+height,z);group.add(bloom);
 for(let i=0;i<5;i++){
  const angle=i*Math.PI*2/5;
  sphere(.052,.026,.052,color,Math.cos(angle)*.054,0,Math.sin(angle)*.054,bloom);
 }
 sphere(.041,.02,.041,'#efc159',0,.024,0,bloom);
}

// ==========================================
// ACCESSOIRES DU JARDIN
// ==========================================

export function createGardenItem(id){
 const group=new T.Group();group.name=id;

 if(id==='garden-flowers'){
  rounded(1.52,.26,.68,.052,'#9b6749',0,.17,0,group);
  rounded(1.39,.025,.53,.013,'#66513b',0,.302,0,group);
  for(const z of [-.35,.35])box(1.57,.055,.05,'#c49368',0,.28,z,group);
  for(let i=0;i<9;i++){
   const x=-.60+i*.15,z=(i%2-.5)*.24;
   sphere(.12,.067,.095,'#659553',x,.36,z,group);
   flower(x,.34,z,['#f2ded2','#e67f91','#fff4da'][i%3],group,.17+(i%3)*.10);
  }

 }else if(id==='garden-fountain'){
  cyl(.57,.48,.12,'#acaa99',0,.06,0,group,24);
  cyl(.62,.54,.23,'#d9d4bf',0,.22,0,group,24);
  cyl(.54,.54,.025,'#65adb1',0,.341,0,group,32);
  torus(.567,.055,'#e1ddc6',0,.34,0,group);
  cyl(.13,.25,.32,'#c8c0aa',0,.47,0,group,16);
  cyl(.24,.17,.075,'#e3dfc7',0,.65,0,group,24);
  sphere(.043,.092,.043,'#a9dce1',0,.758,0,group);
  for(const r of [.22,.39,.47])torus(r,.009,'#bce3e1',0,.357,0,group);

 }else if(id==='garden-pergola'){
  for(const x of [-.74,.74])for(const z of [-.54,.54])box(.12,1.53,.12,'#9e6d54',x,.765,z,group);
  for(const x of [-.78,.78])box(.15,.16,1.27,'#b48266',x,1.51,0,group);
  for(let i=0;i<7;i++)box(1.76,.07,.07,'#b48266',0,1.64,-.58+i*.19,group);
  rounded(1.14,.11,.44,.03,'#c49572',0,.36,-.22,group);
  for(const x of [-.43,.43])box(.08,.31,.32,'#92644d',x,.155,-.22,group);

  for(let i=0;i<12;i++){
   sphere(.17,.085,.14,i%2?'#618449':'#809b58',-.77,.38+i*.108,-.45+Math.sin(i)*.08,group);
   if(i%3===0)sphere(.07,.061,.071,'#d28492',-.66,.41+i*.108,-.34,group);
  }
 }else if(id==='garden-kennel'){
  const wood='#b68460',trim='#e1bb8a';
  box(1.34,.10,1.30,wood,0,.025,0,group);
  box(1.34,.94,.10,wood,0,.51,-.60,group);
  for(const x of [-.61,.61])box(.12,.94,1.20,wood,x,.51,0,group);
  for(const x of [-.57,.57])box(.19,.89,.11,trim,x,.48,.60,group);
  box(1.22,.14,.12,trim,0,.96,.60,group);
  for(const sign of [-1,1]){
   const roof=box(.87,.12,1.46,'#658779',sign*.34,1.18,0,group);
   roof.rotation.z=-sign*.48;
  }
  rounded(1.07,.055,.95,.018,'#d9aa67',0,.085,-.06,group);
 }else if(id==='garden-tunnel'){
  const arch=new T.Shape();
  arch.moveTo(-.65,0);arch.lineTo(-.65,.50);arch.absarc(0,.50,.65,Math.PI,0,true);
  arch.lineTo(.65,0);arch.lineTo(.57,0);arch.lineTo(.57,.50);
  arch.absarc(0,.50,.57,0,Math.PI,false);arch.lineTo(-.57,0);arch.closePath();
  const extrudeOptions=/** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({
   depth:1.9,
   bevelEnabled:false,
   curveSegments:20
  });
  const shell=new T.Mesh(new T.ExtrudeGeometry(arch,extrudeOptions),material('#709f91'));
  shell.position.z=-.95;shell.castShadow=true;shell.receiveShadow=true;group.add(shell);
  for(const z of [-.92,-.46,0,.46,.92]){
   const rim=new T.Mesh(new T.TorusGeometry(.637,.025,8,24,Math.PI),material('#e2bf83'));
   rim.position.set(0,.50,z);rim.castShadow=true;group.add(rim);
  }
  for(const x of [-.62,.62])box(.10,.10,1.90,'#507a6e',x,.05,0,group);
 }else if(id==='garden-cat-tree'){
  rounded(1.28,.13,1.48,.04,'#a37458',0,.065,-.14,group);
  for(const [z,y,w,depth,color] of [[.64,.20,.63,.54,'#d6a466'],[.11,.48,.82,.59,'#a0ae83'],[-.48,.79,1.04,.71,'#7f9b8a']]){
   cyl(.091,.11,y,'#b79669',0,y/2,z,group,12);
   for(let h=.14;h<y-.05;h+=.067)torus(.095,.012,'#d9bc8f',0,h,z,group);
   rounded(w,.10,depth,.032,color,0,y,z,group);
  }
  rounded(1.04,.10,.12,.035,'#658273',0,.88,-.80,group);
 }else if(id==='garden-agility'){
  for(let i=0;i<3;i++){
   const z=2-i*2,pole=new T.Group();pole.name='slalom-'+i;group.add(pole);pole.position.z=z;
   cyl(.19,.23,.09,'#c7ab7b',0,.045,0,pole,16);
   cyl(.039,.052,.90,i%2?'#739a8e':'#c37a61',0,.47,0,pole,12);
   for(const y of [.36,.66])cyl(.047,.048,.12,'#f1deb2',0,y,0,pole,12);
   for(const offset of [-.19,0,.19]){
    const disc=cyl(.067,.067,.012,'#e3ce9c',i%2?1.06:-1.06,.006,z+offset,group,16);
    disc.castShadow=false;
   }
  }
 }else if(id==='garden-birdbath'){
  cyl(.18,.24,.10,'#879e9c',0,.05,0,group,24);
  cyl(.105,.15,.43,'#a9b9ac',0,.30,0,group,24);
  cyl(.37,.21,.15,'#6c9caa',0,.55,0,group,28);
  cyl(.31,.28,.018,'#a8cdce',0,.633,0,group,28);
  torus(.338,.031,'#89b1b8',0,.637,0,group);
  torus(.19,.008,'#d0e0d6',0,.645,0,group);
 }else if(id==='garden-lavender'){
  cyl(.34,.26,.38,'#b97758',0,.19,0,group,24);
  torus(.333,.033,'#d69270',0,.36,0,group);
  cyl(.309,.309,.018,'#6d573f',0,.368,0,group,24);
  for(let i=0;i<13;i++){
   const angle=i*2.399,r=.08+.16*(i%4)/3,x=r*Math.cos(angle),z=r*Math.sin(angle),h=.21+i%5*.055;
   cyl(.012,.017,h,'#78895a',x,.37+h/2,z,group,8);
   for(let j=0;j<3;j++)sphere(.036-j*.005,.027,.039-j*.006,i%2?'#a189ad':'#8179a5',x,.35+h+j*.034,z,group);
  }
 }

 return group;
}

export function addTreeCrown(treeGroup,lean,tints,rotation,roots){
 function limb(start,end,base,tip){
  const a=new T.Vector3(...start),b=new T.Vector3(...end),delta=b.clone().sub(a);
  const branch=cyl(tip,base,delta.length(),'#836d53',0,0,0,treeGroup,9);
  branch.position.copy(a).lerp(b,.5);
  branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
 }
 if(roots){
  for(let i=0;i<3;i++){
   const angle=i*2.1;
   limb([0,.115,0],[.28*Math.cos(angle),.004,.28*Math.sin(angle)],.095,.019);
  }
 }
 limb([0,roots?0:.034,0],[lean,1.28,0],.172,.108);
 limb([lean,1.20,0],[lean+.12,2.13,-.09],.116,.053);
 limb([lean,1.03,0],[-.50,1.82,.15],.09,.043);
 limb([lean+.04,1.48,-.02],[.54,2.03,.12],.079,.035);
 const canopy=new T.Group();canopy.position.set(lean,1.5,0);treeGroup.add(canopy);
 for(const [i,[cx,cy,cz,rx,ry,rz]] of [
  [-.48,.42,.13,.55,.49,.48],[.08,.61,-.30,.64,.65,.53],[.48,.58,.12,.56,.52,.45],
  [-.32,.83,-.06,.55,.57,.53],[.08,.98,.04,.57,.54,.51],[-.04,.55,.35,.49,.43,.38]
 ].entries()){
  const leaves=new T.Mesh(new T.IcosahedronGeometry(1,1),material(tints[[0,0,1,2,3,1][i]]));
  leaves.position.set(cx,cy,cz);leaves.castShadow=true;leaves.receiveShadow=true;canopy.add(leaves);
  leaves.scale.set(rx,ry,rz);leaves.rotation.set(i*.27,rotation+i*.81,.18*i);
 }
 return canopy;
}

export function createOutdoorBench(park=true){
 const seat=new T.Group(),iron='#485550';
 const timber=park?['#996c49','#aa7f55','#a1744e']:['#b47f52','#c79461','#bd8959'];
 for(let i=0;i<4;i++)box(1.48,.055,.091,timber[i%3],0,.43,-.15+i*.104,seat);
 box(1.21,.06,.055,iron,0,.373,0,seat);
 for(let i=0;i<3;i++){
  const slat=box(1.48,.095,.044,timber[(i+1)%3],0,.59+i*.119,-.204-i*.022,seat);
  slat.rotation.x=-.18;
 }
 for(const side of [-.57,.57]){
  box(.065,.065,.43,iron,side,.37,.003,seat);
  for(const end of [-1,1]){
   const leg=box(.068,.37,.068,iron,side,.19,end*.16,seat);
   leg.rotation.x=-end*.15;
   box(.12,.035,.115,iron,side,.023,end*.185,seat);
  }
  const upright=box(.056,.51,.048,iron,side,.625,-.245,seat);upright.rotation.x=-.18;
  const armCurve=new T.CatmullRomCurve3([
   new T.Vector3(side,.38,.16),new T.Vector3(side,.58,.19),
   new T.Vector3(side,.635,.10),new T.Vector3(side,.635,-.07),new T.Vector3(side,.61,-.23)
  ]);
  const arm=new T.Mesh(new T.TubeGeometry(armCurve,12,.025,7,false),material(iron));
  arm.castShadow=true;arm.receiveShadow=true;seat.add(arm);
 }
 return seat;
}

export function createGardenExpansion(level){
 if(level===4)return createOutdoorBench();
 const group=new T.Group();
 if(level===3){
  const crown=addTreeCrown(group,-.12,['#688651','#829c5c','#93ab65','#a2b675'],.9,true);
  for(const [x,y,z] of [[-.64,.27,.54],[-.39,.38,.59],[-.20,.61,.70],[.11,.48,.69],[.37,.46,.54],[.71,.56,.47],[-.76,.66,.32],[.36,.91,.35]]){
   sphere(.071,.077,.068,'#c67556',x,y,z,crown);
  }
 }
 return group;
}

// ==========================================
// CREATION DU JARDIN
// ==========================================

export function createGarden(scene,{expansion=0,equipped=[],roomFinishes={},rabbitCourse=false}={}){
 const group=new T.Group();scene.add(group);

 const furniture=[],visits={},roofs=[{minX:3.14,maxX:6.26,minZ:-4.65,maxZ:-1.99}];
 const bounds={minX:expansion>=3?-10.7:-5.65,maxX:expansion>=4?12.05:7,minZ:-4.6,maxZ:expansion>=3?5.05:3.7};
 const courseSite=rabbitCourse?{x:1.64,z:-.22,width:.79,depth:2.92}:null;
 const nearCourse=(x,z)=>courseSite&&Math.abs(x-courseSite.x)<courseSite.width/2+.15&&
  Math.abs(z-courseSite.z)<courseSite.depth/2+.15;
 const centerX=(bounds.minX+bounds.maxX)/2;
 const lawnWidth=19+(expansion>=3?5.05:0)+(expansion>=4?5.05:0);

 const barrier=(id,x,z,width,depth)=>furniture.push({id,shape:'rect',minX:x-width/2,maxX:x+width/2,minZ:z-depth/2,maxZ:z+depth/2});

 const wood='#a67751',rail='#c79d72',plaster='#e6d2aa';

 box(lawnWidth,.14,16,'#828f55',centerX,-.085,0,group);

 const lawn=new T.PlaneGeometry(lawnWidth,16,Math.round(lawnWidth*1.25),22);
 const lawnColors=[],points=lawn.getAttribute('position');

 const shade=new T.Color(),lightGreen=new T.Color('#b6c488'),darkGreen=new T.Color('#80985b');

 for(let i=0;i<points.count;i++){
  const x=points.getX(i),z=points.getY(i);
  const tone=.46+Math.sin(x*.72+z*.31)*.17+Math.cos(z*1.17-x*.31)*.14+Math.sin(x*5.2+z*2.9)*.055;
  shade.copy(darkGreen).lerp(lightGreen,tone);lawnColors.push(shade.r,shade.g,shade.b);
 }

 lawn.setAttribute('color',new T.Float32BufferAttribute(lawnColors,3));

 const grass=new T.Mesh(lawn,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 grass.rotation.x=-Math.PI/2;grass.position.set(centerX,-.013,0);grass.receiveShadow=true;group.add(grass);

 const path=new T.Shape();

 path.moveTo(-1.35,-4.5);path.bezierCurveTo(-1.03,-2.35,-1.7,-.9,-1.32,.82);
 path.bezierCurveTo(-1.05,2.4,-1.35,3.8,-1.68,4.35);path.lineTo(.18,4.74);
 path.bezierCurveTo(.84,3.67,.88,2.5,.67,.91);path.bezierCurveTo(.4,-.78,1.05,-2.6,.68,-4.5);path.closePath();

 const walkway=new T.Mesh(new T.ShapeGeometry(path,16),material('#d9c499',.98));
 walkway.rotation.x=-Math.PI/2;walkway.position.y=-.008;walkway.receiveShadow=true;group.add(walkway);

 for(let i=0;i<16;i++){
  const r=.39+.045*Math.cos(i*2.1),x=-.31+.25*Math.sin(i*.64);
  const stone=cyl(r,r+.016,.041,['#b6b3a0','#cec6af','#aaa998'][i%3],x,.007,-4.16+i*.55,group,6+i%3);
  stone.scale.set(1.48,1,.75);stone.rotation.y=.27*Math.sin(i*2.3);stone.castShadow=false;
 }

 // A rose arch frames the main walk from the first visit to the garden.
 const archX=-.34,archZ=-.10;
 for(const depth of [-.22,.22]){
  const z=archZ+depth;
  const arch=new T.CatmullRomCurve3([[-1.21,.04],[-1.21,1.58],[-1.03,2.01],[-.56,2.30],[0,2.39],[.56,2.30],[1.03,2.01],[1.21,1.58],[1.21,.04]].map(([x,y])=>new T.Vector3(archX+x,y,z)));
  const rib=new T.Mesh(new T.TubeGeometry(arch,48,.045,8,false),material('#74836d'));rib.castShadow=true;group.add(rib);
 }
 for(const side of [-1,1]){
  const foot=archX+side*1.21;
  barrier('rose-arch-'+side,foot,archZ,.14,.53);
  for(const y of [.34,.85,1.36])box(.065,.065,.51,'#84947a',foot,y,archZ,group);
 }
 for(const a of [.35,.96,1.57,2.18,2.79])box(.065,.065,.51,'#84947a',archX+1.20*Math.cos(a),1.57+.81*Math.sin(a),archZ,group);
 const foliage=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material('#ffffff'),96);
 const petals=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material('#ffffff'),96);
 const sprig=new T.Object3D(),petalTint=new T.Color();
 for(let i=0;i<96;i++){
  const t=(i%48)/47,side=i<48?-1:1,twist=i*2.4;
  const a=Math.max(0,t-.55)/.45*(side<0?1.32:.89);
  const x=archX+side*1.21*Math.cos(a)+.082*Math.cos(twist);
  const y=Math.min(1,t/.55)*1.57+.82*Math.sin(a),z=archZ+.22*Math.sin(twist);
  sprig.position.set(x,y+.10,z);sprig.rotation.set(.24*Math.sin(i),twist,.46*Math.cos(i));
  sprig.scale.set(.145,.076,.085);sprig.updateMatrix();foliage.setMatrixAt(i,sprig.matrix);
  foliage.setColorAt(i,petalTint.set(['#516f51','#758f5c','#90a473'][i%3]));
  if(i%4===0){
   for(let j=0;j<4;j++){
    const turn=j*2.4;
    sprig.position.set(x+.047*Math.cos(turn),y+.12+.027*Math.sin(turn),z+.066+.032*Math.sin(turn));
    sprig.scale.set(.069,.058,.06);sprig.updateMatrix();petals.setMatrixAt(i+j,sprig.matrix);
    petals.setColorAt(i+j,petalTint.set(['#ce8190','#e6a39f','#ebc1ac','#cf878b'][j]));
   }
  }
 }
 foliage.castShadow=true;petals.castShadow=true;group.add(foliage,petals);

 const arena=new T.Mesh(new T.CircleGeometry(1,44),material('#c7b184'));
 arena.position.set(4.64,-.009,-.15);arena.rotation.x=-Math.PI/2;arena.scale.set(2.03,2.24,1);arena.receiveShadow=true;group.add(arena);
 const track=new T.RingGeometry(.65,.94,56,4);
 const sandTones=[],trackPoints=track.getAttribute('position'),sandTint=new T.Color(),wornSand=new T.Color('#bda176');
 for(let i=0;i<trackPoints.count;i++){
  const u=trackPoints.getX(i),v=trackPoints.getY(i),r=Math.hypot(u,v);
  const wear=Math.sin(Math.PI*T.MathUtils.clamp((r-.65)/.29,0,1))*(.74+.18*Math.sin(v*7+u*3));
  sandTint.set('#c7b184').lerp(wornSand,wear);sandTones.push(sandTint.r,sandTint.g,sandTint.b);
 }
 track.setAttribute('color',new T.Float32BufferAttribute(sandTones,3));
 const wornTrack=new T.Mesh(track,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 wornTrack.position.z=.002;wornTrack.receiveShadow=true;arena.add(wornTrack);

 // Arbres du jardin.

 const crowns=[];
 for(const [x,z,height] of [[-6.1,-3,2.7],[-2.8,-4.5,2.3],[2.3,-5.35,2.8],[7.5,-4.1,2.4],[-6.3,2.8,2.2],[7.6,3.8,2.5]]){
  const trunk=new T.Group();trunk.position.set(x,0,z);trunk.rotation.y=x*.83;
  const scale=height/2.5;trunk.scale.set(scale*(1+.12*Math.cos(x)),scale,scale);group.add(trunk);
  const tints=x<0?['#637f51','#7a975d','#91a964','#a2b776']:['#587956','#709266','#8ba574','#9eb47d'];
  crowns.push(addTreeCrown(trunk,.14*Math.sin(z),tints,x,true));
  furniture.push({id:'tree'+x,x,z,r:.18});
 }

 // Haies.

 for(let i=0;i<16;i++){
  const x=-7.65+i*1.13,z=-5.70+Math.sin(i*.76)*.31;
  const hedge=sphere(.76,.38+(i%3)*.085,.51,i%2?'#718e51':'#829c5e',x,.22,z,group);hedge.castShadow=false;
 }

 // ==========================================
 // ECURIE DU PONEY
 // ==========================================

 // Open-front stable. The straw sits flush with the ground so the animals can walk over it.
 box(2.7,.024,1.92,'#cfb37a',4.7,.008,-3.39,group);

 for(let i=0;i<18;i++)box(.22,.008,.025,i%2?'#dec68d':'#b89b64',3.65+(i%6)*.40,.024,-4.04+Math.floor(i/6)*.48,group);

 // A barred opening in the back wall lets daylight reach the straw.
 box(2.72,1.02,.13,plaster,4.7,.51,-4.38,group);
 box(2.72,.25,.13,plaster,4.7,1.725,-4.38,group);
 for(const x of [3.765,5.635])box(.85,.58,.13,plaster,x,1.31,-4.38,group);
 for(const y of [1.01,1.61])box(1.13,.076,.19,wood,4.7,y,-4.38,group);
 for(const dx of [-.51,-.26,0,.26,.51])box(.04,.57,.045,'#6c7770',4.7+dx,1.31,-4.38,group);

 barrier('stableBack',4.7,-4.38,2.72,.13);

 for(const x of [3.36,6.04]){
  box(.13,1.85,2.04,plaster,x,.925,-3.36,group);
  barrier('stableSide'+x,x,-3.36,.13,2.04);

  for(const z of [-4.33,-2.37])box(.19,2,.19,wood,x,1,z,group);

  for(const y of [.29,.57,.85,1.13,1.41,1.69])box(.14,.028,2.02,'#c8aa82',x,y,-3.36,group);
 }

 for(const sign of [-1,1]){
  const roof=box(1.63,.18,2.53,'#9b5444',4.7+sign*.73,2.09,-3.32,group);
  roof.rotation.z=-sign*.34;

  for(let i=0;i<7;i++){
   const batten=box(1.62,.038,.058,i%2?'#aa5c49':'#b36750',roof.position.x,2.191,-4.45+i*.36,group);
   batten.rotation.z=roof.rotation.z;
  }
 }

 // Exposed gable truss and a continuous ridge above the open stall.
 box(2.86,.13,.16,'#956f50',4.7,1.90,-2.29,group);
 box(.105,.41,.13,wood,4.7,2.13,-2.29,group);
 for(const side of [-1,1]){
  const brace=box(.69,.072,.10,wood,4.7+side*.36,2.015,-2.29,group);
  brace.rotation.z=-side*.33;
 }
 box(.14,.11,2.61,'#874d40',4.7,2.39,-3.32,group);
 // Folded shutters against the outside walls leave the doorway full width.
 for(const side of [-1,1]){
  const x=4.7+side*1.45;
  for(let i=0;i<6;i++)box(.068,.81,.132,'#78917f',x,.52,-2.49-i*.14,group);
  for(const y of [.23,.80])box(.044,.075,.85,'#d7c7a6',x+side*.047,y,-2.84,group);
  const brace=box(.045,.07,.95,'#ccb997',x+side*.048,.52,-2.84,group);
  brace.rotation.x=.61;
 }
 // Wall-mounted hay rack, tucked into the rear wall's navigation margin.
 sphere(.43,.21,.17,'#c5aa64',4.65,.71,-4.15,group);
 box(.90,.06,.12,wood,4.65,.78,-4.00,group);
 for(let i=0;i<6;i++){
  const stave=box(.035,.37,.036,'#7c735b',4.27+i*.15,.62,-4.035,group);
  stave.rotation.x=.25;
 }

 // ==========================================
 // CLOTURES DU PADDOCK
 // ==========================================

 // Rail sections border the paddock, leaving a broad opening on the garden side.
 function fence(id,x,z,span,alongX){
  barrier(id,x,z,alongX?span:.14,alongX?.14:span);
  const sections=Math.ceil(span/1.26);

  for(let i=0;i<=sections;i++){
   const offset=span*(i/sections-.5),px=x+(alongX?offset:0),pz=z+(alongX?0:offset);
   box(.14,.78,.14,wood,px,.39,pz,group);
   const cap=cyl(0,.108,.095,'#ad855e',px,.82,pz,group,4);cap.rotation.y=Math.PI/4;
  }
  for(const y of [.29,.59])box(alongX?span:.075,.099,alongX?.075:span,'#c5a27c',x,y,z,group);
 }

 fence('paddockEast',6.82,-.10,4.8,false);
 fence('paddockWest',2.45,-1.33,2.34,false);
 fence('paddockBackLeft',2.91,-2.50,.92,true);
 fence('paddockBackRight',6.43,-2.50,.78,true);
 fence('paddockFront',4.64,2.29,4.36,true);
 // A braced gate rests open along the west fence rather than across the entry.
 const gateZ=-.93;
 for(const y of [.24,.64])box(.07,.08,1.31,'#849987',2.52,y,gateZ,group);
 for(const dz of [-.62,.62])box(.07,.47,.08,'#708874',2.52,.44,gateZ+dz,group);
 const diagonal=box(.07,.071,1.33,'#8da28c',2.52,.44,gateZ,group);diagonal.rotation.x=.31;
 for(const y of [.27,.61])box(.025,.056,.21,'#60665a',2.565,y,gateZ+.54,group);

 // ==========================================
 // AGRANDISSEMENTS DU JARDIN
 // ==========================================

 function gardenBench(id,x,z,front){
  const bench=createOutdoorBench();bench.name=id;bench.position.set(x,0,z);
  bench.rotation.y=front<0?Math.PI:0;bench.scale.z=1.48;group.add(bench);
  barrier(id==='garden-bench'?'gardenBench':id,x,z,1.48,.81);
  visits[id]={object:bench,point:new T.Vector3(x,.015,z+front*1.23),seat:new T.Vector3(x,.466,z+.035*front)};
 }
 if(expansion>=1){
  const benchPad=rounded(2.15,.016,1.35,.007,'#d7c092',-4.1,.004,1.95,group);benchPad.name='gardenBenchPad';
  gardenBench('garden-bench',-4.1,2.43,-1);
 }

 if(expansion>=2){
  const railX=-4.435,railZ=-2.42,span=2.37;
  const railPad=rounded(span+.20,.018,1.40,.008,'#d9bd88',railX,.006,railZ-.24,group);railPad.name='gardenRailPad';
  for(const offset of [-1,0,1])box(.12,.48,.12,wood,railX+offset*(span/2-.06),.24,railZ,group);
  box(span,.095,.095,rail,railX,.36,railZ,group);
  barrier('practiceRail',railX,railZ,span,.14);
  const start=new T.Vector3(railX+span/2+.12,.015,railZ-1.08),end=new T.Vector3(railX-span/2+.32,.015,start.z);
  visits['practice-rail']={object:railPad,species:['pony'],point:start,steps:[end,start.clone(),end.clone()],through:true,pose:'run'};
 }

 if(expansion>=3){
  const tree=createGardenExpansion(3);tree.name='orchard-tree';tree.position.set(-9.18,0,-3.39);group.add(tree);
  furniture.push({id:tree.name,x:tree.position.x,z:tree.position.z,r:.24});
  visits[tree.name]={object:tree,point:new T.Vector3(-8.02,.015,-3.39),face:tree.position};
  for(let i=0;i<5;i++)sphere(.70,.40,.52,'#829c5e',-8.65-i*1.10,.22,-5.62,group).castShadow=false;
 }

 if(expansion>=4){
  gardenBench('meadow-bench',10.98,-3.84,1);
  for(let i=0;i<4;i++)sphere(.72,.42,.52,'#829c5e',9.80+i*1.09,.22,-5.62,group).castShadow=false;
 }

 const sites=ITEMS.filter(item=>item.garden);

 // Planted borders grow with the orchard and meadow, away from equipment footprints.
 const beds=[[-4.7,-5.22,1.4],[.18,-5.18,1.24],[6.62,3.54,.84],[-1.91,.07,.45],[1.24,-.12,.47]];
 if(expansion>=3)beds.push([-8.85,-4.75,1.55],[-10.15,3.93,.78]);
 if(expansion>=4)beds.push([10.67,-4.82,1.35],[10.45,3.95,1.04]);
 const blades=new T.InstancedMesh(new T.ConeGeometry(1,1,3),material('#ffffff'),beds.length*44);
 const blooms=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material('#ffffff'),beds.length*12);
 blades.name='garden-planted-grass';blooms.name='garden-planted-blooms';
 const stem=new T.Object3D(),tint=new T.Color();
 let bladeCount=0,bloomCount=0;
 beds.forEach(([x,z,width],bed)=>{
  for(let i=0;i<44;i++){
   const angle=i*2.399+bed,r=Math.sqrt((i+.5)/44),h=.14+.16*(1+Math.sin(i*2.7))*.5;
   stem.position.set(x+Math.cos(angle)*r*width,h*.48,z+.41*Math.sin(angle)*r);
   if(nearCourse(stem.position.x,stem.position.z))continue;
   stem.rotation.set(.16*Math.sin(i),angle,.26*Math.cos(i));
   stem.scale.set(.043,h,.026);stem.updateMatrix();
   blades.setMatrixAt(bladeCount,stem.matrix);blades.setColorAt(bladeCount++,tint.set(['#76894e','#8d9f63','#667f53'][i%3]));
   if(i<12){
    stem.position.y+=h*.47;stem.scale.set(.048,.038,.045);stem.updateMatrix();
    blooms.setMatrixAt(bloomCount,stem.matrix);blooms.setColorAt(bloomCount++,tint.set(['#e4bf79','#c4a4b9','#ebe2be'][bed%3]));
   }
  }
 });
 blades.count=bladeCount;blooms.count=bloomCount;
 blades.receiveShadow=true;blooms.receiveShadow=true;group.add(blades,blooms);

 for(let i=0;i<22;i++){
  const x=(i%2===0?-1:1)*(2.06+(i*.37)%1.4),z=-3.1+(i*.51)%6.4;

  if(nearCourse(x,z)||sites.some(({garden})=>Math.abs(x-garden.x)<garden.width/2+.16&&Math.abs(z-garden.z)<garden.depth/2+.16))continue;

  cyl(.009,.013,.13,'rgb(87, 136, 76)',x,.064,z,group);
  sphere(.045,.037,.045,i%3===0?'rgb(244, 224, 146)':'rgb(247, 224, 223)',x,.139,z,group);
 }

 // Accessoires achetés dans la boutique.

 for(const item of sites){
  if(!equipped.includes(item.id)||expansion<(item.garden.expansion??0))continue;

  const {x,z}=item.garden,prop=createGardenItem(item.id);

  prop.position.set(x,0,z);group.add(prop);
  prop.updateWorldMatrix(true,false);

  const point=(dx,dz,y=.015)=>new T.Vector3(x+dx,y,z+dz);
  const footprint=object=>{
   const {min,max}=new T.Box3().setFromObject(object);
   furniture.push({id:object===prop?item.id:item.id+'-'+object.name,shape:'rect',minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z});
  };
  if(item.id==='garden-agility'){
   for(let i=0;i<3;i++)footprint(prop.getObjectByName('slalom-'+i));
   visits[item.id]={species:['dog'],object:prop,point:point(-1.06,2.52),through:true,pose:'run',
    steps:[point(-1.06,2),point(-1.06,1),point(1.06,1),point(1.06,0),point(1.06,-1),point(-1.06,-1),point(-1.06,-2),point(-1.06,-2.52)]};
  }else footprint(prop);

  if(item.id==='garden-flowers')visits[item.id]={object:prop,point:point(.33,1.04),face:prop.position};
  if(item.id==='garden-fountain')visits[item.id]={object:prop,point:point(0,-1.28),face:prop.position};
  if(item.id==='garden-pergola'){
   roofs.push({minX:x-.88,maxX:x+.88,minZ:z-.64,maxZ:z+.64});
   visits[item.id]={object:prop,point:point(0,1.32),steps:[point(0,.27)],enterProp:true};
  }
  if(item.id==='garden-kennel'){
   roofs.push({minX:x-.68,maxX:x+.68,minZ:z-.72,maxZ:z+.72});
   visits[item.id]={species:['dog'],object:prop,point:point(0,1.58),steps:[point(0,.64,.131),point(0,-.12,.131)],enterProp:true};
  }
  if(item.id==='garden-tunnel')visits[item.id]={species:['cat','dog','rabbit'],object:prop,point:point(0,1.83),steps:[point(0,-1.83)],through:true,enterProp:true};
  if(item.id==='garden-cat-tree')visits[item.id]={species:['cat'],object:prop,point:point(0,1.43),steps:[point(0,.64,.257),point(0,.11,.537),point(0,-.48,.847)],enterProp:true,pose:'run',hop:true};
  if(item.id==='garden-birdbath')visits[item.id]={object:prop,point:point(-1.18,0),face:prop.position};
  if(item.id==='garden-lavender')visits[item.id]={object:prop,point:point(0,1.17),face:prop.position};
 }

 if(courseSite){
  const course=new T.Group();course.name='garden-kaninhop';group.add(course);
  course.position.set(courseSite.x,0,courseSite.z);
  course.rotation.y=-Math.PI/2;
  const point=x=>new T.Vector3(course.position.x,.015,course.position.z+x);
  rounded(courseSite.depth,.012,.73,.006,'#d7c295',0,.009,0,course).castShadow=false;
  const bars=[[.74,.11,'#cc8e76'],[-.04,.14,'#729f91'],[-.82,.17,'#9185ae']];
  for(const [index,[x,height,color]] of bars.entries()){
   for(const side of [-1,1]){
    rounded(.18,.034,.15,.014,'#ae805e',x,.030,side*.32,course);
    rounded(.070,height+.04,.07,.015,'#ecdcb8',x,(height+.06)/2,side*.32,course);
   }
   for(let band=0;band<7;band++){
    box(.036,.037,.091,band%2?'#f7e7c7':color,x,height,(band-3)*.091,course);
   }
   barrier('kaninhop-hurdle-'+index,course.position.x,course.position.z+x,.79,.16);
  }
  const hurdles=bars.map(([x],index)=>({
   takeoff:point(x+.35),landing:point(x-.35),rise:.24+index*.047
  }));
  for(const x of [1.32,-1.37]){
   for(let i=0;i<6;i++)box(.032,.009,.085,i%2?'#83a491':'#faf0ce',x,.020,(i-2.5)*.085,course).castShadow=false;
  }
  visits[course.name]={object:course,species:['rabbit'],point:point(1.37),hurdles,finish:point(-1.37)};
 }

 const ball=createToyBall(equipped);ball.position.set(.8,.12,1.8);group.add(ball);
 placeSpeciesToys(group,visits,equipped,'garden');

 const target=new T.Mesh(new T.RingGeometry(.16,.19,32),new T.MeshBasicMaterial({color:'#588357',side:T.DoubleSide}));

 target.rotation.x=-Math.PI/2;target.visible=false;group.add(target);

 let breezeTime=0;
 return {
  group,
  outdoor:true,
  update(dt){
   breezeTime+=dt;
   for(const crown of crowns)crown.rotation.z=.022*Math.sin(breezeTime*1.3+crown.parent.position.x);
  },
  finishes:createRoomFinishes(group,roomFinishes),
  width:bounds.maxX-bounds.minX,
  centerX,
  furniture,
  visits,
  roofs,
  ball,
  target,
  bounds
 };
}
