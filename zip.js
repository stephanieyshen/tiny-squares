// Minimal ZIP reader: lists entries from the central directory and inflates
// only the ones asked for, so a large export is never loaded whole.

const u16 = (v, o) => v.getUint16(o, true);
const u32 = (v, o) => v.getUint32(o, true);
const view = async (blob, start, end) => new DataView(await blob.slice(start, end).arrayBuffer());

export async function listZip(file) {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await view(file, tailStart, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This file is not a ZIP archive.');
  const count = u16(tail, eocd + 10);
  const size = u32(tail, eocd + 12);
  const offset = u32(tail, eocd + 16);
  if (count === 0xffff || offset === 0xffffffff) {
    throw new Error('This export is too large to read. Request a new one with only the categories listed above.');
  }

  const cd = await view(file, offset, offset + size);
  const decoder = new TextDecoder();
  const entries = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (u32(cd, p) !== 0x02014b50) throw new Error('The ZIP archive is damaged.');
    const nameLen = u16(cd, p + 28);
    entries.push({
      name: decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen)),
      method: u16(cd, p + 10),
      compressedSize: u32(cd, p + 20),
      headerOffset: u32(cd, p + 42),
    });
    p += 46 + nameLen + u16(cd, p + 30) + u16(cd, p + 32);
  }
  return entries;
}

export async function readZipText(file, entry) {
  const head = await view(file, entry.headerOffset, entry.headerOffset + 30);
  const start = entry.headerOffset + 30 + u16(head, 26) + u16(head, 28);
  const data = file.slice(start, start + entry.compressedSize);
  if (entry.method === 0) return data.text();
  if (entry.method !== 8) throw new Error(`Unsupported compression in ${entry.name}.`);
  const stream = data.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}
