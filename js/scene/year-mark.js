import {BoxGeometry,BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,MeshStandardMaterial} from '../../vendor/three.module.js';

const segments=[
 [0,.5,.5,.07], [.25,.25,.07,.45], [.25,-.25,.07,.45], [0,-.5,.5,.07],
 [-.25,-.25,.07,.45], [-.25,.25,.07,.45], [0,0,.5,.07]
];
const digits=[[0,1,6,4,3],[0,1,2,3,4,5],[0,1,6,4,3],[0,1,2]];
const greetingLetters={
 B:[[[0,0],[0,1],[.43,1],[.61,.87],[.61,.66],[.45,.52],[0,.52]],[[.45,.52],[.65,.39],[.65,.15],[.45,0],[0,0]]],
 O:[[[.12,0],[0,.15],[0,.85],[.12,1],[.52,1],[.65,.85],[.65,.15],[.52,0],[.12,0]]],
 N:[[[0,0],[0,1],[.65,0],[.65,1]]],
 E:[[[.65,1],[0,1],[0,0],[.65,0]],[[0,.52],[.52,.52]]],
 A:[[[0,0],[.27,1],[.38,1],[.65,0]],[[.13,.42],[.52,.42]]]
};
greetingLetters['É']=[...greetingLetters.E,[[.25,1.14],[.47,1.36]]];

export function mark2027(group,color,y,z,size){
 const material=new MeshStandardMaterial({color,roughness:.64});
 for(const [index,digit] of digits.entries()){
  for(const segment of digit){
   const [x,dy,width,height]=segments[segment];
   const bar=new Mesh(new BoxGeometry(width*size,height*size,.045*size),material);
   bar.position.set((x+(index-1.5)*.81)*size,y+dy*size,z);
   group.add(bar);
  }
 }
}

export function markNewYearGreeting(group,color,y,z,size){
 const message='BONNE ANNÉE',advance=.80;
 const origin=-(message.length*advance-.15)/2;
 const vertices=[];
 for(const [index,letter] of [...message].entries()){
  for(const path of greetingLetters[letter]??[]){
   for(let i=1;i<path.length;i++){
    const [x0,y0]=path[i-1],[x1,y1]=path[i];
    const length=Math.hypot(x1-x0,y1-y0),dx=(x1-x0)*.05/length,dy=(y1-y0)*.05/length;
    const a=[x0-dx-dy,y0-dy+dx],b=[x0-dx+dy,y0-dy-dx];
    const c=[x1+dx+dy,y1+dy-dx],d=[x1+dx-dy,y1+dy+dx];
    for(const [x,letterY] of [a,b,c,a,c,d]){
     vertices.push((origin+index*advance+x)*size,y+letterY*size,z);
    }
   }
  }
 }
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
 group.add(new Mesh(geometry,new MeshBasicMaterial({color,toneMapped:false})));
}
