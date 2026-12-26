import test from 'node:test';
import assert from 'node:assert/strict';
import { importPhotos, PhotoRotation, PHOTO_LIMIT, DISPLAY_SLOTS } from '../js/photos.js';

const images = (n) => Array.from({ length: n }, (_, i) => ({ id: i }));
const ignore = () => {};

test('limit counts readable files across batches, without decoding extras', async () => {
  assert.equal(PHOTO_LIMIT, 200);
  const photos = images(195),
    controller = new AbortController(),
    calls = [];
  const read = async (file) => {
    calls.push(file.id);
    if (file.id === 2) throw new Error('broken');
    return file;
  };
  const result = await importPhotos(images(8), photos, read, ignore, controller.signal);
  assert.deepEqual(result, { added: 5, failed: 1, skipped: 2, cancelled: false });
  assert.deepEqual(calls, [0, 1, 2, 3, 4, 5]);
  assert.equal(photos.length, 200);
  assert.deepEqual(
    photos.slice(-5).map((i) => i.id),
    [0, 1, 3, 4, 5],
  );
  await importPhotos(images(2), photos, read, ignore, controller.signal);
  assert.equal(calls.length, 6);
  photos.pop();
  const refill = await importPhotos(images(4), photos, read, ignore, controller.signal);
  assert.equal(refill.added, 1);
  assert.equal(photos.length, 200);
});

test('stopping keeps valid entries and releases the queue for the next batch', async () => {
  const controller = new AbortController(),
    photos = [];
  const result = await importPhotos(
    images(200),
    photos,
    async (f) => f,
    (n) => {
      if (n === 4) controller.abort();
    },
    controller.signal,
  );
  assert.deepEqual(result, { added: 4, failed: 0, skipped: 196, cancelled: true });
  await importPhotos(images(200), photos, async (f) => f, ignore, new AbortController().signal);
  assert.equal(photos.length, 200);
});

test('every photo rotates in without duplicate slots, including partially filled final groups', () => {
  assert.equal(DISPLAY_SLOTS, 12);
  for (const count of [0, 1, 11, 12, 13, 24, 25, 199, 200]) {
    const rotation = new PhotoRotation(count, Math.max(0, count - 1));
    const seen = new Set();
    for (let k = 0; k <= count * 2; k++) {
      assert.equal(new Set(rotation.indices).size, Math.min(count, DISPLAY_SLOTS));
      for (const index of rotation.indices) {
        assert(index >= 0 && index < count);
        seen.add(index);
      }
      rotation.advance();
    }
    assert.equal(seen.size, count);
  }
});
