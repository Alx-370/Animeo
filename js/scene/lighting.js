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
  this.value=0;this.target=0;this.outside=false;this.clouds=0;this.clock=0;
  this.daylight=daylightAt(localHour(new Date()));
  this.moon=new T.DirectionalLight('#a6c9ff',0);this.moon.position.set(1.5,3.2,1.4);scene.add(this.moon);
  this.lamp=new T.PointLight('#ffcc91',.7,4,2);this.lamp.position.set(2.87,1.55,-2.72);scene.add(this.lamp);
  this.apply();
 }
 setSleeping(active,instant=false){this.target=active?1:0;if(instant){this.value=this.target;this.apply();}}
 setOutside(active){this.outside=active;this.apply();}
 update(dt,clouds=0){
  this.clock-=dt;
  const sleeping=this.value!==this.target,changing=Math.abs(this.clouds-clouds)>.002;
  if(sleeping)this.value=Math.abs(this.value-this.target)<.002?this.target:T.MathUtils.lerp(this.value,this.target,1-Math.exp(-dt*1.9));
  if(changing)this.clouds=clouds;
  if(this.clock<=0){this.daylight=daylightAt(localHour(new Date()));this.clock=1;this.apply();}
  else if(sleeping||changing)this.apply();
 }
 apply(){
  const {night,sun,colors:[background,hemi,sky,hills,sunColor]}=this.daylight;
  const sleep=this.outside?0:this.value,clouds=this.clouds;
  this.hemisphere.intensity=T.MathUtils.lerp(1.65,.88,night)-sleep*.17;
  this.hemisphere.color.copy(hemi);
  this.sun.color.copy(sunColor);this.sun.intensity=sun*(1-sleep*.55)*(1-clouds*.42);
  this.fill.intensity=.55-night*.12;
  this.lamp.intensity=this.outside?0:(.52+night*.53)*(1-sleep);
  this.moon.intensity=night*.60+sleep*.13;
  this.scene.background.copy(background).lerp(cloud,clouds*.32);
  if(this.scene.fog)this.scene.fog.color.copy(this.scene.background);
  const r=this.room;
  r.sky.material.color.copy(sky).lerp(cloud,clouds*.46);
  r.hill.material.color.copy(hills).lerp(cloud,clouds*.20);
  r.moon.material.opacity=night*(1-clouds*.85);
  r.stars.visible=night>.63&&clouds<.45;
  for(const star of r.stars.children)star.material.opacity=T.MathUtils.smoothstep(night,.63,.90)*(1-clouds);
  r.lampShade.material.emissiveIntensity=(.53+night*.30)*(1-sleep);
  r.curtains[0].position.x=.02+.35*sleep;r.curtains[1].position.x=2.20-.35*sleep;
 }
}
