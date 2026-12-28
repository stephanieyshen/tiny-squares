import { readExport, renderFollowers } from '../followers.js';
import { analyze } from '../insta.js';
import * as db from '../db.js';

export default async function () {
  const { ok, view } = window;
  const blob = await (await fetch('./fixtures/export.zip')).blob();
  const zip = new File([blob], 'instagram-export.zip');

  const lists = await readExport([zip]);
  ok(lists.followers.join() === 'ana.b,ben_c,cleo,dev', 'reads followers from the zip');
  ok(lists.following.join() === 'ana.b,ben_c,eli.new,fay', 'reads following in old and new layouts');
  ok(lists.likes.join() === 'ana.b,ana.b,ben_c', 'reads post likes in old and new layouts');
  ok(lists.comments.slice().sort().join() === 'ana.b,eli.new', 'reads post and reel comments (deflated and stored)');
  ok(lists.storyLikes.join() === 'ben_c', 'reads story likes');

  const r = analyze(lists);
  ok(r.notFollowingBack.join() === 'eli.new,fay', "finds who doesn't follow back");
  ok(r.notFollowedBack.join() === 'cleo,dev', "finds who you don't follow back");
  ok(r.least.map((x) => `${x.u}:${x.total}`).join() === 'fay:0,eli.new:1,ben_c:2,ana.b:3', 'ranks least interacted first');

  const loose = await readExport([
    new File([JSON.stringify([{ title: '', string_list_data: [{ value: 'a' }] }])], 'followers_1.json'),
    new File([JSON.stringify({ relationships_following: [{ title: 'b', string_list_data: [{}] }] })], 'following.json'),
  ]);
  ok(loose.followers.join() === 'a' && loose.following.join() === 'b', 'reads loose JSON files');
  ok(analyze(loose).hasActivity === false, 'flags an export with no activity files');

  let err = '';
  try { await readExport([new File(['{}'], 'notes.json')]); } catch (e) { err = e.message; }
  ok(err.includes('JSON, not HTML'), 'explains when the lists are missing');
  try { await readExport([new File(['hello'], 'x.zip')]); } catch (e) { err = e.message; }
  ok(err.includes('not a ZIP'), 'rejects a file that is not a zip');

  await db.kvSet('followers', { at: Date.now(), result: r });
  view.replaceChildren(await renderFollowers());
  const titles = [...view.querySelectorAll('details.list summary')].map((s) => s.textContent);
  ok(titles.some((t) => t.startsWith("Don't follow you back 2")), 'shows the saved result with counts');
  ok(view.querySelector('a[href="https://www.instagram.com/fay/"]') !== null, 'links each account to its profile');
}
