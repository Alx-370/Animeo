import * as T from '../../vendor/three.module.js';

const cycle=9.4;
const sparks=56,trail=7;
const bursts=[
 {start:.18,x:-1.85,y:4.54,z:-4.90,color:'#ffd064'},
 {start:.94,x:1.55,y:4.90,z:-5.05,color:'#fd88bb'},
 {start:1.92,x:-.20,y:5.00,z:-5.35,color:'#8ee8ce'},
 {start:3.40,x:.82,y:4.67,z:-4.72,color:'#aeb5ff'},
 {start:4.20,x:-.64,y:5.07,z:-5.28,color:'#ffc984'}
].map(burst=>({...burst,color:new T.Color(burst.color)}));
const capacity=bursts.length*(sparks+1);

export function newYearFireworksAt(now=Date.now()){
 const date=new Date(now);
 return date.getMonth()===0&&date.getDate()===1&&date.getHours()<12;
}

function createRibbons(){
 const geometry=new T.InstancedBufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,0,1,0,1,1,0,1,-1,0],3));
 geometry.setIndex([0,2,1,0,3,2]);
 const maxSegments=bursts.length*sparks*trail;
 const attribute=(name,size)=>{
  const buffer=new T.InstancedBufferAttribute(new Float32Array(maxSegments*size),size);
  geometry.setAttribute(name,buffer);
  return buffer;
 };
 const from=attribute('trailFrom',3),to=attribute('trailTo',3),colors=attribute('trailColor',3),styles=attribute('trailStyle',4);
 const resolution=new T.Vector2();
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{resolution:{value:resolution}},
  vertexShader:`
   uniform vec2 resolution;
   attribute vec3 trailFrom;
   attribute vec3 trailTo;
   attribute vec3 trailColor;
   attribute vec4 trailStyle;
   varying vec3 tint;
   varying vec2 appearance;
   void main(){
    vec4 a=projectionMatrix*modelViewMatrix*vec4(trailFrom,1.0);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(trailTo,1.0);
    vec2 delta=(b.xy/b.w-a.xy/a.w)*resolution;
    float span=length(delta);
    vec2 direction=delta/max(.001,span);
    vec2 normal=vec2(-direction.y,direction.x);
    float overlap=min(1.6,span*.24)*(position.x*2.0-1.0);
    gl_Position=mix(a,b,position.x);
    vec2 offset=normal*position.y*mix(trailStyle.z,trailStyle.w,position.x)+direction*overlap;
    gl_Position.xy+=offset*gl_Position.w/resolution;
    tint=trailColor;
    appearance=vec2(position.y,mix(trailStyle.x,trailStyle.y,position.x));
   }
  `,
  fragmentShader:`
   varying vec3 tint;
   varying vec2 appearance;
   void main(){
    float edge=abs(appearance.x);
    float halo=1.0-smoothstep(.22,1.0,edge);
    vec3 gleam=mix(tint*.55,tint,1.0-smoothstep(.42,.88,edge));
    gleam=mix(gleam,vec3(1.0),.78*(1.0-smoothstep(.04,.40,edge)));
    gl_FragColor=vec4(gleam,appearance.y*halo);
    #include <colorspace_fragment>
   }
  `
 });
 const group=new T.Mesh(geometry,material);
 group.name='fireworks-light-trails';
 group.frustumCulled=false;
 geometry.instanceCount=0;
 group.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(resolution);};
 let count=0;

 return {group,
  reset(){count=0;geometry.instanceCount=0;},
  segment(start,end,tint,alphaStart,alphaEnd,widthStart,widthEnd){
   from.setXYZ(count,start.x,start.y,start.z);
   to.setXYZ(count,end.x,end.y,end.z);
   colors.setXYZ(count,tint.r,tint.g,tint.b);
   styles.setXYZW(count,alphaStart,alphaEnd,widthStart,widthEnd);
   count++;
  },
  flush(){
   geometry.instanceCount=count;
   if(count){from.needsUpdate=true;to.needsUpdate=true;colors.needsUpdate=true;styles.needsUpdate=true;}
  }
 };
}

export function createNewYearFireworks(){
 const geometry=new T.BufferGeometry();
 const positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3),styles=new Float32Array(capacity*2);
 const position=new T.BufferAttribute(positions,3),color=new T.BufferAttribute(colors,3),style=new T.BufferAttribute(styles,2);
 geometry.setAttribute('position',position);
 geometry.setAttribute('sparkColor',color);
 geometry.setAttribute('sparkStyle',style);
 geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec3 sparkColor;
   attribute vec2 sparkStyle;
   varying vec3 tint;
   varying float opacity;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.0);
    tint=sparkColor;
    opacity=sparkStyle.x;
    gl_Position=projectionMatrix*view;
    gl_PointSize=sparkStyle.y*clamp(7.5/-view.z,.65,1.6);
   }
  `,
  fragmentShader:`
   varying vec3 tint;
   varying float opacity;
   void main(){
    float r=length(gl_PointCoord-vec2(.5))*2.0;
    float alpha=(1.0-smoothstep(.68,1.0,r))*opacity;
    vec3 gleam=mix(tint*.28,tint,1.0-smoothstep(.58,.98,r));
    gleam=mix(gleam,vec3(1.0),.68*(1.0-smoothstep(0.0,.40,r)));
    gl_FragColor=vec4(gleam,alpha);
    #include <colorspace_fragment>
   }
  `
 });
 const group=new T.Points(geometry,material);
 group.name='new-year-fireworks';
 group.frustumCulled=false;
 group.visible=false;
 const ribbons=createRibbons();
 group.add(ribbons.group);
 const startPoint=new T.Vector3(),endPoint=new T.Vector3();
 const first=bursts[0],lookTarget=new T.Vector3(first.x,first.y,first.z);
 let elapsed=0,count=0;

 function emit(x,y,z,tint,opacity,size){
  const vertex=count*3,appearance=count*2;
  positions[vertex]=x;positions[vertex+1]=y;positions[vertex+2]=z;
  colors[vertex]=tint.r;colors[vertex+1]=tint.g;colors[vertex+2]=tint.b;
  styles[appearance]=opacity;styles[appearance+1]=size;
  count++;
 }

 function trace(x,y,z,velocityX,velocityY,drift,t,target){
  const spread=1-Math.exp(-t*1.52);
  target.set(x+velocityX*spread,y+velocityY*spread-t*t*.22,z+drift*t);
 }

 function update(dt,now=Date.now()){
  const active=newYearFireworksAt(now);
  if(!active){
   if(group.visible){
    elapsed=0;group.visible=false;geometry.setDrawRange(0,0);ribbons.reset();
    lookTarget.set(first.x,first.y,first.z);
   }
   return;
  }
  group.visible=true;
  elapsed=(elapsed+dt)%cycle;
  count=0;
  ribbons.reset();
  for(const {start,x,y,z,color:tint} of bursts){
   const age=elapsed-start;
   if(age<0||age>3.1)continue;
   const rise=.72;
   const lift=Math.min(1,age/rise);
   lookTarget.set(x-.42*(1-lift),2.56+(y-2.56)*lift,z);
   if(age<rise){
    const t=age/rise,tail=Math.max(0,t-.34);
    startPoint.set(x-.42*(1-t),2.56+(y-2.56)*t,z);
    endPoint.set(x-.42*(1-tail),2.56+(y-2.56)*tail,z);
    emit(startPoint.x,startPoint.y,z,tint,1,9);
    ribbons.segment(startPoint,endPoint,tint,.95,.03,8,2);
    continue;
   }
   const burstAge=age-rise;
   for(let i=0;i<sparks;i++){
    const theta=i*Math.PI*2/sparks+start*.7;
    const speed=i%4===0?.67+(i%6)*.056:1.04+(i%7)*.09;
    const velocityX=Math.cos(theta)*speed,velocityY=Math.sin(theta)*speed;
    const drift=(i%7)*.055-.165;
    const opacity=Math.sqrt(1-burstAge/2.4)*(.82+.18*Math.cos(burstAge*18+i));
    trace(x,y,z,velocityX,velocityY,drift,burstAge,startPoint);
    emit(startPoint.x,startPoint.y,startPoint.z,tint,opacity,i%4===0?5.5:7.8);
    for(let j=0;j<trail;j++){
     const t=burstAge-j*.083;
     if(t<=0)break;
     const fade=1-j/trail,toFade=1-(j+1)/trail;
     trace(x,y,z,velocityX,velocityY,drift,Math.max(0,t-.083),endPoint);
     ribbons.segment(startPoint,endPoint,tint,opacity*fade,opacity*toFade,1.6+fade*4.6,1.6+toFade*4.6);
     startPoint.copy(endPoint);
    }
   }
   if(burstAge<.12)emit(x,y,z,tint,1-burstAge/.12,20);
  }
  geometry.setDrawRange(0,count);
  if(count){position.needsUpdate=true;color.needsUpdate=true;style.needsUpdate=true;}
  ribbons.flush();
 }

 return {group,update,lookTarget,get active(){return group.visible;}};
}
