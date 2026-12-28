let opening;
function openAlbum(){
 if(!opening){
  opening=new Promise((resolve,reject)=>{
   const request=indexedDB.open('animeo-photo-album',1);
   request.onupgradeneeded=()=>{
    request.result.createObjectStore('entries',{autoIncrement:true});
    request.result.createObjectStore('images');
   };
   request.onsuccess=()=>{
    const db=request.result;
    db.onversionchange=()=>{db.close();opening=undefined;};
    resolve(db);
   };
   request.onerror=()=>reject(request.error);
  }).catch(error=>{opening=undefined;throw error;});
 }
 return opening;
}

async function transaction(stores,mode,operation){
 const db=await openAlbum();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,mode);
  let result,requestError;
  tx.oncomplete=()=>resolve(result);
  tx.onerror=event=>{requestError=event.target.error;};
  tx.onabort=()=>reject(requestError||tx.error);
  operation(tx,value=>{result=value;});
 });
}

export function savePhoto(entry,image){
 return transaction(['entries','images'],'readwrite',(tx,result)=>{
  const request=tx.objectStore('entries').add(entry);
  request.onsuccess=()=>{
   const id=request.result;
   tx.objectStore('images').add(image,id);
   result(id);
  };
 });
}

export function listPhotos(before=null,limit=24){
 return transaction(['entries'],'readonly',(tx,result)=>{
  const entries=[];
  const range=before===null?null:IDBKeyRange.upperBound(before,true);
  const request=tx.objectStore('entries').openCursor(range,'prev');
  request.onsuccess=()=>{
   const cursor=request.result;
   if(!cursor||entries.length===limit){
    result({entries,next:cursor?entries.at(-1).id:null});
    return;
   }
   entries.push({...cursor.value,id:cursor.primaryKey});
   cursor.continue();
  };
 });
}

export function getPhoto(id){
 return transaction(['images'],'readonly',(tx,result)=>{
  const request=tx.objectStore('images').get(id);
  request.onsuccess=()=>result(request.result);
 });
}

export function deletePhoto(id){
 return transaction(['entries','images'],'readwrite',tx=>{
  tx.objectStore('entries').delete(id);
  tx.objectStore('images').delete(id);
 });
}
