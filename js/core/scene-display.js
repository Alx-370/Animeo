export function mountSceneDisplay(getById,{toast,onFullscreenChange}){
 const documentWithFullscreen=/** @type {Document & {
  webkitExitFullscreen?: () => void,
  webkitFullscreenEnabled?: boolean,
  webkitFullscreenElement?: Element | null
 }} */ (document);
 const scene=/** @type {HTMLElement & {webkitRequestFullscreen?: () => void}} */ (getById('sceneFrame'));
 const button=getById('fullscreenToggle'),icon=getById('fullscreenIcon'),status=getById('fullscreenStatus');
 const hideHint=/iPhone/i.test(navigator.userAgent)||navigator.platform==='iPhone';
 const enter=scene.requestFullscreen??scene.webkitRequestFullscreen;
 const leave=documentWithFullscreen.exitFullscreen??documentWithFullscreen.webkitExitFullscreen;
 let nativeAvailable=Boolean(enter&&leave&&(documentWithFullscreen.fullscreenEnabled??documentWithFullscreen.webkitFullscreenEnabled??true));
 let expanded=false,busy=false;
 const inactive=[];
 const inNativeFullscreen=()=>(documentWithFullscreen.fullscreenElement??documentWithFullscreen.webkitFullscreenElement)===scene;

 function fitViewport(){
  if(!expanded)return;
  const viewport=window.visualViewport;
  scene.style.setProperty('--expanded-width',(viewport?.width??window.innerWidth)+'px');
  scene.style.setProperty('--expanded-height',(viewport?.height??window.innerHeight)+'px');
  scene.style.setProperty('--expanded-left',(viewport?.offsetLeft??0)+'px');
  scene.style.setProperty('--expanded-top',(viewport?.offsetTop??0)+'px');
 }

 function render(){
  const active=expanded||inNativeFullscreen();
  const label=active?(expanded?'Quitter la vue agrandie de la scène 3D':'Quitter le plein écran de la scène 3D'):
   nativeAvailable?'Afficher la scène 3D en plein écran':'Agrandir la scène 3D';
  scene.dataset.fullscreen=String(active);
  scene.toggleAttribute('data-expanded-scene',expanded);
  button.hidden=false;
  button.title=label;
  button.setAttribute('aria-label',label);
  icon.setAttribute('d',active?'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
  status.hidden=hideHint||nativeAvailable||active;
 }

 function setExpanded(value){
  expanded=value;
  if(value){
   const home=getById('home');
   // The app dialogs are outside the main content and can still open above the scene.
   for(const node of [...home.parentElement.children,...home.children]){
    if(node!==home&&node!==scene&&!node.hasAttribute('inert')){
     node.setAttribute('inert','');inactive.push(node);
    }
   }
   scene.setAttribute('role','dialog');
   scene.setAttribute('aria-modal','true');
   scene.setAttribute('aria-label','Scène 3D agrandie');
   fitViewport();
  }else{
   for(const node of inactive)node.removeAttribute('inert');
   inactive.length=0;
   for(const name of ['role','aria-modal','aria-label'])scene.removeAttribute(name);
   for(const name of ['width','height','left','top'])scene.style.removeProperty('--expanded-'+name);
  }
  render();onFullscreenChange();
  if(value)button.focus({preventScroll:true});
 }

 function nativeChanged(){
  if(expanded&&inNativeFullscreen())setExpanded(false);
  else{render();onFullscreenChange();}
 }

 render();
 document.addEventListener('fullscreenchange',nativeChanged);
 // noinspection SpellCheckingInspection
 document.addEventListener('webkitfullscreenchange',nativeChanged);
 window.addEventListener('resize',fitViewport);
 window.visualViewport?.addEventListener('resize',fitViewport);
 window.visualViewport?.addEventListener('scroll',fitViewport);
 document.addEventListener('keydown',event=>{
  if(expanded&&event.key==='Escape'&&!document.querySelector('dialog[open]')){
   event.preventDefault();setExpanded(false);
  }
 });
 button.addEventListener('click',async()=>{
  if(busy)return;
  if(expanded){setExpanded(false);return;}
  busy=true;
  try{
   if(inNativeFullscreen()){
    await leave.call(document);
    return;
   }
   if(nativeAvailable){
    try{
     const request=enter.call(scene);
     if(request)await request;
     else if(!inNativeFullscreen())await new Promise(resolve=>setTimeout(resolve,300));
     if(inNativeFullscreen())return;
    }catch{}
    nativeAvailable=false;
   }
   setExpanded(true);
  }catch{toast('Le navigateur n’a pas autorisé la sortie du plein écran.');}
  finally{busy=false;}
 });
}
