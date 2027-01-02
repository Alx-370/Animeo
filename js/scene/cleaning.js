
import * as T from '../../vendor/three.module.js';
import {RoundedBoxGeometry} from '../../vendor/addons/geometries/RoundedBoxGeometry.js';
import {isLitterWaste} from '../game/cleanliness.js?rev=sommeil';
import {nearestFree} from './navigation.js?v=13.17';
import {tagFinish} from './room-finishes.js?rev=selection-3d';

export const LITTER = {
 x: -3.16,
 y: .015,
 z: 2.86
};

const spots = {
 room: [
  [-.65, .18],
  [.81, .59],
  [-.85, 1.30],
  [1.39, -.15],
  [.16, -.76]
 ],
 garden: [
  [-.87, 1.45],
  [.71, .66],
  [-2.15, -.82],
  [2.13, 3.0],
  [-.36, -1.98]
 ],
 stable: [
  [4.55, -3.20],
  [5.32, -3.25],
  [4.27, -3.74],
  [4.92, -3.65],
  [5.22, -2.83]
 ]
};

const material = (color, roughness = .85) =>
    new T.MeshStandardMaterial({
     color,
     roughness
    });

function shape(parent, geometry, color, x, y, z) {
 const mesh = new T.Mesh(
     geometry,
     material(color)
 );

 mesh.position.set(x, y, z);
 mesh.castShadow = true;
 mesh.receiveShadow = true;

 parent.add(mesh);

 return mesh;
}

const box = (group, color, w, h, d, x, y, z) =>
    shape(
        group,
        new T.BoxGeometry(w, h, d),
        color,
        x, y, z
    );

const cylinder = (group, color, top, base, h, x, y, z) =>
    shape(
        group,
        new T.CylinderGeometry(top, base, h, 18),
        color,
        x, y, z
    );

const sphere = (group, color, r, x, y, z) =>
    shape(
        group,
        new T.SphereGeometry(r, 16, 10),
        color,
        x, y, z
    );

// ==========================================
// PINCE DE RAMASSAGE
// ==========================================

function scoopJaw(group, side) {
 const jaw = new T.Group();

 jaw.position.set(side * .09, .235, 0);
 jaw.rotation.z = side * .16;

 const profile = new T.Shape();

 profile.moveTo(0, 0);
 profile.lineTo(.027, -.06);
 profile.quadraticCurveTo(.115, -.088, .14, -.145);
 profile.lineTo(.131, -.19);
 profile.lineTo(.052, -.192);
 profile.quadraticCurveTo(.01, -.156, -.023, -.081);
 profile.lineTo(-.022, -.021);
 profile.closePath();

 const extrudeOptions =
     /** @type {ConstructorParameters<typeof T.ExtrudeGeometry>[1]} */ ({
  depth: .13,
  bevelEnabled: true,
  bevelSize: .014,
  bevelThickness: .013,
  bevelSegments: 2
 });

 const head = shape(
     jaw,
     new T.ExtrudeGeometry(profile, extrudeOptions),
     '#579685',
     0,
     0,
     -.065
 );

 head.scale.x = side;

 for (const offset of [-.045, 0, .045]) {
  box(
      jaw,
      '#2d5952',
      .053,
      .019,
      .02,
      side * .112,
      -.183,
      offset
  );
 }

 const rivet = cylinder(
     jaw,
     '#b4c6bf',
     .023,
     .023,
     .02,
     0,
     -.025,
     .081
 );

 rivet.rotation.x = Math.PI / 2;

 group.add(jaw);
}

function buildLitterTray(group) {
 const rounded=(part, color, w, h, d, radius, x, y, z)=>{
  const mesh=shape(group,new RoundedBoxGeometry(w,h,d,3,radius),color,x,y,z);
  return tagFinish(mesh,'litter-tray',part,part==='body');
 };
 // A low entrance lets cats step in from the textured mat.
 rounded('mat','#a5b3a5',1.04,.024,.24,.011,0,.012,.27);
 for(let i=0;i<5;i++){
  rounded('mat','#82968b',.86,.008,.009,.003,0,.025,.18+i*.044);
 }
 rounded('body','#54746b',.94,.075,.59,.035,0,.043,0);
 rounded('body','#78988b',.91,.158,.073,.028,0,.103,-.261);
 for(const x of [-.429,.429]){
  rounded('body','#78988b',.073,.148,.55,.028,x,.100,-.006);
  rounded('rim','#d3ded2',.074,.042,.56,.019,x,.176,-.007);
 }
 rounded('body','#78988b',.85,.073,.069,.023,0,.067,.257);
 rounded('rim','#d3ded2',.87,.043,.076,.018,0,.182,-.260);
 rounded('rim','#d3ded2',.80,.030,.070,.013,0,.103,.257);
 rounded('sand','#d5c09b',.80,.042,.46,.020,0,.095,0);

 const geometry=new T.IcosahedronGeometry(1,0);
 const transform=new T.Object3D();
 for(const [tone,color] of ['#eadab8','#c0aa83','#d6c39b'].entries()){
  const grains=new T.InstancedMesh(geometry,material(color),60);
  for(let i=0;i<grains.count;i++){
   const index=i*3+tone;
   transform.position.set(Math.sin(index*41.7)*.378,.121,Math.sin(index*56.1)*.211);
   transform.scale.set(.008+.003*(index%3),.004,.007+.003*((index+1)%3));
   transform.rotation.y=index*2.39;
   transform.updateMatrix();
   grains.setMatrixAt(i,transform.matrix);
  }
  grains.receiveShadow=true;
  group.add(tagFinish(grains,'litter-tray','sand',false));
 }
}

// ==========================================
// CREATION DES ACCESSOIRES DE NETTOYAGE
// ==========================================

export function createCleaningItem(id) {
 const group = new T.Group();

 group.name = id;

 // Bac à litière.

 if (id === 'litter-tray') {
  buildLitterTray(group);

  // Pince de ramassage.

 } else if (id === 'waste-picker') {
  const tool = new T.Group();

  tool.rotation.z = -.24;
  group.add(tool);

  cylinder(
      tool, '#b0c1ba',
      .024, .029, .71,
      0, .58, 0
  );

  cylinder(
      tool, '#31584d',
      .043, .044, .115,
      0, .298, 0
  );

  cylinder(
      tool, '#4e8d77',
      .034, .038, .12,
      0, .903, 0
  );

  const handle = shape(
      tool,
      new T.TorusGeometry(
          .098,
          .024,
          12,
          30,
          Math.PI
      ),
      '#29574b',
      0,
      1.012,
      0
  );

  handle.scale.y = .57;

  const grip = cylinder(
      tool, '#29574b',
      .025, .025, .202,
      0, 1.01, 0
  );

  grip.rotation.z = Math.PI / 2;

  const trigger = box(
      tool, '#efb96b',
      .108, .019, .047,
      .006, .996, .015
  );

  trigger.rotation.z = -.15;

  box(
      tool, '#31584d',
      .192, .058, .081,
      0, .247, 0
  );

  for (const side of [-1, 1]) {
   scoopJaw(tool, side);
  }

  // Kit de nettoyage de l'écurie.

 } else if (id === 'stable-kit') {
  const bucketProfile = [
   [0, .022],
   [.177, .022],
   [.192, .043],
   [.232, .339],
   [.244, .353],
   [.244, .372],
   [.217, .372],
   [.211, .345],
   [.171, .049],
   [0, .049]
  ].map(([x, y]) => new T.Vector2(x, y));

  shape(
      group,
      new T.LatheGeometry(bucketProfile, 36),
      '#6b9a91',
      -.21,
      0,
      .12
  );

  const rim = shape(
      group,
      new T.TorusGeometry(.23, .013, 8, 32),
      '#a6c2b1',
      -.21,
      .372,
      .12
  );

  rim.rotation.x = Math.PI / 2;

  const handle = shape(
      group,
      new T.TorusGeometry(
          .232,
          .011,
          10,
          30,
          Math.PI
      ),
      '#53665d',
      -.21,
      .294,
      .12
  );

  handle.rotation.y = .21;

  const woodGrip = cylinder(
      group, '#c49b71',
      .023, .023, .105,
      -.21, .526, .12
  );

  woodGrip.rotation.z = Math.PI / 2;

  for (const side of [-1, 1]) {
   sphere(
       group,
       '#446358',
       .032,
       -.21 + side * .227,
       .294,
       .12 - side * .045
   );
  }

  // Balai.

  const brush = new T.Group();

  brush.position.set(.26, .022, -.035);
  brush.rotation.z = -.19;

  group.add(brush);

  cylinder(
      brush, '#bd986d',
      .019, .026, .82,
      0, .551, 0
  );

  cylinder(
      brush, '#587a6c',
      .027, .027, .123,
      0, .947, 0
  );

  box(
      brush, '#a87346',
      .37, .067, .145,
      0, .14, 0
  );

  for (let i = 0; i < 9; i++) {
   for (const z of [-.043, .036]) {
    cylinder(
        brush,
        i % 2 ? '#9a743f' : '#bd9a57',
        .027,
        .032,
        .107,
        -.158 + i * .039,
        .068,
        z
    );
   }
  }

  // Pelle.

  const scoop = new T.Group();

  scoop.position.set(.18, .033, .31);
  scoop.rotation.y = .38;

  group.add(scoop);

  box(
      scoop, '#527c74',
      .239, .042, .21,
      0, 0, 0
  );

  box(
      scoop, '#75a496',
      .25, .06, .025,
      0, .04, -.10
  );

  for (const side of [-1, 1]) {
   box(
       scoop, '#75a496',
       .026, .061, .215,
       side * .119,
       .038,
       0
   );
  }

  const shortHandle = cylinder(
      scoop, '#bc946c',
      .026, .026, .265,
      0, .125, -.191
  );

  shortHandle.rotation.x = -.72;
 }

 return group;
}

// ==========================================
// GENERATION DES DEJECTIONS
// ==========================================

function wasteCurve(group, knots, radius, color) {
 const path = new T.CatmullRomCurve3(
     knots.map(point => new T.Vector3(...point))
 );

 const segments = 22;
 const sides = 10;

 const mesh = shape(
     group,
     new T.TubeGeometry(
         path,
         segments,
         radius,
         sides
     ),
     color,
     0, 0, 0
 );

 const position = mesh.geometry.getAttribute('position');

 const light = new Float32Array(
     position.count * 3
 );

 const vertex = new T.Vector3();

 for (let row = 0; row <= segments; row++) {
  const t = row / segments;

  const center = path.getPointAt(t);

  const taper =
      .17 + .83 *
      Math.pow(
          Math.sin(Math.PI * t),
          .55
      );

  for (let col = 0; col <= sides; col++) {
   const i = row * (sides + 1) + col;

   const angle =
       col / sides * Math.PI * 2;

   const variation =
       1 +
       .075 * Math.sin(angle * 3 + row * .58) +
       .035 * Math.cos(angle * 5 - row * 1.1);

   vertex
       .fromBufferAttribute(position, i)
       .sub(center)
       .multiplyScalar(taper * variation)
       .add(center);

   position.setXYZ(
       i,
       vertex.x,
       vertex.y,
       vertex.z
   );

   const shade =
       .91 +
       .09 * Math.sin(row * .7 + angle * 2) +
       .09 * (vertex.y - center.y) / radius;

   light.fill(
       shade,
       i * 3,
       i * 3 + 3
   );
  }
 }

 mesh.geometry.computeVertexNormals();

 mesh.geometry.setAttribute(
     'color',
     new T.BufferAttribute(light, 3)
 );

 mesh.material.vertexColors = true;
 mesh.material.roughness = .91;
}

// ==========================================
// DEJECTIONS DU PONEY
// ==========================================

function ponyWaste(group) {
 const colors = [
  '#69513a',
  '#806345',
  '#735639'
 ];

 for (const [x, z, r, i] of [
  [-.105, .018, .062, 0],
  [-.022, -.067, .064, 1],
  [.069, -.076, .071, 2],
  [.098, .041, .067, 1],
  [0, .016, .079, 2],
  [.009, .095, .059, 0]
 ]) {
  const mesh = shape(
      group,
      new T.IcosahedronGeometry(1, 2),
      colors[i],
      x,
      r * .58,
      z
  );

  const position =
      mesh.geometry.getAttribute('position');

  for (let n = 0; n < position.count; n++) {
   const px = position.getX(n);
   const py = position.getY(n);
   const pz = position.getZ(n);

   const variation =
       1 +
       .11 *
       Math.sin(px * 7.8 + pz * 6.2) *
       Math.cos(py * 8.6);

   position.setXYZ(
       n,
       px * variation,
       py * variation,
       pz * variation
   );
  }

  mesh.geometry.computeVertexNormals();

  mesh.scale.set(
      r * 1.14,
      r * .74,
      r
  );

  mesh.rotation.y = x * 3 + z;
 }
}

// ==========================================
// GENERATION SELON L'ESPECE
// ==========================================

export function createWaste(drop, species) {
 const group = new T.Group();

 group.userData.waste = drop;

 if (species === 'pony') {
  ponyWaste(group);

 } else if (species === 'rabbit') {
  for (const [x,z,r] of [[-.08,.023,.024],[-.03,-.034,.022],[.036,-.018,.025],[.081,.031,.023],[.007,.054,.021]]) {
   sphere(group,'#71543b',r,x,r*.83,z).scale.y=.86;
  }

 } else if (species === 'dog') {
  wasteCurve(
      group,
      [
       [.128, .041, .015],
       [.072, .053, .094],
       [-.035, .059, .096],
       [-.102, .064, .043],
       [-.093, .098, -.055],
       [-.008, .137, -.074],
       [.063, .164, -.021],
       [.023, .203, .033],
       [-.025, .226, .007]
      ],
      .064,
      '#79543e'
  );

 } else {
  wasteCurve(
      group,
      [
       [-.125, .039, -.026],
       [-.071, .041, .002],
       [-.008, .061, -.019],
       [.054, .063, -.064],
       [.091, .066, -.071]
      ],
      .049,
      '#79533b'
  );

  wasteCurve(
      group,
      [
       [-.055, .046, .039],
       [-.008, .051, .071],
       [.051, .045, .089],
       [.117, .043, .046]
      ],
      .042,
      '#64452f'
  );
 }

 // Anneau visuel de sélection.

 const ring = new T.Mesh(
     new T.RingGeometry(
         .196,
         .213,
         36
     ),
     new T.MeshBasicMaterial({
      color: '#fff0c4',
      transparent: true,
      opacity: .73,
      side: T.DoubleSide,
      depthWrite: false
     })
 );

 ring.rotation.x = -Math.PI / 2;
 ring.position.y = .008;

 group.add(ring);

 // Zone invisible facilitant la sélection tactile.

 const hitArea = new T.Mesh(
     new T.CircleGeometry(.25, 20),
     new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide
     })
 );

 hitArea.rotation.x = -Math.PI / 2;
 hitArea.position.y = .014;

 group.add(hitArea);

 group.userData.species = species;

 return group;
}

// ==========================================
// GESTION DE LA PROPRETE DANS LA SCENE
// ==========================================

export class WasteDisplay {
 constructor(scene) {
  this.room = new T.Group();
  this.outside = new T.Group();

  scene.add(
      this.room,
      this.outside
  );

  this.markers = new Map();
 }

 // Visibilité selon le lieu.

 show(outside,visible=true) {
  this.room.visible = visible&&!outside;
  this.outside.visible = visible&&outside;
 }

 // Actualisation des déjections.

 update(house, area, dispose) {
  const wanted = new Set();

  for (const drop of house.cleanliness?.drops ?? []) {
   if(drop.pendingLitter)continue;
   const key =
       drop.area + ':' + drop.slot;

   const species = house.pets.find(
       pet => pet.id === drop.petId
   )?.species;

   wanted.add(key);

   let marker = this.markers.get(key);

   // Remplacement si l'espèce a changé.

   if (
       marker &&
       marker.userData.species !== species
   ) {
    marker.removeFromParent();

    dispose(marker);

    marker = null;
   }

   // Création d'un nouveau marqueur.

   if (!marker) {
    marker = createWaste(
        drop,
        species
    );

    (
        drop.area === 'room'
            ? this.room
            : this.outside
    ).add(marker);

    this.markers.set(
        key,
        marker
    );
   }

   marker.userData.waste = drop;

   // Positionnement dans le bac à litière.

   if (isLitterWaste(house, drop)) {
    const position=area('room')?.litterTray?.position??LITTER;
    marker.position.set(
        position.x +
        (drop.slot % 3 - 1) * .225,

        position.y+.133,

        position.z +
        (drop.slot < 3 ? -.10 : .11)
    );

    marker.scale.setScalar(.52);

    continue;
   }

   // Positionnement dans la maison,
   // le jardin ou l'écurie.

   marker.scale.setScalar(
       drop.area === 'stable'
           ? 1.06
           : .92
   );

   const [x, z] =
       spots[drop.area][drop.slot];

   const ground = area(drop.area);

   const point =
       ground && drop.area !== 'stable'
           ? nearestFree(
               {
                x,
                z,
                y: .025
               },
               ground.furniture,
               ground.bounds
           )
           : {
            x,
            z,
            y: .025
           };

   marker.position.set(
       point.x,
       point.y,
       point.z
   );
  }

  // Suppression des déjections nettoyées.

  for (const [key, marker] of this.markers) {
   if (!wanted.has(key)) {
    this.markers.delete(key);

    marker.removeFromParent();

    dispose(marker);
   }
  }
 }

 // Détection de la sélection tactile.

 hit(ray, outside) {
  const group = outside
      ? this.outside
      : this.room;

  const targets = group.children.filter(
      object => object.userData.waste
  );

  return ray.intersectObjects(targets, true)[0]
      ?.object.parent.userData.waste ?? null;
 }
}
