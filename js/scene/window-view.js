import * as T from '../../vendor/three.module.js';

const width=384,height=254;
const color=value=>new T.Color(value);
const nightSky=color('#172847'),overcast=color('#879cab');
const distantNight=color('#334761'),nearNight=color('#203449');
const distantSnow=color('#dde7ec'),nearSnow=color('#b4cbd0');
const fraction=value=>value-Math.floor(value);

export function createWindowView(){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d');
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(1.86,1.23),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
 mesh.position.set(1.11,1.85,-3.018);
 let time=0,nextDraw=0,lastDaylight,lastKind;

 function circle(x,y,r,fill){
  context.fillStyle=fill;
  context.beginPath();
  context.arc(x,y,r,0,Math.PI*2);
  context.fill();
 }

 function ridge(y,rolling,tint){
  context.fillStyle=tint.getStyle();
  context.beginPath();
  context.moveTo(0,height);
  for(let x=0;x<=width;x+=8){
   context.lineTo(x,y+Math.sin(x*.022+rolling)*14+Math.cos(x*.009+rolling)*19);
  }
  context.lineTo(width,height);
  context.fill();
 }

 function update(dt,weather,daylight,hour){
  time+=dt;
  const {kind='sun',rainAmount=0,snowAmount=0,clouds=0}=weather??{};
  if(time<nextDraw&&kind===lastKind&&daylight===lastDaylight)return;
  nextDraw=time+(clouds>.05||rainAmount>.01||snowAmount>.01?1/18:1);
  lastKind=kind;lastDaylight=daylight;
  const {night,colors:[,,sky,hills,sun]}=daylight;
  const darkness=T.MathUtils.smoothstep(night,.28,.90);
  const storm=Math.max(clouds,rainAmount*.8,snowAmount*.64);
  const zenith=sky.clone().lerp(overcast,storm*.75).lerp(nightSky,darkness);
  const horizon=sky.clone().lerp(sun,.45).lerp(overcast,storm*.7).lerp(nightSky,darkness*.89);
  const gradient=context.createLinearGradient(0,0,0,height*.85);
  gradient.addColorStop(0,zenith.getStyle());
  gradient.addColorStop(1,horizon.getStyle());
  context.fillStyle=gradient;
  context.fillRect(0,0,width,height);

  context.globalAlpha=darkness*(1-storm);
  for(let i=0;i<24;i++){
   circle(9+fraction(i*.618)*366,9+fraction(i*.414)*137,i%5===0?1.5:.85,'#dbe9ff');
  }
  context.fillStyle='#ffefcf';
  context.beginPath();
  context.moveTo(290,40);
  context.bezierCurveTo(263,48,276,88,306,70);
  context.bezierCurveTo(290,74,279,55,290,40);
  context.fill();
  context.globalAlpha=(1-darkness)*(1-storm);
  const sunX=52+280*T.MathUtils.clamp((hour-6)/14,0,1);
  const sunY=145-99*Math.sin(Math.PI*T.MathUtils.clamp((hour-6)/14,0,1));
  const glow=context.createRadialGradient(sunX,sunY,5,sunX,sunY,49);
  glow.addColorStop(0,'rgba(255,235,188,.65)');
  glow.addColorStop(1,'rgba(255,235,188,0)');
  circle(sunX,sunY,49,glow);
  circle(sunX,sunY,15,'#fff2c7');

  const cloudTint=color('#edf3f3').lerp(overcast,storm*.7).lerp(nightSky,darkness*.8).getStyle();
  for(let i=0;i<5;i++){
   const x=fraction(i*.223+time*.012)*565-90,y=28+i*19;
   context.globalAlpha=storm*(.35+i*.10);
   context.fillStyle=cloudTint;
   context.beginPath();
   context.ellipse(x,y,70+i*5,12+i*2,0,0,Math.PI*2);
   context.ellipse(x-14,y-10,46,16,0,0,Math.PI*2);
   context.fill();
  }
  context.globalAlpha=1;
  ridge(176,1.2,hills.clone().lerp(distantSnow,snowAmount).lerp(distantNight,darkness));
  const near=hills.clone().multiplyScalar(.69).lerp(nearSnow,snowAmount).lerp(nearNight,darkness);
  ridge(222,2.4,near);
  context.fillStyle=color('#607f6b').lerp(nearNight,darkness).getStyle();
  for(let i=0;i<17;i++){
   const x=6+i*24+Math.sin(i*9)*7,y=222+Math.sin(x*.022+2.4)*14+Math.cos(x*.009+2.4)*19;
   const size=12+fraction(i*.618)*19;
   context.beginPath();
   context.moveTo(x-7,y+6);context.lineTo(x,y-size);context.lineTo(x+7,y+6);
   context.fill();
  }

  if(rainAmount>.01){
   context.strokeStyle='#e7f3ff';
   context.lineWidth=1.2;
   context.globalAlpha=rainAmount*.62;
   context.beginPath();
   for(let i=0;i<68;i++){
    const y=fraction(i*.411+time*(.75+(i%3)*.10))*height;
    const x=fraction(i*.618)*width-y*.11;
    context.moveTo(x,y);context.lineTo(x-3,y+10+i%6);
   }
   context.stroke();
  }
  if(snowAmount>.01){
   context.globalAlpha=snowAmount*.92;
   for(let i=0;i<54;i++){
    const x=fraction(i*.618+time*.016)*width+Math.sin(i+time*1.6)*8;
    const y=fraction(i*.411+time*(.10+(i%4)*.02))*height;
    circle(x,y,1+(i%5)*.34,'#f6fcff');
   }
  }
  context.globalAlpha=1;
  texture.needsUpdate=true;
 }
 return {mesh,update};
}
