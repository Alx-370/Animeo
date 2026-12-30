import {eventsFor,medalFor,beautyCriteria,beautyScore,beautyAccessoryBonus,BEAUTY_ACCESSORY_MAX,BEAUTY_EVENT_ID,CONTEST_XP_BY_PLACE,DAILY_CONTEST_XP_CAP} from '../game/contests.js?v=13.17';
import {hasLevel,displaysLegendTrophy,LEGEND_LEVEL,LEGEND_TITLE} from '../game/levels.js';
import {levelRewardImage} from './level-reward-art.js?rev=pendentif';

const scoreFormat=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
export const contestScoreLabel=score=>scoreFormat.format(score)+' / 100';
export const contestRank=place=>place===1?'1re place':place+'e place';
const ribbonLabels={1:'Ruban d’or',2:'Ruban d’argent',3:'Ruban de bronze'};
const placementLabel=place=>contestRank(place)+(ribbonLabels[place]?' · '+ribbonLabels[place]:'');

function ribbon(place,beauty=false){
 const award=document.createElement('span');
 award.className='contest-ribbon';
 award.classList.toggle('contest-ribbon-beauty',beauty);
 award.dataset.place=String(place);
 award.setAttribute('aria-hidden','true');
 const seal=document.createElement('span');
 seal.className='contest-ribbon-seal';
 if(beauty){
  for(let index=0;index<8;index++){
   const petal=document.createElement('i');
   petal.style.setProperty('--petal-angle',index*45+'deg');
   seal.append(petal);
  }
 }
 const rank=document.createElement('span');
 rank.textContent=String(place);
 seal.append(rank);
 award.append(seal);
 return award;
}

export function renderPodium(list,beauty){
 list.replaceChildren(...[1,2,3].map(place=>{
  const item=document.createElement('li');
  const label=document.createElement('strong');
  label.textContent=medalFor(place).label;
  const rank=document.createElement('span');
  rank.textContent=contestRank(place);
  item.append(ribbon(place,beauty),label,rank);
  return item;
 }));
}

export function renderScenePodium(list,winners){
 list.replaceChildren(...[1,0,2].map(index=>{
  const row=document.createElement('li');
  row.dataset.place=String(index+1);
  const rank=document.createElement('small');rank.textContent=contestRank(index+1);
  const name=document.createElement('strong');name.textContent=winners[index].name;
  row.append(rank,name);return row;
 }));
 list.hidden=false;
}

export function renderContestResult(dialog,result){
 const award=dialog.querySelector('#contestAward');
 const summary=dialog.querySelector('#contestSummary');
 const medal=medalFor(result.place);
 const beauty=result.eventId===BEAUTY_EVENT_ID;
 award.replaceChildren(...(medal?[ribbon(result.place,beauty)]:[]));
 award.hidden=!medal;
 const banner=summary.closest('.contest-result-banner');
 banner.dataset.place=String(result.place);
 summary.textContent=placementLabel(result.place);
 dialog.querySelector('#contestResultScore').textContent='Score · '+contestScoreLabel(result.score);
 const placeXp=CONTEST_XP_BY_PLACE[result.place];
 dialog.querySelector('#contestXpResult').textContent=result.earnedXp
  ?'+'+result.earnedXp+' XP'+(result.earnedXp<placeXp?' sur '+placeXp:'')+' · '+result.contestXpToday+' / '+DAILY_CONTEST_XP_CAP+' XP aujourd’hui'
  :'Plafond quotidien de '+DAILY_CONTEST_XP_CAP+' XP atteint.';
 const advice=beauty?'Une bonne toilette peut améliorer la prochaine note.':
  'Le dressage améliore les chances d’atteindre le podium.';
 dialog.querySelector('#contestReward').textContent=result.earned?'+'+result.earned+' points gagnés':
  medal?'Les points sont attribués lors d’un nouveau meilleur podium.':advice;
 const ranking=dialog.querySelector('#contestRanking');
 ranking.replaceChildren(...result.ranking.map((entry,index)=>{
  const row=document.createElement('li');
  row.classList.toggle('contest-player',entry.player);
  const position=document.createElement('span');
  position.className='contest-position';
  position.dataset.place=String(index+1);
  position.textContent=String(index+1);
  const player=document.createElement('span');
  player.className='contest-entrant';
  player.textContent=entry.name;
  const notes=[entry.player?'Ton compagnon':''];
  if(entry.accessoryBonus>0)notes.push('Accessoires +'+entry.accessoryBonus+' pts');
  if(notes.some(Boolean)){
   const caption=document.createElement('small');caption.textContent=notes.filter(Boolean).join(' · ');player.append(caption);
  }
  const score=document.createElement('strong');
  score.textContent=contestScoreLabel(entry.score);
  row.append(position,player,score);
  return row;
 }));
 const section=dialog.querySelector('#contestResult');
 section.hidden=false;
 summary.focus({preventScroll:true});
}

export function renderTrophies(list,empty,pet,onToggleRibbon,onToggleLegend){
 const {contests,wornRibbon}=pet.profile;
 const legendary=hasLevel(pet,LEGEND_LEVEL);
 const legendPlaced=displaysLegendTrophy(pet);
 const signature=JSON.stringify([pet.id,pet.deceasedAt,contests,wornRibbon,legendary,legendPlaced]);
 if(list.dataset.signature===signature)return;
 list.dataset.signature=signature;
 const rows=[];
 const focusLegend=list.contains(document.activeElement)&&document.activeElement.hasAttribute('data-place-legend');
 if(legendary){
  const row=document.createElement('li');
  row.className='contest-trophy profile-legend-trophy';
  const artwork=levelRewardImage(LEGEND_LEVEL);
  const content=document.createElement('div');
  const title=document.createElement('strong');title.textContent=LEGEND_TITLE;
  const level=document.createElement('small');level.textContent='Trophée du niveau '+LEGEND_LEVEL;
  content.append(title,level);
  if(!pet.deceasedAt){
   const action=document.createElement('button');
   action.type='button';action.className='call-button';
   action.dataset.placeLegend='';
   action.textContent=legendPlaced?'Retirer le trophée du salon':'Poser le trophée au salon';
   action.addEventListener('click',onToggleLegend);
   const actions=document.createElement('div');actions.className='contest-trophy-actions';actions.append(action);content.append(actions);
  }
  row.append(artwork,content);rows.push(row);
 }
 for(const [id,event] of eventsFor(pet.species)){
  const record=pet.profile.contests?.[id];
  if(!record)continue;
  const row=document.createElement('li');
  row.className='contest-trophy';
  const medal=medalFor(record.bestPlace);
  if(medal){row.dataset.place=String(record.bestPlace);row.append(ribbon(record.bestPlace,id===BEAUTY_EVENT_ID));}
  const content=document.createElement('div');
  const title=document.createElement('strong');title.textContent=event.label;
  const rank=document.createElement('span');
  rank.className='contest-trophy-rank';
  rank.textContent=placementLabel(record.bestPlace);
  const score=document.createElement('small');
  score.textContent='Meilleur score · '+contestScoreLabel(record.bestScore);
  content.append(title,rank,score);
  if(id===BEAUTY_EVENT_ID){
   const entries=document.createElement('small');entries.textContent=record.entries+(record.entries===1?' participation':' participations');
   content.append(entries);
  }
  if(record.medals?.length){
   const ribbons=document.createElement('div');ribbons.className='contest-trophy-actions';
   for(const place of record.medals){
    const worn=wornRibbon?.eventId===id&&wornRibbon.place===place;
    const button=document.createElement('button');button.type='button';button.className='call-button';
    button.dataset.wearRibbon=id+':'+place;
    button.textContent=(worn?'Retirer le ':'Équiper le ')+ribbonLabels[place].toLowerCase();
    button.disabled=Boolean(pet.deceasedAt);
    button.addEventListener('click',()=>onToggleRibbon(id,place));
    ribbons.append(button);
   }
   content.append(ribbons);
  }
  row.append(content);
  rows.push(row);
 }
 list.replaceChildren(...rows);
 if(focusLegend)list.querySelector('[data-place-legend]')?.focus({preventScroll:true});
 list.hidden=!rows.length;
 empty.hidden=rows.length>0;
}

export function renderBeautyProfile(score,grid,pet){
 score.textContent=contestScoreLabel(Math.min(100,beautyScore(pet)));
 const metrics=beautyCriteria(pet).map(({label,value,weight})=>[label+' · '+weight+' % du score',Math.round(value)+' %']);
 metrics.push(['Accessoires portés','+'+beautyAccessoryBonus(pet)+' pts sur '+BEAUTY_ACCESSORY_MAX]);
 grid.replaceChildren(...metrics.map(([label,value])=>{
  const cell=document.createElement('div');
  const title=document.createElement('small');
  title.textContent=label;
  const amount=document.createElement('strong');
  amount.textContent=value;
  cell.append(title,amount);return cell;
 }));
}
