import {createGameAudio,normalizeAudio} from './audio.js';

export function mountPreferences(getById,{toast,onFullscreenChange}){
 const root=document.documentElement;
 const audioWindow=/** @type {Window & {webkitAudioContext?: typeof AudioContext}} */ (window);
 const Context=window.AudioContext??audioWindow.webkitAudioContext;
 const palette=getById('menuPalette');
 const mute=getById('audioMute');
 const music=getById('musicVolume');
 const effects=getById('effectsVolume');
 const fullscreen=getById('fullscreenToggle');
 const fullscreenStatus=getById('fullscreenStatus');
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
 if(Array.from(palette.options).some(option=>option.value===savedPalette))palette.value=savedPalette;
 root.dataset.palette=palette.value;
 palette.addEventListener('change',()=>{
  root.dataset.palette=palette.value;persist('menu-palette',palette.value);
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

 const fullscreenDocument=/** @type {Document & {
  webkitExitFullscreen?: () => void,
  webkitFullscreenEnabled?: boolean,
  webkitFullscreenElement?: Element | null
 }} */ (document);
 const scene=/** @type {HTMLElement & {webkitRequestFullscreen?: () => void}} */ (getById('sceneFrame'));
 const fullscreenIcon=getById('fullscreenIcon');
 const enter=scene.requestFullscreen??scene.webkitRequestFullscreen;
 const leave=fullscreenDocument.exitFullscreen??fullscreenDocument.webkitExitFullscreen;
 let available=Boolean(enter&&leave&&(fullscreenDocument.fullscreenEnabled??fullscreenDocument.webkitFullscreenEnabled??true));
 const inFullscreen=()=>(fullscreenDocument.fullscreenElement??fullscreenDocument.webkitFullscreenElement)===scene;
 function renderFullscreen(){
  const active=inFullscreen();
  const label=active?'Quitter le plein écran de la scène 3D':'Afficher la scène 3D en plein écran';
  scene.dataset.fullscreen=String(active);
  fullscreen.hidden=!available;
  fullscreen.title=label;
  fullscreen.setAttribute('aria-label',label);
  fullscreenIcon.setAttribute('d',active?'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
  fullscreenStatus.hidden=available;
 }
 renderFullscreen();
 const fullscreenChanged=()=>{renderFullscreen();onFullscreenChange();};
 document.addEventListener('fullscreenchange',fullscreenChanged);
 // noinspection SpellCheckingInspection
 document.addEventListener('webkitfullscreenchange',fullscreenChanged);
 fullscreen.addEventListener('click',async()=>{
  try{if(inFullscreen())await leave.call(document);else await enter.call(scene);}
  catch(error){
   if(error?.name==='NotSupportedError'){available=false;renderFullscreen();}
   else toast('Le navigateur n’a pas autorisé le passage en plein écran.');
  }
 });
 return audio;
}
