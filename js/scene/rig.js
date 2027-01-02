
import {personalityOf} from '../game/personality.js?v=13.17';
import * as T from '../../vendor/three.module.js';
import {GLTFLoader} from '../../vendor/addons/loaders/GLTFLoader.js';
import {clone} from '../../vendor/addons/utils/SkeletonUtils.js';
import {createCareClips} from './animations.js?rev=litiere';
import {coatFor,maneFor} from '../game/catalog.js?v=13.17';
import {growth,ADULT_MODEL_LENGTH} from '../game/profile.js?v=13.17';
import {downloadModel} from './model-download.js?v=13.17';
import {prepareFeeding} from './feeding.js?v=13.17';
import {prepareBallGrip} from './ball.js?v=13.17';
import {applyCoatDirt,coatDirtLevels,prepareCoatDirt} from './coat-dirt.js?v=13.17';
import {syncAccessories} from './accessories.js?rev=chapeau-volume';
import {createRabbit,rabbitStride} from './rabbit.js';

// ==========================================
// ANIMATIONS DISPONIBLES
// ==========================================

const CLIPS = {
 idle: ['Idle'],
 walk: ['Walk'],
 run: ['Run', 'Trot', 'Walk'],
 eat: ['Care_Eat', 'Idle'],
 happy: ['Care_Happy', 'Idle'],
 paw: ['Care_Paw', 'Idle'],
 shake: ['Care_Shake', 'Idle'],
 sit: ['Sit', 'Idle'],
 litter: ['Care_Litter'],
 sniff: ['Garden_Sniff', 'Idle'],
 lie: ['Care_Lie'],
 sleep: ['Care_Sleep', 'Sit'],
 rise: ['Care_Rise'],
 hold: ['Care_Hold', 'Idle']
};

const names = (clips, n) =>
    clips.find(
        c => c.name.toLowerCase() === n.toLowerCase()
    ) ||
    clips.find(
        c => c.name.split('|').at(-1).toLowerCase() ===
            n.toLowerCase()
    );

// ==========================================
// PERSONNALISATION DU PELAGE
// ==========================================

export function recolorFur(model, species, coat, mane) {
 const selected = coatFor(species, coat);

 if (species === 'pony') {
  stylePony(
      model,
      selected,
      maneFor(mane).id
  );

  return;
 }

 if (['black', 'golden'].includes(selected.id)) {
  return;
 }

 const base = new T.Color(selected.color);

 const median =
     species === 'cat' ? .0125 : .36;

 model.traverse(o => {
  if (
      !o.isMesh ||
      o.material?.name !== 'Fur'
  ) {
   return;
  }

  const colors =
      o.geometry.getAttribute('color');

  const positions =
      o.geometry.getAttribute('position');

  if (!colors) {
   return;
  }

  // Only fur vertex colors change.
  // Original textures and facial details remain intact.

  o.geometry = o.geometry.clone();

  const attr = new T.Float32BufferAttribute(
      new Float32Array(
          colors.count * colors.itemSize
      ),
      colors.itemSize
  );

  for (let i = 0; i < colors.count; i++) {
   const r = colors.getX(i);
   const g = colors.getY(i);
   const b = colors.getZ(i);

   const lum =
       .2126 * r +
       .7152 * g +
       .0722 * b;

   // Conservation des oreilles et des détails du visage.

   if (
       species === 'cat' &&
       r > g * 1.65 &&
       r > .027
   ) {
    attr.setXYZ(
        i,
        r,
        g,
        b
    );

   } else {
    let shade =
        selected.id === 'white'
            ? T.MathUtils.clamp(
                1.05 + (lum / median - 1) * .26,
                .83,
                1.15
            )
            : T.MathUtils.clamp(
                .89 + (lum / median - 1) * .52,
                .38,
                1.12
            );

    // Rayures du pelage roux.

    if (selected.id === 'ginger') {
     const t = Math.sin(
         positions.getZ(i) * 39 +
         Math.sin(
             positions.getY(i) * 30
         ) * .7
     );

     shade *=
         .87 +
         .13 * Math.tanh(t * 2.7);
    }

    attr.setXYZ(
        i,
        Math.min(1, base.r * shade),
        Math.min(1, base.g * shade),
        Math.min(1, base.b * shade)
    );
   }

   if (colors.itemSize === 4) {
    attr.setW(
        i,
        colors.getW(i)
    );
   }
  }

  o.geometry.setAttribute(
      'color',
      attr
  );
 });
}

// ==========================================
// TEXTURE NEUTRE DU PONEY
// ==========================================

function neutralPonyTexture(original) {
 const image = original?.image;

 if (!image?.width || !image.height) {
  return null;
 }

 const canvas =
     document.createElement('canvas');

 canvas.width = 512;

 canvas.height = Math.max(
     1,
     Math.round(
         512 * image.height / image.width
     )
 );

 const context = canvas.getContext('2d', {
  willReadFrequently: true
 });

 if (!context) {
  return null;
 }

 context.drawImage(
     image,
     0,
     0,
     canvas.width,
     canvas.height
 );

 const pixels = context.getImageData(
     0,
     0,
     canvas.width,
     canvas.height
 );

 for (let i = 0; i < pixels.data.length; i += 4) {
  const light = (
      .2126 * pixels.data[i] +
      .7152 * pixels.data[i + 1] +
      .0722 * pixels.data[i + 2]
  ) / 255;

  const shade = Math.round(
      255 *
      Math.min(
          1,
          Math.max(
              0,
              light * 1.14 + .27
          )
      )
  );

  pixels.data[i] =
      pixels.data[i + 1] =
          pixels.data[i + 2] =
              shade;
 }

 context.putImageData(
     pixels,
     0,
     0
 );

 // Conservation des paramètres de la texture originale.

 const map = original.clone();

 // Création d'une source indépendante sans utiliser T.Source.

 map.source = new T.Texture(canvas).source;

 map.needsUpdate = true;

 return map;
}

// ==========================================
// PERSONNALISATION DU PONEY
// ==========================================

function stylePony(model, coat, mane) {
 model.traverse(mesh => {
  const name = mesh.material?.name;

  if (
      !mesh.isMesh ||
      (name !== 'Coat' && name !== 'Hair')
  ) {
   return;
  }

  const hair = name === 'Hair';

  // Personnalisation de la couleur du pelage.

  if (coat.id !== 'flaxen') {
   const material = mesh.material.clone();

   material.color.set(
       hair ? coat.hair : coat.color
   );

   material.map =
       neutralPonyTexture(material.map);

   // Le pigment original est également présent
   // dans les couleurs des sommets.

   material.vertexColors = false;

   if (!hair && coat.darkPoints) {
    const geometry = mesh.geometry.clone();

    const position =
        geometry.getAttribute('position');

    const colors = new Float32Array(
        position.count * 3
    );

    for (let i = 0; i < position.count; i++) {
     const shade = T.MathUtils.lerp(
         .15,
         1,
         T.MathUtils.smoothstep(
             position.getY(i),
             .18,
             .44
         )
     );

     colors.fill(
         shade,
         i * 3,
         i * 3 + 3
     );
    }

    geometry.setAttribute(
        'color',
        new T.BufferAttribute(colors, 3)
    );

    mesh.geometry = geometry;

    material.vertexColors = true;
   }

   mesh.material = material;
  }

  // Personnalisation de la crinière.

  if (!hair || mane === 'long') {
   return;
  }

  const geometry = mesh.geometry.clone();

  const position =
      geometry.getAttribute('position');

  for (let i = 0; i < position.count; i++) {
   const x = position.getX(i);
   const y = position.getY(i);
   const z = position.getZ(i);

   const length =
       T.MathUtils.smoothstep(z, .08, .23) *
       T.MathUtils.smoothstep(y, .70, .84);

   const crest =
       z > .76
           ? 1.27
           : Math.min(
               1.32,
               1.10 + z * .37
           );

   const tips =
       T.MathUtils.smoothstep(
           crest - y,
           .025,
           .22
       ) * length;

   if (!tips) {
    continue;
   }

   // Crinière courte.

   if (mane === 'short') {
    position.setXYZ(
        i,
        x * (1 - .18 * tips),
        y + (crest - y) * .62 * tips,
        z
    );

    // Crinière ébouriffée.

   } else {
    const wave = Math.sin(
        z * 61 + x * 14
    );

    position.setXYZ(
        i,
        x * (1 + .29 * tips),
        y + (.038 + .047 * wave) * tips,
        z + .032 * wave * tips
    );
   }
  }

  position.needsUpdate = true;

  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  mesh.geometry = geometry;
 });
}

// ==========================================
// DELAI MAXIMAL DE CHARGEMENT
// ==========================================

function deadline(promise, ms, message, onLate) {
 return new Promise((resolve, reject) => {
  let done = false;

  const timer = setTimeout(() => {
   done = true;

   reject(new Error(message));
  }, ms);

  promise.then(
      value => {
       if (done) {
        onLate?.(value);
        return;
       }

       done = true;

       clearTimeout(timer);

       resolve(value);
      },
      error => {
       if (done) {
        return;
       }

       done = true;

       clearTimeout(timer);

       reject(error);
      }
  );
 });
}

// ==========================================
// LIBERATION DES RESSOURCES 3D
// ==========================================

function disposeTemplate(gltf) {
 gltf?.scene?.traverse(o => {
  o.geometry?.dispose();

  const materials =
      Array.isArray(o.material)
          ? o.material
          : [o.material];

  for (const m of materials) {
   if (!m) {
    continue;
   }

   for (const value of Object.values(m)) {
    if (value?.isTexture) {
     value.dispose();
    }
   }

   m.dispose?.();
  }
 });
}

// ==========================================
// CHARGEMENT DES MODELES GLB
// ==========================================

async function fetchTemplate(species, progress) {
 if (species === 'rabbit') return createRabbit;

 const [buffer, url] = await downloadModel(
     species,
     progress
 );

 progress?.('Préparation du modèle 3D…');

 // Utilisation du décodeur HTML pour les textures.
 // Solution de secours pour certains appareils mobiles.

 const loader = new GLTFLoader().register(parser => {
  parser.textureLoader =
      new T.TextureLoader(
          parser.options.manager
      );

  parser.textureLoader.setCrossOrigin(
      parser.options.crossOrigin
  );

  return {
   name: 'CompagnonsImageDecoder'
  };
 });

 try {
  return await deadline(
      loader.parseAsync(
          buffer,
          new URL('.', url).href
      ),
      15000,
      'Décodage des textures trop long.',
      disposeTemplate
  );

 } catch (e) {
  return deadline(
      new GLTFLoader().parseAsync(
          buffer,
          new URL('.', url).href
      ),
      15000,
      'Impossible de préparer le modèle 3D. Réessaie.',
      disposeTemplate
  );
 }
}

// ==========================================
// CACHE DES MODELES
// ==========================================

export function getTemplate(species, templates, progress) {
 if (!templates.has(species)) {
  const task = fetchTemplate(
      species,
      progress
  );

  templates.set(species, task);

  task.catch(() => {
   if (templates.get(species) === task) {
    templates.delete(species);
   }
  });
 }

 return templates.get(species);
}

// ==========================================
// CREATION DE L'ANIMAL 3D
// ==========================================

export async function makeRig(pet, templates, progress) {
 const species = pet.species;

 const template = await getTemplate(
     species,
     templates,
     progress
 );

 const rabbit = species === 'rabbit';
 const gltf = rabbit ? template(coatFor(species,pet.coat).color) : template;
 const model = rabbit ? gltf.scene : clone(gltf.scene);

 model.updateMatrixWorld(true);

 let head = null;
 let tail = null;

 model.traverse(o => {
  const n = o.name.toLowerCase();

  if (n === 'head') {
   head = o;
  }

  if (n === 'tail' || n === 'tail1') {
   tail = o;
  }

  if (o.isMesh) {
   o.castShadow = true;
   o.receiveShadow = true;
  }
 });

 // Orientation du modèle.

 if (head && tail) {
  const d = head
      .getWorldPosition(new T.Vector3())
      .sub(
          tail.getWorldPosition(
              new T.Vector3()
          )
      );

  if (Math.hypot(d.x, d.z) > .001) {
   model.rotation.y -=
       Math.atan2(d.x, d.z);
  }
 }

 model.updateMatrixWorld(true);

 const bounds = new T.Box3()
     .setFromObject(model,rabbit);

 const size = bounds.getSize(
     new T.Vector3()
 );

 const center = bounds.getCenter(
     new T.Vector3()
 );

 const root = new T.Group();
 const normalizer = new T.Group();

 normalizer.add(model);
 root.add(normalizer);

 model.position.sub(
     new T.Vector3(
         center.x,
         bounds.min.y,
         center.z
     )
 );

 // Application du pelage et de la crinière.

 if (!rabbit) recolorFur(
     model,
     species,
     pet.coat,
     pet.mane
 );

 const baseScale =
     ADULT_MODEL_LENGTH[species] /
     Math.max(size.x, size.z, .01);

 const headBase = head?.scale.clone();

 const jaw = model.getObjectByName('Jaw');

 const mixer = new T.AnimationMixer(model);

 const clips = [
  ...gltf.animations,
  ...(rabbit ? [] : createCareClips(model, species))
 ];

 const map = {};
 const actions=rabbit?{...CLIPS,nudge:['Toy_Nudge'],gnaw:['Toy_Gnaw'],hurdle:['Course_Jump']}:CLIPS;

 // Association des animations aux actions du jeu.

 for (const [state, options] of Object.entries(actions)) {
  const candidates =
      species === 'pony' && state === 'eat'
          ? ['Graze']
          : species === 'pony' && state === 'paw'
              ? ['Idle']
              : options;

  const selected = candidates
      .map(n => names(clips, n))
      .find(Boolean) || clips[0];

  if (selected) {
   map[state] =
       mixer.clipAction(selected);
  }
 }

 const rig = {
  petId: pet.id,
  temperament: personalityOf(pet),
  species,
  model,
  root,
  normalizer,
  baseScale,
  headBone: head,
  headBase,
  jaw,
  mixer,
  clips,
  map,
  anim: null,
  growth: growth(pet),
  resting: pet.resting,
  gaitPosition: rabbit ? root.position.clone() : null,
  gaitYaw: 0,
  destination: null,
  idleFor: 2 + Math.random() * 5,
  dirtUniform: prepareCoatDirt(model),
  dirtLevels: coatDirtLevels(pet)
 };

 // Initialisation des fonctionnalités de l'animal.

 applyCoatDirt(rig);

 applyGrowth(
     rig,
     rig.growth,
     1
 );

 prepareFeeding(rig);
 prepareBallGrip(rig);
 prepareGrounding(rig);
 syncAccessories(rig, pet);

 return rig;
}

// ==========================================
// CROISSANCE DE L'ANIMAL
// ==========================================

export function applyGrowth(rig, g, amount) {
 rig.growth = g;

 rig.normalizer.scale.setScalar(
     T.MathUtils.lerp(
         rig.normalizer.scale.x,
         rig.baseScale * g.factor,
         amount
     )
 );

 if (rig.headBone && rig.headBase) {
  rig.headBone.scale.lerp(
      rig.headBase
          .clone()
          .multiplyScalar(g.headFactor),
      amount
  );
 }
}

// ==========================================
// LECTURE DES ANIMATIONS
// ==========================================

export function rigPlay(rig, state) {
 const next = rig.map?.[state];

 if (!next || next === rig.anim) {
  return;
 }

 const once =
     state === 'lie' ||
     state === 'rise' ||
     state === 'hurdle' ||
     state === 'nudge' ||
     state === 'litter';

 next.reset().setLoop(
     once ? T.LoopOnce : T.LoopRepeat,
     once ? 1 : Infinity
 );

 next.clampWhenFinished = once;

 next
     .setEffectiveTimeScale(
         state === 'walk' ? .95 : 1
     )
     .setEffectiveWeight(1)
     .play();

 if (rig.anim) {
  rig.anim.crossFadeTo(
      next,
      state==='hurdle'?.10:.22,
      false
  );
 }

 rig.anim = next;
}

export function updateRigAnimation(rig,dt) {
 if (!rig) return;
 if (rig.gaitPosition && rig.anim && dt > 0) {
  const {x,z}=rig.root.position;
  const yaw=rig.root.rotation.y;
  const stride=rabbitStride(rig.anim.getClip())*rig.normalizer.scale.x;
  const displacement=Math.hypot(x-rig.gaitPosition.x,z-rig.gaitPosition.z);
  const turn=Math.abs(T.MathUtils.euclideanModulo(yaw-rig.gaitYaw+Math.PI,2*Math.PI)-Math.PI);
  rig.gaitPosition.copy(rig.root.position);
  rig.gaitYaw=yaw;
  if (stride) {
   const distance=displacement < .40 ? displacement+turn*.12*rig.growth.factor : 0;
   rig.anim.setEffectiveTimeScale(Math.min(3,distance*rig.anim.getClip().duration/(stride*dt)));
  }
 }
 rig.mixer.update(dt);
}

// ==========================================
// POSITIONNEMENT DES PATTES AU SOL
// ==========================================

// Les points de contact sont calculés à partir des
// sommets animés des coussinets et des sabots.

const pawPoint = new T.Vector3();

function prepareGrounding(rig) {
 rig.pawSamples = [];
 rig.floorOffset = 0;

 rig.model.traverse(mesh => {
  if (rig.species === 'rabbit') {
   if (mesh.userData.groundContact) {
    const position=mesh.geometry.attributes.position;
    const indices=[];
    for(let i=0;i<position.count;i+=7)indices.push(i);
    rig.pawSamples.push({mesh,indices});
   }
   return;
  }

  if (
      !mesh.isSkinnedMesh ||
      !(
          rig.species === 'pony'
              ? mesh.material?.name === 'Sole'
              : mesh.material?.name === 'Pad'
      )
  ) {
   return;
  }

  const pos =
      mesh.geometry.getAttribute('position');

  const indices = new Set();

  for (
      let i = 0;
      i < pos.count;
      i += Math.max(
          1,
          Math.floor(pos.count / 96)
      )
  ) {
   indices.add(i);
  }

  // Recherche du point le plus bas de chaque patte.

  const lowest = new Map();

  for (let i = 0; i < pos.count; i++) {
   const key =
       (pos.getX(i) > 0 ? 'R' : 'L') +
       (pos.getZ(i) > 0 ? 'F' : 'B');

   if (
       !lowest.has(key) ||
       pos.getY(i) <
       pos.getY(lowest.get(key))
   ) {
    lowest.set(key, i);
   }
  }

  for (const i of lowest.values()) {
   indices.add(i);
  }

  rig.pawSamples.push({
   mesh,
   indices: [...indices]
  });
 });
}

// ==========================================
// REINITIALISATION DU CONTACT AU SOL
// ==========================================

export function clearGrounding(rig) {
 rig.floorOffset = 0;
 rig.normalizer.position.y = 0;
}

// ==========================================
// ADAPTATION AUX SURFACES
// ==========================================

export function groundRig(rig, room, dt) {
 if (!rig.pawSamples?.length) {
  return;
 }

 rig.root.updateMatrixWorld(true);

 let required = 0;

 for (const {mesh, indices} of rig.pawSamples) {
  for (const i of indices) {
   mesh.getVertexPosition(i, pawPoint);

   pawPoint.applyMatrix4(
       mesh.matrixWorld
   );

   const x = pawPoint.x;
   const z = pawPoint.z;

   let surface = -.005;

   // Tapis principal de la maison.

   if (
       !room.outdoor &&
       (x / 2.15) ** 2 +
       ((z - .42) / 1.65) ** 2 <= 1
   ) {
    surface = .017;
   }

   // Coussin.

   const pad = room.cushionSurface;

   if (
       pad &&
       Math.abs(x - pad.x) < pad.hx &&
       Math.abs(z - pad.z) < pad.hz
   ) {
    surface = Math.max(
        surface,
        pad.y
    );
   }

   // Tapis de toilette.

   if (
       room.washMat &&
       Math.abs(x - 2.34) < .86 &&
       Math.abs(z - 1.72) < .625
   ) {
    surface = .044;
   }

   // Surfaces des agrandissements.

   for (const mat of room.extensionSurfaces || []) {
    const dx = (x - mat.x) / mat.hx;
    const dz = (z - mat.z) / mat.hz;

    if (
        mat.shape === 'rect'
            ? Math.abs(dx) < 1 &&
            Math.abs(dz) < 1
            : dx * dx + dz * dz <= 1
    ) {
     surface = Math.max(
         surface,
         mat.y
     );
    }
   }

   required = Math.max(
       required,
       surface + .004 -
       pawPoint.y +
       rig.floorOffset
   );
  }
 }

 const target = Math.min(
     .35,
     required
 );

 rig.floorOffset =
     target > rig.floorOffset
         ? target
         : T.MathUtils.lerp(
             rig.floorOffset,
             target,
             Math.min(1, dt * 11)
         );

 rig.normalizer.position.y =
     rig.floorOffset;
}
