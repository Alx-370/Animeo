import * as T from '../../vendor/three.module.js';

const METALS=[
 {metal:'#e3ae50',edge:'#93632e'},
 {metal:'#bbced9',edge:'#567587'},
 {metal:'#d68b66',edge:'#96523b'}
];
export const ribbonMetal=place=>METALS[place-1];

function makeRibbon(metal,edge){
 const group=new T.Group();
 const main=new T.MeshStandardMaterial({color:metal,roughness:.48,metalness:.18});
 const border=new T.MeshStandardMaterial({color:edge,roughness:.54});
 const satin=new T.Shape();
 satin.moveTo(-.048,.025);satin.lineTo(.048,.025);satin.lineTo(.048,-.184);
 satin.lineTo(0,-.153);satin.lineTo(-.048,-.184);satin.closePath();
 const tailGeometry=new T.ShapeGeometry(satin);
 for(const side of [-1,1]){
  const tail=new T.Mesh(tailGeometry,border);
  tail.position.set(side*.037,-.055,0);tail.rotation.z=side*.29;group.add(tail);
 }
 const folds=new T.Shape();
 for(let i=0;i<48;i++){
  const angle=i*Math.PI/24,r=i%2?.129:.15;
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
  if(i===0)folds.moveTo(x,y);else folds.lineTo(x,y);
 }
 folds.closePath();
 const rosette=new T.Mesh(new T.ShapeGeometry(folds),main);rosette.position.z=.006;group.add(rosette);
 const rim=new T.Mesh(new T.RingGeometry(.094,.108,32),border);rim.position.z=.009;group.add(rim);
 const center=new T.Mesh(new T.CircleGeometry(.092,32),main);center.position.z=.01;group.add(center);
 return group;
}

function makeBeautyRibbon(metal,edge){
 const group=new T.Group();
 const satin=new T.MeshStandardMaterial({color:'#a687b9',roughness:.65});
 const petalMaterial=new T.MeshStandardMaterial({color:'#eed9f1',roughness:.5});
 const ringMaterial=new T.MeshStandardMaterial({color:edge,roughness:.45,metalness:.18});
 const centerMaterial=new T.MeshStandardMaterial({color:metal,roughness:.4,metalness:.24});
 const vane=new T.Shape();
 vane.moveTo(-.036,0);vane.quadraticCurveTo(-.032,-.10,-.060,-.22);
 vane.lineTo(.003,-.197);vane.lineTo(.041,-.242);vane.quadraticCurveTo(.067,-.12,.036,0);vane.closePath();
 const tailGeometry=new T.ShapeGeometry(vane);
 for(const side of [-1,1]){
  const tail=new T.Mesh(tailGeometry,satin);
  tail.position.set(side*.038,-.049,0);tail.rotation.z=side*.19;group.add(tail);
 }
 const petalGeometry=new T.SphereGeometry(1,12,8);
 for(let index=0;index<8;index++){
  const angle=index*Math.PI/4;
  const petal=new T.Mesh(petalGeometry,petalMaterial);
  petal.name='beauty-ribbon-petal';petal.position.set(-Math.sin(angle)*.106,Math.cos(angle)*.106,.013);
  petal.rotation.z=angle;petal.scale.set(.051,.060,.019);group.add(petal);
 }
 const ring=new T.Mesh(new T.CircleGeometry(.098,32),ringMaterial);
 ring.position.z=.036;group.add(ring);
 const center=new T.Mesh(new T.CircleGeometry(.079,32),centerMaterial);
 center.position.z=.038;group.add(center);
 return group;
}

export function createRibbonModel(place,beauty=false){
 const {metal,edge}=ribbonMetal(place);
 return beauty?makeBeautyRibbon(metal,edge):makeRibbon(metal,edge);
}

export function ribbonBandColors(place,beauty=false){
 return beauty?{metal:'#a687b9',edge:'#eed9f1'}:ribbonMetal(place);
}
