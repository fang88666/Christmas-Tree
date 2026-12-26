export function controls(canvas, app, album, commands) {
  const touches = new Map();
  let largest = 0,
    drag = false,
    start = 0,
    distance = 0,
    baseZoom = 1,
    tapTimer,
    lastTap = -1000;
  const separation = () => {
    const [a, b] = touches.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    app.select('scatter');
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      app.setZoom(app.zoom * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.034 : 0.0014)));
    },
    { passive: false },
  );
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    if (!touches.size) {
      drag = false;
      start = performance.now();
      largest = 0;
    }
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    app.dragging = true;
    largest = Math.max(largest, touches.size);
    if (touches.size === 2) {
      distance = Math.max(1, separation());
      baseZoom = app.zoom;
    }
    if (largest >= 2) clearTimeout(tapTimer);
    if (touches.size === 3) app.select('scatter');
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = touches.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > 6) {
      drag = true;
      clearTimeout(tapTimer);
    }
    if (touches.size === 2 && largest === 2 && drag) app.setZoom((baseZoom * separation()) / distance);
    if (drag && (largest === 1 || touches.size === 3)) app.rotate(dx * 0.008, dy * 0.005);
  });
  function release(e) {
    if (!touches.delete(e.pointerId) || touches.size) return;
    app.dragging = false;
    const now = performance.now();
    if (e.type !== 'pointerup' || drag || now - start > 550) return;
    if (largest === 2) {
      app.select('tree');
      return;
    }
    if (largest !== 1) return;
    if (now - lastTap < 295) {
      clearTimeout(tapTimer);
      lastTap = -1000;
      app.select('tree');
      return;
    }
    lastTap = now;
    const i = app.hit(e.clientX, e.clientY);
    tapTimer = setTimeout(() => {
      if (!document.querySelector('dialog[open]')) album.pick(i);
    }, 300);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, release);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === ' ' && e.target.matches('button:focus-visible')) return;
    const action = commands[e.key.toLowerCase()];
    if (action) {
      e.preventDefault();
      if (!e.repeat || e.key.startsWith('Arrow') || '+-='.includes(e.key)) action();
    }
  });
}
