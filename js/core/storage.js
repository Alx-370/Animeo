const db = new Promise((resolve,reject)=>{
  const request = indexedDB.open('compagnons-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('state');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});
export async function read(key){const database=await db;return new Promise((resolve,reject)=>{const r=database.transaction('state').objectStore('state').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function write(key,value){const database=await db;return new Promise((resolve,reject)=>{const tx=database.transaction('state','readwrite');tx.objectStore('state').put(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}

export async function openDailyOnce(day,open){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state','readwrite'),store=tx.objectStore('state');
  const key='daily-last-opened',saved=store.get(key);
  let handled=false,error;
  saved.onsuccess=()=>{
   try{
    handled=Number.isSafeInteger(saved.result)&&saved.result>=day;
    if(!handled&&open()){
     store.put(day,key);
     handled=true;
    }
   }catch(cause){error=cause;tx.abort();}
  };
  tx.oncomplete=()=>resolve(handled);
  tx.onabort=()=>reject(error||tx.error);
 });
}

export async function writeGame(update){
 const database=await db;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('state','readwrite'),store=tx.objectStore('state');
  const saved=store.get('pet'),wheel=store.get('daily-wheel');
  let result,error;
  wheel.onsuccess=()=>{
   try{
    result=update(saved.result,wheel.result);
    if(result?.house)store.put(result.house,'pet');
    if(result?.newSpin)store.put(result.newSpin,'daily-wheel');
   }catch(cause){error=cause;tx.abort();}
  };
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(error||tx.error);
 });
}
