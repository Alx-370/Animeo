
import {MODELS} from './model-metadata.js?v=13.17';
import {inflate} from '../../vendor/pako-inflate.js';

const labels = {
 cat: 'chat',
 dog: 'chien',
 pony: 'poney'
};

// ==========================================
// VERIFICATION DU FICHIER GLB
// ==========================================

function checkGlb(buffer) {
 if (buffer.byteLength < 20) {
  throw new Error('Fichier incomplet.');
 }

 const header = new DataView(buffer);

 if (
     header.getUint32(0, true) !== 0x46546c67 ||
     header.getUint32(4, true) !== 2 ||
     header.getUint32(8, true) !== buffer.byteLength
 ) {
  throw new Error(
      'Fichier GLB incomplet ou invalide.'
  );
 }

 return buffer;
}

// ==========================================
// DECOMPRESSION DES MODELES INTEGRES
// ==========================================

// Les modèles compressés sont intégrés dans le HTML.
// Toutes les espèces peuvent être adoptées sans
// télécharger de modèle depuis un serveur distant.

export function decodeModelData(species, encoded) {
 const meta = MODELS[species];

 if (!meta) {
  throw new Error('Espèce inconnue.');
 }

 const raw = atob(
     encoded.replace(/\s/g, '')
 );

 const compressed = new Uint8Array(raw.length);

 if (raw.length !== meta.packedLength) {
  throw new Error(
      'Données ' +
      labels[species] +
      ' incomplètes dans index.html.'
  );
 }

 for (let i = 0; i < raw.length; i++) {
  compressed[i] = raw.charCodeAt(i);
 }

 // Décompression avec les options par défaut.
 const bytes = inflate(compressed, {});

 if (bytes.length !== meta.length) {
  throw new Error(
      'Taille du modèle intégré incorrecte.'
  );
 }

 // Reconstruction des données binaires.

 for (const [start, size, stride] of meta.regions) {
  const block = bytes.slice(
      start,
      start + size
  );

  const rows = size / stride;

  for (let col = 0; col < stride; col++) {
   let prev = 0;

   const base = col * rows;

   for (let row = 0; row < rows; row++) {
    prev = (
        prev + block[base + row]
    ) & 255;

    bytes[
    start + row * stride + col
        ] = prev;
   }
  }
 }

 return checkGlb(bytes.buffer);
}

// ==========================================
// CACHE DES MODELES EN MEMOIRE
// ==========================================

const tasks = new Map();

// ==========================================
// PREPARATION D'UN MODELE
// ==========================================

export function prepareEmbeddedModel(species) {
 if (!MODELS[species]) {
  return Promise.reject(
      new Error('Espèce inconnue.')
  );
 }

 if (!tasks.has(species)) {
  const task = new Promise((resolve, reject) => {
   setTimeout(() => {
    try {
     const node = document.getElementById(
         species + 'ModelData'
     );

     if (!node) {
      reject(
          new Error(
              'Les données intégrées du ' +
              labels[species] +
              ' sont absentes. Remplace index.html par celui de la version actuelle.'
          )
      );

      return;
     }

     const buffer = decodeModelData(
         species,
         node.textContent
     );

     // Libération des données HTML après
     // la préparation du modèle.

     node.remove();

     resolve(buffer);

    } catch (error) {
     reject(error);
    }
   }, 0);
  });

  tasks.set(species, task);

  // Autorise une nouvelle tentative en cas d'échec.

  task.catch(() => {
   if (tasks.get(species) === task) {
    tasks.delete(species);
   }
  });
 }

 return tasks.get(species);
}

// ==========================================
// PREPARATION DE TOUTES LES ESPECES
// ==========================================

export function prepareEmbeddedAnimals() {
 return Promise.allSettled(
     Object.keys(MODELS).map(
         prepareEmbeddedModel
     )
 );
}

// ==========================================
// CHARGEMENT DU MODELE 3D
// ==========================================

export async function downloadModel(species, progress) {
 progress?.(
     'Préparation du ' +
     labels[species] +
     ' intégré au jeu…'
 );

 const buffer = await prepareEmbeddedModel(species);

 // Les fichiers GLB contiennent leurs textures.
 // Cette URL sert uniquement de base au parseur.
 // Aucun téléchargement réseau n'est effectué ici.

 const url = new URL(
     '../../assets/models/' + species + '.glb',
     import.meta.url
 );

 return [
  buffer.slice(0),
  url
 ];
}
