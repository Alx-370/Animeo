import * as T from '../../vendor/three.module.js';

// Local clock, with a bright enough ambient floor to play even at midnight.
const phases=[
 [0,.90,.05,'#b4c3db','#dce9fc','#96aecf','#819ca4','#9daee2'],
 [5,.90,.05,'#b4c3db','#dce9fc','#96aecf','#819ca4','#9daee2'],
 [8,.36,1.52,'#e6d9cd','#ffe0b9','#e8c3ad','#b4b995','#ffd0a2'],
 [11,0,2.2,'#d8decf','#fff7e6','#b8dcf0','#a8c7a2','#ffe6bc'],
 [16,0,2.2,'#d8decf','#fff7e6','#b8dcf0','#a8c7a2','#ffe6bc'],
 [19,.49,1.26,'#e7c7b9','#f9d1ac','#e0a998','#aca585','#ffa575'],
 [22,.90,.05,'#b4c3db','#dce9fc','#96aecf','#819ca4','#9daee2'],
 [24,.90,.05,'#b4c3db','#dce9fc','#96aecf','#819ca4','#9daee2']
].map(([hour,night,sun,...colors])=>({hour,night,sun,colors:colors.map(color=>new T.Color(color))}));
const cloud=new T.Color('#b6c4cf');
const fireworksSky=new T.Color('#222c4a');
const outdoorNightSky=new T.Color('#17223e'),cloudyNightSky=new T.Color('#303d55');

function createOutdoorStars(){
 const positions=[],styles=[];
 const count=920;
 for(let i=0;i<count;i++){
  const azimuth=i*2.39996323;
  const y=.015+.95*Math.pow((i+.5)/count,1.35);
  const radius=Math.sqrt(1-y*y);
  positions.push(Math.cos(azimuth)*radius,y,Math.sin(azimuth)*radius);
  const variation=(Math.sin(i*37.31)+1)/2;
  styles.push(i%23===0?3.9:1.55+variation*1.38,.40+variation*.60,(i%7)/6);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('starStyle',new T.Float32BufferAttribute(styles,3));
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{visibility:{value:0},elapsed:{value:0},pixelRatio:{value:1}},
  vertexShader:`
   uniform float pixelRatio;
   attribute vec3 starStyle;
   varying vec3 appearance;
   void main(){
    vec4 direction=viewMatrix*vec4(position,0.0);
    gl_Position=projectionMatrix*vec4(direction.xyz,1.0);
    gl_Position.z=gl_Position.w*.99998;
    gl_PointSize=starStyle.x*pixelRatio;
    appearance=starStyle;
   }
  `,
  fragmentShader:`
   uniform float visibility;
   uniform float elapsed;
   varying vec3 appearance;
   void main(){
    float r=length(gl_PointCoord-vec2(.5))*2.0;
    float core=1.0-smoothstep(.15,.55,r);
    float halo=.36*(1.0-smoothstep(.35,1.0,r));
    float twinkle=.90+.10*sin(elapsed*(.7+appearance.y)+appearance.z*39.0);
    vec3 tint=mix(vec3(.64,.77,1.0),vec3(1.0,.90,.70),appearance.z);
    gl_FragColor=vec4(tint,visibility*appearance.y*twinkle*max(core,halo));
    #include <colorspace_fragment>
   }
  `
 });
 const stars=new T.Points(geometry,material);
 stars.name='outdoor-night-stars';
 stars.visible=false;stars.frustumCulled=false;stars.renderOrder=-10;
 stars.onBeforeRender=renderer=>{material.uniforms.pixelRatio.value=renderer.getPixelRatio();};
 return stars;
}

export function daylightAt(hour){
 const next=phases.findIndex(phase=>phase.hour>hour);
 const to=phases[next<1?phases.length-1:next],from=phases[(next<1?phases.length-1:next)-1];
 const t=T.MathUtils.smoothstep(hour,from.hour,to.hour);
 return {
  night:T.MathUtils.lerp(from.night,to.night,t),
  sun:T.MathUtils.lerp(from.sun,to.sun,t),
  colors:from.colors.map((color,i)=>color.clone().lerp(to.colors[i],t))
 };
}

function localHour(date){return date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;}

export class RoomLighting {
 constructor(scene,room,hemisphere,sun,fill){
  Object.assign(this,{scene,room,hemisphere,sun,fill});
  this.value=0;this.target=0;this.outside=false;this.clouds=0;this.clock=0;this.fireworks=false;
  this.hour=localHour(new Date());
  this.daylight=daylightAt(this.hour);
  this.moon=new T.DirectionalLight('#a6c9ff',0);this.moon.position.set(1.5,3.2,1.4);scene.add(this.moon);
  this.lamp=new T.PointLight('#ffcc91',.7,4,2);scene.add(this.lamp);
  this.stars=createOutdoorStars();scene.add(this.stars);
  this.apply();
 }
 setSleeping(active,instant=false){this.target=active?1:0;if(instant){this.value=this.target;this.apply();}}
 setOutside(active){this.outside=active;this.apply();}
 update(dt,clouds=0,weather,fireworks=false){
  this.clock-=dt;
  this.stars.material.uniforms.elapsed.value+=dt;
  const sleeping=this.value!==this.target,changing=Math.abs(this.clouds-clouds)>.002,showChanged=this.fireworks!==fireworks;
  this.fireworks=fireworks;
  if(sleeping)this.value=Math.abs(this.value-this.target)<.002?this.target:T.MathUtils.lerp(this.value,this.target,1-Math.exp(-dt*1.9));
  if(changing)this.clouds=clouds;
  if(this.clock<=0){this.hour=localHour(new Date());this.daylight=daylightAt(this.hour);this.clock=1;this.apply();}
  else if(sleeping||changing||showChanged)this.apply();
  this.room.windowView?.update(dt,weather,this.daylight,this.hour);
 }
 apply(){
  const {night,sun,colors:[background,hemi,,,sunColor]}=this.daylight;
  const sleep=this.outside?0:this.value,clouds=this.clouds;
  this.hemisphere.intensity=T.MathUtils.lerp(1.65,.88,night)-sleep*.17;
  this.hemisphere.color.copy(hemi);
  this.sun.color.copy(sunColor);this.sun.intensity=sun*(1-sleep*.55)*(1-clouds*.42);
  this.fill.intensity=.55-night*.12;
  this.lamp.intensity=this.outside?0:(.52+night*.53)*(1-sleep);
  this.moon.intensity=night*.60+sleep*.13;
  this.scene.background.copy(background).lerp(cloud,clouds*.32);
  this.outdoorNight=this.outside?T.MathUtils.smoothstep(night,.40,.89):0;
  this.scene.background.lerp(outdoorNightSky,this.outdoorNight);
  this.scene.background.lerp(cloudyNightSky,this.outdoorNight*clouds*.65);
  this.stars.material.uniforms.visibility.value=this.outdoorNight*(1-clouds*.64)*(this.fireworks?.72:1);
  this.stars.visible=this.stars.material.uniforms.visibility.value>.01;
  if(this.outside&&this.fireworks)this.scene.background.lerp(fireworksSky,.95);
  if(this.scene.fog)this.scene.fog.color.copy(this.scene.background);
  const r=this.room;
  const {x,y,z}=r.lampShade.position;
  this.lamp.position.set(x,y-.11,z+.16);
  r.lampShade.material.emissiveIntensity=(.53+night*.30)*(1-sleep);
  r.curtains[0].position.x=.02+.35*sleep;r.curtains[1].position.x=2.20-.35*sleep;
 }
}
