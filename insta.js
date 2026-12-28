// Reads the JSON files of an Instagram "Export your information" download.
// No login: everything is computed from files the user picks.

const FILES = [
  [/^followers(_\d+)?\.json$/, 'followers'],
  [/^following(_\d+)?\.json$/, 'following'],
  [/^liked_posts(_\d+)?\.json$/, 'likes'],
  [/^(post_comments|reels_comments)(_\d+)?\.json$/, 'comments'],
  [/^story_likes(_\d+)?\.json$/, 'storyLikes'],
];

// Which list a file in the export feeds, or null if it is not used.
export function classify(path) {
  const base = path.split('/').pop();
  return FILES.find(([re]) => re.test(base))?.[1] ?? null;
}

const USERNAME = /^[a-z0-9._]{1,30}$/i;

function deepUsername(node) {
  if (!node || typeof node !== 'object') return null;
  if (node.label === 'Username' && typeof node.value === 'string') return node.value;
  for (const v of Object.values(node)) {
    const found = deepUsername(v);
    if (found) return found;
  }
  return null;
}

// The export's layout has changed over the years, so try each known place
// a username can sit and take the first that looks like one.
function usernameOf(item) {
  const entry = item.string_list_data?.[0];
  const candidates = [
    item.title,
    entry?.value,
    entry?.href?.match(/instagram\.com\/(?:_u\/)?([^/?#]+)/)?.[1],
    item.string_map_data?.['Media Owner']?.value,
    deepUsername(item),
  ];
  const hit = candidates.find((c) => typeof c === 'string' && USERNAME.test(c));
  return hit ? hit.toLowerCase() : null;
}

// One username per record in the file (repeats kept, so they can be counted).
export function usernames(json) {
  const items = Array.isArray(json)
    ? json
    : Object.values(json || {}).find(Array.isArray) || [];
  return items.map(usernameOf).filter(Boolean);
}

const tally = (list) => {
  const m = new Map();
  for (const u of list || []) m.set(u, (m.get(u) || 0) + 1);
  return m;
};

// lists: {followers, following, likes, comments, storyLikes}, each an array of usernames.
export function analyze(lists) {
  const followers = new Set(lists.followers);
  const following = new Set(lists.following);
  const likes = tally(lists.likes);
  const comments = tally(lists.comments);
  const storyLikes = tally(lists.storyLikes);

  const least = [...following].map((u) => {
    const row = { u, likes: likes.get(u) || 0, comments: comments.get(u) || 0, storyLikes: storyLikes.get(u) || 0 };
    row.total = row.likes + row.comments + row.storyLikes;
    return row;
  }).sort((a, b) => a.total - b.total || a.u.localeCompare(b.u));

  return {
    followers: followers.size,
    following: following.size,
    notFollowingBack: [...following].filter((u) => !followers.has(u)).sort(),
    notFollowedBack: [...followers].filter((u) => !following.has(u)).sort(),
    hasActivity: Boolean(lists.likes || lists.comments || lists.storyLikes),
    least,
  };
}
