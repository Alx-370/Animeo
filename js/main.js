import {bondPoints,hasLevel,hasAuroraBed,displaysLegendTrophy,levelUpNotice,ACCESSORY_LEVEL,BED_LEVEL,LEGEND_LEVEL,LEGEND_TITLE} from './game/levels.js';
import {levelRewardImage} from './core/level-reward-art.js?rev=pendentif';
import {personalityOf} from './game/personality.js?v=13.17';
import {APP_VERSION,createUpdater,updateStatus} from './core/updates.js';
import {mountPreferences} from './core/preferences.js?rev=parametres';
import {read,readGame,writeGame} from './core/storage.js?rev=missions-connexion';
import {createBackup,parseBackup,MAX_BACKUP_SIZE} from './core/save-transfer.js';
import {mountDaily} from './core/daily-ui.js?rev=cartes-missions';
import {mountCityMap} from './core/city-map.js?rev=sorties-ville-groupe';
import {contestRank,contestScoreLabel,renderContestResult,renderPodium,renderScenePodium,renderTrophies,renderBeautyProfile} from './core/contest-ui.js?rev=gains-activites';
import {mountKitchen} from './core/kitchen-ui.js';
import {mountRoomCustomization} from './core/room-customization-ui.js?rev=apercu-agrandi';
import {drawFinishPreview,drawRoomPreview} from './scene/finish-preview.js?rev=atelier-camera';
import {normalizeRoomFinishes} from './game/room-customization.js?rev=jouets-salon';
import {kitchenBlock,mergeKitchen,serveMeal} from './game/kitchen.js';
import {claimDaily,mergeDaily,recordDaily,spinDaily} from './game/daily.js?rev=rail-quetes';
import {mountPhotoAlbum} from './core/photo-album.js?rev=album';
import {installed,localDev,pushSupported,installPlatformFor} from './core/platform.js?v=13.17';
import {levelProgress,LEVEL_PERKS,recoveryFor,needPercent,NEEDS,createPet,update,mood} from './game/pet.js?rev=paliers';
import {COATS,PONY_MANES,coatFor,maneFor,portraitFor,defaultCoat,SPECIES,ITEMS,AURORA_PENDANT,itemById,toyFor,accessoryFits,EXPANSIONS,KITCHEN_EXTENSION,BATHROOM_EXTENSION,capacity} from './game/catalog.js?rev=boutique-jouets';
import {createHouse,normalizeHouse,activePet,updateHouse,care,buy,toggleItem,toggleAccessory,ownsAccessory,transferBoarding,adopt,availableAdoption,adoptionFee,socialPlay,friendshipBetween,friendshipLabel,visitVet,OUTING_XP} from './game/household.js?rev=catalogue-type';
import {ensureProfile,growth,formatAge,AGE_RATE,isAdoptionSex} from './game/profile.js?v=13.17';
import {skillsFor,commandLabel,trainingBlock,createLesson,answerLesson,advanceLesson,lessonRatio,saveLesson} from './game/training.js?v=13.17';
import {eventsFor,contestBlock,prepareContest,recordContest,medalFor,beautyCriteria,beautyAccessoryBonus,toggleContestRibbon,contestXpToday,mergeContestXp,BEAUTY_ACCESSORY_MAX,BEAUTY_EVENT_ID,CONTEST_ENERGY,CONTEST_XP_BY_PLACE,DAILY_CONTEST_XP_CAP} from './game/contests.js?v=13.17';
import {collectWaste,finishLitterVisit,recordCompanionLocation,savedCompanionLocation,wasteRisk} from './game/cleanliness.js?rev=sommeil';
import {acknowledgeCritical,atVet,deathDeadline,giveSupport,healthValue,isDeceased,isUnavailable} from './game/health.js?v=13.17';
import * as push from './core/push.js?v=13.17';
import {getTemplate} from './scene/rig.js?rev=chapeau-volume';
import {AnimalScene,gardenActions} from './scene/animal-scene.js?rev=ciel-etoile';
import {cityAreaName} from './scene/city-areas.js?rev=activites-place';
import {newYearFireworksAt} from './scene/new-year-fireworks.js?rev=activites-place';
import {completeCityActivity,completeToyPlay} from './game/city-activities.js?rev=controle-jouet';
const getById=id=>document.getElementById(id);
function uiIcon(name){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('class','ui-icon');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 use.setAttribute('href','#ui-'+name);
 svg.append(use);
 return svg;
}
let house=null,pet=null,species='cat',coat=defaultCoat(species),mane=maneFor().id,adding=false,adoptBusy=false,loadingWorld=false,installPrompt=null,toastTimer,reactionTimer,syncTimer,saveQueue=Promise.resolve(),started=false,world=null,worldVersion=0,lockedScroll=null;
let lesson=null,contestRunning=false;
let theme='light';
try{const saved=localStorage.getItem('compagnons-theme');if(['light','dark','system'].includes(saved))theme=saved;}catch{}
const systemTheme=matchMedia('(prefers-color-scheme: dark)');
const themeOptions=getById('themeSelect');
function applyTheme(){const dark=theme==='dark'||theme==='system'&&systemTheme.matches;document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name=theme-color]').setAttribute('content',dark?'#141b1a':'#f5f2e9');themeOptions.querySelector('[value="'+theme+'"]').checked=true;}
applyTheme();systemTheme.addEventListener?.('change',()=>{if(theme==='system')applyTheme();});
themeOptions.addEventListener('change',event=>{theme=event.target.value;try{localStorage.setItem('compagnons-theme',theme);}catch{}applyTheme();toast('Thème enregistré.');});
function toast(message){getById('toast').textContent=message;getById('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>getById('toast').hidden=true,3400);}
const audio=mountPreferences(getById,{toast,onFullscreenChange:portraitGuard});
const mobileActions=getById('mobileActions'),mobileLayout=matchMedia('(max-width: 1024px), (max-width: 1440px) and (pointer: coarse)');
const mobileNavigation=document.querySelector('.mobile-nav');
const mobileNavHome=mobileNavigation.parentElement;
const mobileNav=[...mobileNavigation.querySelectorAll('[data-section]')];
const updateDialog=getById('updateDialog');
const levelUpDialog=getById('levelUpDialog'),pendingLevelUps=[];
const salonRewards=[
 {level:BED_LEVEL,buttonId:'levelUpInstallBed',field:'auroraBed',isPlaced:hasAuroraBed,
  place:'Installer le couchage Aurore',remove:'Retirer le couchage Aurore',placed:'Couchage installé'},
 {level:LEGEND_LEVEL,buttonId:'levelUpPlaceTrophy',field:'legendTrophy',isPlaced:displaysLegendTrophy,
  place:'Poser le trophée au salon',remove:'Retirer le trophée du salon',placed:'Trophée posé au salon'}
];
const dialogs=[getById('settings'),getById('profile'),getById('shop'),getById('contests'),getById('dailyDialog'),getById('seasonalDialog'),getById('photoAlbum'),getById('photoViewer'),getById('kitchenDialog'),getById('cityMap'),mobileActions,getById('rotateLock'),updateDialog,levelUpDialog];
function syncModalLock(){
 const active=dialogs.some(d=>d.open);world?.setPaused(active||getById('home').hidden);
 syncMobileNav();
 const lockScroll=active||getById('sceneFrame').hasAttribute('data-expanded-scene');
 if(lockScroll&&lockedScroll===null){lockedScroll=window.scrollY;document.documentElement.classList.add('modal-open');document.body.classList.add('modal-open');document.body.style.top='-'+lockedScroll+'px';}
 else if(!lockScroll&&lockedScroll!==null){const y=lockedScroll;lockedScroll=null;document.documentElement.classList.remove('modal-open');document.body.classList.remove('modal-open');document.body.style.top='';window.scrollTo(0,y);}
}
function syncMobileNav(){
 const opened=mobileNav.find(button=>getById(button.dataset.section).open);
 const navHost=opened&&mobileLayout.matches?getById(opened.dataset.section):mobileNavHome;
 if(mobileNavigation.parentElement!==navHost)navHost.append(mobileNavigation);
 const section=opened?.dataset.section??(getById('kitchenDialog').open||!getById('trainingPanel').hidden?'mobileActions':
  contestRunning?'contests':world?.outside?'cityMap':null);
 for(const button of mobileNav){
  if(button.dataset.section===section)button.setAttribute('aria-current','true');
  else button.removeAttribute('aria-current');
 }
}
function resetTabScroll(dialog){
 dialog.scrollTop=0;
 const content=dialog.querySelector('.tab-dialog-scroll');
 if(content)content.scrollTop=0;
}
function openModal(dialog){
 if(dialog.open)return;
 dialog.showModal();syncModalLock();
 if(dialog.classList.contains('tab-dialog'))resetTabScroll(dialog);
}
function closeModal(dialog){if(dialog.open)dialog.close();syncModalLock();}
function queueLevelUp(previousXp,companion){
 const notice=levelUpNotice(previousXp,companion);
 if(!notice)return;
 pendingLevelUps.push({...notice,companionId:companion.id});
 showLevelUp();
}
function showLevelUp(){
 if(!pendingLevelUps.length||document.visibilityState!=='visible'||getById('home').hidden||
  dialogs.some(dialog=>dialog.open&&dialog.id!=='contests'))return;
 const {name,species,level,unlocked,next,xpToNext,companionId}=pendingLevelUps.shift();
 getById('levelUpTitle').textContent='Niveau '+level+' atteint !';
 getById('levelUpName').textContent=name;
 const detail=getById('levelUpDetail'),rewards=getById('levelUpRewards'),remaining=getById('levelUpRemaining');
 detail.hidden=!unlocked.length&&!next;
 getById('levelUpRewardTitle').textContent=unlocked.length
  ?unlocked.length===1?'Avantage débloqué':'Avantages débloqués'
  :next?'Prochain palier · Niveau '+next.level:'';
 const perks=unlocked.length?unlocked:next?[next]:[];
 rewards.replaceChildren(...perks.map(perk=>{
  const item=document.createElement('li');
  item.textContent=perk.label;
  const image=levelRewardImage(perk.level,species);
  if(image)item.append(image);
  return item;
 }));
 remaining.hidden=Boolean(unlocked.length)||!next;
 remaining.textContent=remaining.hidden?'':'Encore '+xpToNext+' XP';
 const equip=getById('levelUpEquip');
 const companion=house?.pets.find(p=>p.id===companionId);
 equip.hidden=!companion||isDeceased(companion)||!unlocked.some(perk=>perk.level===ACCESSORY_LEVEL);
 equip.onclick=null;
 if(!equip.hidden){
  const alreadyWearing=companion.profile.accessories?.neck===AURORA_PENDANT.id;
  equip.disabled=alreadyWearing;
  equip.textContent=alreadyWearing?'Pendentif équipé':'Équiper le pendentif Aurore';
  equip.onclick=()=>{
   if(!equipCompanionItem(AURORA_PENDANT.id,companionId))return;
   equip.disabled=true;equip.textContent='Pendentif équipé';
   getById('levelUpContinue').focus();
  };
 }
 for(const reward of salonRewards){
  const place=getById(reward.buttonId);
  place.hidden=!companion||isDeceased(companion)||!unlocked.some(perk=>perk.level===reward.level);
  place.onclick=null;
  if(place.hidden)continue;
  place.disabled=reward.isPlaced(companion);
  place.textContent=place.disabled?reward.placed:reward.place;
  place.onclick=()=>{
   if(!setSalonReward(companionId,reward,true))return;
   place.disabled=true;place.textContent=reward.placed;
   getById('levelUpContinue').focus();
  };
 }
 openModal(levelUpDialog);
}
for(const dialog of dialogs)dialog.addEventListener('close',()=>{syncModalLock();showLevelUp();});
const dailyUI=mountDaily({
 getHouse:()=>house,openModal,commit:commitDailyReward,
 canAutoOpen:()=>Boolean(pet&&world?.ready&&!world.contextLost&&!getById('home').hidden&&
  document.visibilityState==='visible'&&!adding&&!editingSave&&!updateState?.busy&&
  !world.action&&!lesson&&!contestRunning&&!dialogs.some(dialog=>dialog.open))
});
for(const dialog of dialogs)dialog.addEventListener('close',dailyUI.tryAutoOpen);
const cityMap=mountCityMap({openModal,getHouse:()=>house,transfer:moveBoardingPet,getTravel:cityTravelState,hasGroup:()=>(house?.pets.length??0)>1,travel(destination,group){
 closeModal(getById('cityMap'));
 const travelled=group?world.travelGroup(destination):world.travelTo(destination);
 if(!travelled){toast('Le trajet est indisponible pour le moment.');return;}
 showSceneFrame();
}});
getById('cityMapOpen').addEventListener('click',()=>cityMap.open(world?.location));

getById('emptyBoarding').addEventListener('click',()=>cityMap.open('boarding'));
getById('emptyAdopt').addEventListener('click',()=>startAdoption(true));

async function moveBoardingPet(id,deposit){
 if(lesson||contestRunning||kitchenUI.isBusy()||adoptBusy)throw new Error('Termine l’activité en cours avant le transfert.');
 updateCurrentHouse();
 const current=house;
 const job=saveQueue.catch(()=>{}).then(()=>writeGame(previous=>{
  if(house!==current)throw new Error('La famille a changé. Réessaie.');
  const roster=h=>JSON.stringify([h.pets.map(p=>p.id),(h.boarded??[]).map(p=>p.id)]);
  if(previous&&roster(previous)!==roster(current))throw new Error('La famille a changé dans un autre onglet. Recharge le jeu.');
  const draft=structuredClone(current);
  mergeSavedRewards(draft,previous);
  transferBoarding(draft,id,deposit);
  return {house:draft};
 }));
 saveQueue=job;
 const saved=await job;
 destroyWorld();house=saved.house;home();
}

function showSceneFrame(){
 const frame=getById('sceneFrame');
 if(frame.dataset.fullscreen!=='true')frame.scrollIntoView({block:'center'});
}

function cityTravelState(destination,group=false){
 const current=!group&&world?.location===destination;
 let reason='';
 if(current)return {current,reason};
 if(!world?.ready||world.contextLost||loadingWorld)reason='La scène 3D est en cours de chargement.';
 else if(lesson||contestRunning||kitchenUI.isBusy()||(world.action&&!world.automaticBoardingPlay)||world.state==='waking'||world.state==='sleepJourney'||world.state==='travel'&&world.arrival==='wakeExit')reason='Termine l’activité en cours avant de changer de lieu.';
 else if(group){
  if(!world.groupTravellers(destination).length)reason='Aucun compagnon disponible pour rejoindre ce lieu.';
 }
 else if(!pet||isUnavailable(pet)||destination!=='room'&&pet.health)reason='Ton compagnon doit être en forme pour faire le trajet.';
 else if(pet.resting)reason='Attends que ton compagnon se réveille.';
 else if(destination==='garden'&&pet.xp<OUTING_XP)reason='Le jardin se débloque à '+OUTING_XP+' XP.';
 return {current,reason};
}
const kitchenUI=mountKitchen({getHouse:()=>house,getPet:()=>pet,isOutside:()=>Boolean(world?.outside),openModal,servePrepared:serveKitchenInScene,toast});
const albumUI=mountPhotoAlbum({openModal,closeModal,toast,async capture(){
 const scene=world;
 if(!scene?.ready||scene.contextLost||!house)return null;
 const date=Date.now(),place=scene.contest?'Salle de concours':scene.locationName;
 const runner=scene.contest?.current;
 const contestants=scene.contest?.ceremony??(runner?[runner]:null);
 const visible=new Set(scene.rigs.filter(rig=>rig.root.visible&&!rig.away).map(rig=>rig.petId));
 const companions=contestants?contestants.map(({entry,rig})=>({name:entry.name,age:formatAge(rig.growth.age)})):
  house.pets.filter(companion=>visible.has(companion.id)).map(companion=>({
   name:companion.name,age:formatAge(growth(companion,date).age)
  }));
 if(!contestants){
  for(const {rig,pet:visitor} of scene.cityVisitors??[]){
   if(rig.root.visible)companions.push({name:visitor.name,age:formatAge(rig.growth.age)});
  }
 }
 const photo=await scene.capturePhoto();
 return photo?{image:photo.image,entry:{date,place,companions,thumbnail:photo.thumbnail}}:null;
}});

let updateState=null,updatePromptTimer,readyForUpdates=false,editingSave=false;
function activityInProgress(){
 return !readyForUpdates||editingSave||adoptBusy||loadingWorld||Boolean(lesson)||contestRunning||dailyUI.isBusy()||albumUI.isBusy()||kitchenUI.isBusy()||
  !getById('adopt').hidden&&(getById('petName').value.trim()||document.activeElement?.closest('#adoptForm'))||
  world&&(world.action||world.drag||world.state==='waking'||world.social?.session||
   world.state==='travel'&&(world.arrival==='wakeExit'||world.area.target.visible)||
   world.rigs.some(rig=>rig.waking||rig.bedJourney));
}
function canUpdate(){
 return document.visibilityState==='visible'&&getById('sceneFrame').dataset.fullscreen!=='true'&&
  !activityInProgress()&&dialogs.every(dialog=>!dialog.open||dialog===updateDialog);
}
function setUpdateText(id,text){const element=getById(id);if(element.textContent!==text)element.textContent=text;}
function renderUpdate(state){
 updateState=state;
 setUpdateText('latestVersion',state.latest?'V'+state.latest:'—');
 const message=updateStatus(state);
 setUpdateText('updateStatus',message);
 getById('checkUpdate').disabled=state.phase==='checking'||state.busy||state.phase==='unsupported';
 getById('updateNow').disabled=state.busy||!state.candidate;
 getById('updateLater').disabled=state.busy;
 const progress=getById('updateProgress');
 progress.hidden=!state.busy&&!['save-error','activation-error','awaiting-idle'].includes(state.phase);
 setUpdateText('updateProgress',progress.hidden?'':message);
 if(state.show&&state.candidate){
  setUpdateText('updateTitle','Animéo V'+state.candidate.version+' est disponible');
  if(!updateDialog.open)openModal(updateDialog);
 }else if(!state.busy&&(state.deferred||!state.candidate)&&updateDialog.open)closeModal(updateDialog);
 clearTimeout(updatePromptTimer);
 if(state.candidate&&!state.deferred&&!updateDialog.open&&document.visibilityState==='visible'){
  updatePromptTimer=setTimeout(()=>updater.publish(),750);
 }
}
const updater=createUpdater({serviceWorker:navigator.serviceWorker,canApply:canUpdate,onState:renderUpdate,
 async save(){
  if(house){
   updateCurrentHouse();
   if(world?.rigs.length)saveWasteLocations();
   save();
  }
  await saveQueue;
 },
 reload:()=>window.location.reload()
});
setUpdateText('installedVersion','V'+APP_VERSION);
getById('checkUpdate').addEventListener('click',async()=>{
 await updater.check(true);
 if(updateState?.candidate&&!activityInProgress()){
  closeModal(getById('settings'));updater.publish();
 }
});
getById('updateNow').addEventListener('click',()=>{void updater.apply();});
getById('updateLater').addEventListener('click',()=>updater.defer());
updateDialog.addEventListener('cancel',event=>{event.preventDefault();updater.defer();});
function placeRoomActions(){
 if(!mobileLayout.matches&&mobileActions.open)closeModal(mobileActions);
 const host=getById(mobileLayout.matches?'mobileActionsBody':'roomActionHome');
 if(getById('roomActions').parentElement!==host)host.append(getById('roomActions'));
 syncMobileNav();
}
placeRoomActions();
mobileLayout.addEventListener('change',placeRoomActions);
mobileNavigation.addEventListener('click',event=>{
 const shortcut=event.target.closest('button[data-section]');
 if(!shortcut||shortcut.disabled)return;
 const opened=mobileNav.find(button=>getById(button.dataset.section).open);
 if(opened)getById(opened.dataset.section).close();
 if(shortcut!==opened){
  if(shortcut.dataset.section==='mobileActions'){
   updateActionButtons(Boolean(world?.ready&&!world.contextLost));
   openModal(mobileActions);
  }
  else getById(shortcut.dataset.mobileOpen).click();
 }
 syncModalLock();
});
getById('rotateLock').addEventListener('cancel',e=>e.preventDefault());
function portraitGuard(){
 const landscape=matchMedia('(orientation: landscape)').matches&&((navigator.maxTouchPoints||0)>0||matchMedia('(pointer: coarse)').matches);
 if(landscape&&getById('sceneFrame').dataset.fullscreen!=='true')openModal(getById('rotateLock'));
 else closeModal(getById('rotateLock'));
}
function tryNativePortrait(){try{if(installed()&&screen.orientation?.lock)screen.orientation.lock('portrait').catch(()=>{});}catch{}}
window.addEventListener('resize',portraitGuard);screen.orientation?.addEventListener?.('change',portraitGuard);
function view(id){for(const key of ['install','adopt','home','emptyHome'])getById(key).hidden=key!==id;getById('settingsOpen').hidden=id==='install';getById('albumOpen').hidden=id==='install';getById('dailyOpen').hidden=id!=='home';if(id!=='home')getById('seasonalOpen').hidden=true;world?.setPaused(id!=='home'||dialogs.some(d=>d.open));}
function mergeSavedRewards(snapshot,previous){mergeDaily(snapshot,previous);mergeKitchen(snapshot,previous);mergeContestXp(snapshot,previous);}
function save(){
 const current=house;
 const job=saveQueue.catch(()=>{}).then(async()=>{
  const saved=await writeGame(previous=>{
   if(!current||house!==current)return null;
   const snapshot=structuredClone(current);
   mergeSavedRewards(snapshot,previous);
   return {house:snapshot};
  });
  if(saved&&house===current)mergeSavedRewards(current,saved.house);
 });
 saveQueue=job;
 job.then(()=>{getById('saveStatus').textContent='Sauvegardé sur cet appareil';})
  .catch(error=>{getById('saveStatus').textContent='Erreur de sauvegarde';toast(error.message||'Impossible de sauvegarder.');});
}
function commitDailyReward(id){
 const current=house;
 const job=saveQueue.catch(()=>{}).then(async()=>{
  const saved=await writeGame((previous,lastSpin)=>{
   if(!current||house!==current)return null;
   const snapshot=structuredClone(current);
   mergeSavedRewards(snapshot,previous);
   const newSpin=id?null:spinDaily(snapshot,lastSpin);
   const reward=id?claimDaily(snapshot,id):newSpin?.reward;
   return {house:snapshot,newSpin,spin:newSpin??lastSpin,reward};
  });
  if(!saved||house!==current)return null;
  mergeKitchen(current,saved.house);
  mergeContestXp(current,saved.house);
  const {wallet,owned,daily}=saved.house;
  Object.assign(current,{wallet,owned,daily});
  render();
  return saved;
 });
 saveQueue=job;
 return job;
}
async function serveKitchenInScene(preparation,recipe){
 const blocked=kitchenBlock(house,pet,recipe);
 if(blocked)throw new Error(blocked);
 const scene=world;
 if(!scene?.ready||scene.contextLost)throw new Error('Attends que la scène 3D soit prête pour servir le plat.');
 if(scene.outside)throw new Error('Rentre au salon pour pouvoir servir le plat.');
 closeModal(getById('kitchenDialog'));
 const frame=getById('sceneFrame');
 if(frame.dataset.fullscreen!=='true')frame.scrollIntoView({block:'center'});
 if(!await scene.serveKitchenMeal(preparation.petId,recipe.id)){
  throw new Error('Le repas a été interrompu. Tu peux réessayer.');
 }
 const result=await commitKitchenMeal(preparation);
 void audio.effect();
 feedback(result.message);
}
function commitKitchenMeal(preparation){
 const current=house;
 const job=saveQueue.catch(()=>{}).then(async()=>{
  const saved=await writeGame(previous=>{
   if(!current||house!==current)return null;
   const snapshot=structuredClone(current);
   mergeSavedRewards(snapshot,previous);
   const meal=serveMeal(snapshot,preparation);
   return {house:snapshot,meal};
  });
  if(!saved||house!==current)throw new Error('La partie a changé pendant la préparation.');
  house=saved.house;pet=activePet(house);
  render();queueSync();
  return saved.meal;
 });
 saveQueue=job;
 return job;
}
function queueSync(){clearTimeout(syncTimer);syncTimer=setTimeout(()=>{if(house&&navigator.onLine)push.sync(house).catch(()=>{getById('pushStatus').textContent='Rappel non synchronisé. Vérifie la connexion et les paramètres.';});},1500);}
function sleepUI(resting){getById('sleepIcon').querySelector('use').setAttribute('href',resting?'#ui-sun':'#ui-sleep');getById('sleepLabel').textContent=resting?'Réveiller':'Repos';getById('sleepButton').dataset.action=resting?'wake':'sleep';getById('scene').parentElement.classList.toggle('sleeping',resting);}
function careProgress(data){getById('carePanel').hidden=!data;if(!data)return;getById('careLabel').textContent=data.label;getById('careProgress').value=data.value*100;getById('carePercent').textContent=data.label.startsWith('Choisis')?'':Math.round(data.value*100)+' %';getById('careCancel').hidden=!data.cancel;}
function modeUI(mode){getById('playLabel').textContent=mode==='play'?'Lancer':'Jouer';getById('loveLabel').textContent=mode==='love'?'Caresser':'Câliner';getById('washLabel').textContent=mode==='wash'?'Brosser':'Toilette';}
function render(){
 if(!pet||!house){cityMap.refresh();return;}const g=growth(pet,pet.deceasedAt||Date.now());world?.updateFamily(house.pets,house.friendships);renderFamily();renderCompanionActivities();getById('wallet').textContent=house.wallet+' pts';
 getById('petTitle').textContent=pet.name;getById('petSubtitle').textContent=SPECIES[pet.species].toUpperCase()+' · '+g.stage.toUpperCase();
 getById('mood').textContent=isDeceased(pet)?'En souvenir':atVet(pet)?'Chez le vétérinaire':pet.health?.kind==='critical'?'État critique':pet.health?'Malade':mood(pet);getById('timeLabel').textContent=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(new Date());
 getById('level').textContent='Niv. '+levelProgress(pet).level;const days=Math.max(0,Math.floor(((pet.deceasedAt||Date.now())-pet.created)/86400000));getById('age').textContent=!isDeceased(pet)&&days===0?'Adopté aujourd’hui':days+' j à tes côtés';getById('bond').textContent=bondPoints(pet)+' pts de lien';getById('sleepHint').hidden=!pet.resting;getById('sleepHint').textContent='Récupération : +'+recoveryFor(pet,house.equipped).toLocaleString('fr-FR',{maximumFractionDigits:2})+' point d’énergie par minute.';
 for(const key of Object.keys(NEEDS)){const el=getById('need-'+key);el.querySelector('progress').value=pet.needs[key];el.querySelector('progress').classList.toggle('low',pet.needs[key]<40);el.querySelector('.value').textContent=needPercent(pet.needs[key])+' %';}getById('journalText').textContent=pet.log;
 if(getById('profile').open)renderProfile();if(getById('shop').open)renderShopBalance();
 if(getById('contests').open)renderContestEvent();
 dailyUI.refresh();
 world?.room.refreshSeason();
 for(const area of world?.cityAreas?.values()??[])area.refreshSeason();
 cityMap.refresh();
 kitchenUI.refresh();
 if(!lesson&&!getById('trainingPanel').hidden)renderTrainingMenu();
 renderCleanliness();
}
function visibleWaste(){
 if(world?.activeRig?.cityPlace)return [];
 return (house?.cleanliness?.drops??[]).filter(drop=>!drop.pendingLitter&&Boolean(world?.outside)===(drop.area!=='room'));
}
function renderCleanliness(){
 world?.updateWaste(house);
 const total=house.cleanliness?.drops.filter(drop=>!drop.pendingLitter).length??0,count=visibleWaste().length;
 const highRisk=wasteRisk(house)>.195;
 getById('cleanlinessPanel').hidden=!total;
 getById('cleanlinessPanel').classList.toggle('dirty',highRisk);
 getById('cleanlinessCount').textContent=count?count+' déjection'+(count>1?'s':'')+' à ramasser':'Aucune déjection ici';
 getById('cleanlinessStatus').textContent=highRisk?'La saleté persistante augmente le risque de maladie.':count<total?'Il en reste dans une autre zone.':'Touche une déjection dans la scène pour la ramasser.';
 getById('cleanNearest').disabled=!count||!world?.ready||world.contextLost||Boolean(world.action);
}
function cleanWaste(drop){
 if(!house||!world?.ready||world.paused||world.contextLost||world.action||Boolean(world.outside)!==(drop.area!=='room'))return;
 const count=collectWaste(house,drop.area,drop.slot);
 if(count){
  renderCleanliness();save();
  void audio.effect();
  feedback(count===1?'Déjection ramassée !':count+' déjections ramassées !');
 }
}
getById('cleanNearest').addEventListener('click',()=>{
 const drop=visibleWaste().sort((a,b)=>a.created-b.created)[0];if(drop)cleanWaste(drop);
});
function saveWasteLocations(persist=false){
 if(syncCompanionLocations()||persist)save();
}
function syncCompanionLocations(){
 if(!world?.ready)return false;
 let changed=false;
 for(const rig of world.rigs){
  if(recordCompanionLocation(house,rig.petId,world.locationFor(rig)))changed=true;
 }
 return changed;
}
function sleepingScenePets(){
 return new Set(world?.rigs.filter(rig=>rig.resting||rig.waking||world.social?.napping(rig)||
  rig===world.activeRig&&(world.state==='waking'||world.state==='travel'&&world.arrival==='wakeExit')).map(rig=>rig.petId));
}
function updateCurrentHouse(){
 syncCompanionLocations();
 updateHouse(house,Date.now(),Math.random,sleepingScenePets());
}
const trainingHints={
 sequence:'Mémorise les commandes, puis rejoue-les dans le bon ordre.',
 hold:'Donne le signal, puis termine le geste quand le curseur atteint la zone verte.',
 timing:'Donne le signal quand le curseur entre dans la zone verte.'
};
function renderTrainingMenu(){
 const select=getById('trainingSkill');
 const skills=skillsFor(pet.species);
 if(select.dataset.pet!==pet.id){
  select.replaceChildren();
  for(const [id,skill] of skills){const option=document.createElement('option');option.value=id;option.textContent=skill.label;select.append(option);}
  select.dataset.pet=pet.id;
  getById('trainingResult').textContent='';
 }
 const skill=skills.find(([id])=>id===select.value)?.[1];
 const score=pet.profile.skills?.[select.value]??0;
 const blocked=trainingBlock(pet)||(!world?.ready||world.contextLost?'La scène 3D est indisponible pour le moment.':'');
 getById('trainingStart').disabled=Boolean(blocked);
 getById('trainingMastery').value=score;
 setTrainingText('trainingMasteryValue',score+' %');
 setTrainingText('trainingSkillHint',trainingHints[skill?.mode]??'');
 setTrainingText('trainingProgressText',blocked);
}
const latestBeautyOutfits=new Map();
function renderContestEvent(){
 const id=getById('contestEvent').value;
 const event=eventsFor(pet.species).find(([key])=>key===id)?.[1];
 if(!event)return;
 const beauty=id===BEAUTY_EVENT_ID;
 const labels=beauty?[...beautyCriteria(pet).map(({label,weight})=>label+' · '+weight+' % du score'),
  'Accessoires portés · +'+beautyAccessoryBonus(pet)+' pts sur '+BEAUTY_ACCESSORY_MAX]:
  skillsFor(pet.species).filter(([key])=>Object.hasOwn(event.weights,key)).map(([key,skill])=>skill.label+' '+(pet.profile.skills?.[key]??0)+' %');
 const record=pet.profile.contests?.[id],blocked=contestBlock(pet);
 getById('contestDescription').textContent=event.description;
 getById('contestSkillsTitle').textContent=beauty?'Critères du jury':'Compétences évaluées';
 const skills=getById('contestSkills'),signature=labels.join('|');
 if(skills.dataset.signature!==signature){
  skills.dataset.signature=signature;
  skills.replaceChildren(...labels.map(label=>{
   const skill=document.createElement('li');skill.textContent=label;return skill;
  }));
 }
 getById('contestRecord').textContent=record?'Meilleure place · '+contestRank(record.bestPlace)+' · Meilleur score · '+contestScoreLabel(record.bestScore):'Première participation';
 getById('contestEnter').disabled=contestRunning||Boolean(blocked);
 getById('contestRequirement').textContent=blocked||'Coût de participation · '+CONTEST_ENERGY+' points d’énergie';
 const {earned}=contestXpToday(pet);
 getById('contestXpAvailable').textContent=earned<DAILY_CONTEST_XP_CAP
  ?earned+' / '+DAILY_CONTEST_XP_CAP+' XP de concours aujourd’hui'
  :'Plafond de '+DAILY_CONTEST_XP_CAP+' XP atteint pour ce compagnon. Il se renouvelle à minuit.';
}
getById('contestXpScale').textContent='XP par place · '+CONTEST_XP_BY_PLACE.slice(1).map((xp,index)=>(index+1)+(index===0?'re':'e')+' +'+xp).join(' · ');
function refreshContestType(){
 const beauty=getById('contestTypeBeauty').checked;
 const select=getById('contestEvent');select.replaceChildren();
 select.hidden=getById('contestEventLabel').hidden=beauty;
 for(const [id,event] of eventsFor(pet.species)){
  if((id===BEAUTY_EVENT_ID)!==beauty)continue;
  const option=document.createElement('option');option.value=id;option.textContent=event.label;select.append(option);
 }
 renderPodium(getById('contestPodium'),beauty);
 getById('contestResult').hidden=true;renderContestEvent();
}
getById('contestOpen').addEventListener('click',()=>{
 if(contestRunning)return;
 if(!pet||!world?.ready||world.contextLost||world.action||world.state==='waking'||world.state==='travel'&&world.arrival==='wakeExit'){toast('Termine d’abord l’activité en cours.');return;}
 getById('contestTitle').textContent='Concours · '+pet.name;
 refreshContestType();openModal(getById('contests'));
});
for(const control of document.querySelectorAll('input[name="contestType"]'))control.addEventListener('change',refreshContestType);
getById('contestEvent').addEventListener('change',()=>{getById('contestResult').hidden=true;renderContestEvent();});
getById('contestBackToEvents').addEventListener('click',()=>{
 getById('contestResult').hidden=true;
 resetTabScroll(getById('contests'));
 (getById('contestTypeBeauty').checked?getById('contestTypeBeauty'):getById('contestTypeTraining')).focus({preventScroll:true});
});
function commitContest(performance){
 const current=house;
 const job=saveQueue.catch(()=>{}).then(async()=>{
  const saved=await writeGame(previous=>{
   if(house!==current||current.activeId!==performance.petId)return null;
   const snapshot=structuredClone(current);
   mergeSavedRewards(snapshot,previous);
   const result=recordContest(snapshot,performance);
   if(result)recordDaily(snapshot,'contest');
   return result?{house:snapshot,result}:null;
  });
  if(!saved||house!==current)return null;
  house=saved.house;pet=activePet(house);
  render();queueSync();
  return saved.result;
 });
 saveQueue=job;
 return job;
}
getById('contestCancel').addEventListener('click',()=>world?.finishContest(false));
getById('contestEnter').addEventListener('click',async()=>{
 const dialog=getById('contests'),scene=world;
 if(contestRunning||!pet||!house||!dialog.open||!scene?.ready||scene.contextLost)return;
 updateCurrentHouse();
 const performance=prepareContest(pet,getById('contestEvent').value,Math.random,latestBeautyOutfits.get(pet.species));
 if(!performance){renderContestEvent();return;}
 if(performance.eventId===BEAUTY_EVENT_ID){
  latestBeautyOutfits.set(pet.species,performance.entrants.filter(entry=>!entry.player).map(entry=>JSON.stringify(entry.accessories)));
 }
 contestRunning=true;
 getById('contestResult').hidden=true;
 closeModal(dialog);
 const frame=getById('sceneFrame');
 frame.dataset.contest='true';
 getById('sceneContestLabel').textContent=performance.eventId===BEAUTY_EVENT_ID?'Concours de beauté':'Salle de concours';
 getById('sceneContestLabel').hidden=false;
 getById('sceneContestTurn').hidden=true;
 getById('contestCancel').hidden=false;
 if(frame.dataset.fullscreen!=='true')frame.scrollIntoView({block:'center'});
 let result;
 try{
  if(await scene.playContest(performance)){
   if(world===scene)result=await commitContest(performance);
   if(!result)toast('Le résultat n’a pas pu être enregistré.');
  }else if(world===scene)toast('Épreuve interrompue. Tu peux réessayer.');
 }catch(error){console.error('Concours',error);toast('Le concours n’a pas pu être terminé.');}
 finally{
  contestRunning=false;
  syncMobileNav();
  delete frame.dataset.contest;
  getById('sceneContestLabel').hidden=true;
  getById('sceneContestTurn').hidden=true;
  getById('scenePodiumNames').hidden=true;
  getById('contestCancel').hidden=true;
 }
 if(result&&world===scene&&!getById('home').hidden){
  renderContestEvent();openModal(dialog);renderContestResult(dialog,result,formatActivityRewards(result.earned,result.earnedXp));resetTabScroll(dialog);
  queueLevelUp(pet.xp-result.earnedXp,pet);
 }
});
function setTrainingText(id,text){const node=getById(id);if(node.textContent!==text)node.textContent=text;}
function renderTrainingRound(){
 const {skill,phase,trial,total,sequence,step,feedback}=lesson;
 const ratio=lessonRatio(lesson),meter=getById('trainingTrack');
 const timed=skill.mode!=='sequence',inZone=timed&&ratio>=lesson.lower&&ratio<=lesson.upper;
 const trialProgress=getById('trainingTrialProgress'),completed=phase==='feedback'?trial:trial-1;
 if(trialProgress.max!==total)trialProgress.max=total;
 if(trialProgress.value!==completed)trialProgress.value=completed;
 const round=getById('trainingRound');
 if(round.dataset.phase!==phase)round.dataset.phase=phase;
 meter.toggleAttribute('data-in-zone',inZone);
 meter.hidden=!timed||phase!=='go';
 if(!meter.hidden){
  meter.style.setProperty('--target-start',lesson.lower*100+'%');meter.style.setProperty('--target-end',lesson.upper*100+'%');
  meter.style.setProperty('--cursor',ratio*100+'%');
 }
 setTrainingText('trainingRoundLabel',skill.label+' · Essai '+trial+' sur '+total);
 let message;
 if(phase==='feedback')message=feedback;
 else if(skill.mode==='sequence'){
  message=phase==='preview'?'Mémorise : '+sequence.map(commandLabel).join(' → '):'Refais les gestes dans l’ordre · '+step+' sur '+sequence.length;
 }else if(phase==='ready')message='Donne le signal, puis attends que le curseur entre dans la zone.';
 else message=inZone?'Maintenant !':'Attends que le curseur entre dans la zone.';
 setTrainingText('trainingInstruction',message);
 const buttons=getById('trainingCommands').children;
 for(const button of buttons)button.setAttribute('aria-disabled',String(phase!=='ready'&&phase!=='go'));
 if(timed)setTrainingText('trainingCommand',skill.mode==='hold'&&phase!=='ready'?(skill.release||'Relâche'):skill.command);
}
function endTraining(result=null){
 world?.endTraining();lesson=null;getById('trainingRound').hidden=true;getById('trainingMenu').hidden=false;
 getById('trainingClose').textContent='Fermer';getById('trainingCommands').replaceChildren();
 if(pet&&!getById('trainingPanel').hidden)renderTrainingMenu();
 if(result){
  recordDaily(house,'training');
  const mastery=result.gain?'+'+result.gain+' pts de maîtrise · '+result.level+' %':result.level===100?'Compétence maîtrisée à 100 %':'Entraîne-toi de nouveau pour progresser.';
  getById('trainingResult').textContent=result.successes+' sur '+result.total+' réussis · '+mastery+' · '+formatActivityRewards(result.earned,result.earnedXp);
  render();save();queueSync();getById('trainingStart').focus({preventScroll:true});
 }
 updateActionButtons(Boolean(world?.ready&&!world.contextLost));
}
function trainingTick(dt){
 if(!lesson)return;
 if(pet.id!==lesson.petId||trainingBlock(pet)){endTraining();setTrainingText('trainingResult','La séance a été interrompue.');return;}
 advanceLesson(lesson,dt);
 if(lesson.phase==='done'){
  const previousXp=pet.xp,previousWallet=house.wallet;
  const result=saveLesson(pet,lesson);
  endTraining(result&&{...result,earned:house.wallet-previousWallet,earnedXp:pet.xp-previousXp});
  return;
 }
 renderTrainingRound();
}
getById('trainingOpen').addEventListener('click',()=>{
 if(!pet||!world?.ready)return;
 if(mobileActions.open)closeModal(mobileActions);
 const panel=getById('trainingPanel');
 panel.hidden=false;renderTrainingMenu();
 panel.scrollIntoView({block:'nearest'});getById('trainingSkill').focus({preventScroll:true});
 syncMobileNav();
});
getById('trainingSkill').addEventListener('change',()=>{getById('trainingResult').textContent='';renderTrainingMenu();});
getById('trainingClose').addEventListener('click',()=>{
 getById('trainingPanel').hidden=true;
 syncMobileNav();
 if(lesson)endTraining();
 getById(mobileLayout.matches?'mobileActionsOpen':'trainingOpen').focus();
});
getById('trainingStart').addEventListener('click',()=>{
 if(!pet||!world||lesson)return;
 const id=getById('trainingSkill').value,draft=createLesson(pet,id);
 if(!draft||!world.startTraining(id)){setTrainingText('trainingResult',trainingBlock(pet)||'Termine d’abord l’activité en cours.');return;}
 lesson=draft;getById('trainingResult').textContent='';getById('trainingMenu').hidden=true;getById('trainingRound').hidden=false;
 getById('trainingClose').textContent='Arrêter';
 const commands=getById('trainingCommands'),{skill}=lesson;
 for(const key of skill.choices||['act']){
  const button=document.createElement('button');button.type='button';button.className='call-button';
  if(key==='act')button.id='trainingCommand';else button.textContent=commandLabel(key);
  button.addEventListener('click',()=>{
   if(!lesson||world.paused||world.contextLost)return;
   const pose=answerLesson(lesson,key);if(pose)world.trainingCue(pose);
   renderTrainingRound();
  });
  commands.append(button);
 }
 renderTrainingRound();updateActionButtons(true);commands.firstElementChild.focus({preventScroll:true});
});
function renderCompanionActivities(){
 const friendship=getById('friendshipText');
 const friends=house.pets.flatMap(other=>{
  const bond=friendshipBetween(house.friendships,pet.id,other.id);
  return bond?[other.name+' · '+friendshipLabel(bond.plays)]:[];
 });
 friendship.hidden=!friends.length;friendship.textContent=friends.length?'Amitiés · '+friends.join(' / '):'';
 renderHealth();
 updateActionButtons(Boolean(world?.ready&&!world.contextLost));
}
function timeRemaining(until){
 const minutes=Math.max(1,Math.ceil((until-Date.now())/60000)),hours=Math.floor(minutes/60);
 if(hours>=24)return Math.floor(hours/24)+' j '+(hours%24)+' h';
 return hours?hours+' h '+String(minutes%60).padStart(2,'0')+' min':minutes+' min';
}
function healthNotice(companion){
 if(isDeceased(companion))return 'En souvenir de '+companion.name+'. Sa fiche et ses trophées sont conservés.';
 if(atVet(companion))return companion.name+' reçoit des soins. Retour dans '+timeRemaining(companion.health.returnsAt)+'.';
 const kind=companion.health?.kind;
 if(kind==='critical'){
  const deadline=deathDeadline(companion);
  return deadline?'Urgence vétérinaire. Sans soins, '+companion.name+' risque de mourir dans '+timeRemaining(deadline)+'.':
   'État critique. Sans soins vétérinaires, '+companion.name+' peut mourir. Le délai de 72 h commence quand tu confirmes avoir lu cet avertissement.';
 }
 if(kind==='serious')return 'Maladie grave. État critique dans '+timeRemaining(companion.health.stageAt)+' sans soins. La clinique le gardera 2 h.';
 if(kind==='mild')return 'Maladie légère. Aggravation dans '+timeRemaining(companion.health.stageAt)+' sans traitement.';
 if(healthValue(companion)<70)return 'Santé fragile. Prends soin de ses besoins ou demande un bilan au vétérinaire.';
 return '';
}
function renderHealth(){
 const kind=pet.health?.kind,level=healthValue(pet),available=!isUnavailable(pet);
 const panel=getById('healthPanel'),gauge=getById('healthGauge');
 gauge.value=level;gauge.classList.toggle('low',level<45);
 getById('healthValue').textContent=(kind==='critical'&&!atVet(pet)?'Critique · ':'')+needPercent(level)+' %';
 panel.classList.toggle('urgent',available&&kind==='critical');
 const notice=healthNotice(pet);
 setTrainingText('healthMessage',notice);getById('healthMessage').hidden=!notice;
 const vet=getById('vetButton');vet.hidden=!available||(!kind&&level>=70);
 getById('supportButton').hidden=!available||kind!=='mild'||pet.health.supported;
 getById('healthAck').hidden=!available||kind!=='critical'||Boolean(deathDeadline(pet));
 getById('adoptAfterLoss').hidden=!isDeceased(pet)||adoptionFee(house)!==0;
 vet.disabled=Boolean(lesson);
 const alerts=house.pets.filter(other=>other.id!==pet.id&&!isDeceased(other)&&(other.health||healthValue(other)<45));
 const target=getById('familyHealth'),signature=JSON.stringify(alerts.map(other=>[other.id,other.name,other.health?.kind,atVet(other)]));
 if(target.dataset.signature!==signature){
  target.dataset.signature=signature;target.replaceChildren();
  for(const other of alerts){
   const button=document.createElement('button');button.type='button';button.className='call-button';
   button.textContent=other.name+' · '+(atVet(other)?'Chez le vétérinaire':other.health?.kind==='critical'?'État critique':other.health?'Malade':'Santé fragile');
   button.addEventListener('click',()=>selectPet(other.id));target.append(button);
  }
 }
 target.hidden=!alerts.length;
}
function updateActionButtons(enabled){
 const away=isUnavailable(pet),outside=Boolean(world?.outside);
 const cityButtons=getById('cityActivities');
 const groupPlay=getById('cityGroupPlay');
 const city=world?.activeRig?.cityPlace;
 const cityName=cityAreaName(city);
 getById('cityActivitiesTitle').textContent=cityName;
 const cityDestination={park:'au parc',square:'sur la place du village',beach:'à la plage',boarding:'à la pension'}[city];
 const gather=getById('groupCurrentCity');
 gather.hidden=!cityDestination||(house?.pets.length??0)<2;
 gather.disabled=!enabled||gather.hidden||Boolean(cityTravelState(city,true).reason);
 if(cityDestination)gather.textContent='Réunir tout le monde '+cityDestination;
 const fireworks=getById('watchFireworks');
 fireworks.hidden=!pet||!newYearFireworksAt();
 fireworks.disabled=!enabled||away||Boolean(lesson);
 const inGroup=Boolean(city&&world.rigs.filter(rig=>!rig.away&&rig.cityPlace===city).length>1);
 groupPlay.hidden=!inGroup;
 groupPlay.disabled=!enabled||away||Boolean(lesson);
 const boarding=city==='boarding';
 const visitors=boarding?(world.area?.residents?.partners??[]):world?.cityVisitors??[];
 groupPlay.textContent=boarding&&visitors.length?'Jouer avec tous les pensionnaires':'Jouer entre compagnons';
 if(boarding)groupPlay.disabled||=Boolean(world.action||world.area?.residents?.busy||world.area?.residents?.loading);
 const visitorButtons=getById('cityVisitorButtons');
 const signature=JSON.stringify([city,inGroup,visitors.map(({pet})=>pet.id)]);
 if(visitorButtons.dataset.signature!==signature){
  visitorButtons.dataset.signature=signature;
  getById('cityVisitorTitle').textContent=boarding?(inGroup?'Inviter un pensionnaire à jouer avec le groupe':'Jouer avec un pensionnaire'):inGroup?'Inviter un visiteur à jouer':'Jouer avec';
  visitorButtons.replaceChildren(...visitors.map(({pet})=>{
   const button=document.createElement('button');button.type='button';button.className='call-button';
   button.dataset.visitor=pet.id;
   button.dataset.actionKind=boarding?'boarding-play':inGroup?'city-group':'city-play';
   const name=document.createElement('span');name.textContent=pet.name;
   const species=document.createElement('small');species.textContent={dog:'Chien',pony:'Poney'}[pet.species]??SPECIES[pet.species];
   button.append(name,species);
   button.setAttribute('aria-label',(inGroup?'Inviter ':'Jouer avec ')+pet.name+' · '+species.textContent);
   return button;
  }));
 }
 getById('cityVisitorChoices').hidden=!visitors.length;
 for(const button of visitorButtons.children)button.disabled=!enabled||away||Boolean(lesson)||
  boarding&&(Boolean(world.action)||world.area?.residents?.busy);
 const kitchen=getById('kitchenOpen');
 kitchen.hidden=outside||!house?.kitchen;
 kitchen.disabled=!enabled||Boolean(lesson);
 getById('bathroomAction').hidden=outside||!house?.bathroom;
 const garden=getById('gardenActions'),gardenButtons=getById('gardenActionButtons');
 const available=world?.location==='garden'?gardenActions(house,pet?.species):[];
 const gardenSignature=available.map(({id})=>id).join(',');
 if(gardenButtons.dataset.signature!==gardenSignature){
  gardenButtons.dataset.signature=gardenSignature;
  gardenButtons.replaceChildren(...available.map(({id,label})=>{
   const button=document.createElement('button');
   button.className='call-button';button.type='button';
   button.dataset.gardenAction=id;button.textContent=label;
   return button;
  }));
 }
 garden.hidden=!available.length;
 for(const button of gardenButtons.children){
  button.disabled=!enabled||away||Boolean(lesson);
 }
 getById('trainingOpen').disabled=!enabled||away||Boolean(lesson);
 getById('contestOpen').disabled=!enabled||away||Boolean(lesson);
 getById('familySelect').disabled=Boolean(lesson);
 getById('mobileActionsOpen').disabled=!enabled||Boolean(lesson);
 for(const shortcut of document.querySelectorAll('[data-mobile-open]'))shortcut.disabled=getById(shortcut.dataset.mobileOpen).disabled;
 for(const button of document.querySelectorAll('[data-action]')){
  const kind=button.dataset.action;
  if(kind==='family-social'){
   button.hidden=!world?.activeRig||Boolean(city)||!world.rigs.some(rig=>rig!==world.activeRig&&!rig.away&&
    !rig.cityPlace&&Boolean(rig.outside)===outside);
   button.disabled=!enabled||away||Boolean(lesson);
   continue;
  }
  if(kind==='petToy'){
   const toy=pet&&house?toyFor(house.equipped,pet.species):null;
   button.hidden=!toy||!world?.area?.visits[toy.id];
   button.disabled=!enabled||away||Boolean(lesson);
   if(toy)getById('petToyLabel').textContent='Jouer · '+toy.name;
   continue;
  }
  if(kind.startsWith('city-')){
   button.hidden=!world?.area?.visits[kind];
   button.disabled=!enabled||away||Boolean(lesson);
   continue;
  }
  if(kind==='groupRoom'||kind==='groupGarden'){
   button.hidden=(house?.pets.length??0)<2||kind==='groupGarden'&&world?.location!=='garden';
   const destination=kind==='groupRoom'?'room':'garden';
   button.disabled=!enabled||Boolean(lesson)||!world?.groupTravellers(destination).length;
   continue;
  }
  if(lesson){button.disabled=true;continue;}
  if(kind==='carton'||kind==='cushion'||kind==='window'){
   button.hidden=outside||(kind==='carton'&&pet?.species!=='cat')||(kind==='cushion'&&pet?.species!=='dog');
  }
  if(kind==='reading-nook'||kind==='play-room')button.hidden=outside||!world?.room?.visits[kind];
  button.disabled=!enabled||away||(outside&&!['play','love','call'].includes(kind));
 }
 cityButtons.hidden=!cityName||!inGroup&&!visitors.length&&!cityButtons.querySelector('[data-action]:not([hidden])');
}
function updatePortrait(img,species,coat,mane){
 const selected=coatFor(species,coat);
 const src=portraitFor(species,coat,mane);
 img.alt=SPECIES[species]+' · Pelage '+selected.label.toLowerCase()
         +(species==='pony'?' · Crinière '+maneFor(mane).label.toLowerCase():'');
 if(img.getAttribute('src')===src)return;
 img.classList.add('portrait-unavailable');
 img.src=src;
}
function renderProfile(){
 if(!pet)return;const now=pet.deceasedAt||Date.now(),g=growth(pet,now),p=pet.profile;const days=Math.max(0,Math.floor((now-pet.created)/86400000));
 updatePortrait(getById('profilePreview'),pet.species,pet.coat,pet.mane);
 getById('profileName').textContent=pet.name;getById('profileSpecies').textContent=SPECIES[pet.species];getById('profileCoat').textContent=coatFor(pet.species,pet.coat).label+(pet.species==='pony'?' · Crinière '+maneFor(pet.mane).label.toLowerCase():'');getById('profileSize').textContent=Math.round(g.factor*100)+' %';getById('profileStage').textContent=g.stage;
 getById('profilePersonality').textContent=personalityOf(pet).label;
 getById('profileAge').textContent=formatAge(g.age);getById('profileAgeInfo').textContent='1 jour réel = '+AGE_RATE+' jours de jeu · âge initial : '+p.adoptionMonths+' mois.';
 getById('profileGrowth').value=g.ratio*100;getById('profileGrowthLabel').textContent=g.ratio>=1?'Taille adulte atteinte':Math.round(g.ratio*100)+' % du temps de croissance';
 getById('profileSex').textContent={male:'Mâle',female:'Femelle',unknown:'Non précisé'}[p.sex];getById('profileAdopted').textContent=new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(pet.created));getById('profileDays').textContent=days===0?'Aujourd’hui':days+' jour'+(days>1?'s':'');getById('profileLevel').textContent='Niv. '+levelProgress(pet).level;getById('profileBond').textContent=bondPoints(pet)+' pts';getById('profileEnergy').textContent=needPercent(pet.needs.sleep)+' %';
 const xp=levelProgress(pet);getById('profileXp').max=xp.next;getById('profileXp').value=xp.current;getById('profileXpLabel').textContent=xp.current+' / '+xp.next+' XP · Niveau '+(xp.level+1)+' dans '+(xp.next-xp.current)+' XP';
 const title=getById('profileLegendTitle');
 title.hidden=!hasLevel(pet,LEGEND_LEVEL);
 title.textContent=LEGEND_TITLE;
 const pendantEquipped=p.accessories?.neck===AURORA_PENDANT.id;
 const perks=getById('profileLevelPerks');
 const perkSignature=JSON.stringify([pet.id,pet.species,xp.level,...salonRewards.map(reward=>reward.isPlaced(pet)),pendantEquipped,pet.deceasedAt]);
 if(perks.dataset.signature!==perkSignature){
  perks.dataset.signature=perkSignature;
  const focused=perks.contains(document.activeElement)?document.activeElement.dataset.levelReward:null;
  perks.replaceChildren(...LEVEL_PERKS.map(perk=>{
   const row=document.createElement('li'),badge=document.createElement('small');
   const unlocked=xp.level>=perk.level;
   badge.textContent=unlocked?'Actif · Niv. '+perk.level:'Niv. '+perk.level;
   badge.dataset.active=String(unlocked);
   const label=document.createElement('span');
   label.textContent=perk.label;
   row.append(label,badge);
   const image=levelRewardImage(perk.level,pet.species);
   if(image){
    row.classList.add('profile-perk-art');
    row.append(image);
   }
   const reward=salonRewards.find(reward=>reward.level===perk.level);
   if(unlocked&&!isDeceased(pet)&&(perk.level===ACCESSORY_LEVEL||reward)){
    const button=document.createElement('button'),companionId=pet.id;
    button.type='button';
    button.className='call-button profile-perk-action';
    button.dataset.levelReward=String(perk.level);
    if(reward){
     const placed=reward.isPlaced(pet);
     button.textContent=placed?reward.remove:reward.place;
     button.onclick=()=>setSalonReward(companionId,reward,!placed);
    }else{
     button.textContent=pendantEquipped?'Retirer le pendentif Aurore':'Équiper le pendentif Aurore';
     button.onclick=()=>equipCompanionItem(AURORA_PENDANT.id,companionId);
    }
    row.append(button);
   }
   return row;
  }));
  if(focused)perks.querySelector('[data-level-reward="'+focused+'"]')?.focus({preventScroll:true});
 }
 const names={food:'Repas',water:'Gamelles d’eau',play:'Parties de jeu',love:'Câlins',sleep:'Repos',wash:'Toilettes'};getById('profileCounts').replaceChildren();for(const [k,name] of Object.entries(names)){const box=document.createElement('div'),label=document.createElement('small'),n=document.createElement('strong');label.textContent=name;n.textContent=p.counts[k];box.append(label,n);getById('profileCounts').append(box);}getById('localAgeTest').hidden=!localDev;
 const training=getById('profileTraining');training.replaceChildren();
 for(const [id,skill] of skillsFor(pet.species)){const row=document.createElement('li');row.textContent=skill.label+' · '+(p.skills?.[id]??0)+' %';training.append(row);}
 renderTrophies(getById('profileTrophies'),getById('profileTrophyEmpty'),pet,equipCompanionRibbon,()=>{
  const reward=salonRewards.find(reward=>reward.level===LEGEND_LEVEL);
  setSalonReward(pet.id,reward,!reward.isPlaced(pet));
 });
 renderBeautyProfile(getById('profileBeautyScore'),getById('profileBeautyCriteria'),pet);
 const health=healthValue(pet);
 getById('profileHealth').value=health;getById('profileHealthValue').textContent=Math.round(health)+' %';
 getById('profileHealthText').textContent=healthNotice(pet)||'En forme';
 const memorial=getById('memorialList'),memorials=house?.memorials||[];
 memorial.replaceChildren();getById('profileMemorials').hidden=!memorials.length;
 for(const companion of memorials){
  const row=document.createElement('li'),date=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric'}).format(companion.deceasedAt);
  const medals=Object.values(companion.profile.contests||{}).filter(record=>medalFor(record.bestPlace)).length;
  row.textContent=companion.name+' · '+SPECIES[companion.species]+' · '+date+(medals?' · '+medals+' trophée'+(medals>1?'s':''):'');memorial.append(row);
 }
 if(isDeceased(pet))getById('localAgeTest').hidden=true;
 renderProfileAccessories();
}
function initNeeds(){for(const [key,[label]] of Object.entries(NEEDS)){const card=document.createElement('div');card.className='need';card.id='need-'+key;const header=document.createElement('div');header.className='need-head';const lbl=document.createElement('span');lbl.append(uiIcon(key),' '+(key==='water'?'Eau':label));const value=document.createElement('span');value.className='value';header.append(lbl,value);const progress=document.createElement('progress');progress.max=100;progress.setAttribute('aria-label',label);card.append(header,progress);getById('needs').append(card);}}
function enableActions(enabled){updateActionButtons(enabled);}
function destroyWorld(){if(lesson)endTraining();getById('trainingPanel').hidden=true;getById('kaninhopControls').hidden=true;worldVersion++;loadingWorld=false;world?.dispose();world=null;}
function feedback(msg){getById('reaction').textContent=msg;getById('reaction').classList.add('show');clearTimeout(reactionTimer);reactionTimer=setTimeout(()=>getById('reaction').classList.remove('show'),2500);}
function formatActivityRewards(points=0,xp=0,showZeros=true){
 return [showZeros||points>0?(points>0?'+':'')+points+' pts boutique':'',
  showZeros||xp>0?(xp>0?'+':'')+xp+' XP':''].filter(Boolean).join(' · ');
}
function sceneWaiting(text,retry=false){getById('sceneLoading').hidden=false;getById('sceneLoadingText').textContent=text;getById('sceneRetry').hidden=!retry;if(retry)enableActions(false);}
function sceneReady(){if(world?.contextLost)return;getById('sceneLoading').hidden=true;getById('sceneRetry').hidden=true;enableActions(true);if(pet&&house){saveWasteLocations();renderCompanionActivities();renderCleanliness();}syncModalLock();dailyUI.requestAutoOpen();}
function loadWorld(){
 if(!house||loadingWorld)return;
 destroyWorld();const version=worldVersion;loadingWorld=true;
 async function initializeWorld(){
 enableActions(false);careProgress(null);modeUI(null);sleepUI(pet.resting);sceneWaiting('Préparation de sa maison 3D…');
 const active=new AnimalScene(getById('sceneHost'),{
 select:id=>selectPet(id),
 kitchen:openKitchen,
 location:(id,name)=>{
  const badge=getById('sceneCityPlace');
  badge.hidden=!cityAreaName(id);badge.textContent=name;
  syncMobileNav();
 },
 visitor:()=>updateActionButtons(Boolean(world?.ready&&!world.contextLost)),
  contestTurn:(entry,turn,count)=>{
   const label=getById('sceneContestTurn');
   label.textContent=turn+' / '+count+' · '+entry.name;
   label.hidden=false;
  },
  contestPodium:winners=>{getById('sceneContestTurn').hidden=true;renderScenePodium(getById('scenePodiumNames'),winners);},
 canAction:kind=>{if((kind==='play'||kind==='boarding-play'||itemById(kind)?.toy)&&pet?.needs.sleep<12){toast('Il a besoin de repos avant de jouer.');return false;}return true;},
  outing:(_outside,departed)=>{
   if(version!==worldVersion||!house)return;
   saveWasteLocations(departed&&recordDaily(house,'outing'));
   renderFamily();updateActionButtons(true);renderCleanliness();
  },
  cleanWaste,
  litterUsed:id=>{
   if(version===worldVersion&&house&&finishLitterVisit(house,id)){
    renderCleanliness();save();
   }
  },
  trainingTick,
  kaninhop:controls=>{
   getById('kaninhopControls').hidden=!controls;
   getById('kaninhopJump').setAttribute('aria-disabled',String(!controls?.ready));
  },
  trainingInterrupted:()=>{endTraining();setTrainingText('trainingResult','La séance a été interrompue.');},
 weather:label=>{const badge=getById('weatherLabel');badge.textContent=label??'';badge.hidden=!label;},
 status:message=>{getById('sceneStatus').textContent=message;},progress:careProgress,mode:modeUI,sleep:sleepUI,overview:active=>{getById('cameraHome').setAttribute('aria-pressed',String(active));},
 loading:text=>{if(version===worldVersion&&!world?.contextLost)sceneWaiting(text);},
 ready:()=>{if(version===worldVersion)sceneReady();},
 contextLost:()=>{if(version===worldVersion)sceneWaiting('Le rendu 3D a été interrompu. Il peut se rétablir automatiquement.',true);},
 contextRestored:ready=>{if(version===worldVersion&&ready)sceneReady();},
 error:()=>{if(version===worldVersion)sceneWaiting('Un problème a interrompu la scène 3D. Ta sauvegarde est conservée.',true);},
 waterLevel:level=>{if(version===worldVersion&&house){house.waterLevel=level;save();}},
 wake:()=>{if(pet?.resting){update(pet,Date.now(),house.equipped);pet.resting=false;delete pet.sleepStartedAt;pet.log=pet.name+' se réveille.';render();save();queueSync();}},
 socialComplete:ids=>{
  if(version!==worldVersion||!house||!socialPlay(house,ids))return;
  render();save();queueSync();
  if(ids.includes(house.activeId))feedback(pet.log+' · '+formatActivityRewards());
 },
 toyPlayed:(id,petId)=>{
  if(version!==worldVersion||!house)return;
  const companion=house.pets.find(item=>item.id===petId);
  const result=completeToyPlay(companion,id,Date.now(),house.equipped);
  if(!result)return;
  render();save();queueSync();void audio.effect();
  const joy=Math.round(result.changes.play);
  feedback((joy>0?'+'+joy+' en joie':result.message)+' · '+formatActivityRewards());
 },
 cityActivity:(action,participant)=>{
  if(version!==worldVersion||!house)return;
  const now=Date.now();
  if(Array.isArray(participant)){
   const results=[];
   for(const companion of house.pets){
    if(!participant.includes(companion.id))continue;
    const result=completeCityActivity(companion,action,now,house.equipped);
    if(result)results.push({name:companion.name,joy:Math.round(result.changes.play)});
   }
   if(!results.length)return;
   recordDaily(house,'city',now);
   render();save();queueSync();void audio.effect();
   feedback(results.map(({name,joy})=>name+(joy>0?' +'+joy+' en joie':' a déjà sa joie au maximum')).join(' · ')+' · '+formatActivityRewards());
   return;
  }
  const result=completeCityActivity(house.pets.find(companion=>companion.id===participant),action,now,house.equipped);
  if(!result)return;
  recordDaily(house,'city',now);
  render();save();queueSync();
  const changes=Object.entries(result.changes).map(([key,amount])=>({key,amount:Math.round(amount)}))
   .filter(({amount})=>amount!==0)
   .map(({key,amount})=>NEEDS[key][0]+' '+(amount>0?'+':'−')+Math.abs(amount));
  if(participant===house.activeId){
   void audio.effect();
   const rewards=action==='city-play'||action==='city-mirror'||action==='city-hops'?formatActivityRewards():'';
   feedback([changes.length?changes.join(' · '):result.message,rewards].filter(Boolean).join(' · '));
  }
 },
 complete:(action,id=pet?.id)=>{
  if(!house||version!==worldVersion||!id)return;
  const target=house.pets.find(p=>p.id===id);
  if(!target)return;
  if(action==='call'){if(id===house.activeId)feedback(target.name+' est près de toi !');return;}
  const previousXp=target.xp;
  const {message,earned}=care(house,id,action);
  const gainedXp=target.xp-previousXp;
  render();save();queueSync();
  if(id===house.activeId){
   if(action!=='sleep')void audio.effect();
   feedback([message,formatActivityRewards(earned,gainedXp,action==='play')].filter(Boolean).join(' · '));
  }
  queueLevelUp(previousXp,target);
 }
 },house);
 const locations=new Map(house.pets.map(p=>[p.id,savedCompanionLocation(house.cleanliness?.schedules[p.id])]));
 world=active;await active.loadFamily(house.pets,house.activeId,locations);
 }
 initializeWorld().catch(error=>{
  if(version!==worldVersion)return;
  console.error('3D',error);
  destroyWorld();
  sceneWaiting('La maison 3D n’a pas pu démarrer. '+(error.message||'Réessaie.'),true);
 }).finally(()=>{if(version===worldVersion)loadingWorld=false;});
}
getById('sceneRetry').addEventListener('click',()=>{if(loadingWorld)destroyWorld();loadWorld();});
function home(reuse=false){
 adding=false;pet=activePet(house);updateCurrentHouse();
 if(!pet){destroyWorld();view('emptyHome');cityMap.refresh();save();queueSync();return;}
 view('home');
 if(reuse&&world?.ready&&!world.contextLost){world.resize();sceneReady();render();save();queueSync();return;}
 render();save();queueSync();loadWorld();
}
async function refreshSettings(){const options=await read('push')||{};getById('invite').value=options.invite||'';getById('quiet').checked=options.quiet!==false;
 getById('pushStatus').textContent=!push.configured?'Backend non configuré : le jeu reste jouable.':!pushSupported()?'Ce navigateur ne prend pas en charge les notifications.':options.enabled?(options.pending?'Rappels à synchroniser.':'Rappels configurés.'): 'Rappels désactivés.';
 getById('pushEnable').disabled=!pet||!push.configured||!pushSupported();getById('pushDisable').disabled=!options.enabled&&!options.pending;getById('pushTest').disabled=!pet||!options.enabled||!push.configured;refreshBackupButtons();}
function renderFamily(){
 const select=getById('familySelect');
 const entries=house.pets.map(p=>{
  const rig=world?.rigs.find(animal=>animal.petId===p.id);
  const place=rig?.outside?cityAreaName(rig.cityPlace)||'Au jardin':SPECIES[p.species];
  return [p.id,p.name,isDeceased(p)?'En souvenir':atVet(p)?'Chez le vétérinaire':place];
 });
 const signature=JSON.stringify(entries);
 if(select.dataset.signature!==signature){select.replaceChildren();for(const [id,name,label] of entries){const option=document.createElement('option');option.value=id;option.textContent=name+' · '+label;select.append(option);}select.dataset.signature=signature;}
 select.value=house.activeId;
}
function selectPet(id){
 if(!house||id===house.activeId)return;if(!house.pets.some(p=>p.id===id))return;
 if(contestRunning||kitchenUI.isBusy()||!world?.ready||!world.activate(id)){toast('Termine d’abord l’interaction en cours.');renderFamily();return;}
 house.activeId=id;pet=activePet(house);updateCurrentHouse();render();save();queueSync();
}
getById('familySelect').addEventListener('change',()=>selectPet(getById('familySelect').value));
function renderAppearance(){
 for(const card of document.querySelectorAll('[data-species]')){
  const cardSpecies=card.dataset.species;
  updatePortrait(card.querySelector('img'),cardSpecies,cardSpecies===species?coat:defaultCoat(cardSpecies),cardSpecies===species?mane:undefined);
 }

 const host=getById('coatChoices');
 const portrait=document.querySelector('[data-species="'+species+'"] img');
 host.replaceChildren();
 for(const choice of COATS[species]){
  const button=document.createElement('button');
  button.type='button';
  button.className='coat-choice';
  button.dataset.coat=choice.id;
  button.classList.toggle('selected',coat===choice.id);
  button.setAttribute('aria-pressed',String(coat===choice.id));

  const swatch=document.createElement('span');
  swatch.className='coat-swatch '+choice.id;
  if(species==='pony'){
   swatch.classList.add('pony-swatch');
   swatch.style.setProperty('--coat-color',choice.color);
   swatch.style.setProperty('--mane-color',choice.hair);
  }
  swatch.setAttribute('aria-hidden','true');
  const label=document.createElement('span');
  label.textContent=choice.label;
  button.append(swatch,label);

  button.addEventListener('click',()=>{
   coat=choice.id;
   for(const option of host.children){
    option.classList.toggle('selected',option===button);
    option.setAttribute('aria-pressed',String(option===button));
   }
   updatePortrait(portrait,species,coat,mane);
   if(species==='pony')getById('maneChoices').style.setProperty('--mane-color',choice.hair);
  });
  host.append(button);
 }
 const maneField=getById('maneField'),maneHost=getById('maneChoices');
 maneField.hidden=species!=='pony';
 maneHost.replaceChildren();
 if(maneField.hidden)return;
 maneHost.style.setProperty('--mane-color',coatFor(species,coat).hair);
 for(const choice of PONY_MANES){
  const button=document.createElement('button');
  button.type='button';
  button.className='coat-choice';
  button.dataset.mane=choice.id;
  button.classList.toggle('selected',mane===choice.id);
  button.setAttribute('aria-pressed',String(mane===choice.id));
  const strands=document.createElement('span');
  strands.className='mane-swatch';
  strands.setAttribute('aria-hidden','true');
  button.append(strands,choice.label);
  button.addEventListener('click',()=>{
   mane=choice.id;
   for(const option of maneHost.children){
    option.classList.toggle('selected',option===button);
    option.setAttribute('aria-pressed',String(option===button));
   }
   updatePortrait(portrait,species,coat,mane);
  });
  maneHost.append(button);
 }
}
function startAdoption(add){
 adding=add;getById('adoptStatus').hidden=true;species='cat';coat=defaultCoat(species);mane=maneFor().id;getById('petName').value='';getById('adoptionAge').value='3';getById('petSex').value='';
 for(const b of document.querySelectorAll('[data-species]')){b.classList.toggle('selected',b.dataset.species===species);b.setAttribute('aria-pressed',String(b.dataset.species===species));}
 const fee=add?adoptionFee(house):0;
 renderAppearance();getById('adoptBack').hidden=!add;getById('adoptTitle').textContent=add?'Un nouveau compagnon':'Rencontre ton compagnon.';getById('adoptIntro').textContent=add?fee?'Adopte un animal qui vivra avec les autres ('+fee+' points).':'Adopte gratuitement un nouveau compagnon.':'Choisis un animal à accueillir chez toi.';getById('adoptSubmit').textContent=add&&fee?'Adopter · '+fee+' pts':'Adopter mon compagnon';view('adopt');window.scrollTo(0,0);
}
function idleForShop(garden=false){if(world?.outside&&!garden){toast('Rentre au salon avant de modifier la maison.');return false;}if(!world?.ready||world.contextLost||loadingWorld){toast('La propriété n’est pas encore prête.');return false;}if(world.action||world.state==='waking'||world.state==='travel'&&world.arrival==='wakeExit'){toast('Termine l’activité en cours avant d’ouvrir la boutique.');return false;}return true;}
function openKitchen(){
 if(!house||!pet||kitchenUI.isBusy())return;
 if(getById('shop').open)closeModal(getById('shop'));
 if(mobileActions.open)closeModal(mobileActions);
 if(!world?.ready||world.contextLost||loadingWorld){toast('La scène se charge. Réessaie dans un instant.');return;}
 if(lesson||world.action||world.state==='waking'||world.state==='travel'&&world.arrival==='wakeExit'){
  toast('Termine l’activité en cours avant d’ouvrir la cuisine.');return;
 }
 kitchenUI.open();
}
getById('kitchenOpen').addEventListener('click',openKitchen);
function renderShopBalance(){
 if(!house)return;
 const wallet=getById('shopWallet'),points=String(house.wallet);
 const occupancy=getById('shopCapacity'),places=house.pets.filter(p=>!isDeceased(p)).length+' / '+capacity(house)+' animaux';
 if(wallet.textContent!==points)wallet.textContent=points;
 if(occupancy.textContent!==places)occupancy.textContent=places;
}
function shopArtwork(icon,preview){
 const pict=document.createElement('div');pict.className=preview?'shop-row-preview':'shop-row-icon';
 const fallback=uiIcon(icon);fallback.toggleAttribute('hidden',Boolean(preview));pict.append(fallback);
 pict.setAttribute('aria-hidden','true');
 if(preview){
  const image=document.createElement('img');
  image.alt='';image.width=320;image.height=320;image.decoding='async';image.loading='lazy';
  image.addEventListener('error',()=>{image.hidden=true;fallback.removeAttribute('hidden');},{once:true});
  image.src='./assets/shop/'+preview+'.png';pict.append(image);
 }
 return pict;
}
function shopRow(icon,title,description,label,disabled,onClick,{owned=false,preview}={}){
 const row=document.createElement('article');row.className=preview?'shop-row has-preview':'shop-row';
 const content=document.createElement('div');content.className='shop-row-content';
 const heading=document.createElement('h4');heading.textContent=title;
 const details=document.createElement('p');details.textContent=description;
 const button=document.createElement('button');button.type='button';button.textContent=label;
 button.disabled=disabled;button.classList.toggle('owned',owned);button.addEventListener('click',onClick);
 content.append(heading,details,button);row.append(shopArtwork(icon,preview),content);return row;
}
function shopChange(id,owned){
 const item=itemById(id);
 if(item?.accessory){
  if(owned){equipCompanionItem(id);return;}
  if(!house||!idleForShop(true))return;
  try{
   const draft=structuredClone(house);buy(draft,id);house=draft;pet=activePet(house);
   render();save();queueSync();renderShop();toast(item.name+' ajouté aux accessoires de la famille.');
  }catch(error){toast(error.message);}
  return;
 }
 const garden=Boolean(item?.garden);
 const cleaning=Boolean(item?.cleaning);
 if(!house||!idleForShop(garden||cleaning||Boolean(item?.toy)||id==='expansion'&&house.expansion>=2))return;
 // Charge only after the new decoration/extension has been successfully built.
 try{const draft=structuredClone(house);if(owned)toggleItem(draft,id);else buy(draft,id);if(garden)world.reconfigureGarden(draft.equipped);else if(cleaning&&id!=='litter-tray')world.equipped=draft.equipped;else world.reconfigureRoom(draft);house=draft;pet=activePet(house);render();save();queueSync();renderShop();toast(owned?'Équipement mis à jour.':'Achat effectué !');}
 catch(e){toast(e.message||'La modification n’a pas pu être appliquée. Aucun point dépensé.');}
}
function equipCompanionRibbon(eventId,place){
 if(!pet||!house)return;
 try{
  const equipped=toggleContestRibbon(pet,eventId,place);
  render();save();
  getById('profileTrophies').querySelector('[data-wear-ribbon="'+eventId+':'+place+'"]')?.focus({preventScroll:true});
  toast(equipped?'Ruban équipé sur '+pet.name+'.':'Ruban retiré.');
 }catch(error){toast(error.message);}
}
function equipCompanionItem(id,companionId=pet?.id){
 const companion=house?.pets.find(p=>p.id===companionId);
 if(!companion)return false;
 try{
  const active=getById('profile').open&&document.activeElement?.closest('[data-profile-accessory]');
  const equipped=toggleAccessory(house,companionId,id);
  render();save();
  if(getById('shop').open)renderShop();
  if(active)getById('profileAccessories').querySelector('[data-profile-accessory="'+id+'"] button')?.focus({preventScroll:true});
  toast(equipped?itemById(id).name+' équipé sur '+companion.name+'.':itemById(id).name+' retiré.');
  return equipped;
 }catch(error){toast(error.message);return false;}
}
function renderProfileAccessories(){
 const host=getById('profileAccessories');
 const items=[...ITEMS,AURORA_PENDANT].filter(item=>ownsAccessory(house.owned,pet,item.id)&&accessoryFits(item,pet.species));
 const worn=pet.profile.accessories||{},memorial=isDeceased(pet);
 const signature=JSON.stringify([pet.id,memorial,items.map(item=>[item.id,worn[item.accessory.slot]===item.id])]);
 if(host.dataset.signature===signature)return;
 host.dataset.signature=signature;host.replaceChildren();
 getById('profileAccessoriesEmpty').hidden=items.length>0;
 for(const item of items){
  const equipped=worn[item.accessory.slot]===item.id;
  const row=shopRow('paw',item.name,item.description,equipped?'Retirer':'Équiper',memorial,()=>equipCompanionItem(item.id),{owned:equipped,preview:item===AURORA_PENDANT?undefined:item.id});
  row.dataset.profileAccessory=item.id;host.append(row);
 }
}
const shopIcons={bowls:'food',bed:'sleep',toys:'play',groom:'wash',rug:'rug',plant:'plant',cushion:'sofa','bath-brush':'wash','bath-towels':'home','bath-tiles':'water','ball-mint':'play','ball-berry':'play','garden-flowers':'plant','garden-fountain':'water','garden-pergola':'home','litter-tray':'paw','waste-picker':'wash','stable-kit':'home'};
const SHOP_PROPERTY='Propriété et famille';
const SHOP_CUSTOMIZATION='Personnalisation';
const roomCustomization=mountRoomCustomization({
 getHouse:()=>house,
 getOriginalColor:id=>world?.room?.originalColors.get(id)??'#809b87',
 inheritsFinish:(id,key)=>world?.room.finishes.parts.get(id)?.some(part=>part.key===key&&part.base)??false,
 drawPreview(canvas,{mode,roomId,id,angle,pitch,zoom,focusId,panX,panZ,values,affected}){
  if(!world?.ready||world.contextLost||world.outside)return null;
  try{
   return mode==='room'
    ?drawRoomPreview(world,canvas,{roomId,angle,pitch,zoom,focusId,panX,panZ,values,saved:house.roomFinishes,affected})
    :drawFinishPreview(world.renderer,canvas,world.room,id,values);
  }
  catch(error){console.error('Aperçu de la finition',error);return null;}
 },
 apply(finishes,affected){
  if(!affected.size||!house||!idleForShop())return false;
  const draft=structuredClone(house);
  draft.roomFinishes=normalizeRoomFinishes(finishes);
  try{
   world.applyFinishes(affected,draft.roomFinishes);
  }catch(error){
   world.applyFinishes(affected,house.roomFinishes);
   toast(error.message||'La finition n’a pas pu être appliquée.');
   return false;
  }
  house=draft;pet=activePet(house);render();save();
  toast('Finitions enregistrées.');
  return true;
 }
});
const shopCategories=[
 ['Soins','bowls','food'],['Accessoires','bandana','paw'],['Propreté','litter-tray','wash'],
 ['Décoration','plant','plant'],['Jouets','toy-cat-mouse','play'],['Jardin','garden-pergola','home'],
 [SHOP_CUSTOMIZATION,'','sofa'],[SHOP_PROPERTY,'extension-1','home']
];
let shopCategory='Soins',shopOutside;
const shopCategoryButtons=new Map();
for(const [category,preview,icon] of shopCategories){
 const button=document.createElement('button');
 const label=document.createElement('span');label.className='shop-category-name';label.textContent=category;
 button.type='button';button.className='shop-category';button.classList.toggle('shop-category-property',category===SHOP_PROPERTY||category===SHOP_CUSTOMIZATION);
 button.setAttribute('aria-controls','shopCatalog');
 button.append(shopArtwork(icon,preview),label);
 button.addEventListener('click',()=>{
  if(shopCategory===category)return;
  shopCategory=category;renderShop();
 });
 shopCategoryButtons.set(category,button);
}
function renderShop(){
 if(!house)return;
 renderShopBalance();
 const host=getById('shopItems');
 const property=getById('shopProperty');
 const focused=document.activeElement?.closest('[data-shop-item]')?.dataset.shopItem;
 const outside=Boolean(world?.outside);
 if(shopOutside!==outside){
  shopOutside=outside;
  const categories=getById('shopCategories');
  if(outside){
   categories.replaceChildren();
   for(const name of ['Jardin','Accessoires','Propreté','Soins','Décoration','Jouets',SHOP_PROPERTY]){
    const button=shopCategoryButtons.get(name);
    if(button)categories.append(button);
   }
  }else categories.replaceChildren(...shopCategoryButtons.values());
  shopCategory=outside?'Jardin':'Soins';
 }
 for(const [name,button] of shopCategoryButtons)button.setAttribute('aria-pressed',String(name===shopCategory));
 const showProperty=shopCategory===SHOP_PROPERTY;
 const showCustomization=shopCategory===SHOP_CUSTOMIZATION;
 host.hidden=showProperty||showCustomization;property.hidden=!showProperty;
 getById('shopCustomization').hidden=!showCustomization;
 getById('shopSectionTitle').textContent=shopCategory;
 if(showCustomization){roomCustomization.render();return;}
 if(showProperty){
  const nextExpansion=EXPANSIONS[house.expansion];
  const expansion=shopRow('home',nextExpansion?.name??'Propriété agrandie',nextExpansion?.description??'Toutes les extensions sont déverrouillées.',nextExpansion?'Agrandir · '+nextExpansion.price+' pts':'Terminé',!nextExpansion||house.wallet<nextExpansion.price,()=>shopChange('expansion',false),{preview:'extension-'+Math.min(house.expansion+1,EXPANSIONS.length)});
  expansion.dataset.shopItem='expansion';
  getById('shopExpansion').replaceChildren(expansion);
  const locked=house.expansion<KITCHEN_EXTENSION.expansion;
  const kitchen=shopRow('food','Cuisine','Un nouvel espace dans la maison pour préparer des plats adaptés à tes compagnons.',
   house.kitchen?'Ouvrir la cuisine':locked?'Requiert la Salle de jeux':'Construire · '+KITCHEN_EXTENSION.price+' pts',
   !house.kitchen&&(locked||house.wallet<KITCHEN_EXTENSION.price),()=>house.kitchen?openKitchen():shopChange('kitchen',false),{owned:Boolean(house.kitchen),preview:'kitchen'});
  kitchen.dataset.shopItem='kitchen';
  getById('shopKitchen').replaceChildren(kitchen);
  const bathroomLocked=house.expansion<BATHROOM_EXTENSION.expansion;
  const bathroom=shopRow('wash','Salle de bain','Un espace de toilette avec une douche de plain-pied pour tous tes compagnons.',
   house.bathroom?'Construite':bathroomLocked?'Requiert la Salle de jeux':'Construire · '+BATHROOM_EXTENSION.price+' pts',
   house.bathroom||bathroomLocked||house.wallet<BATHROOM_EXTENSION.price,()=>shopChange('bathroom',false),{owned:house.bathroom,preview:'bathroom'});
  bathroom.dataset.shopItem='bathroom';
  getById('shopBathroom').replaceChildren(bathroom);
  const full=!availableAdoption(house),fee=adoptionFee(house);
  const adoption=shopRow('paw','Adopter un autre animal',full?'Maison pleine : achète une extension pour accueillir un autre animal.':'Choisis son espèce, sa couleur, son prénom, son âge et son sexe. Il vivra dans le même salon.',full?'Maison pleine':fee?'Adopter · '+fee+' pts':'Adopter gratuitement',full||house.wallet<fee,()=>{if(!idleForShop())return;closeModal(getById('shop'));startAdoption(true);});
  adoption.dataset.shopItem='adoption';
  getById('shopAdoption').replaceChildren(adoption);
 }else{
  const products=ITEMS.filter(item=>item.section===shopCategory&&(!item.seasonal||house.owned.includes(item.id)));
  const items=products.map(item=>{
   const owned=house.owned.includes(item.id);
   const requiredExpansion=item.garden?.expansion??0;
   let label='Acheter · '+item.price+' pts',disabled=house.wallet<item.price;
   if(item.bathroom&&!house.bathroom){
    label=owned?'En réserve · requiert la salle de bain':'Requiert la salle de bain';
    disabled=true;
   }else if(requiredExpansion>house.expansion){
    label='Requiert « '+EXPANSIONS[requiredExpansion-1].name+' »';
    disabled=true;
   }else if(owned&&item.accessory){
    const compatible=accessoryFits(item,pet.species)&&!isDeceased(pet);
    const wearing=pet.profile.accessories?.[item.accessory.slot]===item.id;
    label=!compatible?'Possédé':wearing?'Retirer de '+pet.name:'Équiper '+pet.name;
    disabled=!compatible;
   }else if(owned){
    label=house.equipped.includes(item.id)?'Équipé · retirer':'Possédé · équiper';
    disabled=false;
   }
   const row=shopRow(shopIcons[item.id]||'paw',item.name,item.description,label,disabled,()=>shopChange(item.id,owned),{owned,preview:item.id});
   row.dataset.shopItem=item.id;
   return row;
  });
  if(shopCategory==='Jouets'){
   host.replaceChildren();
   const groups=[
    {name:'Balles',matches:item=>Boolean(item.ball)},
    ...[['cat','Pour les chats'],['dog','Pour les chiens'],['pony','Pour les poneys'],['rabbit','Pour les lapins']]
     .map(([species,name])=>({name,matches:item=>item.toy?.species===species}))
   ];
   for(const {name,matches} of groups){
    const heading=document.createElement('h4');
    heading.className='shop-toy-heading';heading.textContent=name;
    host.append(heading,...items.filter((_,index)=>matches(products[index])));
   }
  }else host.replaceChildren(...items);
 }
 if(focused){
  const panel=showProperty?property:host;
  const button=panel.querySelector('[data-shop-item="'+CSS.escape(focused)+'"] button');
  (button&&!button.disabled?button:shopCategoryButtons.get(shopCategory))?.focus({preventScroll:true});
 }
 getById('localShopTest').hidden=!localDev;
}
getById('shopOpen').addEventListener('click',()=>{if(!house||!idleForShop(true))return;renderShop();openModal(getById('shop'));});
getById('testCoins').addEventListener('click',()=>{if(!localDev||!house)return;house.wallet=Math.min(1e9,house.wallet+100);render();renderShop();save();toast('Points de test ajoutés en local.');});
getById('adoptBack').addEventListener('click',()=>{if(house&&!adoptBusy)home(true);});
let installPlatform=installPlatformFor(navigator.userAgent,navigator.platform,navigator.maxTouchPoints)==='ios'?'ios':'android';
let installBusy=false;
function installFeedback(message){
 const status=getById('installStatus');status.textContent=message;status.hidden=!message;
}
function renderInstallGuide(){
 const ios=installPlatform==='ios',native=!!installPrompt&&!ios;
 getById('installAndroid').hidden=ios;getById('installIos').hidden=!ios;
 getById('installButton').hidden=!native;getById('installButton').disabled=installBusy;
 getById('installAndroidLead').textContent=native?'Tu peux aussi passer par le menu :':'Dans ton navigateur :';
 for(const b of document.querySelectorAll('[data-install-platform]'))b.setAttribute('aria-pressed',String(b.dataset.installPlatform===installPlatform));
}
for(const button of document.querySelectorAll('[data-install-platform]'))button.addEventListener('click',()=>{
 installPlatform=button.dataset.installPlatform;
 renderInstallGuide();
});
renderInstallGuide();
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();installPrompt=event;renderInstallGuide();
});
getById('installButton').addEventListener('click',async()=>{
 if(!installPrompt||installBusy||installPlatform==='ios')return;
 const prompt=installPrompt;installBusy=true;renderInstallGuide();installFeedback('');
 try{
  await prompt.prompt();
  const choice=await prompt.userChoice;
  if(choice?.outcome==='accepted')installFeedback('Une fois l’installation terminée, ouvre Animéo depuis son icône.');
  else installFeedback('Tu peux aussi installer le jeu depuis le menu de ton navigateur.');
 }catch{
  installFeedback('Utilise les étapes ci-dessus pour installer le jeu depuis ton navigateur.');
 }finally{
  if(installPrompt===prompt)installPrompt=null;
  installBusy=false;renderInstallGuide();
 }
});
window.addEventListener('appinstalled',()=>{
 installPrompt=null;renderInstallGuide();
 installFeedback('Installation terminée ! Ouvre Animéo depuis son icône.');
});
for(const button of document.querySelectorAll('[data-species]'))button.addEventListener('click',()=>{if(species===button.dataset.species)return;species=button.dataset.species;coat=defaultCoat(species);mane=maneFor().id;renderAppearance();for(const b of document.querySelectorAll('[data-species]')){b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));}});
function setAdoptionBusy(active,text=''){
 adoptBusy=active;getById('adoptSubmit').disabled=active;getById('adoptBack').disabled=active;getById('settingsOpen').disabled=active;
 getById('adoptStatus').hidden=!text;getById('adoptStatus').textContent=text;
 for(const el of getById('adoptForm').querySelectorAll('input,select,.coat-choice'))el.disabled=active;
 for(const el of document.querySelectorAll('[data-species]'))el.disabled=active;
}
getById('adoptForm').addEventListener('submit',async e=>{
 e.preventDefault();if(adoptBusy)return;if(!installed()&&!localDev){view('install');return;}
 const name=getById('petName').value.trim();if(!name){toast('Choisis un prénom.');return;}
 const age=Number(getById('adoptionAge').value);if(!Number.isInteger(age)||age<3||age>240){toast('Choisis un âge entre 3 et 240 mois.');return;}
 const sex=getById('petSex').value;if(!isAdoptionSex(sex)){toast('Choisis le sexe de ton animal.');getById('petSex').focus();return;}
 const data={name,species,coat,mane,adoptionMonths:age,sex};tryNativePortrait();
 if(adding&&house){
  const activeWorld=world,version=worldVersion;setAdoptionBusy(true,'Préparation de '+name+'… Aucun point ne sera dépensé en cas d’échec.');
  const adoptionFailed=message=>setAdoptionBusy(false,message+' Aucun point dépensé. Appuie à nouveau sur Adopter pour réessayer.');
  try{
   const draft=structuredClone(house),newPet=adopt(draft,data);
   if(!activeWorld)await getTemplate(newPet.species,new Map(),text=>setAdoptionBusy(true,text));
   else await activeWorld.addCompanion(newPet,draft,text=>setAdoptionBusy(true,text));
   if(version!==worldVersion||world!==activeWorld){
    adoptionFailed('La maison a changé.');
    return;
   }
   house=draft;setAdoptionBusy(false);home(true);window.scrollTo(0,0);toast(name+' rejoint ta famille !');
  }catch(err){adoptionFailed(err.message||'Le modèle n’a pas pu être chargé.');}
  return;
 }
 try{const p=createPet(name,species,Date.now(),data);p.coat=coat;if(species==='pony')p.mane=mane;house=createHouse(p);home();window.scrollTo(0,0);}catch(err){toast(err.message);}
});

getById('vetButton').addEventListener('click',()=>{
 if(!pet||!house)return;
 if(world?.action&&world.action!=='sleep'){
  toast('Termine l’activité en cours avant de partir chez le vétérinaire.');return;
 }
 if(visitVet(house,pet.id)){render();save();queueSync();}
});
getById('supportButton').addEventListener('click',()=>{
 if(!pet||!house)return;
 updateCurrentHouse();
 if(giveSupport(pet))feedback('Soins donnés · aggravation repoussée de 12 h');
 render();save();queueSync();
});
getById('healthAck').addEventListener('click',()=>{
 if(!pet||!house)return;
 updateCurrentHouse();
 if(acknowledgeCritical(pet)){render();save();queueSync();}
});
getById('adoptAfterLoss').addEventListener('click',()=>{
 if(house&&adoptionFee(house)===0&&idleForShop())startAdoption(true);
});
for(const button of document.querySelectorAll('[data-action]'))button.addEventListener('click',()=>{
 if(!pet||!world)return;
 const kind=button.dataset.action==='petToy'?toyFor(house.equipped,pet.species)?.id:button.dataset.action;
 if(!kind)return;
 if(mobileActions.open)closeModal(mobileActions);
 if(!world.requestAction(kind))feedback('Patience, il est occupé.');
 else if(kind.startsWith('city-'))showSceneFrame();
});
getById('groupCurrentCity').addEventListener('click',()=>{
 const destination=world?.activeRig?.cityPlace;
 if(!cityAreaName(destination))return;
 if(mobileActions.open)closeModal(mobileActions);
 const {reason}=cityTravelState(destination,true);
 if(reason){toast(reason);return;}
 if(!world.travelGroup(destination)){toast('Le trajet est indisponible pour le moment.');return;}
 showSceneFrame();
});
getById('watchFireworks').addEventListener('click',()=>{
 if(!newYearFireworksAt()){
  getById('watchFireworks').hidden=true;
  return;
 }
 if(mobileActions.open)closeModal(mobileActions);
 const {current,reason}=cityTravelState('square');
 if(reason){toast(reason);return;}
 if(!current&&!world.travelTo('square')){toast('Le trajet est indisponible pour le moment.');return;}
 showSceneFrame();
});
getById('gardenActionButtons').addEventListener('click',event=>{
 const button=event.target.closest('button[data-garden-action]');
 if(!button||!world?.ready||world.location!=='garden'||!pet)return;
 if(mobileActions.open)closeModal(mobileActions);
 if(!world.requestAction(button.dataset.gardenAction)){feedback('Cette activité est indisponible pour le moment.');return;}
 showSceneFrame();
});
getById('kaninhopJump').addEventListener('click',()=>world?.signalKaninhop());
getById('kaninhopQuit').addEventListener('click',()=>world?.finishKaninhop());
getById('cityVisitorButtons').addEventListener('click',event=>{
 const button=event.target.closest('button[data-visitor]');
 if(!button||!world)return;
 if(mobileActions.open)closeModal(mobileActions);
 if(!world.requestAction(button.dataset.actionKind,button.dataset.visitor)){
  feedback(button.dataset.actionKind==='city-group'?'Le groupe ne peut pas jouer pour le moment.':'Ton compagnon ne peut pas jouer pour le moment.');
 }else showSceneFrame();
});
getById('cityGroupPlay').addEventListener('click',()=>{
 if(!world)return;
 if(mobileActions.open)closeModal(mobileActions);
 if(!world.requestAction('city-group'))feedback('Il faut au moins deux compagnons disponibles et de la place pour jouer.');
 else showSceneFrame();
});
getById('careCancel').addEventListener('click',()=>world?.cancelAction());getById('zoomIn').addEventListener('click',()=>world?.zoom(-.65));getById('zoomOut').addEventListener('click',()=>world?.zoom(.65));getById('cameraHome').addEventListener('click',()=>{if(world?.ready)toast(world.toggleOverview()?'Vue d’ensemble · '+world.locationName:'Caméra rapprochée');});
getById('settingsOpen').addEventListener('click',()=>{
 const settings=getById('settings');
 openModal(settings);settings.scrollTop=0;
 refreshSettings().catch(()=>toast('Paramètres locaux indisponibles.'));
});
function setSalonReward(companionId,reward,enabled){
 const current=house?.pets.find(p=>p.id===companionId);
 if(!hasLevel(current,reward.level)||isDeceased(current))return false;
 if(reward.isPlaced(current)===enabled)return true;
 if(!idleForShop(true))return false;
 try{
  const draft=structuredClone(house);
  const companion=draft.pets.find(p=>p.id===companionId);
  companion.profile[reward.field]=enabled;
  world.reconfigureRoom(draft);
  house=draft;pet=activePet(house);
  render();save();queueSync();
  if(!enabled)toast(reward.level===BED_LEVEL?'Couchage Aurore retiré.':'Trophée retiré du salon.');
  else toast(reward.placed+'.');
  return true;
 }catch(error){toast(error.message);return false;}
}
getById('profileOpen').addEventListener('click',()=>{if(!pet)return;ensureProfile(pet);renderProfile();openModal(getById('profile'));});
getById('advanceAge').addEventListener('click',()=>{if(!localDev||!pet)return;ensureProfile(pet);pet.profile.ageOffsetDays=Math.min(7300,pet.profile.ageOffsetDays+30);render();save();closeModal(getById('profile'));toast('Âge de test avancé de 30 jours de jeu.');});
getById('pushEnable').addEventListener('click',async()=>{if(!pet)return;getById('pushEnable').disabled=true;try{updateCurrentHouse();await push.activate(getById('invite').value,getById('quiet').checked,house);toast('Rappels activés.');}catch(e){toast(e.message);}finally{await refreshSettings();}});
getById('quiet').addEventListener('change',async()=>{await push.setQuiet(getById('quiet').checked);queueSync();});
getById('pushTest').addEventListener('click',async()=>{if(!pet)return;clearTimeout(syncTimer);try{await push.testReminder(house);toast('Test programmé. Ferme le jeu pendant environ 5 minutes.');}catch(e){toast(e.message);}});
getById('pushDisable').addEventListener('click',async()=>{clearTimeout(syncTimer);try{await push.disable();toast('Rappels désactivés.');}catch(e){toast(e.message);}finally{await refreshSettings();}});
let selectedBackup=null,backupDownloadURL=null;
function refreshBackupButtons(){
 getById('exportSave').disabled=!house||editingSave;
 getById('importSave').disabled=editingSave;
 getById('restoreSave').disabled=!selectedBackup||editingSave;
 getById('cancelRestore').disabled=editingSave;
 getById('reset').disabled=!house||editingSave;
}
function clearBackupPreview(){
 selectedBackup=null;
 getById('backupPreview').hidden=true;
 getById('backupSummary').textContent='';
 getById('backupStatus').textContent='';
 refreshBackupButtons();
}
function clearBackupDownload(){
 if(backupDownloadURL)URL.revokeObjectURL(backupDownloadURL);
 backupDownloadURL=null;
 const link=getById('downloadBackup');
 link.removeAttribute('href');
 link.hidden=true;
}
getById('settings').addEventListener('close',()=>{
 clearBackupPreview();
 clearBackupDownload();
});
getById('cancelRestore').addEventListener('click',()=>{
 clearBackupPreview();getById('importSave').focus();
});
getById('exportSave').addEventListener('click',async()=>{
 if(!house||editingSave)return;
 editingSave=true;refreshBackupButtons();
 clearBackupDownload();
 const status=getById('backupStatus');
 status.textContent='Préparation du fichier…';
 try{
  updateCurrentHouse();syncCompanionLocations();
  const current=house;
  const job=saveQueue.catch(()=>{}).then(()=>writeGame((previous,spin)=>{
   if(house!==current)return null;
   const snapshot=structuredClone(current);
   mergeSavedRewards(snapshot,previous);
   return {house:snapshot,spin};
  }));
  saveQueue=job;
  const saved=await job;
  if(!saved){
   status.textContent='La partie a changé. Relance l’exportation.';
   return;
  }
  mergeSavedRewards(current,saved.house);
  const now=Date.now();
  if(!getById('settings').open)return;
  backupDownloadURL=URL.createObjectURL(new Blob([createBackup(saved.house,saved.spin,now)],{type:'application/json'}));
  const link=getById('downloadBackup');
  link.href=backupDownloadURL;link.download='animeo-sauvegarde-'+new Date(now).toISOString().slice(0,10)+'.json';
  link.hidden=false;link.click();
  status.textContent='Fichier préparé. Si le téléchargement ne démarre pas, touche le lien.';
 }catch(error){status.textContent=error.message||'Impossible d’exporter la partie.';}
 finally{editingSave=false;refreshBackupButtons();}
});
getById('importSave').addEventListener('change',async e=>{
 const file=e.target.files[0];
 if(!file||editingSave)return;
 clearBackupPreview();editingSave=true;refreshBackupButtons();
 const status=getById('backupStatus');
 status.textContent='Lecture de la sauvegarde…';
 try{
  if(file.size>MAX_BACKUP_SIZE){
   status.textContent='Le fichier de sauvegarde est trop volumineux.';
   return;
  }
  const backup=parseBackup(await file.text());
  if(!getById('settings').open)return;
  selectedBackup=backup;
  const {pets,boarded,wallet}=backup.house;
  const names=new Intl.ListFormat('fr').format([...pets,...boarded].map(companion=>companion.name));
  /** @type {Intl.DateTimeFormatOptions} */
  const dateOptions={dateStyle:'medium',timeStyle:'short'};
  const date=backup.exportedAt?new Intl.DateTimeFormat('fr',dateOptions).format(backup.exportedAt):null;
  getById('backupSummary').textContent=[date,names,boarded.length?boarded.length+' en pension':null,wallet+' pts boutique'].filter(Boolean).join(' · ');
  getById('backupReplace').hidden=!house;
  getById('backupPreview').hidden=false;
  status.textContent='';
 }catch(error){status.textContent=error.message;}
 finally{
  editingSave=false;e.target.value='';refreshBackupButtons();
  if(selectedBackup)getById('restoreSave').focus();
 }
});
getById('restoreSave').addEventListener('click',async()=>{
 if(!selectedBackup||editingSave)return;
 if(adoptBusy||lesson||contestRunning||kitchenUI.isBusy()){
  getById('backupStatus').textContent='Termine l’activité en cours avant de restaurer la partie.';
  return;
 }
 const backup=selectedBackup;
 editingSave=true;refreshBackupButtons();
 try{
  const job=saveQueue.catch(()=>{}).then(()=>writeGame(()=>({house:backup.house,restoredSpin:backup.spin})));
  saveQueue=job;
  const restored=await job;
  pendingLevelUps.length=0;destroyWorld();house=restored.house;
  closeModal(getById('settings'));home();toast('Partie restaurée sur cet appareil.');
 }catch(error){getById('backupStatus').textContent=error.message||'Impossible de restaurer la partie.';}
 finally{editingSave=false;refreshBackupButtons();}
});
getById('reset').addEventListener('click',async()=>{
 if(!house||editingSave||!confirm('Supprimer définitivement tous les animaux, achats et points de ta maison ? Tu retourneras au refuge. Le thème sera conservé.'))return;
 editingSave=true;
 getById('reset').disabled=true;clearTimeout(syncTimer);pendingLevelUps.length=0;destroyWorld();enableActions(false);pet=null;house=null;
 try{await saveQueue.catch(()=>{});await writeGame(()=>({resetHouse:true}));const options=await read('push');if(options?.enabled||options?.pending){try{await push.disable();}catch(e){toast('Sauvegarde effacée ; les rappels devront être resynchronisés.');}}closeModal(getById('settings'));startAdoption(false);toast('Sauvegarde supprimée. Choisis un nouveau compagnon !');}
 catch(e){toast('La suppression locale n’a pas été effectuée. Recharge le jeu.');}
 finally{editingSave=false;}
});
window.addEventListener('online',()=>{if(pet)queueSync();void updater.check();});
window.addEventListener('pageshow',event=>{if(event.persisted)void updater.check();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void updater.check();});
document.addEventListener('visibilitychange',()=>{
 if(!house)return;
 if(document.visibilityState==='visible'){
  showLevelUp();
  dailyUI.requestAutoOpen();
  if(updateState?.busy)return;
  updateCurrentHouse();if(!adding)render();syncModalLock();save();queueSync();
 }else if(!updateState?.busy)save();
});
async function start(){
 if(started)return;started=true;initNeeds();for(const img of document.querySelectorAll('.animal-photo img')){img.addEventListener('error',()=>img.classList.add('portrait-unavailable'));img.addEventListener('load',()=>img.classList.remove('portrait-unavailable'));if(img.complete&&!img.naturalWidth)img.classList.add('portrait-unavailable');}renderAppearance();portraitGuard();tryNativePortrait();
 void updater.check();
 const previewInstall=localDev&&new URLSearchParams(location.search).get('preview')==='install';
 if(previewInstall||!installed()&&!localDev){view('install');return;}
 try{house=normalizeHouse(await readGame());if(house)home();else{pet=null;startAdoption(false);}}catch(e){startAdoption(false);toast('Stockage local indisponible : '+e.message);}
 let ticks=0;
 setInterval(()=>{
  if(!house||updateState?.busy||document.visibilityState!=='visible')return;
  const nextCheck=house.nextHealthCheck,health=house.pets.map(p=>p.health),losses=new Set(house.pets.filter(isDeceased).map(p=>p.id)),dropCount=house.cleanliness?.drops.length;
  updateCurrentHouse();if(!adding)render();
  void dailyUI.tryAutoOpen();
  const lost=house.pets.find(p=>isDeceased(p)&&!losses.has(p.id));
  if(lost)toast(lost.name+' est décédé. Sa fiche et ses trophées sont conservés.');
  const changed=Boolean(lost)||house.pets.some((p,i)=>p.health!==health[i]);
  if(changed||dropCount!==house.cleanliness.drops.length||nextCheck!==house.nextHealthCheck||++ticks%6===0)save();
  if(changed)queueSync();
 },5000);
}
start().then(()=>{readyForUpdates=true;updater.publish();}).catch(error=>{
 console.error('Démarrage',error);
 toast('Impossible de démarrer le jeu. Recharge la page.');
});
