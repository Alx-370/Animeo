import * as T from '../../vendor/three.module.js';
export class RoomLighting {
 constructor(scene,room,hemisphere,sun,fill){
  Object.assign(this,{scene,room,hemisphere,sun,fill});this.value=0;this.target=0;
  this.moon=new T.DirectionalLight('rgb(166, 201, 255)',0);this.moon.position.set(1.5,3.2,1.4);scene.add(this.moon);
  this.lamp=new T.PointLight('rgb(255, 204, 145)',.7,4,2);this.lamp.position.set(2.87,1.55,-2.72);scene.add(this.lamp);
  this.colors={day:new T.Color('rgb(216, 222, 207)'),night:new T.Color('rgb(23, 31, 54)'),skyDay:new T.Color('rgb(184, 220, 240)'),skyNight:new T.Color('rgb(23, 43, 82)'),hillDay:new T.Color('rgb(168, 199, 162)'),hillNight:new T.Color('rgb(38, 62, 77)'),hemiDay:new T.Color('rgb(255, 247, 230)'),hemiNight:new T.Color('rgb(161, 185, 232)')};
 }
 setSleeping(active,instant=false){this.target=active?1:0;if(instant){this.value=this.target;this.apply();}}
 update(dt){if(Math.abs(this.target-this.value)<.002){if(this.value!==this.target){this.value=this.target;this.apply();}return;}this.value=T.MathUtils.lerp(this.value,this.target,Math.min(1,dt*1.9));this.apply();}
 apply(){
 const v=this.value,c=this.colors,r=this.room;
 this.hemisphere.intensity=T.MathUtils.lerp(1.65,.29,v);this.hemisphere.color.copy(c.hemiDay).lerp(c.hemiNight,v);
 this.sun.intensity=2.2*(1-v);this.fill.intensity=.55*(1-v);this.lamp.intensity=.7*(1-v);
 this.moon.intensity=.62*v;
 this.scene.background.copy(c.day).lerp(c.night,v);if(this.scene.fog)this.scene.fog.color.copy(this.scene.background);
 const skyMaterial=/** @type {T.MeshBasicMaterial} */ (r.sky.material);
 const hillMaterial=/** @type {T.MeshBasicMaterial} */ (r.hill.material);
 skyMaterial.color.copy(c.skyDay).lerp(c.skyNight,v);
 hillMaterial.color.copy(c.hillDay).lerp(c.hillNight,v);
 r.moon.material.opacity=v;r.stars.visible=v>.45;r.lampShade.material.emissiveIntensity=.75*(1-v);
 // The curtains slide a little inward to make a sleeping nook, leaving moonlight visible.
 r.curtains[0].position.x=.02+.35*v;r.curtains[1].position.x=2.20-.35*v;
 }
}
