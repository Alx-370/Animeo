import * as T from '../../vendor/three.module.js';

const {clamp,lerp,smoothstep}=T.MathUtils;

function joint(parent,name,x,y,z){
 const group=new T.Group();
 group.name=name;
 group.position.set(x,y,z);
 parent.add(group);
 return group;
}

function furTextures(){
 const size=256,relief=new Uint8Array(size*size*4),albedo=new Uint8Array(relief.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size*2*Math.PI,v=y/size*2*Math.PI;
  const curl=.86*Math.sin(v*2+u*5)+.46*Math.sin(v*5-u*9);
  const strands=Math.sin(u*51+curl)+.56*Math.sin(u*83-v*3+curl);
  const clumps=Math.sin(u*17+Math.sin(v*4+u*3))*.22;
  const grain=(strands+clumps)*(.83+.17*Math.sin(v*11+u*31));
  const offset=(y*size+x)*4,value=235+grain*11;
  relief[offset]=relief[offset+1]=relief[offset+2]=128+grain*50;
  albedo[offset]=albedo[offset+1]=albedo[offset+2]=value;
  relief[offset+3]=albedo[offset+3]=255;
 }
 return [albedo,relief].map(data=>{
  const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
  texture.wrapS=texture.wrapT=/** @type {T.Texture['wrapT']} */ (T.RepeatWrapping);
  texture.generateMipmaps=true;
  texture.minFilter=/** @type {T.Texture['minFilter']} */ (T.LinearMipmapLinearFilter);
  texture.magFilter=/** @type {T.Texture['magFilter']} */ (T.LinearFilter);
  texture.needsUpdate=true;
  return texture;
 });
}

// Paint gradients directly onto the curved surface so markings follow the joints.
function furMesh(parent,material,fibreMaterial,position,scale,{base,light,pink,length=.005,strands=0,kind='plain',skin}){
 const geometry=new T.SphereGeometry(1,36,26);
 const points=geometry.attributes.position;
 const colors=[];
 const tint=(x,y,z,target)=>{
  let pale=0;
  if(kind==='body')pale=(1-smoothstep(y,-.83,-.23))*(.50+.34*smoothstep(z,-.62,.65));
  if(kind==='head')pale=(1-smoothstep(y,-.61,-.07))*smoothstep(z,.08,.92);
  if(kind==='paw')pale=.47+.28*smoothstep(z,-.15,.85);
  target.copy(base).lerp(light,pale);
  if(kind==='ear'){
   const inner=smoothstep(z,.25,.78)*smoothstep(y,-.79,-.56)*(1-smoothstep(y,.83,.99));
   target.lerp(pink,inner*.85);
  }
  return target.multiplyScalar(.94+.095*smoothstep(y,-1,1));
 };
 function surface(x,y,z,target){
  let width=1,height=1,depth=1,shift=0;
  if(kind==='body'){
   const front=smoothstep(z,-.78,.74);
   width=1-.32*front;
   height=1-.18*front;
   shift=.12*front;
  }else if(kind==='head'){
   const muzzle=smoothstep(z,.13,.95);
   width=1-.20*muzzle;
   height=1-.08*muzzle;
   shift=-.22*muzzle;
  }else if(kind==='foreleg'||kind==='hindleg'){
   const shoulder=smoothstep(y,-.89,.59);
   width=lerp(kind==='hindleg'?.39:.67,1,shoulder);
   depth=lerp(kind==='hindleg'?.31:.62,1,shoulder);
   z+=kind==='hindleg'?.18*shoulder:0;
  }else if(kind==='ear'){
   width=.87+.23*smoothstep(y,-.82,.25)-.22*smoothstep(y,.42,1);
   depth=1-.29*smoothstep(y,-.4,1);
   shift=0;
   z-=.15*smoothstep(z,.18,1)*(1-smoothstep(Math.abs(x),.20,.83));
  }
  return target.set(x*scale[0]*width,(y*height+shift)*scale[1],z*scale[2]*depth);
 }
 const value=new T.Vector3(),color=new T.Color();
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
  tint(x,y,z,color);
  colors.push(color.r,color.g,color.b);
  surface(x,y,z,value);
  points.setXYZ(i,value.x,value.y,value.z);
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 function meshFor(buffer,mat){
  if(!skin)return new T.Mesh(buffer,mat);
  const {jointY}=skin;
  const positions=buffer.attributes.position,indices=[],weights=[];
  for(let i=0;i<positions.count;i++){
   const y=positions.getY(i)+position[1];
   const weight=1-smoothstep(y,jointY-.050,jointY+.065);
   indices.push(0,1,0,0);
   weights.push(1-weight,weight,0,0);
  }
  buffer.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  buffer.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const mesh=new T.SkinnedMesh(buffer,mat);
  // The limbs fold and extend well beyond their straight bind pose.
  mesh.frustumCulled=false;
  skin.meshes.push(mesh);
  return mesh;
 }
 const hairSurface=meshFor(geometry,material);
 hairSurface.position.fromArray(position);
 hairSurface.castShadow=hairSurface.receiveShadow=true;
 parent.add(hairSurface);
 if(!strands)return hairSurface;

 // Spread short tapered fibers over the surface. The bump map handles the finer detail.
 const vertices=[],fibreColors=[];
 const normal=new T.Vector3(),flow=new T.Vector3(),side=new T.Vector3();
 const start=new T.Vector3(),bend=new T.Vector3(),tip=new T.Vector3(),finish=new T.Vector3();
 for(let i=0;i<strands;i++){
  const y=1-2*(i+.5)/strands,a=i*2.39996323+.20*Math.sin(i*31.83);
  const ring=Math.sqrt(1-y*y),x=ring*Math.cos(a),z=ring*Math.sin(a);
  if(kind==='ear'&&z>.55&&Math.abs(y)<.76)continue;
  const noise=.5+.5*Math.sin(i*71.37);
  surface(x,y,z,start);
  normal.set(x/scale[0],y/scale[1],z/scale[2]).normalize();
  flow.set(0,kind==='ear'?1:-.65,kind==='ear'?.17:-1);
  flow.addScaledVector(normal,-flow.dot(normal)).normalize();
  side.crossVectors(normal,flow).normalize().multiplyScalar(.00055+.00045*noise);
  const size=length*(.56+.86*noise);
  start.addScaledVector(normal,-.0012);
  bend.copy(start).addScaledVector(flow,size*.44).addScaledVector(normal,size*.30);
  tip.copy(start).addScaledVector(flow,size).addScaledVector(normal,size*.54);
  finish.copy(side).multiplyScalar(.56);
  vertices.push(...start.clone().sub(side),...start.clone().add(side),...bend.clone().add(finish),
   ...start.clone().sub(side),...bend.clone().add(finish),...bend.clone().sub(finish),
   ...bend.clone().sub(finish),...bend.clone().add(finish),...tip);
  tint(x,y,z,color).multiplyScalar(.83+.31*noise);
  for(let n=0;n<9;n++)fibreColors.push(color.r,color.g,color.b);
 }
 const fibres=new T.BufferGeometry();
 fibres.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 fibres.setAttribute('color',new T.Float32BufferAttribute(fibreColors,3));
 fibres.computeVertexNormals();
 const coat=meshFor(fibres,fibreMaterial);
 coat.receiveShadow=true;
 hairSurface.add(coat);
 return hairSurface;
}

function form(parent,material,position,scale){
 const mesh=new T.Mesh(new T.SphereGeometry(1,24,16),material);
 mesh.position.fromArray(position);
 mesh.scale.fromArray(scale);
 mesh.castShadow=mesh.receiveShadow=true;
 parent.add(mesh);
 return mesh;
}

function curve(parent,material,points,radius){
 const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
 const mesh=new T.Mesh(new T.TubeGeometry(path,8,radius,5,false),material);
 parent.add(mesh);
 return mesh;
}

const FRONT_LENGTHS=[.133,.120];
const HIND_LENGTHS=[.146,.146];

function leg(hips,side,sign,rear,fur){
 const upper=new T.Bone(),lower=new T.Bone();
 upper.name=(rear?'Hindleg_':'Foreleg_')+side;
 lower.name=(rear?'Hock_':'Wrist_')+side;
 upper.position.set(sign*(rear?.143:.095),rear?-.093:-.035,rear?-.138:.178);
 hips.add(upper);
 upper.add(lower);
 const lengths=rear?HIND_LENGTHS:FRONT_LENGTHS;
 lower.position.y=-lengths[0];
 const foot=joint(lower,(rear?'Hind_Paw_':'Front_Paw_')+side,0,-lengths[1],0);
 const skin={jointY:-lengths[0],meshes:[]};
 fur(upper,[sign*(rear?.013:0),rear?-.095:-.101,0],
  rear?[.112,.211,.144]:[.052,.167,.063],
  {kind:rear?'hindleg':'foreleg',strands:rear?660:440,length:.008,skin});
 upper.updateWorldMatrix(true,true);
 const skeleton=new T.Skeleton([upper,lower]);
 for(const mesh of skin.meshes)mesh.bind(skeleton,mesh.matrixWorld);
 const pad=fur(foot,[0,.004,rear?.044:.025],[rear?.058:.046,rear?.044:.038,rear?.111:.073],
  {kind:'paw',strands:240});
 pad.userData.groundContact=true;
 return {upper,lower,foot,lengths,rear};
}

// Targets are paw positions relative to the rabbit's root. The hip can pitch and
// compress during the hop while each leg reaches its own planted contact point.
function solveLeg(limb,height,pitch,footY,footZ,footPitch){
 const y=footY-height,z=footZ+.04;
 const c=Math.cos(pitch),s=Math.sin(pitch);
 const dy=y*c+z*s-limb.upper.position.y,dz=z*c-y*s-limb.upper.position.z;
 const [a,b]=limb.lengths;
 const distance=clamp(Math.hypot(dy,dz),Math.abs(a-b)+.001,a+b-.001);
 const aim=Math.atan2(-dz,-dy);
 const offset=Math.acos(clamp((a*a+distance*distance-b*b)/(2*a*distance),-1,1));
 const angle=Math.PI-Math.acos(clamp((a*a+b*b-distance*distance)/(2*a*b),-1,1));
 const sign=limb.rear?-1:1;
 return [aim+sign*offset,-sign*angle,footPitch-pitch-aim-sign*offset+sign*angle];
}

const FRONT_HOME=.203,HIND_HOME=-.165,FRONT_SOLE=.034,HIND_SOLE=.040;
const WALK_STRIDE=.77,RUN_STRIDE=1.07;

function framesForHop(fast){
 const stride=fast?RUN_STRIDE:WALK_STRIDE;
 const frontLand=fast?.64:.60,hindLand=fast?.91:.86;
 const frontLift=fast?.13:.16,hindLift=fast?.32:.34;
 const foot=(phase,home,sole,lift,land,maxHeight)=>{
  const reach=stride*(1-land+lift)*.53;
  if(phase<=lift)return [sole,home+reach-stride*(phase+1-land),0];
  if(phase>=land)return [sole,home+reach-stride*(phase-land),0];
  const flight=(phase-lift)/(land-lift);
  return [sole+Math.sin(Math.PI*flight)*maxHeight,
   lerp(home+reach-stride*(1-land+lift),home+reach,smoothstep(flight,0,1)),
   Math.sin(2*Math.PI*flight)*.26];
 };
 const poses=[];
 for(let frame=0;frame<=48;frame++){
  const phase=frame/48;
  const flex=Math.sin(Math.PI*clamp((phase-.03)/.29,0,1));
  const lift=Math.sin(Math.PI*clamp((phase-hindLift)/(frontLand-hindLift),0,1));
  const release=Math.sin(Math.PI*clamp((phase-.27)/.49,0,1));
  const pitch=-(fast?.32:.22)*release*Math.cos(Math.PI*clamp((phase-.29)/.37,0,1))+.06*flex;
  poses.push({
   time:phase,
   lift:-.037*flex+(fast?.121:.077)*lift+.018*release,
   pitch,head:-pitch*.54,
   ears:(fast?.45:.31)*Math.sin(2*Math.PI*(phase-.22)),
   tail:.20*Math.sin(2*Math.PI*(phase-.34)),
   front:foot(phase,FRONT_HOME,FRONT_SOLE,frontLift,frontLand,fast?.194:.146),
   hind:foot(phase,HIND_HOME,HIND_SOLE,hindLift,hindLand,fast?.198:.139)
  });
 }
 return poses;
}

export function createRabbit(color){
 const scene=new T.Group();
 const base=new T.Color(color);
 const light=base.clone().lerp(new T.Color('#f7ece0'),.66);
 const solids=(color,roughness=.74)=>new T.MeshStandardMaterial({color,roughness});
 const [map,bumpMap]=furTextures();
 const coat=new T.MeshPhysicalMaterial({vertexColors:true,map,bumpMap,
  bumpScale:.006,roughness:.87,sheen:.68,sheenRoughness:.88,sheenColor:new T.Color('#bfaa8e')});
 coat.name='Fur';
 const fibres=coat.clone();
 fibres.bumpMap=null;
 fibres.map=null;
 fibres.side=/** @type {T.Material['side']} */ (T.DoubleSide);
 const pink=base.clone().lerp(new T.Color('#d7a09c'),.80);
 const fur=(parent,position,scale,options)=>furMesh(parent,coat,fibres,position,scale,{base,light,pink,...options});
 const hips=joint(scene,'Hips',0,.320,-.04);
 fur(hips,[0,0,-.048],[.231,.248,.353],{kind:'body',strands:1750,length:.013});
 const tail=joint(hips,'Tail',0,-.012,-.338);
 fur(tail,[0,.014,-.029],[.081,.093,.099],{base:light,strands:330,length:.015});
 const neck=joint(hips,'Neck2',0,.099,.174);
 fur(neck,[0,.006,.007],[.151,.159,.134],{kind:'head',strands:370});
 const head=joint(neck,'Head',0,.080,.110);
 fur(head,[0,.015,.013],[.153,.171,.189],{kind:'head',strands:1470,length:.008});
 const nose=solids('#a47570',.60);
 nose.name='Nose';
 const rim=solids(base.clone().multiplyScalar(.40));
 const eye=solids('#3b241b',.26);
 const pupil=solids('#140e10',.16);
 const reflection=solids('#ecdcc9',.22);
 const lip=solids('#826157');
 const whisker=solids(light.clone().lerp(new T.Color('#bdaea0'),.35));
 const ears=[],limbs=[];
 for(const [sign,side] of [[-1,'L'],[1,'R']]){
  limbs.push(leg(hips,side,sign,false,fur),leg(hips,side,sign,true,fur));
  const ear=joint(head,'Ear_'+side,sign*.066,.131,-.036);
  ear.rotation.set(-.10,sign*.13,-sign*.17);
  fur(ear,[0,.157,.007],[.064,.193,.040],{kind:'ear',strands:610,length:.008});
  ears.push(ear);
  const socket=joint(head,'Eye_'+side,sign*.112,.031,.100);
  socket.rotation.y=sign*.98;
  form(socket,rim,[0,0,0],[.040,.047,.016]);
  form(socket,eye,[0,0,.008],[.034,.041,.018]);
  form(socket,pupil,[0,.001,.020],[.021,.028,.008]);
  form(socket,reflection,[-.008,.013,.026],[.006,.007,.002]).castShadow=false;
  // Small whisker roots and fine swept whiskers on each side of the muzzle.
  for(let i=0;i<4;i++){
   const dy=(i-1.5)*.009;
   curve(head,whisker,[[sign*.049,-.044+dy,.187],[sign*.095,-.044+dy*1.6,.200],[sign*(.155+.012*(i%2)),-.042+dy*2.4,.175]],.00065);
  }
  curve(head,lip,[[0,-.076,.190],[sign*.025,-.082,.187],[sign*.041,-.076,.184]],.0016);
 }
 const snout=form(head,nose,[0,-.032,.197],[.023,.014,.017]);
 snout.rotation.x=.18;
 curve(head,lip,[[0,-.042,.206],[0,-.061,.199],[0,-.076,.190]],.0019);
 const jaw=joint(head,'Jaw',0,-.061,.138);
 curve(jaw,lip,[[-.024,-.020,.045],[0,-.024,.050],[.024,-.020,.045]],.0022);

 function clip(name,duration,poses){
  const times=poses.map((pose,i)=>(pose.time??i/(poses.length-1))*duration);
  const tracks=[];
  const track=(node,path,fn)=>tracks.push(new T.NumberKeyframeTrack(node.name+'.'+path,times,poses.map(fn)));
  track(hips,'position[y]',pose=>hips.position.y+(pose.lift??0));
  track(hips,'rotation[x]',pose=>pose.pitch??0);
  track(neck,'rotation[x]',pose=>pose.neck??0);
  track(head,'rotation[x]',pose=>pose.head??0);
  track(jaw,'rotation[x]',pose=>pose.jaw??0);
  track(tail,'rotation[x]',pose=>pose.tail??0);
  ears.forEach((ear,index)=>{
   track(ear,'rotation[x]',pose=>-.10+(pose.ears??0)*(index===0?1:.84));
   track(ear,'rotation[z]',pose=>ear.rotation.z+(pose.twist??0)*(index===0?1:-1));
  });
  for(const limb of limbs){
   const angles=poses.map(pose=>{
    const foot=limb.rear?pose.hind??[HIND_SOLE,HIND_HOME,0]:pose.front??[FRONT_SOLE,FRONT_HOME,0];
    return solveLeg(limb,hips.position.y+(pose.lift??0),pose.pitch??0,...foot);
   });
   [limb.upper,limb.lower,limb.foot].forEach((node,index)=>track(node,'rotation[x]',(_,frame)=>angles[frame][index]));
  }
  return new T.AnimationClip(name,duration,tracks);
 }
 const rest={};
 const crouch={lift:-.041,pitch:.065,head:.22,ears:.20,twist:.10,front:[FRONT_SOLE,.234,0]};
 const sit={pitch:-.19,head:.08,front:[FRONT_SOLE,.160,0]};
 const sniffToy={lift:-.035,pitch:.10,neck:.67,head:.12,ears:.20,front:[FRONT_SOLE,.221,0]};
 const holdToy={lift:-.041,pitch:.15,neck:.77,head:.25,ears:.23,front:[FRONT_SOLE,.246,0]};
 const animations=[
  clip('Idle',2.6,[rest,{lift:.004,head:-.032,ears:.07,twist:.045},{head:.016,ears:-.06},rest]),
  clip('Walk',.59,framesForHop(false)),
  clip('Run',.43,framesForHop(true)),
  clip('Course_Jump',.54,[
   {...rest,time:0},
   {time:.13,lift:-.023,pitch:-.12,ears:-.09,front:[.079,.232,.12]},
   {time:.43,pitch:-.21,ears:.30,front:[.170,.244,.22],hind:[.120,-.245,-.31]},
   {time:.70,pitch:.10,ears:.23,front:[.126,.31,0],hind:[.145,-.132,.19]},
   {...rest,time:1}
  ]),
  clip('Care_Eat',.82,[{head:.43},{head:.47},{head:.43}]),
  clip('Care_Paw',.68,[rest,{pitch:-.12,ears:.09,front:[.115,.273,.17]},rest]),
  clip('Toy_Nudge',1.75,[
   {...rest,time:0},{...sniffToy,time:.17},{...sniffToy,time:.25,neck:.70,twist:.07},
   {...sniffToy,time:.35,pitch:.20,neck:.80,head:.15,ears:.30},
   {...rest,time:.57,lift:.019,head:-.090,ears:-.18,tail:.20},
   {...rest,time:1}
  ]),
  clip('Toy_Gnaw',.48,[
   holdToy,{...holdToy,neck:.81,head:.27,jaw:.23,ears:.31},
   {...holdToy,head:.17,jaw:.04,twist:.08},
   {...holdToy,head:.26,jaw:.21,ears:.34},holdToy
  ]),
  clip('Care_Happy',.85,[rest,{lift:.077,pitch:-.20,ears:.19,front:[.16,.22,0],hind:[.10,-.15,0]},rest]),
  clip('Care_Shake',.56,[rest,{head:-.17,twist:.30},{head:.09,twist:-.24},rest]),
  clip('Garden_Sniff',.95,[rest,{head:.29,ears:-.16},{head:.22,ears:.07},rest]),
  clip('Sit',1.6,[sit,{...sit,head:.052,ears:.07},sit]),
  clip('Care_Litter',.95,[rest,{lift:-.026,pitch:.09,ears:.12},rest]),
  clip('Care_Lie',.66,[rest,{lift:-.022,head:.10},crouch]),
  clip('Care_Sleep',3,[crouch,{...crouch,lift:-.037,head:.235,ears:.24},crouch]),
  clip('Care_Rise',.70,[crouch,{lift:-.015,head:.11},rest]),
  clip('Care_Hold',1,[rest,{head:.065,ears:-.03},rest])
 ];
 // The unanimated template is also used to determine size and paw clearance.
 for(const track of animations[0].tracks){
  const binding=T.PropertyBinding.create(scene,track.name);
  binding.setValue(track.values,0);
  binding.unbind();
 }
 return {scene,animations};
}

export function rabbitStride(clip){
 return clip.name==='Run'?RUN_STRIDE:clip.name==='Walk'?WALK_STRIDE:0;
}
