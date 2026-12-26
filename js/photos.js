// Album capacity and the number of live WebGL textures are independent.
export const PHOTO_LIMIT = 200;
export const DISPLAY_SLOTS = 12;

export async function importPhotos(files, photos, read, progress, signal) {
  let processed = 0,
    failed = 0;
  const initial = photos.length;
  for (const file of files) {
    if (signal.aborted || photos.length >= PHOTO_LIMIT) break;
    let entry;
    try {
      entry = await read(file);
    } catch {
      failed++;
    }
    if (entry) photos.push(entry);
    progress(++processed);
  }
  return {
    added: photos.length - initial,
    failed,
    skipped: files.length - processed,
    cancelled: signal.aborted,
  };
}

// Replace one slot at a time, using separate cursors so counts such as 13 and 200
// both cycle without duplicates in the current group.
export class PhotoRotation {
  constructor(count, start = 0) {
    const slots = Math.min(DISPLAY_SLOTS, count);
    this.indices = Array.from({ length: slots }, (_, i) => (start + i) % count);
    this.count = count;
    this.cursor = 0;
    this.next = count ? (start + slots) % count : 0;
  }
  advance() {
    if (this.count <= DISPLAY_SLOTS) return;
    this.indices[this.cursor] = this.next;
    this.next = (this.next + 1) % this.count;
    this.cursor = (this.cursor + 1) % DISPLAY_SLOTS;
  }
}
