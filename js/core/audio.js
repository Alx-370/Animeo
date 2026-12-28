export const DEFAULT_AUDIO={music:25,effects:45,muted:false};

export function normalizeAudio(settings){
 const volume=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):fallback;
 return {
  music:volume(settings?.music,DEFAULT_AUDIO.music),
  effects:volume(settings?.effects,DEFAULT_AUDIO.effects),
  muted:settings?.muted===true
 };
}

export function createGameAudio({makeContext,load,onError}){
 let settings=DEFAULT_AUDIO,context,channels,music,musicPending,unlocked=false,visible=true;
 const buffers=new Map();

 function enabled(channel){return unlocked&&visible&&!settings.muted&&settings[channel]>0;}

 function buffer(name){
  if(!buffers.has(name))buffers.set(name,load(name).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{
   buffers.delete(name);throw error;
  }));
  return buffers.get(name);
 }

 function source(sample,channel){
  const node=context.createBufferSource();
  node.buffer=sample;node.connect(channels[channel]);
  return node;
 }

 function sync(){
  if(!channels)return;
  for(const name of ['music','effects'])channels[name].gain.value=enabled(name)?settings[name]/100:0;
  if(!enabled('music')){
   if(music){music.stop();music.disconnect();music=null;}
  }else if(!music&&!musicPending){
   musicPending=buffer('music').then(sample=>{
    if(!enabled('music'))return;
    music=source(sample,'music');music.loop=true;music.start();
   }).catch(()=>onError?.('music')).finally(()=>{musicPending=null;});
  }
 }

 async function unlock(){
  if(unlocked)return true;
  if(settings.muted||!settings.music&&!settings.effects)return false;
  try{
   if(!context){
    context=makeContext();
    channels={music:context.createGain(),effects:context.createGain()};
    for(const channel of Object.values(channels))channel.connect(context.destination);
   }
   if(context.state!=='running')await context.resume();
   unlocked=context.state==='running';
   sync();
   return unlocked;
  }catch{return false;}
 }

 return {
  unlock,
  setSettings(value){settings=normalizeAudio(value);sync();},
  setVisible(value){
   visible=value;
   if(visible&&unlocked&&context.state!=='running')context.resume().catch(()=>{});
   sync();
  },
  async effect(){
   if(!enabled('effects'))return;
   try{
    const sample=await buffer('effects');
    if(!enabled('effects'))return;
    const node=source(sample,'effects');
    node.onended=()=>node.disconnect();node.start();
   }catch{onError?.('effects');}
  }
 };
}
