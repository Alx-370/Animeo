const PLACES={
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

export function mountCityMap({openModal,getTravel,travel,hasGroup}){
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

 function refresh(){
  const atHome=selected==='home';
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
  open(location){select(Object.hasOwn(PLACES,location)?location:'home');openModal(dialog);},
  refresh(){if(dialog.open)refresh();}
 };
}
