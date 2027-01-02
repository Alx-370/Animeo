
import { read, openDailyOnce } from './storage.js?rev=missions-connexion';
import {seasonalEventsAt,seasonalProgress,seasonalClaim,seasonalBonusReady,seasonalQuestTargets} from '../game/seasonal-events.js?rev=rail-quetes';

import {
 MISSIONS,
 canClaimDaily,
 normalizeDaily,
 dailyMissionIds,
 localDay,
 rewardLabel,
 wheelPrizes
} from '../game/daily.js?rev=rail-quetes';

const getById = id => document.getElementById(id);

const dayLabel = new Intl.DateTimeFormat('fr-FR', {
 day: 'numeric',
 month: 'long',
 year: 'numeric',
 timeZone: 'UTC'
});

const missionIcons={care:'love',play:'play',wash:'wash',training:'call',outing:'plant',meal:'food',drink:'water',bond:'love',city:'map',contest:'trophy'};

function missionCard(id,target,current,{prize,claimed=false,claimable=false,busy=false,onClaim}={}){
 const {name,detail}=MISSIONS[id];
 const card=document.createElement('li'),heading=document.createElement('h3'),description=document.createElement('p');
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const use=document.createElementNS('http://www.w3.org/2000/svg','use');
 icon.setAttribute('class','ui-icon mission-icon');icon.setAttribute('aria-hidden','true');
 use.setAttribute('href','#ui-'+missionIcons[id]);icon.append(use);
 heading.textContent=name;description.textContent=detail;
 card.className='mission-card';
 card.classList.toggle('mission-ready',claimable);
 card.append(icon,heading,description);

 const progress=document.createElement('div'),meter=document.createElement('progress'),amount=document.createElement('span');
 progress.className='mission-progress';meter.className='mission-meter';
 meter.max=target;meter.value=current;meter.setAttribute('aria-label',name+' · progression');
 amount.textContent=current+' / '+target;amount.setAttribute('aria-hidden','true');
 progress.append(meter,amount);
 card.append(progress);
 if(!onClaim)return card;

 const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');
 row.className='mission-reward';label.textContent=prize;
 button.type='button';button.dataset.mission=id;
 button.textContent=claimed?'Reçu':claimable?'Recevoir':'À terminer';
 if(claimable)button.setAttribute('aria-label','Recevoir la récompense · '+name);
 button.disabled=busy||!claimable;
 button.addEventListener('click',onClaim);
 row.append(label,button);card.append(row);
 return card;
}

function updateMissionProgress(prefix,current,total,noun){
 getById(prefix+'ProgressLabel').textContent=current+' / '+total+' '+noun+' terminées';
 const meter=getById(prefix+'Progress');
 meter.max=total;meter.value=current;
}

function prizePreview(prize) {
 if (prize.item) {
  const image = document.createElement('img');

  image.src = './assets/shop/' + prize.item + '.png';
  image.alt = '';
  image.width = 320;
  image.height = 320;
  image.decoding = 'async';

  return image;
 }

 const points = document.createElement('span');

 points.textContent = '+' + prize.points;
 points.setAttribute('aria-hidden', 'true');

 return points;
}

export function mountDaily({ getHouse, openModal, canAutoOpen, commit }) {
 const dialog = getById('dailyDialog');
 const list = getById('dailyMissions');
 const wheel = getById('dailyWheel');

 const stage = getById('dailyWheelStage');
 const resultCard = getById('wheelResultCard');
 const resultMessage = getById('wheelResultMessage');

 const spinButton = getById('wheelSpin');
 const status = getById('dailyStatus');

 const openButton = getById('dailyOpen');
 const seasonalDialog=getById('seasonalDialog');
 const seasonalButton=getById('seasonalOpen');
 const seasonalStatus=getById('seasonalStatus');
 const step = 60;

 let lastSpin;
 let loading = false;
 let working = false;
 let spinning = false;
 let rotation = 0;
 let signature = '';
 let seasonalSignature='';
 let selectedSeason='';
 let shownPrize = null;
 let boardKey = '';
 let prizes = [];
 let segments = [];

 // ==========================================
 // CONSTRUCTION DE LA ROUE
 // ==========================================

 function drawWheel(day, spin) {
  const nextPrizes = wheelPrizes(day, spin);
  const nextKey = JSON.stringify([spin?.day >= day ? spin.day : day, nextPrizes]);
  if (boardKey === nextKey) return;

  showResult(null);
  boardKey = nextKey;
  prizes = nextPrizes;
  segments = prizes.map((reward, index) => {
   const segment = document.createElement('div');
   const preview = document.createElement('div');
   segment.className = 'wheel-segment';
   preview.className = 'wheel-prize-preview';
   segment.style.setProperty('--segment', index * step + 'deg');
   preview.append(prizePreview(reward));
   segment.append(preview);
   return segment;
  });
  wheel.replaceChildren(...segments);
  getById('wheelPrizeList').replaceChildren(...prizes.map(reward => {
   const row = document.createElement('li');
   row.textContent = rewardLabel(reward);
   return row;
  }));
  setWheelAngle(0, true);
 }

 // ==========================================
 // ROTATION DE LA ROUE
 // ==========================================

 function setWheelAngle(angle, instant = false) {
  rotation = angle;

  if (instant) {
   wheel.classList.add('wheel-instant');
  }

  wheel.style.setProperty(
      '--wheel-angle',
      angle + 'deg'
  );

  if (instant) {
   wheel.getBoundingClientRect();
   wheel.classList.remove('wheel-instant');
  }
 }

 // ==========================================
 // AFFICHAGE DU RÉSULTAT
 // ==========================================

 function showResult(win) {
  if (
      win &&
      shownPrize?.day === win.day &&
      shownPrize?.index === win.index
  ) {
   return;
  }

  segments[shownPrize?.index]
      ?.classList.remove('is-winner');

  shownPrize = win;

  stage.classList.toggle(
      'has-result',
      Boolean(win)
  );

  resultCard.hidden = !win;

  if (!win) {
   return;
  }

  const prize = prizes[win.index];
  const reward = win.reward;

  segments[win.index]
      .classList.add('is-winner');

  wheel.style.setProperty(
      '--winner-angle',
      win.index * step + 'deg'
  );

  getById('wheelResultPreview')
      .replaceChildren(prizePreview(prize));

  getById('wheelResultPrize').textContent =
      rewardLabel(prize);

  const detail = getById('wheelResultReward');

  detail.hidden = !reward.duplicate;

  detail.textContent = reward.duplicate
      ? 'Déjà possédé · ' +
      reward.points +
      ' pts d’affection reçus'
      : '';
 }

 // ==========================================
 // ACTUALISATION DES MISSIONS
 // ==========================================

 function refreshSeasonal(daily,events,owned){
  const views=events.map(event=>{
   const season=seasonalProgress(daily.seasons?.[event.key],event);
   const items=seasonalClaim(season,event,owned);
   const ready=items.length>0||Object.keys(event.bonus).some(id=>seasonalBonusReady(season,event,id));
   const completed=!season.claimed&&Object.entries(seasonalQuestTargets(event)).some(([id,target])=>season.progress[id]>=target);
   return {event,season,items,ready,completed};
  });
  const alert=views.some(view=>view.ready)?'récompense à récupérer':views.some(view=>view.completed)?'quête terminée':'';
  seasonalButton.hidden=!events.length||getById('home').hidden;
  const buttonLabel=events.length===1?'Quêtes d’événement · '+events[0].name:'Quêtes d’événement';
  const accessibleLabel=alert?buttonLabel+', '+alert:buttonLabel;
  if(seasonalButton.getAttribute('aria-label')!==accessibleLabel)seasonalButton.setAttribute('aria-label',accessibleLabel);
  seasonalButton.classList.toggle('has-mission-reward',Boolean(alert));
  if(!seasonalDialog.open)return;

  const view=views.find(view=>view.event.key===selectedSeason)??views[0];
  const {event,season,items}=view??{},ready=Boolean(items?.length);
  const alreadyOwned=Boolean(event&&owned.includes(event.item)&&owned.includes(event.accessory));
  const next=JSON.stringify([event?.key,views,alreadyOwned,working]);
  if(seasonalSignature===next)return;
  seasonalSignature=next;
  getById('seasonalEvent').hidden=!event;
  getById('seasonalEmpty').hidden=Boolean(event);
  const choices=getById('seasonalChoices');
  const picker=getById('seasonalPicker');
  picker.hidden=views.length<2;
  if(!picker.hidden){
   choices.replaceChildren(...views.map(({event:choice,ready,completed})=>{
    const selected=choice.key===event.key;
    const button=document.createElement('button'),name=document.createElement('strong');
    const hint=document.createElement('span'),indicator=document.createElement('span');
    button.type='button';
    button.setAttribute('aria-label',choice.name);
    button.setAttribute('aria-pressed',String(selected));
    name.textContent=choice.name;
    hint.className='seasonal-choice-hint';
    hint.textContent=selected?'Sélectionné':'Voir les quêtes';
    indicator.className='seasonal-choice-indicator';
    indicator.setAttribute('aria-hidden','true');
    indicator.textContent=selected?'✓':'›';
    if(ready||completed){
     button.classList.add('has-mission-reward');
     button.setAttribute('aria-description',ready?'Récompense à récupérer':'Quête terminée');
    }
    button.append(name,hint,indicator);
    button.addEventListener('click',()=>{
     selectedSeason=choice.key;seasonalStatus.textContent='';refresh();
     choices.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    });
    return button;
   }));
  }
  if(!event)return;
  getById('seasonalTitle').textContent=event.name;
  getById('seasonalUntil').textContent='Jusqu’au '+dayLabel.format(event.end*86400000)+' inclus';
  const prize=getById('seasonalPreview');
  prize.replaceChildren(prizePreview({item:event.item}),prizePreview({item:event.accessory}));
  const label=getById('seasonalPrize');
  label.textContent=rewardLabel({items:[event.item,event.accessory]});
  const quests=Object.entries(seasonalQuestTargets(event));
  const finished=quests.filter(([id,target])=>season.progress[id]>=target).length;
  updateMissionProgress('seasonal',finished,quests.length,'quêtes');
  const requirement=getById('seasonalQuestRequirement');
  requirement.hidden=season.claimed&&alreadyOwned;
  requirement.textContent='Termine les '+quests.length+' quêtes pour recevoir les objets.';
  const missions=quests.map(([id,target])=>{
   const points=event.bonus[id]?.points;
   return missionCard(id,target,season.progress[id],points===undefined?undefined:{
    prize:'Bonus · '+rewardLabel({points}),claimed:season.bonusClaimed.includes(id),
    claimable:seasonalBonusReady(season,event,id),busy:working,
    onClaim:()=>award('seasonal-bonus:'+event.key+':'+id)
   });
  });
  getById('seasonalMissions').replaceChildren(...missions);
  const claim=getById('seasonalClaim');
  claim.onclick=()=>award('seasonal:'+event.key);
  claim.disabled=working||!ready;
  claim.textContent=season.claimed&&alreadyOwned?'Récompenses reçues':finished<quests.length?finished+' / '+quests.length+' quêtes terminées':ready&&items.length===1
   ?alreadyOwned?'Recevoir les points':items[0]===event.accessory?'Recevoir l’accessoire':'Recevoir la décoration'
   :'Recevoir les objets';
 }

 function refresh() {
  const house = getHouse();
  if (!house) return;

  const now=Date.now(),today=localDay(now),events=seasonalEventsAt(now);
  const daily = house.daily?.day === today
      ? house.daily
      : normalizeDaily(house.daily, house.pets[0]?.id??house.boarded?.[0]?.id);
  const missionIds = dailyMissionIds(daily.day,daily.rotationVersion);
  const claimable = missionIds.filter(id => canClaimDaily(daily, id));
  refreshSeasonal(daily,events,house.owned);
  const count = claimable.length;
  const label = 'Missions et roue de la chance';
  const rewards = count === 1 ? '1 récompense à récupérer' : count + ' récompenses à récupérer';
  const accessibleLabel = count ? label + ', ' + rewards : label;
  if (openButton.getAttribute('aria-label') !== accessibleLabel) {
   openButton.setAttribute('aria-label', accessibleLabel);
  }
  openButton.classList.toggle('has-mission-reward', count > 0);

  if (!dialog.open) return;

  const nextSignature = JSON.stringify([
   daily.day,
   daily.progress,
   daily.claimed,
   working
  ]);

  if (signature !== nextSignature) {
   signature = nextSignature;

   const focused =
       document.activeElement?.dataset.mission;

   const date=getById('dailyDate');
   date.textContent=dayLabel.format(daily.day*86400000);
   date.dateTime=new Date(daily.day*86400000).toISOString().slice(0,10);
   updateMissionProgress('daily',missionIds.filter(id=>daily.progress[id]>=MISSIONS[id].target).length,missionIds.length,'missions');
   const cards=missionIds.map(id=>{
    const {target,reward}=MISSIONS[id];
    return missionCard(id,target,daily.progress[id],{
     prize:rewardLabel(reward),claimed:daily.claimed.includes(id),claimable:claimable.includes(id),busy:working,onClaim:()=>award(id)
    });
   });

   list.replaceChildren(...cards);

   if (focused) {
    list.querySelector(
        '[data-mission="' +
        focused +
        '"]:not(:disabled)'
    )?.focus({
     preventScroll: true
    });
   }
  }

  // ======================================
  // ÉTAT DE LA ROUE QUOTIDIENNE
  // ======================================

  const used = lastSpin?.day >= today;
  if (!spinning) drawWheel(today, loading ? null : lastSpin);

  const visibleWin =
      used && !loading && !spinning && segments[lastSpin.index] && lastSpin.reward
          ? lastSpin
          : null;

  if (visibleWin) {
   const target = -visibleWin.index * step;

   if ((rotation - target) % 360 !== 0) {
    setWheelAngle(target, true);
   }
  }

  showResult(visibleWin);

  spinButton.disabled =
      loading ||
      working ||
      spinning ||
      !lastSpin ||
      used;

  spinButton.textContent =
      used && !spinning
          ? 'Tour utilisé'
          : 'Tourner gratuitement';

  // ======================================
  // MESSAGES DE DISPONIBILITÉ
  // ======================================

  let message = '';

  if (spinning) {
   message = 'La roue tourne…';

  } else if (used) {
   message = lastSpin.day === today
       ? 'Prochain tour à minuit.'
       : 'Prochain tour le ' +
       dayLabel.format(
           (lastSpin.day + 1) * 86400000
       ) +
       '.';

  } else if (loading) {
   message = 'Vérification du tour disponible…';

  } else if (!lastSpin) {
   message =
       'Impossible de vérifier le tour. ' +
       'Rouvre les missions pour réessayer.';
  }

  if (resultMessage.textContent !== message) {
   resultMessage.textContent = message;
  }
 }

 // ==========================================
 // ATTRIBUTION DES RECOMPENSES
 // ==========================================

 async function award(id) {
  if (working || spinning) {
   return;
  }

  const seasonal=id==='seasonal'||id?.startsWith('seasonal:')||id?.startsWith('seasonal-bonus:');
  const message=seasonal?seasonalStatus:status;
  working = true;
  message.textContent = '';

  refresh();

  try {
   const update = await commit(id);

   if (!update) {
    return;
   }

   lastSpin = update.spin ?? { day: -1 };

   if (id) {
    message.textContent = update.reward
        ? 'Récompense reçue · ' +
        rewardLabel(update.reward)
        : seasonal?'Cette récompense n’est plus disponible.':
         'Cette récompense a déjà été reçue ou la mission est encore en cours.';

   } else if (update.reward) {
    drawWheel(lastSpin.day, lastSpin);
    const target = -lastSpin.index * step;

    const shown =
        ((rotation % 360) + 360) % 360;

    setWheelAngle(
        rotation +
        1080 +
        ((target - shown) % 360 + 360) % 360
    );

    spinning = true;

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    setTimeout(() => {
     spinning = false;
     refresh();
    }, reduced ? 0 : 1600);
   }

  } catch {
   message.textContent =
       'Impossible d’enregistrer la récompense. ' +
       'Réessaie dans un instant.';

  } finally {
   working = false;
   refresh();
  }
 }

 // ==========================================
 // OUVERTURE DES MISSIONS QUOTIDIENNES
 // ==========================================

 let requestedDay=null,handledDay=-1,checking=false;

 function open(){
  if(!getHouse()||dialog.open)return false;
  openModal(dialog);
  dialog.scrollTop=0;
  status.textContent='';
  loading=true;
  refresh();
  void read('daily-wheel').then(spin=>{lastSpin=spin??{day:-1};},()=>{lastSpin=undefined;}).finally(()=>{
   loading=false;
   refresh();
  });
  return true;
 }
 async function tryAutoOpen(){
  if(requestedDay===null||checking||!canAutoOpen())return;
  const day=requestedDay;
  if(day<=handledDay){requestedDay=null;return;}
  checking=true;
  try{
   const handled=await openDailyOnce(day,()=>{
    if(requestedDay!==day||!canAutoOpen())return false;
    if(!open())return false;
    handledDay=day;
    return true;
   });
   if(handled)handledDay=Math.max(handledDay,day);
  }catch{
   if(requestedDay===day&&canAutoOpen()&&open())handledDay=day;
  }finally{
   checking=false;
   if(requestedDay!==null&&requestedDay<=handledDay)requestedDay=null;
  }
 }
 function requestAutoOpen(){
  const day=localDay();
  if(day>handledDay)requestedDay=day;
  void tryAutoOpen();
 }
 openButton.addEventListener('click',()=>{
  if(!open())return;
  const day=localDay();
  handledDay=Math.max(handledDay,day);
  if(requestedDay!==null&&requestedDay<=day)requestedDay=null;
  void openDailyOnce(day,()=>true).catch(()=>{});
 });

 // ==========================================
 // ÉVÉNEMENTS
 // ==========================================

 spinButton.addEventListener(
     'click',
     () => award(null)
 );
 getById('dailyWheelJump').addEventListener('click',()=>{
  const heading=getById('wheelTitle');
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start'});
 });
 seasonalButton.addEventListener('click',()=>{
  if(!getHouse()||seasonalButton.hidden||seasonalDialog.open)return;
  seasonalStatus.textContent='';
  openModal(seasonalDialog);
  seasonalDialog.scrollTop=0;
  refresh();
 });

 return {refresh,requestAutoOpen,tryAutoOpen,isBusy:()=>working||spinning};
}
