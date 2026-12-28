import * as db from './db.js';
import { h } from './ui.js';
import { listZip, readZipText } from './zip.js';
import { classify, usernames, analyze } from './insta.js';

// Reads the picked files (export ZIPs and/or loose JSON files) into username lists.
export async function readExport(files) {
  const lists = {};
  const add = (kind, text) => {
    (lists[kind] ??= []).push(...usernames(JSON.parse(text)));
  };
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      for (const entry of await listZip(file)) {
        const kind = classify(entry.name);
        if (kind) add(kind, await readZipText(file, entry));
      }
    } else {
      const kind = classify(file.name);
      if (kind) add(kind, await file.text());
    }
  }
  if (!lists.followers || !lists.following) {
    throw new Error('Could not find the followers and following lists in those files. '
      + 'Check that the export included "Followers and following" and that the format was JSON, not HTML.');
  }
  return lists;
}

const profile = (u) =>
  h('a', { href: `https://www.instagram.com/${u}/`, target: '_blank', rel: 'noopener' }, '@' + u);

function list(title, rows, render, note) {
  return h('details', { class: 'list' },
    h('summary', {}, title, h('span', { class: 'muted' }, ` ${rows.length}`)),
    note ? h('p', { class: 'muted' }, note) : null,
    h('ul', {}, rows.map((r) => h('li', {}, render(r)))),
  );
}

function results(saved) {
  const r = saved.result;
  return h('div', {},
    h('p', { class: 'muted' },
      `From the export loaded ${new Date(saved.at).toLocaleDateString()}: ${r.followers} followers, ${r.following} following.`),
    list("Don't follow you back", r.notFollowingBack, profile),
    list("You don't follow back", r.notFollowedBack, profile),
    r.hasActivity
      ? list('Least interacted with', r.least,
          (row) => [profile(row.u), h('span', { class: 'muted' },
            ` ${row.likes} likes · ${row.comments} comments · ${row.storyLikes} story likes`)],
          'Accounts you follow, fewest interactions first. Counts are your likes, comments and story likes on their posts over the export\'s date range. Messages, views and their activity on your posts are not counted.')
      : h('p', { class: 'muted' }, 'Least interacted with: the export had no likes, comments or story likes files, so this list is not available.'),
  );
}

export async function renderFollowers() {
  const out = h('div', {});
  const status = h('p', { class: 'muted' });
  const saved = await db.kvGet('followers');
  if (saved) out.replaceChildren(results(saved));

  const picker = h('input', {
    type: 'file', accept: '.zip,.json,application/zip,application/json', multiple: true, hidden: true,
    onchange: async () => {
      const files = [...picker.files];
      picker.value = '';
      if (!files.length) return;
      status.textContent = 'Reading…';
      try {
        const next = { at: Date.now(), result: analyze(await readExport(files)) };
        await db.kvSet('followers', next);
        out.replaceChildren(results(next));
        status.textContent = '';
      } catch (e) {
        status.textContent = e.message;
      }
    },
  });

  return h('div', {},
    h('h1', {}, 'Followers'),
    h('details', { class: 'list', open: !saved },
      h('summary', {}, 'How to get the file'),
      h('ol', { class: 'muted' },
        h('li', {}, 'Instagram → Settings → Accounts Center → Your information and permissions → Export your information.'),
        h('li', {}, 'Create export → Export to device.'),
        h('li', {}, 'Customize information: keep Followers and following, Likes, Comments and Story interactions. Clear the rest.'),
        h('li', {}, 'Date range: All time. Format: JSON (the default is HTML, which will not work).'),
        h('li', {}, 'Instagram emails when the export is ready. Download the ZIP and pick it here.'),
      ),
      h('p', { class: 'muted' }, 'The file is read on this device and is not uploaded anywhere. No Instagram login is used.'),
    ),
    h('div', { class: 'row' },
      h('button', { class: 'primary', onclick: () => picker.click() }, saved ? 'Load a newer export' : 'Choose export file'),
      picker,
    ),
    status,
    out,
  );
}
