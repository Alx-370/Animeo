import '../../version.js';

export const APP_VERSION=globalThis.ANIMEO_VERSION;
const VERSION_PATTERN=/^\d+(?:\.\d+){0,2}$/;
const WORKER_URL=new URL('../../sw.js',import.meta.url);
const LATEST_URL=new URL('../../version.js?latest',import.meta.url);

export function parseRelease(source){
 return /^globalThis\.ANIMEO_VERSION = '(\d+(?:\.\d+){0,2})';$/.exec(source.trim())?.[1]??null;
}

function newer(left,right){
 const a=left.split('.').map(Number),b=right.split('.').map(Number);
 for(let i=0;i<3;i++){
  const difference=(a[i]??0)-(b[i]??0);
  if(difference)return difference>0;
 }
 return false;
}

export async function fetchRelease(fetchVersion=fetch){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),6000);
 try{
  const response=await fetchVersion(LATEST_URL,{cache:'no-store',signal:controller.signal});
  const version=response.ok&&parseRelease(await response.text());
  if(!version)throw new Error('Version indisponible');
  return version;
 }finally{clearTimeout(timer);}
}

function askWorkerVersion(worker){
 if(!worker)return Promise.resolve(null);
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  const finish=value=>{clearTimeout(timer);channel.port1.close();resolve(value);};
  const timer=setTimeout(()=>finish(null),1700);
  channel.port1.onmessage=event=>finish(typeof event.data==='string'&&VERSION_PATTERN.test(event.data)?event.data:null);
  try{worker.postMessage({type:'ANIMEO_VERSION'},[channel.port2]);}
  catch{finish(null);}
 });
}

export function createUpdater({serviceWorker,installed=APP_VERSION,latest=fetchRelease,workerVersion=askWorkerVersion,
 online=()=>navigator.onLine,canApply,onState,save,reload}){
 const state={installed,latest:null,phase:'initial',busy:false,candidate:null};
 const versions=new WeakMap();
 let registration,registering,checking,dismissed,activating,timer,reloading=false,refreshId=0;
 const publish=()=>{
  const deferred=Boolean(state.candidate&&dismissed===state.candidate.version);
  onState({...state,deferred,show:Boolean(state.candidate&&!deferred&&canApply())});
 };

 function versionOf(worker){
  if(!worker)return Promise.resolve(null);
  if(!versions.has(worker))versions.set(worker,workerVersion(worker).then(version=>{
   if(!version)versions.delete(worker);
   return version;
  }));
  return versions.get(worker);
 }

 async function refresh(){
  const id=++refreshId;
  const waiting=registration?.waiting,controller=serviceWorker?.controller;
  const [waitingVersion,activeVersion]=await Promise.all([versionOf(waiting),versionOf(controller)]);
  if(id!==refreshId)return;
  if(waitingVersion&&controller&&waitingVersion!==activeVersion&&(waitingVersion===installed||newer(waitingVersion,installed))){
   state.candidate={worker:waiting,version:waitingVersion};
  }else if(activeVersion&&newer(activeVersion,installed)){
   state.candidate={worker:controller,version:activeVersion};
  }else state.candidate=null;
  if(state.candidate&&(!state.latest||newer(state.candidate.version,state.latest)))state.latest=state.candidate.version;
  publish();
 }

 function watchInstalling(){
  const worker=registration.installing;
  if(!worker)return;
  const inspect=()=>{
   if(worker.state==='redundant'||worker.state==='installed'||worker.state==='activated'){
    worker.removeEventListener('statechange',inspect);
    if(worker.state==='redundant'&&!state.busy&&!registration.waiting)state.phase=online()?'error':'offline';
    void refresh();
   }
  };
  worker.addEventListener('statechange',inspect);
  inspect();
 }

 async function complete(){
  const target=activating,controller=serviceWorker.controller;
  if(!target||!controller||reloading||await versionOf(controller)!==target.version||activating!==target||reloading)return;
  reloading=true;clearTimeout(timer);reload();
 }

 function init(){
  if(!registering){
   registering=(async()=>{
    registration=await serviceWorker.getRegistration(WORKER_URL);
    if(!registration){
     registration=await serviceWorker.register(WORKER_URL,{updateViaCache:'none'});
    }
    registration.addEventListener('updatefound',watchInstalling);
    serviceWorker.addEventListener('controllerchange',()=>{void complete();void refresh();});
    watchInstalling();
   })().catch(error=>{registering=null;throw error;});
  }
  return registering;
 }

 async function checkWorker(){
  if(!registration.active)return;
  let deadline;
  const check=(async()=>{
   if(registration.updateViaCache&&registration.updateViaCache!=='none'){
    await serviceWorker.register(WORKER_URL,{updateViaCache:'none'});
   }
   await registration.update();
  })();
  try{
   await Promise.race([check,new Promise((_,reject)=>{deadline=setTimeout(()=>reject(new Error('Délai dépassé')),8000);})]);
  }finally{clearTimeout(deadline);}
 }

 async function check(manual=false){
  if(manual)dismissed=null;
  if(state.busy||checking){publish();return checking;}
  if(!serviceWorker){state.phase='unsupported';publish();return;}
  state.phase='checking';publish();
  checking=(async()=>{
   try{
    await init();
    if(!online()){state.phase='offline';return;}
    // Both checks can succeed independently. A downloaded worker is usable offline.
    const [remote,update]=await Promise.allSettled([latest(),checkWorker()]);
    if(remote.status==='fulfilled')state.latest=remote.value;
    if(state.phase==='checking')state.phase=remote.status==='rejected'||update.status==='rejected'?'error':'checked';
   }catch{state.phase=online()?'error':'offline';}
   finally{await refresh();checking=null;}
  })();
  return checking;
 }

 function defer(){
  if(state.busy)return;
  dismissed=state.candidate?.version;
  publish();
 }

 function failed(phase){
  clearTimeout(timer);activating=null;state.busy=false;state.phase=phase;publish();
 }

 async function apply(){
  const target=state.candidate;
  if(!target||state.busy||!canApply())return;
  state.busy=true;state.phase='saving';publish();
  try{await save();}
  catch{failed('save-error');return;}
  if(!canApply()){failed('awaiting-idle');return;}
  state.phase='activating';publish();
  activating=target;
  timer=setTimeout(()=>failed('activation-error'),10000);
  try{
   registration.waiting?.postMessage({type:'ANIMEO_ACTIVATE',version:target.version});
   await complete();
  }catch{failed('activation-error');}
 }

 return {check,apply,defer,publish};
}

export function updateStatus({phase,candidate,latest,installed}){
 if(phase==='saving')return 'Sauvegarde de ta progression…';
 if(phase==='activating')return 'Activation de la mise à jour…';
 if(phase==='save-error')return 'Impossible de sauvegarder. La mise à jour reste en attente.';
 if(phase==='activation-error')return 'La mise à jour n’a pas pu être activée. Réessaie depuis les paramètres.';
 if(phase==='awaiting-idle')return 'Attends la fin de l’activité pour mettre à jour.';
 if(candidate)return 'Mise à jour prête. Elle sera proposée dès que le jeu est disponible.';
 if(phase==='unsupported')return 'Ce navigateur ne permet pas de gérer les mises à jour de la PWA.';
 if(phase==='checking')return 'Recherche en cours…';
 if(phase==='offline')return 'Hors connexion. Le jeu reste disponible sur cet appareil.';
 if(phase==='error')return 'Vérification indisponible. Réessaie quand la connexion est rétablie.';
 if(phase==='checked'&&latest&&newer(latest,installed))return 'Nouvelle version disponible. Préparation de la mise à jour…';
 if(phase==='checked'&&latest)return 'Animéo est déjà à jour.';
 return 'La dernière version sera vérifiée à la connexion.';
}
