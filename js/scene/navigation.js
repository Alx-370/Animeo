// Floor visibility graph for round bowls and padded rectangular furniture footprints.
export function segmentDistance(a,b,c){const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/den)):0;return Math.hypot(a.x+t*dx-c.x,a.z+t*dz-c.z);}
export function pointBlocked(p,c){return c.shape==='rect'?p.x>c.minX+.001&&p.x<c.maxX-.001&&p.z>c.minZ+.001&&p.z<c.maxZ-.001:Math.hypot(p.x-c.x,p.z-c.z)<c.r-.001;}
function hitsRect(a,b,c){
 let lo=0,hi=1;
 for(const [key,min,max] of [['x',c.minX+.001,c.maxX-.001],['z',c.minZ+.001,c.maxZ-.001]]){
  const d=b[key]-a[key];if(Math.abs(d)<1e-10){if(a[key]<=min||a[key]>=max)return false;continue;}
  const t1=(min-a[key])/d,t2=(max-a[key])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>=hi)return false;
 }
 return hi>0&&lo<1;
}
export function clearSegment(a,b,obstacles){return obstacles.every(c=>c.shape==='rect'?!hitsRect(a,b,c):segmentDistance(a,b,c)>=c.r-.001);}
const inBounds=(p,b)=>p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function borderPoints(c,y,p,extra=.075){
 if(c.shape==='rect'){
  const l=c.minX-extra,r=c.maxX+extra,t=c.minZ-extra,b=c.maxZ+extra,x=clamp(p.x,l,r),z=clamp(p.z,t,b);
  return [[l,t],[l,b],[r,t],[r,b],[l,z],[r,z],[x,t],[x,b]].map(([x,z])=>({x,z,y}));
 }
 const angle=Math.atan2(p.z-c.z,p.x-c.x);
 return Array.from({length:16},(_,i)=>{const a=angle+i*Math.PI/8;return {x:c.x+Math.cos(a)*(c.r+extra),z:c.z+Math.sin(a)*(c.r+extra),y};});
}
export function nearestFree(point,obstacles,bounds){
 const p={x:clamp(point.x,bounds.minX,bounds.maxX),z:clamp(point.z,bounds.minZ,bounds.maxZ),y:point.y};
 const free=q=>inBounds(q,bounds)&&!obstacles.some(c=>pointBlocked(q,c));
 if(free(p))return p;
 const candidates=obstacles.flatMap(c=>borderPoints(c,p.y,p,.065)).filter(free);
 // A bounded grid fallback handles overlapping padded obstacles and furniture at walls.
 if(!candidates.length)for(let x=bounds.minX;x<=bounds.maxX;x+=.20)for(let z=bounds.minZ;z<=bounds.maxZ;z+=.20){const q={x,z,y:p.y};if(free(q))candidates.push(q);}
 candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 return candidates[0]||p;
}
export function floorPath(start,end,obstacles,bounds){
 if(obstacles.some(c=>pointBlocked(end,c)))return [];
 const trapped=obstacles.filter(c=>pointBlocked(start,c));
 if(trapped.length){
  // Leaving a served bowl or an old position inside newly equipped furniture is allowed,
  // but no new obstacle can be crossed during that exit.
  const other=obstacles.filter(c=>!trapped.includes(c));
  const options=trapped.flatMap(c=>borderPoints(c,start.y??end.y,start,.065)).filter(p=>inBounds(p,bounds)&&!obstacles.some(o=>pointBlocked(p,o))&&clearSegment(start,p,other));
  options.sort((a,b)=>Math.hypot(a.x-start.x,a.z-start.z)-Math.hypot(b.x-start.x,b.z-start.z));
  for(const p of options){const rest=floorPath(p,end,obstacles,bounds);if(rest.length)return [p,...rest];}
  return [];
 }
 if(clearSegment(start,end,obstacles))return [end];
 const valid=p=>inBounds(p,bounds)&&!obstacles.some(c=>pointBlocked(p,c));
 const nodes=[start,end];
 for(const c of obstacles)for(const p of borderPoints(c,end.y,end))if(valid(p))nodes.push(p);
 const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),seen=new Set();dist[0]=0;
 for(let k=0;k<nodes.length;k++){
  let a=-1;for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&(a<0||dist[i]<dist[a]))a=i;
  if(a<0||!Number.isFinite(dist[a]))break;if(a===1)break;seen.add(a);
  for(let b=1;b<nodes.length;b++){if(b===a||seen.has(b)||!clearSegment(nodes[a],nodes[b],obstacles))continue;const d=dist[a]+Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z);if(d<dist[b]){dist[b]=d;prev[b]=a;}}
 }
 if(!Number.isFinite(dist[1]))return [];
 const path=[];for(let i=1;i>0;i=prev[i])path.unshift(nodes[i]);return path;
}
