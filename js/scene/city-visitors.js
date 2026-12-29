const NAMES={
 park:['Noisette','Biscotte','Sésame','Plume','Myrtille','Cèdre','Prune','Trèfle','Robin','Pépine'],
 beach:['Écume','Nacre','Marin','Corail','Dune','Galopin','Perle','Voile','Pompom','Mousse'],
 square:['Mistral','Jazz','Pixel','Pilou','Amande','Cannelle','Pollen','Nuage','Tango','Rio']
};

export function drawVisitorGroup(place,previous,family,random=Math.random){
 const normalize=name=>name.trim().toLocaleLowerCase('fr');
 const excluded=new Set([...previous,...family].map(normalize));
 const available=(NAMES[place]??[]).filter(name=>!excluded.has(normalize(name)));
 const species=['cat','dog','pony'];
 const count=Math.min(random()<.5?2:3,available.length);
 const visitors=Array.from({length:count},()=>({
  name:available.splice(Math.floor(random()*available.length),1)[0],
  species:species.splice(Math.floor(random()*species.length),1)[0]
 }));
 const firstNonCat=visitors.findIndex(visitor=>visitor.species!=='cat');
 if(firstNonCat>0)[visitors[0],visitors[firstNonCat]]=[visitors[firstNonCat],visitors[0]];
 return visitors;
}
