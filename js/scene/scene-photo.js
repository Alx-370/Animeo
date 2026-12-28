function jpeg(canvas,maxEdge,quality){
 const scale=Math.min(1,maxEdge/Math.max(canvas.width,canvas.height));
 const output=document.createElement('canvas');
 output.width=Math.max(1,Math.round(canvas.width*scale));
 output.height=Math.max(1,Math.round(canvas.height*scale));
 const context=output.getContext('2d',{alpha:false});
 context.drawImage(canvas,0,0,output.width,output.height);
 return new Promise((resolve,reject)=>{
  output.toBlob(blob=>blob?resolve(blob):reject(new Error('Encodage de la photo impossible.')),'image/jpeg',quality);
 });
}

export function encodePhoto(canvas){
 const image=jpeg(canvas,1440,.87);
 const thumbnail=jpeg(canvas,360,.74);
 return Promise.all([image,thumbnail]).then(([image,thumbnail])=>({image,thumbnail}));
}
