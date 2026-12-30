import {FINISH_TEXTURES,ROOM_FINISHES,finishPartOptions,normalizeRoomFinish,roomFinishObjects} from '../game/room-customization.js?rev=demarrage-1560';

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
 const left=byId('finishViewLeft'),right=byId('finishViewRight');
 const zoomIn=byId('finishViewPlus'),zoomOut=byId('finishViewMinus'),recenter=byId('finishViewReset');
 const panButton=byId('finishViewPan');
 /** @type {Map<string,string>} */
 const selectedObjects=new Map();
 const drafts=new Map();
 let roomId='salon',showOriginal=false,frame=0,mode='room',angle=0,pitch=.49,zoom=1,focusId='';
 let pickPreview=null,drag=null,suppressPick=false,pan=false,panX=0,panZ=0;
 const touches=new Map();
 let multiTouch=false;
 const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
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
  const button=choice(name,()=>{roomId=id;resetCamera();render();});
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
  left.disabled=angle<=-.65;
  right.disabled=angle>=.65;
  zoomIn.disabled=zoom>=2.6;
  zoomOut.disabled=zoom<=1;
  recenter.disabled=angle===0&&pitch===.49&&zoom===1&&panX===0&&panZ===0;
  panButton.setAttribute('aria-pressed',String(pan));
  sample.style.touchAction=mode==='room'?'none':'pan-y';
  pickHint.textContent=mode!=='room'?'Touche une partie de l’objet pour la choisir.':
   'Touche pour sélectionner. À deux doigts, pince pour zoomer ou glisse pour déplacer la vue.';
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
   pickPreview=drawPreview(sample,{mode,roomId,id:item.value,angle,pitch,zoom,focusId,panX,panZ,values,affected});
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
 function resetCamera(){
  angle=0;pitch=.49;zoom=1;focusId='';panX=0;panZ=0;pan=false;
  marker.hidden=true;
 }
 function changeCamera(turn=0,tilt=0,scale=0,dx=0,dy=0){
  if(mode!=='room')return;
  const nextZoom=clamp(zoom+scale,1,2.6);
  if(zoom===1&&nextZoom>1)focusId=item.value;
  angle=clamp(angle+turn,-.65,.65);
  pitch=clamp(pitch+tilt,.25,.78);
  zoom=nextZoom;
  panX=clamp(panX-dx*.044/zoom,-5,5);
  panZ=clamp(panZ-dy*.066/zoom,-2.5,2.5);
  marker.hidden=true;
  refresh();
 }
 sample.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'&&mode==='room'){
   if(touches.size===0)multiTouch=false;
   touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(touches.size>1){
    multiTouch=true;
    suppressPick=true;
    drag=null;
    return;
   }
  }
  if(!event.isPrimary||event.button!==0)return;
  suppressPick=false;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
 });
 sample.addEventListener('pointermove',event=>{
  if(touches.has(event.pointerId)){
   const before=[...touches.values()];
   touches.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(multiTouch){
    if(touches.size===2){
     const [a,b]=before,[c,d]=touches.values();
     const distance=Math.hypot(a.x-b.x,a.y-b.y);
     const next=Math.hypot(c.x-d.x,c.y-d.y);
     const scale=distance>=8?zoom*(next/distance-1):0;
     changeCamera(0,0,scale,(c.x+d.x-a.x-b.x)/2,(c.y+d.y-a.y-b.y)/2);
    }
    return;
   }
  }
  if(mode!=='room'||drag?.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<7)return;
  if(!drag.moved&&!sample.hasPointerCapture(event.pointerId))sample.setPointerCapture(event.pointerId);
  drag.moved=true;
  drag.x=event.clientX;drag.y=event.clientY;
  sample.parentElement.classList.add('is-dragging');
  if(pan||event.shiftKey)changeCamera(0,0,0,dx,dy);
  else changeCamera(-dx*.006,dy*.005);
 });
 function endDrag(event){
  touches.delete(event.pointerId);
  if(multiTouch){
   suppressPick=true;
   sample.parentElement.classList.remove('is-dragging');
   return;
  }
  if(drag?.id!==event.pointerId)return;
  suppressPick=drag.moved||event.type==='pointercancel';
  drag=null;
  sample.parentElement.classList.remove('is-dragging');
 }
 sample.addEventListener('pointerup',endDrag);
 sample.addEventListener('pointercancel',endDrag);
 sample.addEventListener('lostpointercapture',endDrag);
 sample.addEventListener('wheel',event=>{
  if(mode!=='room')return;
  event.preventDefault();
  changeCamera(0,0,event.deltaY<0?.2:-.2);
 },{passive:false});
 sample.addEventListener('keydown',event=>{
  if(mode!=='room')return;
  const command={ArrowLeft:[-.16],ArrowRight:[.16],ArrowUp:[0,.09],ArrowDown:[0,-.09],'+':[0,0,.4],'-':[0,0,-.4]}[event.key];
  if(!command)return;
  event.preventDefault();
  const [turn=0,tilt=0,scale=0]=command;
  changeCamera(turn,tilt,scale);
 });
 sample.addEventListener('click',event=>{
  if(!pickPreview||suppressPick)return;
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
  const sameView=destination===roomId;
  if(destination===roomId){
   item.value=selection.id;
   selectItem(selection.part);
  }else{
   roomId=destination;
   resetCamera();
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
 left.addEventListener('click',()=>changeCamera(-.18));
 right.addEventListener('click',()=>changeCamera(.18));
 zoomIn.addEventListener('click',()=>changeCamera(0,0,.4));
 zoomOut.addEventListener('click',()=>changeCamera(0,0,-.4));
 panButton.addEventListener('click',()=>{
  pan=!pan;
  refresh();
 });
 recenter.addEventListener('click',()=>{resetCamera();refresh();});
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
 shop.addEventListener('close',()=>{
  if(shop.open)return;
  drafts.clear();touches.clear();drag=null;multiTouch=false;
  sample.parentElement.classList.remove('is-dragging');
 });
 return {render};
}
