import * as T from '../../vendor/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
const colors={cream:'rgb(249, 238, 220)',wood:'rgb(183, 133, 87)',sage:'rgb(142, 170, 141)',clay:'rgb(197, 113, 83)',white:'rgb(251, 248, 237)',wall:'rgb(230, 225, 211)'};
const material=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});
function rounded(w,h,d,r,color,x,y,z,parent){
 const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/3,h/3,d/3)),material(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function box(w,h,d,color,x,y,z,parent){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(rx,ry,rz,color,x,y,z,parent){const m=new T.Mesh(new T.SphereGeometry(1,16,12),material(color));m.scale.set(rx,ry,rz);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cyl(rt,rb,h,color,x,y,z,parent,segments=32){const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,segments),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function torus(r,t,color,x,y,z,parent){const m=new T.Mesh(new T.TorusGeometry(r,t,10,40),material(color));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=true;parent.add(m);return m;}
function woodTexture(){const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d');const tones=['#cda57d','#d5b08a','#c8a07b','#d9b791','#cba37d'];let seed=17;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 for(let y=0;y<512;y+=64){ctx.fillStyle=tones[(y/64)%tones.length];ctx.fillRect(0,y,512,64);ctx.fillStyle='#946d4b44';ctx.fillRect(0,y,512,2);for(let i=0;i<35;i++){let yy=y+rand()*62;ctx.strokeStyle=rand()>.5?'#946c4530':'#fff4d82a';ctx.lineWidth=rand()+.4;ctx.beginPath();ctx.moveTo(0,yy);ctx.bezierCurveTo(170,yy+(rand()-.5)*8,340,yy+(rand()-.5)*5,512,yy);ctx.stroke();}const x=(y%128===0?170:380);ctx.fillStyle='#8c65444a';ctx.fillRect(x,y,1.7,64);}
 const t=new T.CanvasTexture(c,undefined,T.RepeatWrapping,T.RepeatWrapping);t.colorSpace=T.SRGBColorSpace;t.repeat.set(2.5,1.6);t.anisotropy=4;return t;}
function rugTexture(){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#d5debc';ctx.fillRect(0,0,256,256);for(let i=0;i<256;i+=4){ctx.fillStyle=i%8?'#dce4c7':'#bccaa3';ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
function plant(x,z,parent){
 cyl(.23,.18,.31,colors.clay,x,.155,z,parent);cyl(.21,.21,.025,'rgb(104, 77, 52)',x,.32,z,parent);
 for(let i=0;i<11;i++){const a=i*2.399, y=.57+(i%4)*.085, r=.14+(i%3)*.06;const leaf=sphere(.105,.025,.23,i%2?'rgb(98, 143, 97)':'rgb(121, 156, 101)',x+Math.cos(a)*r,y,z+Math.sin(a)*r,parent);leaf.rotation.set(.45*Math.sin(a),a,.6*Math.cos(a));const stem=cyl(.012,.012,y-.31,'rgb(101, 124, 78)',x+Math.cos(a)*r*.35,(y+.31)/2,z+Math.sin(a)*r*.35,parent,8);stem.rotation.z=-Math.cos(a)*.25;}
}
function bowl(x,z,color,parent,water=false){
 const group=new T.Group();group.position.set(x,0,z);group.scale.set(.80,1,.80);parent.add(group);
 const pts=[new T.Vector2(.03,.02),new T.Vector2(.23,.02),new T.Vector2(.31,.075),new T.Vector2(.32,.14),new T.Vector2(.29,.145),new T.Vector2(.24,.065),new T.Vector2(.03,.065)];
 const mesh=new T.Mesh(new T.LatheGeometry(pts,40),material(color,.4));mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);torus(.30,.017,color,0,.137,0,group);
 const fill=new T.Group();group.add(fill);let surface=null;
 if(water){surface=cyl(.236,.23,.012,'rgb(148, 207, 226)',0,.097,0,fill);surface.material.roughness=.15;surface.material.metalness=.05;}
 else for(let i=0;i<21;i++){const a=i*2.399,r=.20*Math.sqrt(i/21);sphere(.035,.024,.027,i%3?'rgb(179, 123, 72)':'rgb(132, 84, 49)',Math.cos(a)*r,.082+(i%3)*.008,Math.sin(a)*r,fill);}
 const result={group,fill,level:0,radius:.256,inner:.192,point:new T.Vector3(x,0,z+.55),setLevel(value){
  this.level=T.MathUtils.clamp(value,0,1);fill.visible=this.level>.015;
  if(surface){surface.position.y=.069+.035*this.level;surface.scale.x=surface.scale.z=.92+.08*this.level;}
  else{const count=Math.ceil(this.level*fill.children.length);fill.children.forEach((pellet,i)=>pellet.visible=i<count);}
 }};
 result.setLevel(water?1:0);return result;

}
function picture(x,y,w,h,parent,color){
 box(w+.07,h+.07,.045,'rgb(146, 106, 73)',x,y,-3.04,parent);
 box(w,h,.048,'rgb(252, 243, 223)',x,y,-3.008,parent);
 const shape=new T.Shape();shape.moveTo(-w*.38,-h*.33);shape.lineTo(-w*.16,h*.2);shape.lineTo(w*.03,-h*.05);shape.lineTo(w*.19,h*.13);shape.lineTo(w*.39,-h*.33);shape.closePath();
 const art=new T.Mesh(new T.ShapeGeometry(shape),material(color));art.position.set(x,y,-2.974);parent.add(art);
 const sun=new T.Mesh(new T.CircleGeometry(w*.085,28),material('rgb(215, 172, 96)'));sun.position.set(x+w*.16,y+h*.24,-2.968);parent.add(sun);
}
export function createRoom(scene,{expansion=0,equipped=[],count=1}={}){
 const group=new T.Group();scene.add(group);const has=id=>equipped.includes(id);
 const left=expansion>=1?2.8:0,right=expansion>=2?3.6:0,width=7.5+left+right,mid=(right-left)/2;
 const floor=new T.Mesh(new T.BoxGeometry(width,.16,6.6),new T.MeshStandardMaterial({map:woodTexture(),roughness:.88}));floor.position.set(mid,-.085,-.05);floor.receiveShadow=true;group.add(floor);
 box(width+.05,.18,6.65,'rgb(162, 123, 86)',mid,-.24,-.05,group);
 // Open-front room, with a bright window on the rear wall.
 const wall=box(width,2.95,.16,colors.wall,mid,1.48,-3.24,group);wall.castShadow=false;box(width,.14,.08,'rgb(245, 235, 217)',mid,.068,-3.12,group);
 const side=box(.16,2.95,6.5,'rgb(211, 220, 203)',3.8+right,1.48,-.05,group);side.castShadow=false;box(.07,.14,6.5,'rgb(245, 235, 217)',3.68+right,.068,-.05,group);
 // Window with a sunlit blue sky and divided frame.
 box(2.08,1.45,.065,'rgb(234, 227, 210)',1.11,1.85,-3.065,group);
 const sky=new T.Mesh(new T.PlaneGeometry(1.86,1.23),new T.MeshBasicMaterial({color:'rgb(184, 220, 240)'}));sky.position.set(1.11,1.85,-3.018);group.add(sky);
 const hill=new T.Mesh(new T.CircleGeometry(.65,32,0,Math.PI),new T.MeshBasicMaterial({color:'rgb(168, 199, 162)'}));hill.position.set(.9,1.25,-3.013);group.add(hill);
 const moon=new T.Mesh(new T.CircleGeometry(.12,32),new T.MeshBasicMaterial({color:'rgb(233, 239, 255)',transparent:true,opacity:0}));moon.position.set(1.63,2.23,-3.006);group.add(moon);
 const stars=new T.Group();stars.visible=false;for(let i=0;i<8;i++){const star=new T.Mesh(new T.CircleGeometry(.011+(i%3)*.004,8),new T.MeshBasicMaterial({color:'rgb(186, 214, 255)'}));star.position.set(.27+(i*.247)%1.63,1.67+(i*.191)%.65,-3.009);stars.add(star);}group.add(stars);
 box(.055,1.25,.04,'rgb(248, 242, 231)',1.11,1.85,-2.98,group);box(1.88,.055,.04,'rgb(248, 242, 231)',1.11,1.85,-2.98,group);
 rounded(2.19,.075,.22,.025,'rgb(247, 240, 226)',1.11,1.11,-2.98,group);
 // Curtains hung at both sides.
 const curtains=[];
 for(const x of [.02,2.20]){const curtain=new T.Group();curtain.position.set(x,0,0);group.add(curtain);for(let i=0;i<5;i++)rounded(.10,1.54,.12,.04,i%2?'rgb(212, 166, 116)':'rgb(226, 190, 144)',(i-2)*.085,1.83,-2.91,curtain);curtains.push(curtain);}
 const rail=cyl(.029,.029,2.52,'rgb(162, 124, 82)',1.11,2.64,-2.85,group);rail.rotation.z=Math.PI/2;
 // Sofa, upholstered in sage green, cushions and a knitted accent throw.
 const sofa=new T.Group();sofa.position.set(-1.65,0,-2.34);group.add(sofa);
 for(const x of [-.88,.88])for(const z of [-.3,.3])cyl(.045,.055,.17,'rgb(141, 103, 67)',x,.09,z,sofa,12);
 rounded(2.26,.39,.87,.12,(has('cushion')?'rgb(66, 100, 122)':'rgb(113, 143, 115)'),0,.31,0,sofa);
 rounded(2.17,.73,.26,.12,(has('cushion')?'rgb(88, 123, 144)':'rgb(132, 159, 130)'),0,.66,-.34,sofa);
 for(const x of [-.52,.52])rounded(1.03,.22,.67,.085,(has('cushion')?'rgb(115, 148, 166)':'rgb(155, 177, 147)'),x,.60,.05,sofa);
 for(const x of [-1.03,1.03])rounded(.28,.50,.84,.105,(has('cushion')?'rgb(82, 118, 139)':'rgb(120, 151, 117)'),x,.65,0,sofa);
 const pillow=rounded(.43,.43,.15,.10,'rgb(224, 181, 127)',-.58,.87,-.23,sofa);pillow.rotation.z=.17;
 const pillow2=rounded(.38,.38,.16,.10,'rgb(233, 223, 202)',.63,.84,-.23,sofa);pillow2.rotation.z=-.2;
 rounded(.50,.055,.65,.02,'rgb(201, 139, 101)',.40,.73,.08,sofa);
 picture(-2.2,1.94,.69,.65,group,'rgb(131, 161, 125)');picture(-1.32,1.94,.61,.53,group,'rgb(191, 142, 105)');
 // Small table, plant, books.
 cyl(.37,.37,.075,'rgb(182, 135, 86)',-3.0,.62,-1.7,group);for(let i=0;i<3;i++){const a=i*Math.PI*2/3;cyl(.035,.045,.58,'rgb(170, 121, 75)',-3+Math.cos(a)*.23,.29,-1.7+Math.sin(a)*.23,group,12);}
 rounded(.27,.065,.19,.015,'rgb(232, 200, 143)',-2.98,.70,-1.68,group);
 rounded(.23,.055,.17,.015,'rgb(114, 151, 141)',-2.95,.75,-1.69,group);
 plant(3.2,-2.68,group);if(has('plant')){plant(-3.12,-.60,group);plant(3.02,2.64,group);picture(-.58,1.94,.45,.32,group,'rgb(106, 156, 116)');}
 // Woven elliptical rug.
 const rug=new T.Mesh(new T.CircleGeometry(1,80),new T.MeshStandardMaterial({map:rugTexture(),color:has('rug')?'rgb(221, 147, 109)':'rgb(255, 255, 255)',roughness:1}));rug.rotation.x=-Math.PI/2;rug.scale.set(2.15,1.65,1);rug.position.set(0,.012,.42);rug.receiveShadow=true;group.add(rug);
 const ring=new T.Mesh(new T.RingGeometry(.93,.975,80),material(has('rug')?'rgb(184, 126, 91)':'rgb(185, 201, 156)'));ring.rotation.x=-Math.PI/2;ring.scale.set(2.15,1.65,1);ring.position.set(0,.016,.42);group.add(ring);
 // A larger soft bed: the animal can enter from the front and actually lie on it.
 const beds=[],extensionFurniture=[],extensionSurfaces=[];
 function makeBed(x,z,rotation=0){
  const bed=new T.Group();bed.position.set(x,0,z);bed.rotation.y=rotation;group.add(bed);
  rounded(2.04,.17,1.22,.22,has('bed')?'rgb(113, 141, 158)':'rgb(183, 141, 104)',0,.085,0,bed);
  rounded(1.86,.13,1.05,.20,has('bed')?'rgb(212, 229, 232)':'rgb(227, 199, 165)',0,.205,0,bed);
  rounded(2.00,.23,.22,.085,has('bed')?'rgb(96, 123, 139)':'rgb(167, 123, 88)',0,.26,-.53,bed);
  for(const a of [-.94,.94])rounded(.20,.20,1.07,.08,has('bed')?'rgb(96, 123, 139)':'rgb(167, 123, 88)',a,.24,0,bed);
  rounded(.41,.07,.45,.045,has('bed')?'rgb(173, 203, 209)':'rgb(204, 164, 125)',-.58,.29,-.16,bed);
  beds.push({group:bed,point:new T.Vector3(x,.263,z),approach:new T.Vector3(x+Math.sin(rotation)*1.36,.015,z+Math.cos(rotation)*1.36),angle:-Math.PI/2+rotation,rotation});
 }
 makeBed(1.88,-2.02);if(count>=2)makeBed(-1.65,2.60,Math.PI);
 if(expansion>=1){
  // Extension 1: a narrow, warm reading/rest nook with an orthogonal woven rug.
  const mat=rounded(2.14,.026,2.50,.06,'rgb(154, 181, 173)',-4.88,.006,-.34,group);mat.receiveShadow=true;
  for(let k=0;k<8;k++)box(2.02,.005,.028,'rgb(192, 208, 193)',-4.88,.022,-1.43+k*.30,group);
  extensionSurfaces.push({shape:'rect',x:-4.88,z:-.34,hx:1.07,hz:1.25,y:.025});
  const shelf=new T.Group();shelf.position.set(-5.0,0,-2.76);group.add(shelf);
  rounded(2.05,1.15,.08,.025,'rgb(157, 115, 79)',0,.61,-.18,shelf);
  for(const x of [-.98,.98])rounded(.09,1.15,.44,.03,'rgb(157, 115, 79)',x,.61,0,shelf);
  rounded(2.05,.08,.44,.025,'rgb(157, 115, 79)',0,1.17,0,shelf);
  for(const yy of [.27,.65,1.03])rounded(1.90,.055,.47,.02,'rgb(192, 153, 106)',0,yy,.04,shelf);
  const books=['rgb(146, 116, 95)','rgb(121, 150, 141)','rgb(198, 152, 108)','rgb(132, 152, 173)','rgb(215, 203, 176)'];
  for(let row=0;row<2;row++)for(let k=0;k<7;k++)rounded(.15,.23+(k%3)*.035,.25,.018,books[(row+k)%books.length],-.79+k*.20,.40+row*.38,.10,shelf);
  rounded(.45,.23,.33,.06,'rgb(217, 199, 170)',.64,.40,.10,shelf);
  picture(-5.0,2.07,1.22,.84,group,'rgb(115, 151, 136)');
  plant(-6.02,-1.90,group);
  extensionFurniture.push({id:'readingShelf',shape:'rect',minX:-6.025,maxX:-3.975,minZ:-3.00,maxZ:-2.50},{id:'readingPlant',x:-6.02,z:-1.90,r:.29});
  if(count>=3)makeBed(-4.75,1.84,Math.PI);
 }
 if(expansion>=2){
  // Extension 2: a wider, open play area, round rug and colourful toy storage.
  const rugPlay=new T.Mesh(new T.CircleGeometry(1,64),material('rgb(215, 174, 118)'));rugPlay.rotation.x=-Math.PI/2;rugPlay.scale.set(1.55,1.23,1);rugPlay.position.set(4.99,.016,-.63);rugPlay.receiveShadow=true;group.add(rugPlay);
  const border=new T.Mesh(new T.RingGeometry(.87,.94,64),material('rgb(241, 215, 168)'));border.rotation.x=-Math.PI/2;border.scale.set(1.55,1.23,1);border.position.set(4.99,.020,-.63);group.add(border);
  extensionSurfaces.push({shape:'ellipse',x:4.99,z:-.63,hx:1.55,hz:1.23,y:.021});
  rounded(1.78,.53,.58,.08,'rgb(140, 170, 171)',5.55,.29,-2.66,group);
  for(const i of [-1,0,1])rounded(.43,.34,.12,.04,['rgb(226, 194, 147)','rgb(200, 136, 110)','rgb(220, 205, 164)'][i+1],5.55+i*.54,.30,-2.32,group);
  sphere(.16,.16,.16,'rgb(223, 164, 87)',5.03,.72,-2.61,group);
  sphere(.13,.13,.13,'rgb(134, 168, 179)',5.41,.69,-2.61,group);
  rounded(.39,.15,.23,.04,'rgb(199, 108, 89)',5.90,.65,-2.62,group);
  picture(5.47,1.90,.95,.76,group,'rgb(194, 139, 107)');picture(6.52,2.21,.56,.58,group,'rgb(125, 157, 137)');
  plant(6.88,-2.55,group);
  extensionFurniture.push({id:'playStorage',shape:'rect',minX:4.64,maxX:6.45,minZ:-2.99,maxZ:-2.28},{id:'playPlant',x:6.88,z:-2.55,r:.29});
  if(count>=4)makeBed(6.08,1.10,-Math.PI/2);
 }
 // A small wall lamp: a visible shade that switches off at bedtime.
 box(.18,.22,.07,'rgb(157, 119, 81)',2.87,1.75,-3.02,group);
 const lampShade=new T.Mesh(new T.CylinderGeometry(.15,.26,.30,24,1,true),new T.MeshStandardMaterial({color:'rgb(245, 223, 186)',emissive:'rgb(255, 204, 137)',emissiveIntensity:.75,side:T.DoubleSide,roughness:.8}));lampShade.position.set(2.87,1.66,-2.88);group.add(lampShade);
 // Wash station with a washable mat, folded towels and a brush (not in the walking corridor).
 const washMat=rounded(1.72,.035,1.25,.04,(has('groom')?'rgb(141, 183, 208)':'rgb(170, 198, 197)'),2.34,.025,1.72,group);
 for(let i=0;i<4;i++)rounded(.33,.075,.39,.025,i%2?'rgb(234, 240, 223)':'rgb(144, 185, 190)',3.04,.073+i*.071,2.33,group);
 const brush=new T.Group();brush.position.set(3.04,.43,2.33);group.add(brush);
 rounded(.30,.075,.17,.025,'rgb(211, 161, 111)',0,0,0,brush);
 rounded(.17,.065,.08,.022,'rgb(211, 161, 111)',.19,0,0,brush);
 for(let x=-2;x<=2;x++)for(let z=-1;z<=1;z++)cyl(.009,.009,.05,'rgb(228, 221, 202)',x*.045,-.06,z*.045,brush,6);
 // Toy chest and small blanket.
 rounded(.75,.40,.48,.06,'rgb(178, 139, 97)',3.13,.21,.5,group);rounded(.76,.11,.5,.04,'rgb(209, 173, 127)',3.13,.45,.5,group);rounded(.19,.08,.04,.018,'rgb(240, 221, 169)',3.13,.36,.755,group);
 const food=bowl(-2.42,-.45,has('bowls')?'rgb(228, 198, 169)':'rgb(197, 120, 89)',group);const water=bowl(-2.42,1.20,has('bowls')?'rgb(180, 216, 220)':'rgb(106, 155, 158)',group,true); 
 const ball=new T.Mesh(new T.SphereGeometry(.12,24,16),material('rgb(217, 135, 82)',.45));ball.position.set(1.35,.12,1.65);ball.castShadow=true;group.add(ball);
 if(has('toys')){sphere(.18,.12,.17,'rgb(228, 182, 93)',2.78,.13,.92,group);rounded(.34,.10,.12,.04,'rgb(183, 209, 229)',2.97,.075,1.12,group);sphere(.095,.095,.095,'rgb(243, 219, 186)',2.78,.085,1.12,group);}
 for(const angle of [0,Math.PI/2]){const stripe=new T.Mesh(new T.TorusGeometry(.119,.012,8,36),material('rgb(246, 212, 154)'));stripe.rotation.set(angle,0,0);ball.add(stripe);}
 const target=new T.Mesh(new T.RingGeometry(.16,.19,32),new T.MeshBasicMaterial({color:'rgb(107, 150, 107)',transparent:true,opacity:.8,side:T.DoubleSide}));target.rotation.x=-Math.PI/2;target.position.y=.024;target.visible=false;group.add(target);
 // A quiet corner with a box open toward the room and a low cushion.
 const carton=new T.Group();carton.position.set(-3.13,0,.33);group.add(carton);
 const cardboard='rgb(183, 135, 85)',trim='rgb(210, 165, 108)';
 box(1.05,.035,1.08,cardboard,0,.005,0,carton);
 box(.045,.76,1.08,cardboard,-.50,.38,0,carton);
 for(const z of [-.52,.52])box(1.05,.76,.045,cardboard,0,.38,z,carton);
 box(1.05,.045,1.08,trim,0,.76,0,carton);
 box(.17,.007,1.05,cardboard,-.18,.786,0,carton);
 const cushion=rounded(1.68,.09,1.10,.044,has('cushion')?'rgb(144, 176, 191)':'rgb(222, 168, 130)',.16,.045,1.90,group);
 const rainGeometry=new T.BufferGeometry(),rainPositions=new Float32Array(20*6);
 rainGeometry.setAttribute('position',new T.BufferAttribute(rainPositions,3).setUsage(T.DynamicDrawUsage));
 const rain=new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:'rgb(235, 248, 255)',transparent:true,opacity:.72}));
 rain.position.set(1.11,1.85,-3.004);rain.frustumCulled=false;rain.visible=false;group.add(rain);
 const visits={
  carton:{species:'cat',object:carton,point:new T.Vector3(-1.99,.015,.33),inside:new T.Vector3(-3.13,.027,.33)},
  cushion:{species:'dog',object:cushion,point:new T.Vector3(.16,.103,1.90)},
  window:{object:sky,point:new T.Vector3(.18,.015,-.88),lookAt:sky.position}
 };
 const cushionSurface={x:.16,z:1.90,hx:.78,hz:.49,y:.09};
 let rainTime=0;
 function animateRain(dt){
  rainTime=(rainTime+dt)%20;
  for(let i=0;i<20;i++){
   const x=-.87+(i*.317)%1.70,y=.59-((i*.367+rainTime*.55)%1.17),length=Math.min(.09,.60+y),j=i*6;
   rainPositions.set([x,y,0,x-.027,y-length,0],j);
  }
  rainGeometry.attributes.position.needsUpdate=true;
 }
 // Footprints match actual furniture dimensions; padding depends on animal size.
 const rect=(id,x,z,hx,hz)=>({id,shape:'rect',minX:x-hx,maxX:x+hx,minZ:z-hz,maxZ:z+hz});
 const furniture=[rect('carton',-3.13,.33,.525,.54),rect('toyChest',3.13,.5,.38,.28),rect('sofa',-1.65,-2.34,1.17,.46),rect('towels',3.04,2.33,.18,.21),{id:'table',x:-3,z:-1.7,r:.37},{id:'plant',x:3.2,z:-2.68,r:.29},...beds.map((b,i)=>rect('bed'+i,b.point.x,b.point.z,.61+.41*Math.abs(Math.cos(b.rotation)),.61+.41*Math.abs(Math.sin(b.rotation)))),...extensionFurniture];
 if(has('plant'))furniture.push({id:'plantLeft',x:-3.12,z:-.60,r:.29},{id:'plantRight',x:3.02,z:2.64,r:.29});
 if(has('toys'))furniture.push(rect('toys',2.88,1.02,.22,.21));
 return {group,floor,width,food,water,ball,beds,furniture,extensionSurfaces,visits,cushionSurface,rain,animateRain,bounds:{minX:-2.70-left,maxX:2.70+right,minZ:-1.55,maxZ:2.37},washMat,washPoint:new T.Vector3(2.34,.045,1.72),brush,brushHome:brush.position.clone(),sky,hill,moon,stars,curtains,lampShade,target};
}

export function createGarden(scene){
 const group=new T.Group();scene.add(group);
 box(14,.14,13,'rgb(151, 185, 125)',0,-.077,0,group);
 rounded(3.2,.018,8.5,.008,'rgb(215, 187, 142)',.15,.003,-.45,group);
 for(const [x,z,height] of [[-5,-3,2.7],[-2.8,-4.5,2.3],[2.3,-4.65,2.8],[5.3,-2.8,2.4],[-5.5,2.6,2.2],[5.6,3,2.5]]){
  cyl(.10,.18,height*.72,'rgb(137, 103, 72)',x,height*.36,z,group,12);
  sphere(.88,height*.40,.82,'rgb(103, 154, 96)',x,height*.81,z,group);
  sphere(.65,height*.32,.64,'rgb(123, 173, 105)',x+.42,height*.76,z-.15,group);
 }
 for(let i=0;i<17;i++){
  const x=-5.4+i*.67;box(.095,.66,.11,'rgb(174, 143, 102)',x,.32,-4.15,group);
 }
 for(const y of [.23,.47])box(11.25,.085,.085,'rgb(198, 165, 121)',0,y,-4.15,group);
 for(let i=0;i<22;i++){
  const x=(i%2===0?-1:1)*(2.06+(i*.37)%1.4),z=-3.1+(i*.51)%6.4;
  cyl(.009,.013,.13,'rgb(87, 136, 76)',x,.064,z,group,6);
  sphere(.045,.037,.045,i%3===0?'rgb(244, 224, 146)':'rgb(247, 224, 223)',x,.139,z,group);
 }
 return {group,outdoor:true,bounds:{minX:-3.35,maxX:3.35,minZ:-3.30,maxZ:3.40}};
}
