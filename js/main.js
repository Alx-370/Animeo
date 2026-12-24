import {read,write} from './core/storage.js';
import {installed,localDev,pushSupported,installPlatformFor} from './core/platform.js?v=12';
import {levelProgress,needPercent,NEEDS,createPet,update,mood} from './game/pet.js?v=12';
import {COATS,coatFor,defaultCoat,SPECIES,ITEMS,ADOPTION_COST,EXPANSION_COSTS,capacity,recoveryPerMinute} from './game/catalog.js?v=12';
import {createHouse,normalizeHouse,activePet,updateHouse,care,buy,toggleItem,adopt,socialPlay,friendshipBetween,friendshipLabel,atVet,visitVet,OUTING_XP} from './game/household.js?v=12';
import {ensureProfile,growth,formatAge,AGE_RATE,isAdoptionSex} from './game/profile.js?v=12';
import * as push from './core/push.js?v=12';
import {prepareEmbeddedAnimals} from './scene/model-download.js?v=12';
import {AnimalScene} from './scene/animal-scene.js?v=12';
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
let house=null,pet=null,species='cat',coat=defaultCoat(species),adding=false,adoptBusy=false,loadingWorld=false,installPrompt=null,toastTimer,reactionTimer,syncTimer,saveQueue=Promise.resolve(),started=false,world=null,worldVersion=0,lockedScroll=null;
let theme='light';
try{const saved=localStorage.getItem('compagnons-theme');if(['light','dark','system'].includes(saved))theme=saved;}catch{}
const systemTheme=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){const dark=theme==='dark'||theme==='system'&&systemTheme.matches;document.documentElement.dataset.theme=dark?'dark':'light';document.querySelector('meta[name=theme-color]').setAttribute('content',dark?'#141b1a':'#f5f2e9');getById('themeSelect').value=theme;}
applyTheme();systemTheme.addEventListener?.('change',()=>{if(theme==='system')applyTheme();});
getById('themeSelect').addEventListener('change',()=>{theme=getById('themeSelect').value;try{localStorage.setItem('compagnons-theme',theme);}catch{}applyTheme();toast('Thème enregistré.');});
function toast(message){getById('toast').textContent=message;getById('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>getById('toast').hidden=true,3400);}
const dialogs=[getById('settings'),getById('profile'),getById('shop'),getById('rotateLock')];
function syncModalLock(){
 const active=dialogs.some(d=>d.open);world?.setPaused(active||getById('home').hidden);
 if(active&&lockedScroll===null){lockedScroll=window.scrollY;document.documentElement.classList.add('modal-open');document.body.classList.add('modal-open');document.body.style.top='-'+lockedScroll+'px';}
 else if(!active&&lockedScroll!==null){const y=lockedScroll;lockedScroll=null;document.documentElement.classList.remove('modal-open');document.body.classList.remove('modal-open');document.body.style.top='';window.scrollTo(0,y);}
}
function openModal(dialog){if(!dialog.open){dialog.showModal();syncModalLock();}}
function closeModal(dialog){if(dialog.open)dialog.close();syncModalLock();}
for(const dialog of dialogs)dialog.addEventListener('close',syncModalLock);
getById('rotateLock').addEventListener('cancel',e=>e.preventDefault());
function portraitGuard(){const landscape=matchMedia('(orientation: landscape)').matches&&((navigator.maxTouchPoints||0)>0||matchMedia('(pointer: coarse)').matches);if(landscape)openModal(getById('rotateLock'));else closeModal(getById('rotateLock'));}
function tryNativePortrait(){try{if(installed()&&screen.orientation?.lock)screen.orientation.lock('portrait').catch(()=>{});}catch{}}
window.addEventListener('resize',portraitGuard);screen.orientation?.addEventListener?.('change',portraitGuard);
function view(id){for(const key of ['install','adopt','home'])getById(key).hidden=key!==id;getById('settingsOpen').hidden=id==='install';world?.setPaused(id!=='home'||dialogs.some(d=>d.open));}
function save(){const snapshot=structuredClone(house);const job=saveQueue.catch(()=>{}).then(()=>write('pet',snapshot));saveQueue=job;job.then(()=>{getById('saveStatus').textContent='Sauvegardé sur cet appareil';}).catch(()=>{getById('saveStatus').textContent='Erreur de sauvegarde';toast('Impossible de sauvegarder.');});}
function queueSync(){clearTimeout(syncTimer);syncTimer=setTimeout(()=>{if(house&&navigator.onLine)push.sync(house).catch(()=>{getById('pushStatus').textContent='Rappel non synchronisé. Vérifie la connexion et les paramètres.';});},1500);}
function sleepUI(resting){getById('sleepIcon').querySelector('use').setAttribute('href',resting?'#ui-sun':'#ui-sleep');getById('sleepLabel').textContent=resting?'Réveiller':'Repos';getById('sleepButton').dataset.action=resting?'wake':'sleep';getById('scene').parentElement.classList.toggle('sleeping',resting);}
function careProgress(data){getById('carePanel').hidden=!data;if(!data)return;getById('careLabel').textContent=data.label;getById('careProgress').value=data.value*100;getById('carePercent').textContent=data.label.startsWith('Choisis')?'':Math.round(data.value*100)+' %';getById('careCancel').hidden=!data.cancel;}
function modeUI(mode){getById('playLabel').textContent=mode==='play'?'Lancer':'Jouer';getById('loveLabel').textContent=mode==='love'?'Caresser':'Câliner';getById('washLabel').textContent=mode==='wash'?'Brosser':'Toilette';}
function render(){
 if(!pet||!house)return;const g=growth(pet);world?.updateFamily(house.pets,house.friendships);renderFamily();renderCompanionActivities();getById('wallet').textContent=house.wallet+' pts';
 getById('petTitle').textContent=pet.name;getById('petSubtitle').textContent=SPECIES[pet.species].toUpperCase()+' · '+g.stage.toUpperCase();
 getById('mood').textContent=atVet(pet)?'Chez le vétérinaire':pet.health?'Malade':mood(pet);getById('timeLabel').textContent=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(new Date());
 getById('level').textContent='Niv. '+levelProgress(pet).level;const days=Math.max(0,Math.floor((Date.now()-pet.created)/86400000));getById('age').textContent=days===0?'Adopté aujourd’hui':days+' j à tes côtés';getById('bond').textContent=pet.xp+' pts de lien';getById('sleepHint').hidden=!pet.resting;getById('sleepHint').textContent='Récupération : +'+recoveryPerMinute(house.equipped).toLocaleString('fr-FR')+' point d’énergie par minute.';
 for(const key of Object.keys(NEEDS)){const el=getById('need-'+key);el.querySelector('progress').value=pet.needs[key];el.querySelector('progress').classList.toggle('low',pet.needs[key]<40);el.querySelector('.value').textContent=needPercent(pet.needs[key])+' %';}getById('journalText').textContent=pet.log;
 if(getById('profile').open)renderProfile();if(getById('shop').open)renderShopBalance();
}
function renderCompanionActivities(){
 const friendship=getById('friendshipText');
 const friends=house.pets.flatMap(other=>{
  const bond=friendshipBetween(house.friendships,pet.id,other.id);
  return bond?[other.name+' · '+friendshipLabel(bond.plays)]:[];
 });
 friendship.hidden=!friends.length;friendship.textContent=friends.length?'Amitiés · '+friends.join(' / '):'';
 const away=atVet(pet),health=getById('healthPanel'),vet=getById('vetButton'),message=getById('healthMessage');
 health.hidden=!pet.health;vet.hidden=away;vet.disabled=!world?.ready||world.contextLost;
 let text="";
 if(away){
  const minutes=Math.max(1,Math.ceil((pet.health.returnsAt-Date.now())/60000));
  const remaining=minutes>=60?Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0'):minutes+' min';
  text=pet.name+' est chez le vétérinaire. Retour dans '+remaining+'.';
 }else if(pet.health){
  text=pet.health.kind==='serious'?pet.name+' est malade. Le vétérinaire le gardera en observation pendant 2 h.':
   pet.name+' est un peu malade. Il pourra rentrer après sa visite.';
 }
 if(message.textContent!==text)message.textContent=text;
 updateActionButtons(Boolean(world?.ready&&!world.contextLost));
}
function updateActionButtons(enabled){
 const away=atVet(pet),outside=Boolean(world?.outside);
 for(const button of document.querySelectorAll('[data-action]')){
  const kind=button.dataset.action,outing=kind==='outing';
  if(kind==='carton'||kind==='cushion'||kind==='window'){
   button.hidden=outside||(kind==='carton'&&pet?.species!=='cat')||(kind==='cushion'&&pet?.species!=='dog');
  }
  button.disabled=!enabled||away||(!outing&&outside)||(outing&&!outside&&(pet?.xp<OUTING_XP||Boolean(pet?.health)));
  if(outing)button.textContent=outside?'Rentrer au salon':pet?.xp>=OUTING_XP?'Sortir':'Sortir · '+OUTING_XP+' XP';
 }
}
function updatePortrait(img,species,coat){
 const selected=coatFor(species,coat);
 const suffix=selected.id===defaultCoat(species)?'':'-'+selected.id;
 const src='./assets/'+species+'-adoption'+suffix+'.jpg';
 img.alt=SPECIES[species]+' · Pelage '+selected.label.toLowerCase();
 if(img.getAttribute('src')===src)return;
 img.classList.add('portrait-unavailable');
 img.src=src;
}
function renderProfile(){
 if(!pet)return;const g=growth(pet),p=pet.profile;const days=Math.max(0,Math.floor((Date.now()-pet.created)/86400000));
 updatePortrait(getById('profilePreview'),pet.species,pet.coat);
 getById('profileName').textContent=pet.name;getById('profileSpecies').textContent=SPECIES[pet.species];getById('profileCoat').textContent=coatFor(pet.species,pet.coat).label;getById('profileSize').textContent=Math.round(g.factor*100)+' %';getById('profileStage').textContent=g.stage;
 getById('profileAge').textContent=formatAge(g.age);getById('profileAgeInfo').textContent='1 jour réel = '+AGE_RATE+' jours de jeu · âge initial : '+p.adoptionMonths+' mois.';
 getById('profileGrowth').value=g.ratio*100;getById('profileGrowthLabel').textContent=g.ratio>=1?'Taille adulte atteinte':Math.round(g.ratio*100)+' % du temps de croissance';
 getById('profileSex').textContent={male:'Mâle',female:'Femelle',unknown:'Non précisé'}[p.sex];getById('profileAdopted').textContent=new Intl.DateTimeFormat('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(pet.created));getById('profileDays').textContent=days===0?'Aujourd’hui':days+' jour'+(days>1?'s':'');getById('profileLevel').textContent='Niv. '+levelProgress(pet).level;getById('profileBond').textContent=pet.xp+' pts';getById('profileEnergy').textContent=needPercent(pet.needs.sleep)+' %';
 const xp=levelProgress(pet);getById('profileXp').max=xp.next;getById('profileXp').value=xp.current;getById('profileXpLabel').textContent=xp.current+' / '+xp.next+' XP · Niveau '+(xp.level+1)+' dans '+(xp.next-xp.current)+' XP';
 const names={food:'Repas',water:'Gamelles d’eau',play:'Parties de jeu',love:'Câlins',sleep:'Repos',wash:'Toilettes'};getById('profileCounts').replaceChildren();for(const [k,name] of Object.entries(names)){const box=document.createElement('div'),label=document.createElement('small'),n=document.createElement('strong');label.textContent=name;n.textContent=p.counts[k];box.append(label,n);getById('profileCounts').append(box);}getById('localAgeTest').hidden=!localDev;
}
function initNeeds(){for(const [key,[label]] of Object.entries(NEEDS)){const card=document.createElement('div');card.className='need';card.id='need-'+key;const header=document.createElement('div');header.className='need-head';const lbl=document.createElement('span');lbl.append(uiIcon(key),' '+(key==='water'?'Eau':label));const value=document.createElement('span');value.className='value';header.append(lbl,value);const progress=document.createElement('progress');progress.max=100;progress.setAttribute('aria-label',label);card.append(header,progress);getById('needs').append(card);}}
function enableActions(enabled){updateActionButtons(enabled);}
function destroyWorld(){worldVersion++;loadingWorld=false;world?.dispose();world=null;}
function feedback(msg){getById('reaction').textContent=msg;getById('reaction').classList.add('show');clearTimeout(reactionTimer);reactionTimer=setTimeout(()=>getById('reaction').classList.remove('show'),2500);}
function sceneWaiting(text,retry=false){getById('sceneLoading').hidden=false;getById('sceneLoadingText').textContent=text;getById('sceneRetry').hidden=!retry;if(retry)enableActions(false);}
function sceneReady(){if(world?.contextLost)return;getById('sceneLoading').hidden=true;getById('sceneRetry').hidden=true;enableActions(true);if(pet&&house)renderCompanionActivities();syncModalLock();}
function loadWorld(){
 if(!house||loadingWorld)return;
 destroyWorld();const version=worldVersion;loadingWorld=true;
 async function initializeWorld(){
 enableActions(false);careProgress(null);modeUI(null);sleepUI(pet.resting);sceneWaiting('Préparation de sa maison 3D…');
 const active=new AnimalScene(getById('sceneHost'),{
 select:id=>selectPet(id),
 canAction:kind=>{if(kind==='play'&&pet?.needs.sleep<12){toast('Il a besoin de repos avant de jouer.');return false;}return true;},
 outing:()=>updateActionButtons(true),
 status:message=>{getById('sceneStatus').textContent=message;},progress:careProgress,mode:modeUI,sleep:sleepUI,overview:active=>{getById('cameraHome').setAttribute('aria-pressed',String(active));},
 loading:text=>{if(version===worldVersion&&!world?.contextLost)sceneWaiting(text);},
 ready:()=>{if(version===worldVersion)sceneReady();},
 contextLost:()=>{if(version===worldVersion)sceneWaiting('Le rendu 3D a été interrompu. Il peut se rétablir automatiquement.',true);},
 contextRestored:ready=>{if(version===worldVersion&&ready)sceneReady();},
 error:()=>{if(version===worldVersion)sceneWaiting('Un problème a interrompu la scène 3D. Ta sauvegarde est conservée.',true);},
 waterLevel:level=>{if(version===worldVersion&&house){house.waterLevel=level;save();}},
 wake:()=>{if(pet?.resting){update(pet,Date.now(),house.equipped);pet.resting=false;delete pet.sleepStartedAt;pet.log=pet.name+' se réveille.';render();save();queueSync();}},
 socialComplete:ids=>{if(version!==worldVersion||!house)return;if(socialPlay(house,ids)){render();save();queueSync();}},
 complete:(action,id=pet?.id)=>{if(!house||version!==worldVersion||!id)return;const target=house.pets.find(p=>p.id===id);if(!target)return;if(action==='call'){if(id===house.activeId)feedback(target.name+' est près de toi !');return;}const {message,earned}=care(house,id,action);render();save();queueSync();if(id===house.activeId)feedback(message+(earned?' +'+earned+' pts':''));}
 },house);
 world=active;await active.loadFamily(house.pets,house.activeId);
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
 adding=false;pet=activePet(house);view('home');updateHouse(house);
 if(reuse&&world?.ready&&!world.contextLost){world.resize();sceneReady();render();save();queueSync();return;}
 render();save();queueSync();loadWorld();
}
async function refreshSettings(){const options=await read('push')||{};getById('invite').value=options.invite||'';getById('quiet').checked=options.quiet!==false;
 getById('pushStatus').textContent=!push.configured?'Backend non configuré : le jeu reste jouable.':!pushSupported()?'Ce navigateur ne prend pas en charge les notifications.':options.enabled?(options.pending?'Rappels à synchroniser.':'Rappels configurés.'): 'Rappels désactivés.';
 getById('pushEnable').disabled=!pet||!push.configured||!pushSupported();getById('pushDisable').disabled=!options.enabled&&!options.pending;getById('pushTest').disabled=!pet||!options.enabled||!push.configured;getById('reset').disabled=!pet;getById('exportSave').disabled=!pet;}
function renderFamily(){
 const select=getById('familySelect'),signature=JSON.stringify(house.pets.map(p=>[p.id,p.name,atVet(p)]));
 if(select.dataset.signature!==signature){select.replaceChildren();for(const p of house.pets){const option=document.createElement('option');option.value=p.id;option.textContent=p.name+' · '+(atVet(p)?'Chez le vétérinaire':SPECIES[p.species]);select.append(option);}select.dataset.signature=signature;}
 select.value=house.activeId;
}
function selectPet(id){
 if(!house||id===house.activeId)return;if(!house.pets.some(p=>p.id===id))return;
 if(!world?.ready||!world.activate(id)){toast('Termine d’abord l’interaction en cours.');renderFamily();return;}
 house.activeId=id;pet=activePet(house);updateHouse(house);render();save();queueSync();
}
getById('familySelect').addEventListener('change',()=>selectPet(getById('familySelect').value));
function renderCoats(){
 for(const card of document.querySelectorAll('[data-species]')){
  const cardSpecies=card.dataset.species;
  updatePortrait(card.querySelector('img'),cardSpecies,cardSpecies===species?coat:defaultCoat(cardSpecies));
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
   updatePortrait(portrait,species,coat);
  });
  host.append(button);
 }
}
function startAdoption(add){
 adding=add;getById('adoptStatus').hidden=true;species='cat';coat=defaultCoat(species);getById('petName').value='';getById('adoptionAge').value='3';getById('petSex').value='';
 for(const b of document.querySelectorAll('[data-species]')){b.classList.toggle('selected',b.dataset.species===species);b.setAttribute('aria-pressed',String(b.dataset.species===species));}
 renderCoats();getById('adoptBack').hidden=!add;getById('adoptTitle').textContent=add?'Un nouveau compagnon':'Rencontre ton compagnon.';getById('adoptIntro').textContent=add?'Adopte un animal qui vivra avec les autres ('+ADOPTION_COST+' points).':'Choisis un animal à accueillir chez toi.';getById('adoptSubmit').textContent=add?'Adopter · '+ADOPTION_COST+' pts':'Adopter mon compagnon';view('adopt');window.scrollTo(0,0);
}
function idleForShop(){if(world?.outside){toast('Rentre au salon avant de modifier la maison.');return false;}if(!world?.ready||world.contextLost||loadingWorld){toast('La maison n’est pas encore prête.');return false;}if(world?.action||world?.state==='waking'||world?.state==='travel'&&world?.arrival==='wakeExit'){toast('Termine le soin ou le jeu en cours avant de modifier la maison.');return false;}return true;}
function renderShopBalance(){
 if(!house)return;getById('shopWallet').textContent=house.wallet;getById('shopCapacity').textContent=house.pets.length+' / '+capacity(house)+' animaux';
}
function shopRow(icon,title,description,label,disabled,onClick,owned=false){
 const row=document.createElement('article');row.className='shop-row';const pict=document.createElement('div');pict.className='shop-row-icon';pict.append(uiIcon(icon));pict.setAttribute('aria-hidden','true');const content=document.createElement('div');const h=document.createElement('h4');h.textContent=title;const p=document.createElement('p');p.textContent=description;const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.classList.toggle('owned',owned);b.addEventListener('click',onClick);content.append(h,p,b);row.append(pict,content);return row;
}
function shopChange(id,owned){
 if(!house||!idleForShop())return;
 // Charge only after the new decoration/extension has been successfully built.
 try{const draft=structuredClone(house);if(owned)toggleItem(draft,id);else buy(draft,id);world.reconfigureRoom(draft);house=draft;pet=activePet(house);render();save();queueSync();renderShop();toast(owned?'Décoration ou amélioration mise à jour.':'Achat effectué !');}
 catch(e){toast(e.message||'La modification n’a pas pu être appliquée. Aucun point dépensé.');}
}
const shopIcons={bowls:'food',bed:'sleep',toys:'play',groom:'wash',rug:'rug',plant:'plant',cushion:'sofa'};
function renderShop(){
 if(!house)return;renderShopBalance();getById('shopItems').replaceChildren();
 for(const group of ['Soins','Décoration']){const sec=document.createElement('section'),h=document.createElement('h3');h.textContent=group;sec.append(h);for(const item of ITEMS.filter(i=>i.section===group)){
  const owned=house.owned.includes(item.id),equipped=house.equipped.includes(item.id);
  sec.append(shopRow(shopIcons[item.id],item.name,item.description,owned?(equipped?'Équipé · retirer':'Possédé · équiper'):'Acheter · '+item.price+' pts',!owned&&house.wallet<item.price,()=>shopChange(item.id,owned),owned));
 }getById('shopItems').append(sec);}
 const max=house.expansion>=EXPANSION_COSTS.length,cost=EXPANSION_COSTS[house.expansion];
 getById('shopExpansion').replaceChildren(shopRow('home',max?'Maison agrandie':house.expansion===0?'Coin détente':'Salle de jeux',max?'Toutes les extensions sont déverrouillées.':house.expansion===0?'Bibliothèque, tapis et place pour un troisième compagnon.':'Une salle de jeux plus large et une place pour un quatrième compagnon.',max?'Terminé':'Agrandir · '+cost+' pts',max||house.wallet<cost,()=>shopChange('expansion',false)));
 const full=house.pets.length>=capacity(house);getById('shopAdoption').replaceChildren(shopRow('paw','Adopter un autre animal',full?'Maison pleine : achète une extension pour accueillir un autre animal.':'Choisis son espèce, sa couleur, son prénom, son âge et son sexe. Il vivra dans le même salon.',full?'Maison pleine':'Adopter · '+ADOPTION_COST+' pts',full||house.wallet<ADOPTION_COST,()=>{if(!idleForShop())return;closeModal(getById('shop'));startAdoption(true);}));
 getById('localShopTest').hidden=!localDev;
}
getById('shopOpen').addEventListener('click',()=>{if(!house||!idleForShop())return;renderShop();openModal(getById('shop'));});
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
for(const button of document.querySelectorAll('[data-species]'))button.addEventListener('click',()=>{if(species===button.dataset.species)return;species=button.dataset.species;coat=defaultCoat(species);renderCoats();for(const b of document.querySelectorAll('[data-species]')){b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));}});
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
 const data={name,species,coat,adoptionMonths:age,sex};tryNativePortrait();
 if(adding&&house){
  const activeWorld=world,version=worldVersion;setAdoptionBusy(true,'Préparation de '+name+'… Aucun point ne sera dépensé en cas d’échec.');
  const adoptionFailed=message=>setAdoptionBusy(false,message+' Aucun point dépensé. Appuie à nouveau sur Adopter pour réessayer.');
  try{
   const draft=structuredClone(house),newPet=adopt(draft,data);
   await activeWorld.addCompanion(newPet,draft,text=>setAdoptionBusy(true,text));
   if(version!==worldVersion||world!==activeWorld){
    adoptionFailed('La maison a changé.');
    return;
   }
   house=draft;setAdoptionBusy(false);home(true);window.scrollTo(0,0);toast(name+' rejoint ta famille !');
  }catch(err){adoptionFailed(err.message||'Le modèle n’a pas pu être chargé.');}
  return;
 }
 try{const p=createPet(name,species,Date.now(),data);p.coat=coat;house=createHouse(p);home();window.scrollTo(0,0);}catch(err){toast(err.message);}
});

getById('vetButton').addEventListener('click',()=>{
 if(!pet||!house||!world?.ready||world.contextLost)return;
 if(world.outside||world.action||world.state==='waking'||world.state==='travel'&&world.arrival==='wakeExit'){
  toast('Termine l’activité en cours avant de partir chez le vétérinaire.');return;
 }
 if(visitVet(house,pet.id)){render();save();queueSync();}
});
for(const button of document.querySelectorAll('[data-action]'))button.addEventListener('click',()=>{if(!pet||!world)return;if(button.dataset.action==='play'&&pet.needs.sleep<12){toast('Il a besoin de repos avant de jouer.');return;}if(!world.requestAction(button.dataset.action))feedback('Patience, il est occupé.');});
getById('careCancel').addEventListener('click',()=>world?.cancelAction());getById('zoomIn').addEventListener('click',()=>world?.zoom(-.65));getById('zoomOut').addEventListener('click',()=>world?.zoom(.65));getById('cameraHome').addEventListener('click',()=>{if(world?.ready)toast(world.toggleOverview()?(world.outside?'Vue d’ensemble du jardin':'Vue d’ensemble de ta maison'):'Caméra rapprochée');});
getById('settingsOpen').addEventListener('click',()=>{openModal(getById('settings'));refreshSettings().catch(()=>toast('Paramètres locaux indisponibles.'));});
getById('profileOpen').addEventListener('click',()=>{if(!pet)return;ensureProfile(pet);renderProfile();openModal(getById('profile'));});
getById('advanceAge').addEventListener('click',()=>{if(!localDev||!pet)return;ensureProfile(pet);pet.profile.ageOffsetDays=Math.min(7300,pet.profile.ageOffsetDays+30);render();save();closeModal(getById('profile'));toast('Âge de test avancé de 30 jours de jeu.');});
getById('pushEnable').addEventListener('click',async()=>{if(!pet)return;getById('pushEnable').disabled=true;try{updateHouse(house);await push.activate(getById('invite').value,getById('quiet').checked,house);toast('Rappels activés.');}catch(e){toast(e.message);}finally{await refreshSettings();}});
getById('quiet').addEventListener('change',async()=>{await push.setQuiet(getById('quiet').checked);queueSync();});
getById('pushTest').addEventListener('click',async()=>{if(!pet)return;clearTimeout(syncTimer);try{await push.testReminder(house);toast('Test programmé. Ferme le jeu pendant environ 5 minutes.');}catch(e){toast(e.message);}});
getById('pushDisable').addEventListener('click',async()=>{clearTimeout(syncTimer);try{await push.disable();toast('Rappels désactivés.');}catch(e){toast(e.message);}finally{await refreshSettings();}});
getById('exportSave').addEventListener('click',()=>{if(!pet)return;updateHouse(house);const url=URL.createObjectURL(new Blob([JSON.stringify(house,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='animeo-sauvegarde.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
getById('importSave').addEventListener('change',async e=>{
 try{
  const file=e.target.files[0];
  if(!file)return;
  if(file.size>100000){toast('Fichier trop volumineux.');return;}
  const imported=normalizeHouse(JSON.parse(await file.text()));
  if(!imported){toast('Sauvegarde invalide.');return;}
  if(!confirm('Remplacer toute ta maison et tes animaux par cette sauvegarde ?'))return;
  destroyWorld();house=imported;home();closeModal(getById('settings'));toast('Sauvegarde importée.');
 }catch(err){toast(err.message);}
 finally{e.target.value='';}
});
getById('reset').addEventListener('click',async()=>{
 if(!house||!confirm('Supprimer définitivement tous les animaux, achats et points de ta maison ? Tu retourneras au refuge. Le thème sera conservé.'))return;
 getById('reset').disabled=true;clearTimeout(syncTimer);destroyWorld();enableActions(false);pet=null;house=null;
 try{await saveQueue.catch(()=>{});await write('pet',null);const options=await read('push');if(options?.enabled||options?.pending){try{await push.disable();}catch(e){toast('Sauvegarde effacée ; les rappels devront être resynchronisés.');}}closeModal(getById('settings'));startAdoption(false);toast('Sauvegarde supprimée. Choisis un nouveau compagnon !');}
 catch(e){toast('La suppression locale n’a pas été effectuée. Recharge le jeu.');}
});
window.addEventListener('online',()=>{if(pet)queueSync();});
document.addEventListener('visibilitychange',()=>{if(!house)return;if(document.visibilityState==='visible'){updateHouse(house);if(!adding)render();syncModalLock();save();queueSync();}else save();});
async function start(){
 if(started)return;started=true;initNeeds();for(const img of document.querySelectorAll('.animal-photo img')){img.addEventListener('error',()=>img.classList.add('portrait-unavailable'));img.addEventListener('load',()=>img.classList.remove('portrait-unavailable'));if(img.complete&&!img.naturalWidth)img.classList.add('portrait-unavailable');}renderCoats();portraitGuard();tryNativePortrait();
 if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA',e));}
 const previewInstall=localDev&&new URLSearchParams(location.search).get('preview')==='install';
 if(previewInstall||!installed()&&!localDev){view('install');return;}
 prepareEmbeddedAnimals().then(results=>{for(const r of results)if(r.status==='rejected')console.warn('Modèle intégré',r.reason);});
 try{house=normalizeHouse(await read('pet'));if(house)home();else{pet=null;startAdoption(false);}}catch(e){startAdoption(false);toast('Stockage local indisponible : '+e.message);}
 let ticks=0;
 setInterval(()=>{
  if(!house||document.visibilityState!=='visible')return;
  const nextCheck=house.nextHealthCheck,health=house.pets.map(p=>p.health);
  updateHouse(house);if(!adding)render();
  const changed=house.pets.some((p,i)=>p.health!==health[i]);
  if(changed||nextCheck!==house.nextHealthCheck||++ticks%6===0)save();
  if(changed)queueSync();
 },5000);
}
start().catch(error=>{
 console.error('Démarrage',error);
 toast('Impossible de démarrer le jeu. Recharge la page.');
});
