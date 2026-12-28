import {segmentDistance} from './navigation.js?v=13.17';
export const PET_GAP=.035;
// Conservative circular footprint: body and head, with flexible tails.
export function petRadius(rig){return (rig.species==='pony'?.83:rig.species==='dog'?.78:.46)*Math.max(.35,rig.growth?.factor??1);}
export function petObstacles(rig,rigs,extra=0){
 return rigs.filter(other=>other!==rig).map(other=>({id:'pet:'+other.petId,x:other.root.position.x,z:other.root.position.z,r:petRadius(rig)+petRadius(other)+PET_GAP+extra,rig:other}));
}
export function canMoveBetweenPets(from,to,obstacles){
 return obstacles.every(c=>{
  const before=Math.hypot(from.x-c.x,from.z-c.z),after=Math.hypot(to.x-c.x,to.z-c.z);
  // If growth or a restored position created an overlap, only allow motion out.
  if(before<c.r-.001){const outward=(from.x-c.x)*(to.x-from.x)+(from.z-c.z)*(to.z-from.z);return after>before+.000001&&outward>=-.000001;}
  return segmentDistance(from,to,c)>=c.r-.001;
 });
}
