import {eventsFor,medalFor} from '../game/contests.js?v=13.17';

const scoreFormat=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
export const contestScoreLabel=score=>scoreFormat.format(score)+' / 100';
export const contestRank=place=>place===1?'1re place':place+'e place';
const ribbonLabels={1:'Ruban d’or',2:'Ruban d’argent',3:'Ruban de bronze'};
const placementLabel=place=>contestRank(place)+(ribbonLabels[place]?' · '+ribbonLabels[place]:'');

function ribbon(place){
 const award=document.createElement('span');
 award.className='contest-ribbon';
 award.dataset.place=String(place);
 award.setAttribute('aria-hidden','true');
 const seal=document.createElement('span');
 seal.className='contest-ribbon-seal';
 const rank=document.createElement('span');
 rank.textContent=String(place);
 seal.append(rank);
 award.append(seal);
 return award;
}

export function renderPodium(list){
 list.replaceChildren(...[1,2,3].map(place=>{
  const item=document.createElement('li');
  const label=document.createElement('strong');
  label.textContent=medalFor(place).label;
  const rank=document.createElement('span');
  rank.textContent=contestRank(place);
  item.append(ribbon(place),label,rank);
  return item;
 }));
}

export function renderContestResult(dialog,result){
 const award=dialog.querySelector('#contestAward');
 const summary=dialog.querySelector('#contestSummary');
 const medal=medalFor(result.place);
 award.replaceChildren(...(medal?[ribbon(result.place)]:[]));
 award.hidden=!medal;
 const banner=summary.closest('.contest-result-banner');
 banner.dataset.place=String(result.place);
 summary.textContent=placementLabel(result.place);
 dialog.querySelector('#contestResultScore').textContent='Score · '+contestScoreLabel(result.score);
 dialog.querySelector('#contestReward').textContent=result.earned?'+'+result.earned+' points gagnés':
  medal?'Les points sont attribués lors d’un nouveau meilleur podium.':'Le dressage améliore les chances d’atteindre le podium.';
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
  if(entry.player){
   const caption=document.createElement('small');caption.textContent='Ton compagnon';player.append(caption);
  }
  const score=document.createElement('strong');
  score.textContent=contestScoreLabel(entry.score);
  row.append(position,player,score);
  return row;
 }));
 const section=dialog.querySelector('#contestResult');
 section.hidden=false;
 summary.focus({preventScroll:true});
 section.scrollIntoView({block:'nearest'});
}

export function renderTrophies(list,empty,pet){
 const rows=[];
 for(const [id,event] of eventsFor(pet.species)){
  const record=pet.profile.contests?.[id];
  if(!record)continue;
  const row=document.createElement('li');
  row.className='contest-trophy';
  const medal=medalFor(record.bestPlace);
  if(medal){row.dataset.place=String(record.bestPlace);row.append(ribbon(record.bestPlace));}
  const content=document.createElement('div');
  const title=document.createElement('strong');title.textContent=event.label;
  const rank=document.createElement('span');
  rank.className='contest-trophy-rank';
  rank.textContent=placementLabel(record.bestPlace);
  const score=document.createElement('small');
  score.textContent='Meilleur score · '+contestScoreLabel(record.bestScore);
  content.append(title,rank,score);
  row.append(content);
  rows.push(row);
 }
 list.replaceChildren(...rows);
 list.hidden=!rows.length;
 empty.hidden=rows.length>0;
}
