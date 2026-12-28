import * as db from '../db.js';
import { renderFeed } from '../feed.js';
import { fakePhoto } from './albums.test.js';

const center = (el) => {
  const r = el.getBoundingClientRect();
  return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
};
const fire = (target, type, pos) => target.dispatchEvent(new PointerEvent(type, {
  bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, pointerId: 1, ...pos,
}));

export default async function () {
  const { ok, view } = window;
  for (const name of ['Three', 'Two', 'One']) await db.createAlbum(name, 'post');
  const names = async () => (await db.listAlbums()).filter((a) => a.kind === 'post').map((a) => a.name).join();
  ok((await names()).startsWith('One,Two,Three'), 'feed starts in album order');

  const first = (await db.listAlbums())[0];
  await db.addPhotos(first, [await fakePhoto('green'), await fakePhoto('pink')]);

  view.replaceChildren(await renderFeed());
  window.scrollTo(0, 0);
  const tiles = [...view.querySelectorAll('.tile')];
  ok(tiles.length === 5, 'feed shows one tile per post album');
  ok(tiles[0].querySelector('.badge')?.textContent === '2', 'multi-photo album shows a count badge');
  ok(Math.abs(tiles[0].offsetHeight / tiles[0].offsetWidth - 4 / 3) < 0.02, 'tiles are 3:4');
  ok(tiles[3].offsetTop > tiles[0].offsetTop && tiles[2].offsetTop === tiles[0].offsetTop, 'grid has 3 columns');

  // Drag the first tile onto the third.
  const from = center(tiles[0]);
  const to = center(tiles[2]);
  fire(tiles[0], 'pointerdown', from);
  fire(document, 'pointermove', { clientX: from.clientX + 20, clientY: from.clientY });
  ok(!!document.querySelector('.ghost'), 'dragging shows a ghost tile');
  fire(document, 'pointermove', to);
  fire(document, 'pointerup', to);
  await new Promise((r) => setTimeout(r, 100));
  ok(!document.querySelector('.ghost'), 'ghost is removed on drop');
  ok((await names()).startsWith('Two,Three,One'), 'dragging a tile reorders the albums and saves');
}
