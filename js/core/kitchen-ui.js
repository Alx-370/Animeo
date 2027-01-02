import {kitchenBlock,MIX_COUNT,recipesFor} from '../game/kitchen.js';
import {NEEDS} from '../game/pet.js?rev=paliers';

/** @typedef {import('../game/kitchen.js').KitchenRecipe} KitchenRecipe */

const getById=id=>document.getElementById(id);
const artwork=recipe=>new URL('../../assets/kitchen/'+(recipe.artwork??recipe.id)+'.webp',import.meta.url).href;

function showEffects(list,effects){
 list.replaceChildren(...Object.entries(effects).map(([key,value])=>{
  const badge=document.createElement('li');
  badge.textContent=NEEDS[key][0]+' +'+value;
  return badge;
 }));
}

export function mountKitchen({getHouse,getPet,isOutside,openModal,servePrepared,toast}){
 const dialog=getById('kitchenDialog'),menu=getById('kitchenMenu'),stage=getById('kitchenStage');
 const list=getById('kitchenRecipes'),tray=getById('kitchenIngredients'),progress=getById('kitchenProgress');
 const status=getById('kitchenStatus'),mix=getById('kitchenMix'),serve=getById('kitchenServe');
 const back=getById('kitchenBack'),close=dialog.querySelector('.dialog-head button');
 const blocked=getById('kitchenBlock'),wallet=getById('kitchenWallet'),stageImage=getById('kitchenRecipeImage');
 let recipe,preparation,working=false;
 /** @type {{choice: KitchenRecipe, button: HTMLButtonElement, note: HTMLParagraphElement, card: HTMLElement}[]} */
 let cards=[];

 function refreshMenu(){
  const house=getHouse(),pet=getPet();
  const reason=kitchenBlock(house,pet)||(isOutside()?'Rentre au salon pour pouvoir cuisiner.':'');
  if(blocked.textContent!==reason)blocked.textContent=reason;
  blocked.hidden=!reason;
  const points=house.wallet+' pts';
  if(wallet.textContent!==points)wallet.textContent=points;
  for(const {choice,button,note} of cards){
   const detail=reason?'':kitchenBlock(house,pet,choice);
   if(note.textContent!==detail)note.textContent=detail;
   note.hidden=!detail;
   button.disabled=Boolean(reason||detail);
   if(button.disabled)button.setAttribute('aria-describedby',reason?blocked.id:note.id);
   else button.removeAttribute('aria-describedby');
  }
 }

 function renderMenu(focus=false){
  const pet=getPet();
  recipe=null;preparation=null;
  getById('kitchenCompanion').textContent='Pour '+pet.name;
  menu.hidden=false;stage.hidden=true;
  cards=recipesFor(pet.species).map(choice=>{
   const card=document.createElement('article');card.className='kitchen-recipe';
   const image=document.createElement('img');image.className='kitchen-recipe-image';
   image.alt='';image.width=image.height=320;image.decoding='async';image.src=artwork(choice);
   const summary=document.createElement('div');summary.className='kitchen-recipe-summary';
   const title=document.createElement('h3');title.textContent=choice.name;
   const ingredients=document.createElement('p');ingredients.className='muted';ingredients.textContent=choice.ingredients.join(' · ');
   const effects=document.createElement('ul');effects.className='kitchen-effects';showEffects(effects,choice.effects);
   const button=document.createElement('button');button.type='button';button.className='primary';
   button.textContent='Préparer · '+choice.price+' pts';
   button.setAttribute('aria-label','Préparer '+choice.name+' pour '+choice.price+' points');
   button.addEventListener('click',()=>start(choice,pet.id));
   const note=document.createElement('p');note.className='kitchen-block';note.id='kitchen-block-'+choice.id;note.hidden=true;
   summary.append(title,ingredients,effects);
   card.append(image,summary,button,note);
   return {choice,button,note,card};
  });
  list.replaceChildren(...cards.map(({card})=>card));
  refreshMenu();
  if(focus)(list.querySelector('button:not(:disabled)')??close).focus({preventScroll:true});
 }

 /**
  * @param {KitchenRecipe} choice La recette sélectionnée
  * @param {string} petId L’identifiant du compagnon qui recevra le plat
  */
 function start(choice,petId){
  recipe=choice;
  preparation={recipe:choice.id,petId,ingredients:[],mixed:0};
  menu.hidden=true;stage.hidden=false;
  status.textContent='';
  getById('kitchenRecipeTitle').textContent=choice.name;
  stageImage.src=artwork(choice);
  showEffects(getById('kitchenRecipeEffects'),choice.effects);
  serve.textContent='Servir · '+choice.price+' pts';
  renderStage();
 }

 function renderStage(){
  const next=recipe.ingredients[preparation.ingredients.length];
  progress.max=recipe.ingredients.length+MIX_COUNT;
  progress.value=preparation.ingredients.length+preparation.mixed;
  tray.hidden=!next;
  mix.hidden=Boolean(next)||preparation.mixed===MIX_COUNT;
  serve.hidden=progress.value<progress.max;
  if(next){
   getById('kitchenStep').textContent='Ingrédient à ajouter · '+next;
   /** @type {string[]} */
   const options=[...new Set(recipesFor(recipe.species).flatMap(option=>option.ingredients))];
   options.sort((a,b)=>a.localeCompare(b,'fr'));
   tray.replaceChildren(...options.map(ingredient=>{
    const button=document.createElement('button');button.type='button';button.textContent=ingredient;
    button.disabled=preparation.ingredients.includes(ingredient);
    button.addEventListener('click',()=>{
     if(ingredient!==next){status.textContent='Pour cette étape, choisis « '+next+' ».';return;}
     preparation.ingredients.push(ingredient);status.textContent='';renderStage();
    });
    return button;
   }));
   tray.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }else if(!mix.hidden){
   getById('kitchenStep').textContent='Mélange le plat · '+preparation.mixed+' / '+MIX_COUNT;
   mix.focus({preventScroll:true});
  }else{
   getById('kitchenStep').textContent='Le plat est prêt pour '+getPet().name+'.';
   serve.focus({preventScroll:true});
  }
 }

 mix.addEventListener('click',()=>{
  if(!preparation||mix.hidden)return;
  preparation.mixed++;renderStage();
 });
 back.addEventListener('click',()=>{status.textContent='';renderMenu(true);});
 dialog.addEventListener('cancel',event=>{if(working)event.preventDefault();});
 serve.addEventListener('click',async()=>{
  if(!preparation||working||serve.hidden)return;
  working=true;serve.disabled=true;back.disabled=true;close.disabled=true;
  try{
   await servePrepared(preparation,recipe);
  }catch(error){
   const message=error.message||'Le plat n’a pas pu être servi.';
   if(dialog.open)status.textContent=message;
   else toast(message);
  }
  finally{working=false;serve.disabled=false;back.disabled=false;close.disabled=false;}
 });

 return {
  open(){status.textContent='';renderMenu();openModal(dialog);},
  refresh(){if(dialog.open&&!menu.hidden)refreshMenu();},
  isBusy:()=>working
 };
}
