// Screen-space hit tolerance: check the whole finger stroke, not just its end.
// Working in CSS pixels keeps the same comfort at every device pixel ratio.
export function strokeDistance(point,from,to){
 const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;
 const t=len?Math.max(0,Math.min(1,((point.x-from.x)*dx+(point.y-from.y)*dy)/len)):0;
 return Math.hypot(point.x-from.x-t*dx,point.y-from.y-t*dy);
}
export function nearestBrushSample(samples,from,to,radius=30){
 let closest=null,best=Infinity;
 for(const p of samples){if(p.visible===false)continue;const d=strokeDistance(p,from,to);if(d<=radius&&d<best){closest=p;best=d;}}
 return closest;
}
