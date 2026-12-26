import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../js/gestures.js';
import { controls } from '../js/interaction.js';
import { radiusAt } from '../js/tree.js';

// Synthetic landmarks use the same indices as MediaPipe Hands.
function hand(n = 4, x = 0.25, span = 0.18) {
  const p = Array.from({ length: 21 }, () => ({ x, y: 0.75 }));
  p[9].y -= span;
  p[4] = { x: x - span * 0.76, y: 0.75 - 0.65 * span };
  [8, 12, 16, 20].forEach((i, j) => {
    p[i - 2].y -= 1.21 * span;
    p[i].y -= (j < n ? 1.72 : 0.76) * span;
  });
  return p;
}
test('no hand, a fist, open hand and ambiguous gestures', () => {
  assert.equal(classify([]), '');
  for (const size of [0.06, 0.18, 0.36]) {
    assert.equal(classify([hand(0, 0.25, size)]), 'photo');
    assert.equal(classify([hand(4, 0.25, size)]), 'scatter');
    assert.equal(classify([hand(2, 0.25, size)]), '');
  }
});
test('pinching and two-handed poses', () => {
  const a = hand(),
    b = hand(4, 0.72);
  assert.equal(classify([hand(0), hand(0, 0.7)]), 'tree');
  a[4] = { ...a[8] };
  assert.equal(classify([a]), 'pinch');
  assert.equal(classify([a, b]), '');
  a[4] = b[4] = { x: 0.5, y: 0.6 };
  a[8] = b[8] = { x: 0.5, y: 0.39 };
  assert.equal(classify([a, b]), 'heart');
});
test('branch radii stay positive and taper toward the top', () => {
  assert.ok(radiusAt(-4) > 3 && radiusAt(4) < 0.1);
  for (let j = -40; j < 40; j++) assert.ok(radiusAt(j / 10) >= radiusAt((j + 1) / 10));
});
test('pinch, two fingers, three fingers and a slow drag are distinct', () => {
  const previous = globalThis.window;
  globalThis.window = new EventTarget();
  try {
    const canvas = new EventTarget(),
      calls = [];
    canvas.setPointerCapture = () => {};
    const app = {
      zoom: 1,
      setZoom(z) {
        this.zoom = z;
      },
      select(mode) {
        calls.push(mode);
      },
      rotate() {
        calls.push('rotate');
      },
      hit() {
        throw Error('unexpected tap');
      },
    };
    controls(canvas, app, {}, {});
    const pointer = (type, id, x = id * 10) =>
      canvas.dispatchEvent(
        Object.assign(new Event('pointer' + type), { button: 0, pointerId: id, clientX: x, clientY: 1 }),
      );
    pointer('down', 1);
    pointer('down', 2);
    pointer('move', 2, 30);
    pointer('up', 2);
    pointer('up', 1);
    assert.equal(app.zoom, 2);
    assert.deepEqual(calls, []);
    for (const n of [2, 3])
      for (const type of ['down', 'up']) for (let i = 1; i <= n; i++) pointer(type, i);
    pointer('down', 1);
    for (const x of [12, 14, 16, 18]) pointer('move', 1, x);
    pointer('up', 1);
    assert.deepEqual(calls, ['tree', 'scatter', 'rotate']);
    assert.equal(app.dragging, false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
