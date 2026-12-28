import * as db from '../db.js';
import { renderAlbums, renderAlbum } from '../albums.js';

export function fakePhoto(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 20;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 20, 20);
  return new Promise((res) => c.toBlob(res, 'image/jpeg'));
}

export default async function () {
  const { ok, view } = window;
  const a = await db.createAlbum('Beach', 'post');
  const b = await db.createAlbum('Cafe', 'post');
  const s = await db.createAlbum('Sunsets', 'story');
  await db.addPhotos(a, [await fakePhoto('red'), await fakePhoto('blue')]);

  let albums = await db.listAlbums();
  ok(albums.map((x) => x.name).join() === 'Sunsets,Cafe,Beach', 'new albums are listed first');
  ok((await db.getAlbum(a.id)).photoIds.length === 2, 'photos are saved to the album');
  ok((await db.photoUrl(a.photoIds[0])).startsWith('blob:'), 'photo blob can be read back');

  view.replaceChildren(await renderAlbums());
  const sections = view.querySelectorAll('section');
  ok(sections[0].querySelectorAll('.card').length === 2, 'posts section shows 2 albums');
  ok(sections[1].querySelectorAll('.card').length === 1, 'story section shows 1 album');

  view.replaceChildren(await renderAlbum(a.id));
  ok(view.querySelectorAll('.photo').length === 2, 'album view shows 2 photos');
  ok(view.querySelector('input.title').value === 'Beach', 'album view shows the name');

  await db.deletePhoto(a, a.photoIds[0]);
  ok((await db.getAlbum(a.id)).photoIds.length === 1, 'deleting a photo removes it');

  await db.saveOrder([a, b]);
  albums = (await db.listAlbums()).filter((x) => x.kind === 'post');
  ok(albums.map((x) => x.name).join() === 'Beach,Cafe', 'saveOrder persists a new order');

  await db.deleteAlbum(s);
  ok((await db.listAlbums()).length === 2, 'deleting an album removes it');
}
