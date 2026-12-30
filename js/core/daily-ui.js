
import { read, openDailyOnce } from './storage.js?rev=missions-connexion';

import {
 MISSIONS,
 canClaimDaily,
 normalizeDaily,
 dailyMissionIds,
 localDay,
 rewardLabel,
 wheelPrizes
} from '../game/daily.js?rev=missions-jour';

const getById = id => document.getElementById(id);

const dayLabel = new Intl.DateTimeFormat('fr-FR', {
 day: 'numeric',
 month: 'long',
 year: 'numeric',
 timeZone: 'UTC'
});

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
 const step = 60;

 let lastSpin;
 let loading = false;
 let working = false;
 let spinning = false;
 let rotation = 0;
 let signature = '';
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

 function refresh() {
  const house = getHouse();
  if (!house) return;

  const today = localDay();
  const daily = house.daily?.day === today
      ? house.daily
      : normalizeDaily(house.daily, house.pets[0].id);
  const missionIds = dailyMissionIds(daily.day,daily.rotationVersion);
  const claimable = missionIds.filter(id => canClaimDaily(daily, id));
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

   const cards = missionIds
       .map(id => {
        const mission = MISSIONS[id];
        const current = daily.progress[id];
        const claimed = daily.claimed.includes(id);

        const card = document.createElement('li');
        const heading = document.createElement('h3');
        const detail = document.createElement('p');
        const label = document.createElement('span');
        const row = document.createElement('div');
        const button = document.createElement('button');

        card.classList.toggle('mission-ready', claimable.includes(id));
        heading.textContent = mission.name;
        detail.textContent = mission.detail;

        label.textContent =
            current +
            ' / ' +
            mission.target +
            ' · ' +
            rewardLabel(mission.reward);

        row.className = 'mission-reward';
        label.className = 'muted';

        button.type = 'button';
        button.setAttribute('data-mission', id);

        button.textContent = claimed
            ? 'Reçu'
            : 'Recevoir';

        button.disabled = working || !claimable.includes(id);

        button.addEventListener(
            'click',
            () => award(id)
        );

        row.append(label, button);
        card.append(heading, detail, row);

        return card;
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

  working = true;
  status.textContent = '';

  refresh();

  try {
   const update = await commit(id);

   if (!update) {
    return;
   }

   lastSpin = update.spin ?? { day: -1 };

   if (id) {
    status.textContent = update.reward
        ? 'Récompense reçue · ' +
        rewardLabel(update.reward)
        : 'Cette récompense a déjà été reçue ' +
        'ou la mission est encore en cours.';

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
   status.textContent =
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

 return {refresh,requestAutoOpen,tryAutoOpen,isBusy:()=>working||spinning};
}
