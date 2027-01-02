"use strict";
const worker=/** @type {ServiceWorkerGlobalScope} */ (self);
const registration=worker.registration;
const PREFIX='compagnons:'+registration.scope+':';
importScripts('./version.js');
const VERSION=globalThis.ANIMEO_VERSION;
const CACHE=PREFIX+'release-'+VERSION;
const LEGACY_CACHE=PREFIX+'v12-install-welcome-v13-garden-expansions-adoption-layout';
const SCOPE=new URL(registration.scope);
const INDEX=new URL('index.html',SCOPE);
const VERSION_FILE=new URL('version.js',SCOPE);
const READY=new URL('.animeo-release-ready',SCOPE);
const ASSETS=['./js/scene/boarding.js','./js/scene/boarding-yard.js','./index.html','./version.js','./js/core/updates.js','./js/core/preferences.js?rev=parametres','./js/core/scene-display.js?rev=vue-iphone','./js/core/audio.js','./assets/audio/jardin.wav','./assets/audio/confirmation.wav','./manifest.webmanifest','./css/app.css?rev=activites-place','./css/menu-palettes.css','./css/settings.css','./css/daily-rewards.css?rev=cartes-missions','./css/shop.css?rev=apercu-agrandi','./css/kitchen.css?rev=recettes','./css/contests.css?rev=sans-interactions','./css/profile-map.css?rev=actions-lieux','./js/core/city-map.js?rev=sorties-ville-groupe','./js/scene/city-areas.js?rev=activites-place','./js/scene/new-year-fireworks.js?rev=activites-place','./js/scene/city-visitors.js?rev=especes','./js/game/city-activities.js?rev=controle-jouet','./assets/town-map-pension.jpg','./js/core/contest-ui.js?rev=gains-activites','./js/scene/contest-arena.js?rev=rubans-portes','./js/scene/contest-podium.js?rev=rubans-portes','./js/scene/contest-ribbon.js','./js/core/kitchen-ui.js','./js/game/kitchen.js','./assets/shop/kitchen.png','./assets/shop/bathroom.png','./assets/shop/bath-brush.png','./assets/shop/bath-towels.png','./assets/shop/bath-tiles.png','./assets/kitchen/chicken.webp','./assets/kitchen/fish-broth.webp','./assets/kitchen/turkey.webp','./assets/kitchen/chicken-rice.webp','./assets/kitchen/hay-carrot.webp','./assets/kitchen/soaked-fibres.webp','./assets/install-welcome.jpg?rev=lapin','./assets/shop/bowls.png','./assets/shop/bed.png','./assets/shop/season-fir.png','./assets/shop/season-newyear-star.png','./assets/shop/season-midnight-hat.png','./assets/shop/season-bell.png','./assets/shop/season-egg-charm.png','./assets/shop/season-pumpkin-charm.png','./assets/shop/season-eggs.png','./assets/shop/season-pumpkin.png','./assets/shop/pendentif-aurore.png','./assets/shop/couchage-aurore.png','./assets/shop/couchage-aurore-poney.png','./assets/shop/couchage-aurore-lapin.png','./assets/shop/rabbit-carrot-ribbon.png','./assets/shop/rabbit-flower-clip.png','./assets/shop/trophee-compagnon-legendaire.png','./assets/shop/toys.png','./assets/shop/ball-mint.png','./assets/shop/toy-cat-mouse.png','./assets/shop/toy-cat-yarn.png','./assets/shop/toy-dog-bone.png','./assets/shop/toy-dog-ring.png','./assets/shop/toy-pony-handle.png','./assets/shop/toy-pony-cube.png','./assets/shop/toy-rabbit-wicker-ball.png','./assets/shop/toy-rabbit-chew.png','./assets/shop/ball-berry.png','./assets/shop/garden-flowers.png','./assets/shop/garden-fountain.png','./assets/shop/garden-pergola.png','./assets/shop/litter-tray.png','./assets/shop/waste-picker.png','./assets/shop/stable-kit.png','./assets/shop/collar.png','./assets/shop/bandana.png','./assets/shop/medallion.png','./assets/shop/bow-tie.png','./assets/shop/pearl-collar.png','./assets/shop/pony-rosette.png','./assets/shop/moon-collar.png','./assets/shop/rose-bow.png','./assets/shop/ivory-halter.png','./assets/shop/emerald-pad.png','./assets/shop/harness.png','./assets/shop/halter.png','./assets/shop/saddle-pad.png','./assets/shop/saddle.png','./assets/shop/groom.png','./assets/shop/rug.png','./assets/shop/plant.png','./assets/shop/cushion.png','./assets/shop/extension-1.png','./assets/shop/extension-2.png','./assets/shop/garden-kennel.png','./assets/shop/garden-tunnel.png','./assets/shop/garden-cat-tree.png','./assets/shop/garden-agility.png','./assets/shop/garden-birdbath.png','./assets/shop/garden-lavender.png','./assets/shop/extension-3.png','./assets/shop/extension-4.png','./assets/cat-adoption.jpg','./assets/cat-adoption-gray.jpg','./assets/cat-adoption-white.jpg','./assets/cat-adoption-ginger.jpg','./assets/cat-adoption-brown.jpg','./assets/dog-adoption.jpg','./assets/dog-adoption-cream.jpg','./assets/dog-adoption-darkgold.jpg','./js/scene/rabbit.js','./assets/rabbit-adoption.jpg','./assets/rabbit-adoption-gray.jpg','./assets/rabbit-adoption-white.jpg','./assets/pony-adoption.jpg','./assets/pony-adoption-bay.jpg','./assets/pony-adoption-black.jpg','./assets/pony-adoption-gray.jpg','./assets/pony-adoption-palomino.jpg','./assets/pony-adoption-short.jpg','./assets/pony-adoption-tousled.jpg','./assets/pony-adoption-bay-short.jpg','./assets/pony-adoption-bay-tousled.jpg','./assets/pony-adoption-black-short.jpg','./assets/pony-adoption-black-tousled.jpg','./assets/pony-adoption-gray-short.jpg','./assets/pony-adoption-gray-tousled.jpg','./assets/pony-adoption-palomino-short.jpg','./assets/pony-adoption-palomino-tousled.jpg','./js/scene/model-download.js?v=13.17','./js/scene/model-metadata.js?v=13.17','./vendor/pako-inflate.js','./assets/icon.png','./assets/icon-192.png','./js/main.js?rev=cartes-missions','./js/core/room-customization-ui.js?rev=apercu-agrandi','./js/game/room-customization.js?rev=jouets-salon','./js/scene/room-finishes.js?rev=selection-3d','./js/scene/finish-preview.js?rev=atelier-camera','./js/config.js','./js/core/storage.js?v=13.17','./js/core/storage.js?rev=missions-connexion','./js/core/save-transfer.js','./js/core/daily-ui.js?rev=cartes-missions','./js/game/daily.js?v=13.17','./js/game/daily.js?rev=rail-quetes','./js/game/local-day.js','./js/core/photo-storage.js?v=13.17','./js/core/photo-album.js?rev=album','./js/core/platform.js?v=13.17','./js/core/push.js?v=13.17','./js/game/pet.js?rev=paliers','./js/game/levels.js','./js/game/seasonal-events.js?rev=rail-quetes','./js/scene/salon-rewards.js?rev=geometries-fetes','./js/scene/year-mark.js','./js/core/level-reward-art.js?rev=pendentif','./js/game/profile.js?v=13.17','./js/game/personality.js?v=13.17','./js/game/training.js?v=13.17','./js/game/contests.js?v=13.17','./js/game/cleanliness.js?rev=sommeil','./js/game/health.js?v=13.17','./js/game/catalog.js?v=13.17','./js/game/catalog.js?rev=jouets','./js/game/catalog.js?rev=boutique-jouets','./js/scene/species-toys.js?rev=finitions-jouets','./js/game/household.js?v=13.17','./js/game/household.js?rev=catalogue-type','./js/scene/animal-scene.js?rev=ciel-etoile','./js/scene/cleaning.js?rev=litiere-visite','./js/scene/coat-dirt.js?v=13.17','./js/scene/accessories.js?rev=chapeau-volume','./js/scene/room.js?v=13.17','./js/scene/room.js?rev=lampe-haute','./js/scene/animations.js?rev=litiere','./js/scene/lighting.js?rev=ciel-etoile','./js/scene/window-view.js','./js/scene/weather.js?rev=meteo-saison','./js/scene/scene-photo.js?v=13.17','./js/scene/care-effects.js?rev=gouttes-douche','./js/scene/rig.js?v=13.17','./js/scene/rig.js?rev=chapeau-volume','./js/scene/navigation.js?v=13.17','./js/scene/animal-avoidance.js?v=13.17','./js/scene/social-play.js?rev=litiere-visite','./js/scene/grooming.js?v=13.17','./js/scene/ball.js?v=13.17','./js/scene/feeding.js?v=13.17','./vendor/three.module.js','./vendor/three.core.js','./vendor/addons/loaders/GLTFLoader.js','./vendor/addons/utils/BufferGeometryUtils.js','./vendor/addons/utils/SkeletonUtils.js','./vendor/addons/geometries/RoundedBoxGeometry.js'];
/** @param {Cache} cache */
async function cacheRelease(cache){
 for(let i=0;i<ASSETS.length;i+=4){
  await cache.addAll(ASSETS.slice(i,i+4).map(path=>new Request(path,{cache:'reload'})));
 }
 const version=await cache.match(VERSION_FILE.href);
 if((await version?.text())?.trim()!==("globalThis.ANIMEO_VERSION = '"+VERSION+"';")){
  throw new Error('Publication incomplète.');
 }
 await cache.put(READY.href,new Response(VERSION));
}

worker.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 if(await cache.match(READY.href))return;
 try{
  await cacheRelease(cache);
 }catch(error){
  await caches.delete(CACHE);
  throw error;
 }
})()));

worker.addEventListener('message',event=>{
 // noinspection SpellCheckingInspection
 if(event.data?.type==='ANIMEO_VERSION'){
  event.ports[0]?.postMessage(VERSION);
 }
 // noinspection SpellCheckingInspection
 if(event.data?.type==='ANIMEO_ACTIVATE'&&event.data.version===VERSION){
  event.waitUntil(worker.skipWaiting());
 }
});

function obsoleteCache(key){
 if(!key.startsWith(PREFIX)||key===CACHE)return false;
 if(key===LEGACY_CACHE)return true;
 const name=key.slice(PREFIX.length);
 const version=/^release-(\d+(?:\.\d+){0,2})$/.exec(name)?.[1]??/^v(\d+)-[\w-]+$/.exec(name)?.[1];
 if(!version)return false;
 const previous=version.split('.').map(Number),current=VERSION.split('.').map(Number);
 for(let i=0;i<3;i++){
  const difference=(previous[i]??0)-(current[i]??0);
  if(difference)return difference<0;
 }
 return false;
}

worker.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(obsoleteCache).map(key=>caches.delete(key)));
 await worker.clients.claim();
})()));

worker.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==SCOPE.origin||!url.href.startsWith(SCOPE.href))return;
 if(url.pathname===VERSION_FILE.pathname&&url.searchParams.has('latest'))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(request.mode==='navigate'){
   // An open version keeps its matching HTML and modules until activation.
   if(url.pathname===SCOPE.pathname||url.pathname===INDEX.pathname){
    return await cache.match(INDEX.href)||fetch(request);
   }
   try{return await fetch(request);}catch{return await cache.match(INDEX.href);}
  }
  if(url.pathname===new URL('js/config.js',SCOPE).pathname){
   try{
    const live=await fetch(request);
    if(live.ok)await cache.put(request,live.clone());
    return live;
   }catch{return await cache.match(request);}
  }
  return await cache.match(request)||fetch(request);
 })());
});
worker.addEventListener('push',event=>{let payload={};try{payload=event.data?.json()||{};}catch{}event.waitUntil(registration.showNotification('Animéo',{body:typeof payload.body==='string'?payload.body:'Ton compagnon a besoin de toi !',icon:'./assets/icon-192.png',badge:'./assets/icon-192.png',tag:'compagnons-care',data:{path:'./'}}));});
worker.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const url=SCOPE.href;for(const client of await worker.clients.matchAll({type:'window',includeUncontrolled:true})){if(client.url.startsWith(url))return client.focus();}return worker.clients.openWindow(url);})());});
