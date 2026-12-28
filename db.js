// IndexedDB storage. Everything stays on this device.
// albums: {id, name, kind: 'post'|'story', order, photoIds: [id...]}
// photos: {id, albumId, blob}
// kv:     {key, value}

let dbp;
function open() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('tiny-squares', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('albums', { keyPath: 'id' });
      db.createObjectStore('photos', { keyPath: 'id' });
      db.createObjectStore('kv', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = tx.onabort = () => reject(tx.error);
    result = fn(tx);
  });
}

const wrap = (req) => new Promise((res, rej) => {
  req.onsuccess = () => res(req.result);
  req.onerror = () => rej(req.error);
});

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function listAlbums() {
  const db = await open();
  const all = await wrap(db.transaction('albums').objectStore('albums').getAll());
  return all.sort((a, b) => a.order - b.order);
}

export async function getAlbum(id) {
  const db = await open();
  return wrap(db.transaction('albums').objectStore('albums').get(id));
}

export const putAlbum = (album) =>
  run(['albums'], 'readwrite', (tx) => { tx.objectStore('albums').put(album); });

export async function createAlbum(name, kind) {
  const albums = await listAlbums();
  // New albums go first: in the feed, the top-left tile is the newest post.
  const order = albums.length ? Math.min(...albums.map((a) => a.order)) - 1 : 0;
  const album = { id: uid(), name, kind, order, photoIds: [] };
  await putAlbum(album);
  return album;
}

export const deleteAlbum = (album) =>
  run(['albums', 'photos'], 'readwrite', (tx) => {
    tx.objectStore('albums').delete(album.id);
    for (const id of album.photoIds) tx.objectStore('photos').delete(id);
  });

// Save the given albums in this order (used after drag reordering).
export const saveOrder = (albums) =>
  run(['albums'], 'readwrite', (tx) => {
    albums.forEach((a, i) => { a.order = i; tx.objectStore('albums').put(a); });
  });

export async function addPhotos(album, blobs) {
  const photos = blobs.map((blob) => ({ id: uid(), albumId: album.id, blob }));
  album.photoIds.push(...photos.map((p) => p.id));
  await run(['albums', 'photos'], 'readwrite', (tx) => {
    for (const p of photos) tx.objectStore('photos').put(p);
    tx.objectStore('albums').put(album);
  });
}

export async function deletePhoto(album, photoId) {
  album.photoIds = album.photoIds.filter((id) => id !== photoId);
  await run(['albums', 'photos'], 'readwrite', (tx) => {
    tx.objectStore('photos').delete(photoId);
    tx.objectStore('albums').put(album);
  });
}

// Object URLs for photo blobs, cached for the life of the page.
const urls = new Map();
export async function photoUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const db = await open();
  const p = await wrap(db.transaction('photos').objectStore('photos').get(id));
  if (!p) return '';
  const url = URL.createObjectURL(p.blob);
  urls.set(id, url);
  return url;
}

export async function kvGet(key) {
  const db = await open();
  const row = await wrap(db.transaction('kv').objectStore('kv').get(key));
  return row?.value;
}

export const kvSet = (key, value) =>
  run(['kv'], 'readwrite', (tx) => { tx.objectStore('kv').put({ key, value }); });
