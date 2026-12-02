// Préparation des fichiers déposés par l'admin. Aucun accès au DOM à l'import (testable sous Node).

export const MAX_BYTES = 52428800; // 50 Mo, limite du bucket
const MAX_SIDE = 2400;
const EXT_TYPES = {
  image: ['heic', 'heif', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'],
  video: ['mov', 'mp4', 'm4v', 'webm'],
  audio: ['m4a', 'mp3', 'aac', 'wav', 'ogg', 'caf'],
};

// Type des vidéos et vocaux quand le navigateur n'en donne pas (fichier glissé depuis le Finder, .caf…).
const MIME = {
  mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/x-m4v', webm: 'video/webm',
  m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', caf: 'audio/x-caf',
};

const extOf = (name) => (String(name).includes('.') ? String(name).split('.').pop().toLowerCase() : '');

/** Renvoie 'image' | 'video' | 'audio', ou lève une Error au message français. */
export function classify({ type, name, size }) {
  const ext = extOf(name);
  const kind = ['image', 'video', 'audio'].find((k) => (type || '').startsWith(k + '/'))
    ?? Object.keys(EXT_TYPES).find((k) => !type && EXT_TYPES[k].includes(ext));
  if (!kind) throw new Error('Ce type de fichier n’est pas accepté : choisis une photo, une vidéo ou un vocal.');
  if (size > MAX_BYTES) {
    throw new Error(kind === 'video'
      ? 'Cette vidéo dépasse 50 Mo. Exporte-la en 1080p depuis Photos (Fichier > Exporter > Exporter la vidéo, qualité 1080p) puis réessaie.'
      : 'Ce fichier dépasse 50 Mo, il est trop lourd.');
  }
  return kind;
}

/** Photo : JPEG qualité 0.88, plus grand côté <= 2400 px. Vidéo et audio : inchangés. */
export async function prepareUpload(file) {
  const mediaType = classify(file);
  if (mediaType !== 'image') {
    const ext = extOf(file.name) || (mediaType === 'video' ? 'mp4' : 'm4a');
    // storage-js envoie le Blob dans un FormData et ignore contentType : le type du Blob fait foi.
    return { blob: new Blob([file], { type: file.type || MIME[ext] }), ext, mediaType };
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Ouvre l’admin dans Safari ou exporte la photo en JPEG.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  if (!blob) throw new Error('La photo n’a pas pu être convertie en JPEG. Exporte-la en JPEG et réessaie.');
  return { blob, ext: 'jpg', mediaType: 'image' };
}
