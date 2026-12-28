import * as db from './db.js';
import { h, go } from './ui.js';
import { sortable } from './sortable.js';

const MAX_EDGE = 1440; // photos are stored downscaled so many fit on the device

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A lazily filled <img> for a stored photo.
export function photoImg(id) {
  const img = h('img', { alt: '', draggable: false });
  if (id) db.photoUrl(id).then((url) => { img.src = url; });
  return img;
}

export function albumCard(album) {
  return h('a', { class: 'card', href: `#album/${album.id}`, 'data-id': album.id, draggable: false },
    h('div', { class: 'cover' }, album.photoIds.length ? photoImg(album.photoIds[0]) : null),
    h('div', { class: 'card-name' }, album.name),
    h('div', { class: 'card-count' }, `${album.photoIds.length} photo${album.photoIds.length === 1 ? '' : 's'}`),
  );
}

export async function renderAlbums() {
  const albums = await db.listAlbums();

  const section = (title, kind) => {
    const mine = albums.filter((a) => a.kind === kind);
    const grid = h('div', { class: 'grid cards' }, mine.map(albumCard));
    sortable(grid, (ids) => db.saveOrder(ids.map((id) => mine.find((a) => a.id === id))));
    const add = h('button', {
      class: 'small',
      onclick: async () => {
        const name = prompt(`Name for the new ${kind} album`);
        if (!name?.trim()) return;
        const album = await db.createAlbum(name.trim(), kind);
        go(`album/${album.id}`);
      },
    }, '+ New');
    return h('section', {},
      h('div', { class: 'row' }, h('h2', {}, title), add),
      mine.length ? grid : h('p', { class: 'muted' }, 'No albums yet.'),
    );
  };

  return h('div', {},
    h('h1', {}, 'Albums'),
    section('Posts', 'post'),
    section('Story potential', 'story'),
  );
}

export async function renderAlbum(id) {
  const album = await db.getAlbum(id);
  if (!album) return h('p', { class: 'muted' }, 'Album not found.');

  const grid = h('div', { class: 'grid photos' });
  // Drag photos to reorder; the first one is the album cover.
  sortable(grid, async (ids) => { album.photoIds = ids; await db.putAlbum(album); });
  const count = h('span', { class: 'muted' });
  const status = h('span', { class: 'muted' });

  const fill = () => {
    count.textContent = `${album.photoIds.length} photo${album.photoIds.length === 1 ? '' : 's'}`;
    grid.replaceChildren(...album.photoIds.map((pid) =>
      h('button', { class: 'photo', 'data-id': pid, onclick: () => lightbox(pid) }, photoImg(pid))));
  };

  const lightbox = async (pid) => {
    const dlg = h('dialog', { class: 'lightbox', onclose: () => dlg.remove() },
      h('img', { src: await db.photoUrl(pid), alt: '' }),
      h('div', { class: 'row' },
        h('button', {
          class: 'danger',
          onclick: async () => { await db.deletePhoto(album, pid); dlg.close(); fill(); },
        }, 'Delete photo'),
        h('button', { onclick: () => dlg.close() }, 'Close'),
      ),
    );
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.body.append(dlg);
    dlg.showModal();
  };

  const picker = h('input', {
    type: 'file', accept: 'image/*', multiple: true, hidden: true,
    onchange: async () => {
      const files = [...picker.files];
      picker.value = '';
      let failed = 0;
      for (let i = 0; i < files.length; i++) {
        status.textContent = `Adding ${i + 1} of ${files.length}…`;
        try {
          await db.addPhotos(album, [await shrink(files[i])]);
        } catch {
          failed++;
        }
        fill();
      }
      status.textContent = failed ? `${failed} file${failed === 1 ? '' : 's'} could not be read.` : '';
    },
  });

  const name = h('input', {
    class: 'title', value: album.name, 'aria-label': 'Album name',
    onchange: async () => {
      album.name = name.value.trim() || album.name;
      name.value = album.name;
      await db.putAlbum(album);
    },
  });

  const kind = h('select', {
    'aria-label': 'Album type',
    onchange: async () => { album.kind = kind.value; await db.putAlbum(album); },
  },
    h('option', { value: 'post' }, 'Post'),
    h('option', { value: 'story' }, 'Story potential'),
  );
  kind.value = album.kind;

  fill();
  return h('div', {},
    h('a', { class: 'back', href: '#albums' }, '‹ Albums'),
    name,
    h('div', { class: 'row wrap' },
      kind, count,
      h('span', { class: 'spacer' }),
      h('button', { class: 'primary', onclick: () => picker.click() }, 'Add photos'),
      picker,
    ),
    status,
    grid,
    h('button', {
      class: 'danger bottom',
      onclick: async () => {
        if (!confirm(`Delete "${album.name}" and its ${album.photoIds.length} photos?`)) return;
        await db.deleteAlbum(album);
        go('albums');
      },
    }, 'Delete album'),
  );
}
