// Takes the hidden details (where it was filmed, on what, by whom) out of an MP4 or MOV before it is uploaded.
// Those boxes are renamed to "free" and blanked, never removed: the picture and sound are found by their place in
// the file, so nothing may move.

const PRIVATE = new Set(['udta', 'meta', 'uuid']);
const HOLDS_BOXES = new Set(['moov', 'trak', 'mdia']);

// The box starting at `at`: its type, whole length and header length.
function box(view, at, end) {
  if (end - at < 8) return null;
  let size = view.getUint32(at);
  let head = 8;
  if (size === 1 && end - at >= 16) {
    size = Number(view.getBigUint64(at + 8));
    head = 16;
  } else if (size === 0) size = end - at;
  const type = String.fromCharCode(...[4, 5, 6, 7].map(i => view.getUint8(at + i)));
  return size >= head ? { type, size, head } : null;
}

function blank(bytes, view, from, to) {
  for (let at = from, b; at < to && (b = box(view, at, to)) && at + b.size <= to; at += b.size) {
    if (PRIVATE.has(b.type)) {
      bytes.set([102, 114, 101, 101], at + 4); // "free"
      bytes.fill(0, at + b.head, at + b.size);
    } else if (HOLDS_BOXES.has(b.type)) blank(bytes, view, at + b.head, at + b.size);
  }
}

/** @param {Blob} file */
export async function withoutLocation(file) {
  if (file.type !== 'video/mp4' && file.type !== 'video/quicktime') return file;
  const parts = [];
  let at = 0;
  let found = false;
  while (at < file.size) {
    const top = new DataView(await file.slice(at, at + 16).arrayBuffer());
    const b = box(top, 0, Math.min(16, file.size - at));
    // a box of "to the end" or longer than the 16 bytes read is worked out against the whole file
    const size = top.byteLength >= 4 && top.getUint32(0) === 0 ? file.size - at : b?.size;
    if (!b || !size || at + size > file.size) throw new Error('That video could not be read');
    if (b.type === 'moov' || PRIVATE.has(b.type)) {
      const bytes = new Uint8Array(await file.slice(at, at + size).arrayBuffer());
      blank(bytes, new DataView(bytes.buffer), 0, bytes.length);
      parts.push(bytes);
      found = found || b.type === 'moov';
    } else parts.push(file.slice(at, at + size));
    at += size;
  }
  if (!found) throw new Error('That video could not be read');
  return new Blob(parts, { type: file.type });
}
