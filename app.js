import { renderAlbums, renderAlbum } from './albums.js';
import { renderFeed } from './feed.js';
import { renderFollowers } from './followers.js';

const routes = {
  albums: renderAlbums,
  album: renderAlbum,
  feed: renderFeed,
  followers: renderFollowers,
};

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');

async function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  const render = routes[name] || routes.albums;
  const tab = name === 'album' ? 'albums' : routes[name] ? name : 'albums';
  for (const b of tabs.children) b.classList.toggle('on', b.dataset.tab === tab);
  const content = await render(arg);
  view.replaceChildren(content);
  window.scrollTo(0, 0);
}

tabs.addEventListener('click', (e) => {
  const tab = e.target.dataset?.tab;
  if (tab) location.hash = tab;
});
window.addEventListener('hashchange', route);
route();

// Ask the browser not to evict stored photos under storage pressure.
navigator.storage?.persist?.();
