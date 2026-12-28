import * as db from './db.js';
import { h } from './ui.js';
import { photoImg } from './albums.js';
import { sortable } from './sortable.js';

// Profile grid preview: one tile per post album, showing its first photo.
export async function renderFeed() {
  const albums = (await db.listAlbums()).filter((a) => a.kind === 'post');

  const grid = h('div', { class: 'grid feed' }, albums.map((a) =>
    h('a', { class: 'tile', href: `#album/${a.id}`, 'data-id': a.id, draggable: false },
      a.photoIds.length ? photoImg(a.photoIds[0]) : h('span', { class: 'tile-name' }, a.name),
      a.photoIds.length > 1 ? h('span', { class: 'badge' }, String(a.photoIds.length)) : null,
    )));

  sortable(grid, (ids) => db.saveOrder(ids.map((id) => albums.find((a) => a.id === id))));

  return h('div', { class: 'feed-wrap' },
    h('h1', {}, 'Feed'),
    h('p', { class: 'muted' }, 'One tile per post album. Top-left is the newest post. Drag to reorder (press and hold on a phone).'),
    albums.length ? grid : h('p', { class: 'muted' }, 'No post albums yet.'),
  );
}
