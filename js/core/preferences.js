import {createGameAudio,normalizeAudio} from './audio.js';
import {mountSceneDisplay} from './scene-display.js?rev=vue-iphone';

export function mountPreferences(getById,{toast,onFullscreenChange}){
 const root=document.documentElement;
 const audioWindow=/** @type {Window & {webkitAudioContext?: typeof AudioContext}} */ (window);
 const Context=window.AudioContext??audioWindow.webkitAudioContext;
 const palette=getById('menuPalette');
 const mute=getById('audioMute');
 const music=getById('musicVolume');
 const effects=getById('effectsVolume');
 const audioStatus=getById('audioStatus');
 const audio=createGameAudio({
  makeContext:()=>new Context(),
  async load(name){
   const filename=name==='music'?'jardin':'confirmation';
   const response=await fetch(new URL('../../assets/audio/'+filename+'.wav',import.meta.url));
   if(!response.ok)throw new Error('Audio indisponible');
   return response.arrayBuffer();
  },
  onError:name=>{audioStatus.textContent=name==='music'?'La musique est indisponible.':'Les bruitages sont indisponibles.';}
 });

 function read(key){try{return localStorage.getItem('compagnons-'+key);}catch{return null;}}
 function persist(key,value){try{localStorage.setItem('compagnons-'+key,value);}catch{}}

 const savedPalette=read('menu-palette');
 const paletteOptions=Array.from(palette.querySelectorAll('input[type=radio]'));
 const selectedPalette=paletteOptions.find(option=>option.value===savedPalette)??paletteOptions[0];
 selectedPalette.checked=true;
 root.dataset.palette=selectedPalette.value;
 palette.addEventListener('change',event=>{
  root.dataset.palette=event.target.value;persist('menu-palette',event.target.value);
 });

 let settings=normalizeAudio();
 try{settings=normalizeAudio(JSON.parse(read('audio')));}catch{}
 music.value=settings.music;effects.value=settings.effects;mute.checked=settings.muted;
 const remember=()=>{
  settings={music:Number(music.value),effects:Number(effects.value),muted:mute.checked};
  audio.setSettings(settings);
  getById('musicVolumeValue').textContent=settings.music+' %';
  getById('effectsVolumeValue').textContent=settings.effects+' %';
 };
 remember();
 for(const control of [music,effects,mute]){
  control.addEventListener('input',remember);
  control.addEventListener('change',event=>{
   remember();persist('audio',JSON.stringify(settings));
   if(event.isTrusted)void audio.unlock();
  });
 }
 if(Context){
  const unlock=event=>{if(event.isTrusted)void audio.unlock();};
  document.addEventListener('click',unlock,{capture:true});
  document.addEventListener('keydown',unlock,{capture:true});
  document.addEventListener('visibilitychange',()=>audio.setVisible(document.visibilityState==='visible'));
  audio.setVisible(document.visibilityState==='visible');
  getById('audioTest').addEventListener('click',async event=>{
   if(!event.isTrusted)return;
   if(settings.muted||!settings.effects){audioStatus.textContent='Active les bruitages et monte leur volume pour les écouter.';return;}
   audioStatus.textContent='';
   if(await audio.unlock())void audio.effect();
  });
 }else{
  for(const control of [music,effects,mute,getById('audioTest')])control.disabled=true;
  audioStatus.textContent='Ce navigateur ne permet pas de lire les sons du jeu.';
 }

 mountSceneDisplay(getById,{toast,onFullscreenChange});
 return audio;
}
