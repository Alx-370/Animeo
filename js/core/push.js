import {PUSH_API,VAPID_PUBLIC_KEY} from '../config.js';
import {pushSupported} from './platform.js?v=13.17';
import {read,write} from './storage.js?v=13.17';
import {nextReminder} from '../game/pet.js?rev=xp-fenetre';
import {householdReminder} from '../game/household.js?v=13.17';
export const configured=Boolean(PUSH_API&&VAPID_PUBLIC_KEY);
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
let chain=Promise.resolve();
async function request(method,changed,body){if(!configured)throw new Error('Service Cloudflare non configuré.');const result=await fetch(PUSH_API.replace(/\/$/,'')+'/subscription',{method,headers:{'content-type':'application/json','authorization':'Bearer '+changed.token,'x-invite':changed.invite},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout?AbortSignal.timeout(8000):undefined});if(!result.ok)throw new Error('Service de rappels indisponible ou code invalide ('+result.status+').');}
export async function activate(invite,quiet,pet){
 if(!configured||!pushSupported())throw new Error('Notifications non disponibles dans cet environnement.');
 if(!invite.trim())throw new Error('Saisis le code fourni pour les rappels.');
 const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Autorisation de notification refusée.');
 const reg=await navigator.serviceWorker.ready;
 const existingSubscription=await reg.pushManager.getSubscription();
 if(!existingSubscription){
  await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decode(VAPID_PUBLIC_KEY)});
 }
 const current=await read('push')||{};const token=current.token||Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 const changed={token,invite:invite.trim(),quiet,enabled:true,pending:true};
 await write('push',changed);await sync(pet);return changed;
}
export function sync(pet,override=null){
 const snapshot=structuredClone(pet);
 const job=chain.catch(()=>{}).then(async()=>{
 const options=await read('push');if(!options?.enabled||!configured||!pushSupported())return;
 const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();
 if(!sub||Notification.permission!=='granted')throw new Error('Réactive les rappels dans les paramètres.');
 const reminder=override||(snapshot.version===2?householdReminder(snapshot,options.quiet):nextReminder(snapshot,options.quiet));
 if(reminder)await request('PUT',options,{subscription:sub.toJSON(),...reminder});
 else await request('DELETE',options);
 await write('push',{...options,pending:false});
 });chain=job;return job;
}
export async function setQuiet(quiet){const options=await read('push');if(options)await write('push',{...options,quiet});}
export async function testReminder(pet){const options=await read('push');if(!options?.enabled)throw new Error('Active les rappels avant de les tester.');return sync(pet,{kind:'test',dueAt:Date.now()+15000});}
export async function disable(){
 const options=await read('push');if(options){await write('push',{...options,enabled:false,pending:true});await chain.catch(()=>{});await write('push',{...options,enabled:false,pending:true});}
 if(pushSupported()){const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();if(sub)await sub.unsubscribe();}
 if(configured&&options){await request('DELETE',options);await write('push',{...options,enabled:false,pending:false});}
}
