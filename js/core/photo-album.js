
import {
 deletePhoto,
 getPhoto,
 listPhotos,
 savePhoto
} from './photo-storage.js?v=13.17';

const getById = id => document.getElementById(id);

const localDate = new Intl.DateTimeFormat('fr-FR', {
 day: 'numeric',
 month: 'long',
 year: 'numeric',
 hour: '2-digit',
 minute: '2-digit'
});

const photoDate = entry => localDate.format(entry.date);

export function mountPhotoAlbum({
                                 capture,
                                 openModal,
                                 closeModal,
                                 toast
                                }) {
 const album = getById('photoAlbum');
 const albumButton = getById('albumOpen');
 const viewer = getById('photoViewer');
 const gallery = getById('photoGallery');

 const captureButton = getById('photoCapture');
 const captureFlash = getById('photoCaptureFlash');
 const capturePreview = getById('photoCapturePreview');
 const captureStatus = getById('photoCaptureStatus');
 const more = getById('photoMore');

 const albumClose = album.querySelector('.dialog-head button');
 const viewerClose = viewer.querySelector('.dialog-head button');

 const image = getById('photoImage');
 const remove = getById('photoRemove');
 const confirm = getById('photoConfirm');

 const actions = getById('photoViewActions');
 const download = getById('photoDownload');

 const deleteButton = getById('photoDelete');
 const cancel = getById('photoCancel');

 const galleryUrls = [];

 let galleryVersion = 0;
 let nextPage;
 let viewed;
 let photoUrl;
 let deleting = false;

 // ==========================================
 // NETTOYAGE DE LA GALERIE
 // ==========================================

 function clearGallery() {
  galleryVersion++;

  gallery.replaceChildren();

  for (const url of galleryUrls) {
   URL.revokeObjectURL(url);
  }

  galleryUrls.length = 0;
  nextPage = null;

  more.hidden = true;
  more.disabled = false;
 }

 // ==========================================
 // CONFIRMATION DE SUPPRESSION
 // ==========================================

 function setConfirmation(active) {
  confirm.hidden = !active;
  actions.hidden = active;

  if (active) {
   cancel.focus();
  }
 }

 // ==========================================
 // CREATION DES MINIATURES
 // ==========================================

 function photoTile(entry) {
  const li = document.createElement('li');
  const button = document.createElement('button');

  const preview = document.createElement('img');
  const date = document.createElement('time');

  button.type = 'button';
  button.className = 'photo-tile';

  button.setAttribute(
      'aria-label',
      'Voir la photo du ' +
      photoDate(entry) +
      ' · ' +
      entry.place
  );

  preview.alt = '';
  preview.loading = 'lazy';
  preview.decoding = 'async';

  const url = URL.createObjectURL(entry.thumbnail);

  galleryUrls.push(url);
  preview.src = url;

  date.dateTime = new Date(entry.date).toISOString();
  date.textContent = photoDate(entry);

  button.append(preview, date);
  li.append(button);

  button.addEventListener('click', async () => {
   await showPhoto(entry);
  });

  return li;
 }

 // ==========================================
 // CHARGEMENT DES PHOTOS
 // ==========================================

 async function loadPage(append = false) {
  const version = galleryVersion;
  const status = getById('photoAlbumStatus');

  more.disabled = true;
  status.textContent = 'Chargement des photos…';

  try {
   const page = await listPhotos(
       append ? nextPage : null
   );

   if (version !== galleryVersion) {
    return;
   }

   const moreFocused =
       document.activeElement === more;

   const tiles = page.entries.map(photoTile);

   gallery.append(...tiles);

   nextPage = page.next;
   more.hidden = nextPage === null;

   status.textContent = gallery.childElementCount
       ? ''
       : 'Aucune photo. Utilise l’appareil photo dans la scène pour ajouter ton premier souvenir.';

   if (moreFocused) {
    tiles[0]?.firstElementChild?.focus();
   }

  } catch {
   if (version === galleryVersion) {
    status.textContent =
        'Impossible de charger l’album local. Réessaie dans un instant.';
   }

  } finally {
   if (version === galleryVersion) {
    more.disabled = false;
   }
  }
 }

 // ==========================================
 // AFFICHAGE D'UNE PHOTO
 // ==========================================

 async function showPhoto(entry) {
  const view = { entry };

  viewed = view;

  const date = getById('photoDate');
  const status = getById('photoViewStatus');

  date.dateTime = new Date(entry.date).toISOString();
  date.textContent = photoDate(entry);

  getById('photoPlace').textContent = entry.place;

  getById('photoCompanions').textContent =
      entry.companions
          .map(companion =>
              companion.name +
              ' (' +
              companion.age +
              ')'
          )
          .join(' · ');

  status.textContent = 'Chargement de la photo…';

  setConfirmation(false);
  openModal(viewer);

  try {
   const blob = await getPhoto(entry.id);

   if (viewed !== view || !viewer.open) {
    return;
   }

   // Vérification du type de fichier récupéré.
   if (!(blob instanceof Blob)) {
    status.textContent =
        'Cette photo ne peut pas être ouverte.';

    return;
   }

   photoUrl = URL.createObjectURL(blob);

   image.src = photoUrl;

   image.alt =
       'Photo dans le ' +
       entry.place.toLowerCase();

   image.hidden = false;

   download.href = photoUrl;

   download.download =
       'animeo-' +
       date.dateTime
           .slice(0, 19)
           .replace('T', '-')
           .replaceAll(':', '-') +
       '-' +
       entry.id +
       '.jpg';

   download.hidden = false;

   status.textContent = '';

  } catch {
   if (viewed === view && viewer.open) {
    status.textContent =
        'Cette photo ne peut pas être ouverte.';
   }
  }
 }

 // ==========================================
 // CAPTURE ET ENREGISTREMENT
 // ==========================================

 let capturePreviewUrl;
 let captureFeedbackTimer;
 const albumNotificationKey = 'compagnons-album-new-photo';

 function renderAlbumHighlight(pending) {
  albumButton.classList.toggle('has-new-photo', pending);
  albumButton.setAttribute('aria-label', pending ? 'Album photo, nouvelle photo' : 'Album photo');
 }

 function setAlbumHighlight(pending) {
  renderAlbumHighlight(pending);
  try {
   if (pending) localStorage.setItem(albumNotificationKey, '1');
   else localStorage.removeItem(albumNotificationKey);
  } catch {}
 }

 try { renderAlbumHighlight(localStorage.getItem(albumNotificationKey) === '1'); } catch {}

 function clearCaptureFeedback() {
  if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
  capturePreviewUrl = undefined;
  capturePreview.hidden = true;
  capturePreview.removeAttribute('src');
  captureStatus.textContent = '';
 }

 captureButton.addEventListener('click', async () => {
  captureButton.disabled = true;
  clearTimeout(captureFeedbackTimer);
  clearCaptureFeedback();

  try {
   let photo;

   try {
    photo = await capture();

   } catch {
    toast(
        'Photo impossible. Réessaie quand la scène est prête.'
    );

    return;
   }

   if (!photo) {
    toast(
        'Attends que la scène 3D soit prête.'
    );

    return;
   }

   if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    captureFlash.animate?.([{opacity:.32},{opacity:0}], {duration:220,easing:'ease-out'});
   }

   try {
    await savePhoto(
        photo.entry,
        photo.image
    );

    if (!album.open) setAlbumHighlight(true);

    capturePreviewUrl = URL.createObjectURL(photo.entry.thumbnail);
    capturePreview.src = capturePreviewUrl;
    capturePreview.hidden = false;
    captureStatus.textContent = 'Photo enregistrée';
    captureFeedbackTimer = setTimeout(clearCaptureFeedback, 2300);

    if (album.open) {
     clearGallery();
     await loadPage();
    }

   } catch (error) {
    toast(
        error?.name === 'QuotaExceededError'
            ? 'Espace insuffisant. Supprime une photo de l’album ou libère de l’espace sur cet appareil.'
            : 'Impossible d’enregistrer la photo sur cet appareil.'
    );
   }

  } finally {
   captureButton.disabled = false;
  }
 });

 // ==========================================
 // OUVERTURE DE L'ALBUM
 // ==========================================

 albumButton.addEventListener(
     'click',
     async () => {
      openModal(album);
      setAlbumHighlight(false);

      clearGallery();

      await loadPage();
     }
 );

 // ==========================================
 // PAGINATION
 // ==========================================

 more.addEventListener('click', async () => {
  await loadPage(true);
 });

 // ==========================================
 // FERMETURE DE L'ALBUM
 // ==========================================

 album.addEventListener(
     'close',
     clearGallery
 );

 // ==========================================
 // FERMETURE DE LA VISIONNEUSE
 // ==========================================

 viewer.addEventListener('close', () => {
  viewed = undefined;

  image.removeAttribute('src');
  image.hidden = true;

  download.removeAttribute('href');
  download.hidden = true;

  if (photoUrl) {
   URL.revokeObjectURL(photoUrl);
   photoUrl = undefined;
  }
 });

 // ==========================================
 // GESTION DE L'ANNULATION
 // ==========================================

 viewer.addEventListener('cancel', event => {
  if (deleting) {
   event.preventDefault();
   return;
  }

  if (!confirm.hidden) {
   event.preventDefault();

   setConfirmation(false);
   remove.focus();
  }
 });

 // ==========================================
 // DEMANDE DE SUPPRESSION
 // ==========================================

 remove.addEventListener('click', () => {
  setConfirmation(true);
 });

 cancel.addEventListener('click', () => {
  setConfirmation(false);
  remove.focus();
 });

 // ==========================================
 // SUPPRESSION DEFINITIVE
 // ==========================================

 deleteButton.addEventListener('click', async () => {
  if (!viewed || deleting) {
   return;
  }

  deleting = true;

  deleteButton.disabled = true;
  cancel.disabled = true;
  viewerClose.disabled = true;

  try {
   await deletePhoto(viewed.entry.id);

   closeModal(viewer);

   if (album.open) {
    albumClose.focus({
     preventScroll: true
    });

    clearGallery();

    await loadPage();
   }

   toast('Photo supprimée.');

  } catch {
   getById('photoViewStatus').textContent =
       'Impossible de supprimer cette photo. Réessaie dans un instant.';

  } finally {
   deleting = false;

   deleteButton.disabled = false;
   cancel.disabled = false;
   viewerClose.disabled = false;
  }
 });

 return { isBusy:()=>captureButton.disabled||deleting };
}
