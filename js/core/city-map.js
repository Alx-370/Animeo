import {watchBoarding} from '../scene/boarding.js';
import {availableAdoption,boardingDepositBlock} from '../game/household.js?rev=catalogue-type';
import {capacity,SPECIES} from '../game/catalog.js?rev=boutique-jouets';

import {isDeceased} from '../game/health.js?v=13.17';

const PLACES={
 boarding:{action:'Aller à la pension',name:'Pension des compagnons',description:'Ici, tes animaux jouent ensemble et on veille à leurs repas, à leur eau, à leur joie, à leur affection, à leur énergie et à leur hygiène.'},
 home:{
  name:'Maison et jardin',
  description:'Retrouve le salon et le jardin de tes compagnons.'
 },
 park:{
  name:'Parc',
  action:'Aller au parc',
  description:'Des allées ombragées font le tour d’un étang, avec de grandes pelouses entre les arbres.'
 },
 square:{
  name:'Place du village',
  action:'Aller à la place du village',
  description:'Une fontaine au milieu des pavés, entourée de petites maisons aux toits de tuiles.'
 },
 beach:{
  name:'Plage',
  action:'Aller à la plage',
  description:'Une anse de sable et des parasols colorés au bord de l’eau.'
 }
};

export function mountCityMap({openModal,getTravel,travel,hasGroup,getHouse,transfer}){
 const dialog=document.getElementById('cityMap');
 const pins=[...dialog.querySelectorAll('[data-place]')];
 const name=document.getElementById('cityPlaceName');
 const description=document.getElementById('cityPlaceDescription');
 const button=document.getElementById('cityTravel');
 const groupButton=document.getElementById('cityTravelGroup');
 const garden=document.getElementById('cityTravelGarden');
 const salon=document.getElementById('cityTravelSalon');
 const status=document.getElementById('cityTravelStatus');
 const groupStatus=document.getElementById('cityTravelGroupStatus');
 let selected='home';
 const panel=document.getElementById('boardingPanel'),roster=document.getElementById('boardingRoster'),note=document.getElementById('boardingStatus');
 let yard=document.getElementById('boardingYard');
 let stopYard=null,yardKey='',listKey='',busy=false;
 function stop(){stopYard?.();stopYard=null;yardKey='';}
 const viewButton=document.getElementById('boardingView');
 function enlarge(active){
  dialog.classList.toggle('boarding-visit',active);
  viewButton.textContent=active?'Revenir à la carte':'Visiter la cour en grand';
  viewButton.setAttribute('aria-pressed',String(active));
 }
 viewButton.addEventListener('click',()=>enlarge(!dialog.classList.contains('boarding-visit')));
 dialog.addEventListener('close',()=>{stop();enlarge(false);});
 function showBoarding(travelReason=''){
  const h=getHouse(),guests=h.boarded??[],living=guests.filter(p=>!isDeceased(p));
  const key=JSON.stringify(living.map(p=>[p.id,p.coat,p.mane]));
  viewButton.hidden=h.pets.length>0;
  if(h.pets.length){stop();yard.hidden=true;enlarge(false);}
  else if(dialog.open&&key!==yardKey){
   stop();yardKey=key;yard.hidden=false;
    const fresh=yard.cloneNode(false);yard.replaceWith(fresh);yard=fresh;
    try{stopYard=watchBoarding(yard,living,message=>{note.textContent=message;});}
    catch{note.textContent='La vue 3D de la pension est indisponible.';}
  }
  const free=capacity(h)-h.pets.filter(p=>!isDeceased(p)).length;
  const signature=JSON.stringify([free,busy,travelReason,h.pets.map(p=>[p.id,p.name,p.deceasedAt,p.health?.returnsAt]),guests.map(p=>[p.id,p.name,...Object.values(p.needs).map(Math.round)])]);
  if(signature===listKey)return;listKey=signature;
  roster.replaceChildren();
  for(const [deposit,animals,title] of [[false,guests,'En pension'],[true,h.pets,'À la maison']]){
   const heading=document.createElement('h4');heading.textContent=title+' ('+animals.length+')';roster.append(heading);
   for(const p of animals){
    const row=document.createElement('div'),label=document.createElement('span'),detail=document.createElement('small'),control=document.createElement('button');
    row.className='boarding-row';label.textContent=p.name+' · '+SPECIES[p.species];
    if(!deposit){detail.textContent=['Repas','Eau','Joie','Affection','Énergie','Hygiène'].map((name,i)=>name+' '+Math.round(p.needs[['food','water','play','love','sleep','wash'][i]])+' %').join(' · ');label.append(detail);}
    control.type='button';control.className='secondary';control.textContent=deposit?'Déposer':'Récupérer';
    const reason=deposit?boardingDepositBlock(h,p):'';
    if(reason){detail.textContent=reason;label.append(detail);}
    control.disabled=busy||Boolean(reason)||!deposit&&!availableAdoption(h);
    control.setAttribute('aria-label',control.textContent+' '+p.name);
    control.onclick=async()=>{
     if(busy)return;busy=true;showBoarding();
     try{await transfer(p.id,deposit);note.textContent=p.name+(deposit?' rejoint la pension.':' rentre à la maison.');}
     catch(error){note.textContent=error.message;}finally{busy=false;showBoarding();}
    };
    row.append(label,control);roster.append(row);
   }
  }
  status.hidden=false;status.textContent=(travelReason?travelReason+' ':'')+(free===0?'Maison complète · Libère une place pour récupérer un compagnon.':free+' place'+(free>1?'s libres':' libre')+' à la maison.');
 }

 function refresh(){
  const atHome=selected==='home';
  panel.hidden=selected!=='boarding';
  if(!panel.hidden){
   garden.hidden=salon.hidden=groupStatus.hidden=true;
   const access=getTravel('boarding'),hasResident=getHouse().pets.length>0;
   button.hidden=!hasResident;button.textContent=access.current?'Tu es à la pension':PLACES.boarding.action;
   button.disabled=access.current||Boolean(access.reason);
   groupButton.hidden=!hasResident||!hasGroup();groupButton.disabled=Boolean(getTravel('boarding',true).reason);
   showBoarding(hasResident?access.reason:'');
   return;
  }
  stop();
  const access=getTravel(atHome?'garden':selected);
  const update=(control,state)=>{control.disabled=Boolean(state.reason)||state.current;};
  button.hidden=atHome;
  groupButton.hidden=atHome||!hasGroup();
  garden.hidden=salon.hidden=!atHome;
  groupStatus.textContent='';
  if(atHome){
   update(garden,access);
   const room=getTravel('room');
   update(salon,room);
   status.textContent=[room.current?'Tu es au salon.':access.current?'Tu es au jardin.':'',access.reason||room.reason].filter(Boolean).join(' ');
  }else{
   button.textContent=PLACES[selected].action;
   update(button,access);
   status.textContent=access.current?'Tu es déjà ici.':access.reason;
   if(!groupButton.hidden){
    const groupAccess=getTravel(selected,true);
    update(groupButton,groupAccess);
    groupStatus.textContent=groupAccess.reason===status.textContent?'':groupAccess.reason;
   }
  }
  status.hidden=!status.textContent;
  groupStatus.hidden=!groupStatus.textContent;
 }
 function select(id){
  selected=id;
  const place=PLACES[id];
  for(const pin of pins)pin.setAttribute('aria-pressed',String(pin.dataset.place===id));
  name.textContent=place.name;
  description.textContent=place.description;
  note.textContent='';listKey='';
  refresh();
 }
 for(const pin of pins)pin.addEventListener('click',()=>select(pin.dataset.place));
 function go(destination,group=false){
  const {reason,current}=getTravel(destination,group);
  if(reason||current){refresh();return;}
  travel(destination,group);
 }
 button.addEventListener('click',()=>go(selected));
 groupButton.addEventListener('click',()=>go(selected,true));
 garden.addEventListener('click',()=>go('garden'));
 salon.addEventListener('click',()=>go('room'));
 return {
  open(location){openModal(dialog);select(Object.hasOwn(PLACES,location)?location:'home');},
  refresh(){if(dialog.open)refresh();}
 };
}
