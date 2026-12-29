import {FINISH_TEXTURES,ROOM_FINISHES,finishPartOptions,normalizeRoomFinish,roomFinishObjects} from '../game/room-customization.js?rev=selection-3d';

const PALETTE=[
 ['Lin','#dfd1b5'],['Sable','#be9b75'],['Terracotta','#bd745d'],['Rose poudré','#cb9faa'],
 ['Lavande','#a79abc'],['Bleu ardoise','#658497'],['Sauge','#879e83'],['Forêt','#486757']
];

export function mountRoomCustomization({getHouse,getOriginalColor,inheritsFinish,drawPreview,apply}){
 const panel=document.getElementById('shopCustomization');
 const byId=id=>panel.querySelector('#'+id);
 const item=byId('finishObject'),locked=byId('finishLocked'),editor=byId('finishEditor');
 const color=byId('finishColor'),originalColor=byId('finishOriginalColor');
 const sample=byId('finishSample'),previewError=byId('finishPreviewError'),label=byId('finishSampleLabel');
 const marker=byId('finishPickMarker'),pickHint=byId('finishPickHint');
 const compare=byId('finishCompare'),applyButton=byId('finishApply'),resetButton=byId('finishReset');
 const status=byId('finishStatus'),discard=byId('finishDiscard');
 const part=byId('finishPart'),partField=byId('finishPartField');
 const roomView=byId('finishViewRoom'),objectView=byId('finishViewObject'),angles=byId('finishAngles');
 const left=byId('finishViewLeft'),right=byId('finishViewRight'),zoomButton=byId('finishViewZoom');
 /** @type {Map<string,string>} */
 const selectedObjects=new Map();
 const drafts=new Map();
 let roomId='salon',showOriginal=false,frame=0,mode='room',angle=0,zoom=false;
 let pickPreview=null,pointerStart=null;
 const selectionKey=()=>part.value?item.value+':'+part.value:item.value;
 const saved=()=>getHouse().roomFinishes;
 function selections(){
  const result={...saved()};
  for(const [key,finish] of drafts){
   if(finish===null)delete result[key];
   else result[key]=finish;
  }
  return result;
 }
 function selectedFinish(values){
  const key=selectionKey();
  return values[key]??(part.value&&inheritsFinish(item.value,key)?values[item.value]:undefined)??{};
 }
 const shop=panel.closest('dialog');

 function choice(text,action){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=text;
  button.addEventListener('click',action);
  return button;
 }
 function change(patch){
  const key=selectionKey();
  const finish=normalizeRoomFinish({...selectedFinish(selections()),...patch});
  const base=part.value&&inheritsFinish(item.value,key)?selections()[item.value]??{}:{};
  setDraft(key,finish.color===base.color&&finish.texture===base.texture?null:finish);
  showOriginal=false;
  refresh();
 }
 function setDraft(key,value){
  const before=saved()[key]??null;
  if(before===value||before&&value&&before.color===value.color&&before.texture===value.texture)drafts.delete(key);
  else drafts.set(key,value);
 }
 const rooms=Object.entries(ROOM_FINISHES).map(([id,{name}])=>{
  const button=choice(name,()=>{roomId=id;render();});
  return [id,button];
 });
 byId('finishRooms').append(...rooms.map(([,button])=>button));
 const colors=PALETTE.map(([name,hex])=>{
  const button=choice('',()=>change({color:hex}));
  button.style.setProperty('--finish-color',hex);
  button.title=name;
  button.setAttribute('aria-label',name);
  return [hex,button];
 });
 byId('finishPalette').append(...colors.map(([,button])=>button));
 const textures=[['','D’origine'],...Object.entries(FINISH_TEXTURES)].map(([id,name])=>{
  const button=choice(name,()=>change({texture:id}));
  const swatch=document.createElement('span');
  swatch.className='finish-texture';
  swatch.dataset.texture=id;
  button.prepend(swatch);
  return [id,button];
 });
 byId('finishTextures').append(...textures.map(([,button])=>button));

 function refresh(){
  const values=selections(),key=selectionKey();
  const {color:hex,texture}=selectedFinish(values);
  const activeColor=hex||getOriginalColor(key);
  if(color.value!==activeColor)color.value=activeColor;
  originalColor.setAttribute('aria-pressed',String(!hex));
  for(const [id,button] of colors)button.setAttribute('aria-pressed',String(id===hex));
  for(const [id,button] of textures)button.setAttribute('aria-pressed',String(id===(texture??'')));
  compare.setAttribute('aria-pressed',String(showOriginal));
  compare.textContent=showOriginal?'Voir mon aperçu':'Voir l’original';
  const hasParts=finishPartOptions(item.value).some(([id])=>Object.hasOwn(values,item.value+':'+id));
  compare.disabled=!hex&&!texture&&!(key===item.value&&hasParts);
  const objectName=item.selectedOptions[0]?.textContent??'';
  const partName=part.value?part.selectedOptions[0]?.textContent:'';
  label.textContent=[showOriginal?'Original':null,objectName,partName].filter(Boolean).join(' · ');
  status.textContent=drafts.size?'Essais à enregistrer':Object.hasOwn(values,key)?'Finition enregistrée':hex||texture?'Finition principale':'Finition d’origine';
  applyButton.disabled=!drafts.size;
  discard.hidden=!drafts.size;
  resetButton.disabled=!Object.hasOwn(values,key);
  roomView.setAttribute('aria-pressed',String(mode==='room'));
  objectView.setAttribute('aria-pressed',String(mode==='object'));
  angles.hidden=mode!=='room';
  left.disabled=angle<=-2;
  right.disabled=angle>=2;
  zoomButton.setAttribute('aria-pressed',String(zoom));
  zoomButton.textContent=zoom?'Vue large':'Rapprocher';
  pickPreview=null;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(panel.hidden||editor.hidden||!shop.open)return;
   const affected=new Set([...drafts.keys()].map(id=>id.split(':')[0]));
   if(showOriginal){
    affected.add(item.value);
    if(part.value)values[key]={};
    else {
     delete values[key];
     for(const [id] of finishPartOptions(key))delete values[key+':'+id];
    }
   }
   pickPreview=drawPreview(sample,{mode,roomId,id:item.value,angle:angle*.18,zoom,values,affected});
   sample.hidden=!pickPreview;
   pickHint.hidden=!pickPreview;
   previewError.hidden=Boolean(pickPreview);
   if(!pickPreview)marker.hidden=true;
  });
 }
 function selectItem(partId=''){
  if(editor.hidden||!item.value)return;
  marker.hidden=true;
  selectedObjects.set(roomId,item.value);
  const options=finishPartOptions(item.value);
  part.replaceChildren(new Option('Finition principale',''),...options.map(([id,name])=>new Option(name,id)));
  if(options.some(([id])=>id===partId))part.value=partId;
  partField.hidden=!options.length;
  showOriginal=false;
  refresh();
 }
 function isLocked(id,house){
  return id==='cuisine'&&!house.kitchen||id==='bathroom'&&!house.bathroom;
 }
 function render(selection){
  const house=getHouse();
  for(const [id,button] of rooms){
   button.setAttribute('aria-pressed',String(id===roomId));
   button.classList.toggle('finish-room-locked',isLocked(id,house));
  }
  const unavailable=isLocked(roomId,house);
  const options=unavailable?[new Option('Pièce à construire','')]:roomFinishObjects(roomId,house).map(([id,name])=>new Option(name,id));
  item.replaceChildren(...options);
  const previous=selection?.id??selectedObjects.get(roomId);
  if(options.some(option=>option.value===previous))item.value=previous;
  item.disabled=unavailable;
  editor.hidden=unavailable;
  locked.hidden=!unavailable;
  selectItem(selection?.part);
 }
 sample.addEventListener('pointerdown',event=>{
  pointerStart={x:event.clientX,y:event.clientY};
 });
 sample.addEventListener('pointercancel',()=>{pointerStart=null;});
 sample.addEventListener('click',event=>{
  const moved=pointerStart&&Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>9;
  pointerStart=null;
  if(!pickPreview||moved)return;
  const rect=sample.getBoundingClientRect();
  const x=(event.clientX-rect.left-sample.clientLeft)/sample.clientWidth;
  const y=(event.clientY-rect.top-sample.clientTop)/sample.clientHeight;
  if(x<0||x>1||y<0||y>1)return;
  const selection=pickPreview(x,y);
  if(!selection)return;
  const house=getHouse();
  const destination=[roomId,...Object.keys(ROOM_FINISHES)].find(id=>
   !isLocked(id,house)&&roomFinishObjects(id,house).some(([object])=>object===selection.id)
  );
  if(!destination)return;
  const sameView=destination===roomId&&(!zoom||item.value===selection.id);
  if(destination===roomId){
   item.value=selection.id;
   selectItem(selection.part);
  }else{
   roomId=destination;
   render(selection);
  }
  if(sameView){
   marker.style.left=x*100+'%';
   marker.style.top=y*100+'%';
   marker.hidden=false;
  }
 });
 item.addEventListener('change',()=>selectItem());
 part.addEventListener('change',()=>{marker.hidden=true;showOriginal=false;refresh();});
 color.addEventListener('input',()=>change({color:color.value}));
 originalColor.addEventListener('click',()=>change({color:''}));
 compare.addEventListener('click',()=>{showOriginal=!showOriginal;refresh();});
 roomView.addEventListener('click',()=>{marker.hidden=true;mode='room';refresh();});
 objectView.addEventListener('click',()=>{marker.hidden=true;mode='object';refresh();});
 left.addEventListener('click',()=>{marker.hidden=true;angle--;refresh();});
 right.addEventListener('click',()=>{marker.hidden=true;angle++;refresh();});
 zoomButton.addEventListener('click',()=>{marker.hidden=true;zoom=!zoom;refresh();});
 applyButton.addEventListener('click',()=>{
  if(!apply(selections(),new Set([...drafts.keys()].map(id=>id.split(':')[0]))))return;
  drafts.clear();
  showOriginal=false;
  refresh();
 });
 resetButton.addEventListener('click',()=>{
  setDraft(selectionKey(),null);
  showOriginal=false;
  refresh();
 });
 discard.addEventListener('click',()=>{drafts.clear();showOriginal=false;refresh();});
 shop.addEventListener('close',()=>{if(!shop.open)drafts.clear();});
 return {render};
}
