# Tiny Squares

Instagram feed planner. Static web app, no build step, no server, no accounts.

## Running
- Any static host serves it as is. Locally: `python3 -m http.server` in this folder, then open the printed address.
- iPhone: open the hosted URL in Safari → Share → Add to Home Screen.
- Needs a connection to load; there is no offline cache.

## Albums
- Two kinds: Posts and Story potential. An album can be switched between them.
- Photos are added from the photo library or files, any number at a time.
- Photos are stored downscaled (1440 px long edge, JPEG) to fit more on the device. Originals are not kept.
- Drag albums to reorder them. Inside an album, drag photos to reorder; the first photo is the cover.
- On a phone, press and hold a tile before dragging.
- Tap a photo to view or delete it.
- HEIC photos work in Safari. Other browsers on the Mac may fail to read them.

## Feed
- 3-column grid of the post albums, one 3:4 tile per album showing its cover. Top-left is the newest post.
- A number badge marks albums with more than one photo.
- Drag to reorder. The order is shared with the Albums tab.

## Followers
- Works from Instagram's "Export your information" ZIP (format JSON). No Instagram or Meta login.
- Lists: accounts that don't follow back, accounts not followed back, and followed accounts ranked by fewest interactions.
- Interactions counted: own likes on their posts, own comments on their posts and reels, own story likes. Not counted: messages, views, their likes or comments.
- Only as current as the export. A new export has to be loaded to refresh.
- Exports over 4 GB are rejected; request the export with only Followers and following, Likes, Comments and Story interactions.
- The parser is tested against made-up files in the export's known layouts, not yet against a real export.

## Storage
- Everything is kept in the browser's IndexedDB on the device in use. Phone and Mac do not sync.
- Clearing the browser's site data deletes the albums.

## Tests
- Serve the folder locally and open `test/test.html`. It wipes the app's stored data on that address first, and refuses to run anywhere but localhost.
