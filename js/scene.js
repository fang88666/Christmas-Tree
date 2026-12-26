import * as T from 'three';
import { PhotoRotation, DISPLAY_SLOTS } from './photos.js';
import { landscape } from './landscape.js';
import { createTree, radiusAt } from './tree.js';
import { constellation, snow, fireworks, flare } from './effects.js';
import { themes, TAU, clamp, mix } from './common.js';

function dispose(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  group.removeFromParent();
}
export function stage(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.z = 26;
  const sky = document.createElement('canvas');
  const root = new T.Group(),
    ornaments = new T.Group();
  scene.add(root, new T.HemisphereLight(0xffefd0, 0xdab9ad, 1.72));
  root.add(ornaments);
  const sun = new T.DirectionalLight(0xffe7b9, 2.5);
  sun.position.set(3, 6, 6);
  scene.add(sun);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const low = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) < 5;
  const uniforms = {
    time: { value: 0 },
    unit: { value: 1 },
    enter: { value: reduced ? 0 : 1 },
    form: { value: 0 },
    spread: { value: 0 },
    pixel: { value: 1 },
    screen: { value: new T.Vector2() },
  };
  const snowflakes = snow(uniforms),
    party = fireworks(uniforms);
  scene.add(snowflakes, ...party.objects);
  let shape,
    sparks,
    layout,
    palette,
    mode = 'tree',
    turn = !reduced,
    dragging = false;
  let yaw = 0,
    tilt = 0,
    zoom = 1,
    goalZoom = 1,
    last = 0,
    still = 0,
    frames = 0;
  const started = performance.now();
  let maxPixel = 1,
    quality = 1,
    frameTime = 0,
    bgTimer,
    paused = false;
  const album = [],
    facing = new T.Quaternion(),
    orbitPosition = new T.Vector3();
  function adjustResolution() {
    const { w, h, compact } = layout;
    const pixel = Math.min(maxPixel, Math.max(1, maxPixel * quality));
    renderer.setPixelRatio(pixel);
    renderer.setSize(w, h, false);
    uniforms.pixel.value = pixel;
    snowflakes.geometry.setDrawRange(
      0,
      Math.min(4200, Math.floor(((w * h) / 940 + 180) * quality * (compact ? 0.8 : 1))),
    );
  }
  function paintSky() {
    clearTimeout(bgTimer);
    bgTimer = 0;
    // WebGL texture storage is immutable after upload. Recreate it when the canvas changes.
    scene.background?.dispose();
    landscape(sky, layout, palette);
    const backdrop = new T.CanvasTexture(sky);
    backdrop.colorSpace = T.SRGBColorSpace;
    backdrop.generateMipmaps = false;
    backdrop.minFilter = T.LinearFilter;
    scene.background = backdrop;
  }
  function fit(initial = false) {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    const compact = (w / h <= 1.1 || (w <= 680 && h >= 520)) && !(h <= 600 && w > h);
    const top = compact ? h * 0.247 : Math.max(15, h * 0.063);
    const bottom = compact ? Math.max(117, h * 0.157) : h < 600 ? 60 : Math.max(91, h * 0.136);
    const unit = Math.max(
      1,
      Math.min((h - top - bottom) / 9.98, (w * (compact ? 0.915 : 0.537)) / 7.75),
    );
    const cy = (top + h - bottom) * 0.5,
      cx = w * (compact ? 0.5 : 0.514);
    layout = { w, h, unit, cy, cx, compact };
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(h / (52 * unit)) * 180) / Math.PI;
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    camera.updateProjectionMatrix();
    maxPixel = Math.min(devicePixelRatio, low ? 1.4 : 2, Math.sqrt((low ? 1700000 : 3500000) / (w * h)));
    uniforms.screen.value.set(w, h);
    adjustResolution();
    clearTimeout(bgTimer);
    if (initial) paintSky();
    else bgTimer = setTimeout(paintSky, 95);
  }
  function setTheme(index) {
    palette = themes[index];
    if (shape) {
      dispose(shape.group);
      dispose(sparks);
    }
    shape = createTree(palette);
    shape.group.add(flare(palette.glow));
    sparks = constellation(shape.spangles, palette, uniforms);
    sparks.material.depthTest = true;
    root.add(shape.group, sparks);
    if (layout) paintSky();
  }
  setTheme(0);
  fit(true);
  window.addEventListener('resize', () => fit());
  function select(next) {
    mode = next;
    goalZoom = 1;
    tilt = 0;
    still = 0;
    // Avoid spinning back through many accumulated turns when changing shape.
    root.rotation.y = Math.atan2(Math.sin(root.rotation.y), Math.cos(root.rotation.y));
    yaw = 0;
  }
  function rotate(dx, dy) {
    yaw += dx;
    tilt = clamp(tilt + dy, mode === 'tree' ? -0.36 : -1.28, mode === 'tree' ? 0.36 : 1.28);
    still = uniforms.time.value + 2.4;
  }
  function setZoom(value) {
    goalZoom = clamp(value, 0.56, 1.86);
  }
  let entries = [],
    rotation = new PhotoRotation(0),
    elapsedSlot = 0;
  function framePhoto(slot) {
    const mesh = album[slot],
      index = rotation.indices[slot];
    const { thumb } = entries[index];
    const tex = mesh.material.map,
      ctx = tex.image.getContext('2d');
    const { width, height } = thumb,
      side = Math.min(width, height);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, tex.image.width, tex.image.height);
    ctx.drawImage(thumb, (width - side) / 2, (height - side) / 2, side, side, 9, 9, 174, 174);
    tex.needsUpdate = true;
    mesh.userData.photoIndex = index;
  }
  function setAlbum(photos, start = 0) {
    entries = photos.slice();
    rotation = new PhotoRotation(entries.length, entries.length > DISPLAY_SLOTS ? start : 0);
    elapsedSlot = 0;
    const count = rotation.indices.length;
    while (album.length > count) dispose(album.pop());
    while (album.length < count) {
      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 220;
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      const mesh = new T.Mesh(
        new T.PlaneGeometry(0.81, 0.93),
        new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
      );
      ornaments.add(mesh);
      album.push(mesh);
    }
    for (let i = 0; i < count; i++) framePhoto(i);
  }
  // Update only one small texture at a time. Keep the mapping stable while interacting.
  function cyclePhotos(dt) {
    if (
      entries.length <= DISPLAY_SLOTS ||
      !turn ||
      dragging ||
      mode === 'heart' ||
      uniforms.time.value < still ||
      document.querySelector('dialog[open]')
    )
      return;
    elapsedSlot += dt;
    if (elapsedSlot >= 0.85) {
      elapsedSlot = 0;
      const slot = rotation.cursor;
      rotation.advance();
      framePhoto(slot);
    }
  }
  function hit(x, y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((x / layout.w) * 2 - 1, 1 - (y / layout.h) * 2), camera);
    const o = ray
      .intersectObjects(album, false)
      .find((it) => it.object.visible && (mode === 'scatter' || it.point.z > 0));
    return o ? o.object.userData.photoIndex : -1;
  }
  function placePhotos(t, spread, form) {
    if (!album.length) return;
    const q = facing.copy(root.quaternion).invert();
    for (let i = 0; i < album.length; i++) {
      const a = i * 2.4,
        b = (TAU * i) / album.length + 0.29;
      const obj = album[i],
        y = 1.84 - ((i * 2.13 + 1.47) % 4.9),
        rad = radiusAt(y) + 0.42;
      obj.position
        .set(rad * Math.sin(a), y, rad * Math.cos(a))
        .lerp(
          orbitPosition.set(
            5.25 * Math.sin(b),
            2.18 * Math.sin(b * 2 + 0.52) + 0.15 * Math.cos(t + b),
            5.25 * Math.cos(b),
          ),
          spread,
        );
      obj.quaternion.copy(q);
      obj.rotateZ(Math.sin(i + 1) * 0.102);
      obj.scale.setScalar((1 + spread * 1.18) * (1 - form) * (1 - uniforms.enter.value));
      obj.visible = form < 0.95;
    }
  }
  function draw(ms) {
    const raw = Math.max(0, (ms - last) / 1000),
      dt = Math.min(0.085, raw);
    last = ms;
    const u = uniforms,
      ease = 1 - Math.exp(-dt * (reduced ? 38 : 4.2));
    const elapsed = Math.max(0, ms - started) / 1000;
    const t = (u.time.value += dt);
    u.enter.value = reduced ? 0 : Math.pow(1 - Math.min(1, elapsed / 1.58), 3);
    u.form.value = mix(u.form.value, +(mode === 'heart'), ease);
    u.spread.value = mix(u.spread.value, +(mode === 'scatter'), ease);
    const form = u.form.value,
      spread = u.spread.value;
    zoom = mix(zoom, goalZoom, ease * 1.5 > 1 ? 1 : ease * 1.5);
    const scale = zoom * (1 - 0.12 * form - (layout.compact ? 0.44 : 0.33) * spread);
    root.scale.setScalar(scale);
    u.unit.value = layout.unit * u.pixel.value * scale;
    if (turn && !dragging && t > still)
      yaw += dt * (mode === 'tree' ? 0.092 : mode === 'heart' ? 0 : 0.16);
    root.rotation.order = 'YXZ';
    root.rotation.y = mix(
      root.rotation.y,
      yaw + (turn ? 0.19 * Math.sin(t * 0.55) * form : 0),
      Math.min(1, ease * 1.1),
    );
    root.rotation.x = mix(root.rotation.x, tilt, ease * 1.1);
    shape.star.quaternion.copy(root.quaternion).invert();
    shape.group.visible = form + spread < 0.98;
    shape.group.scale.setScalar(Math.max(0.001, (1 - form - spread) * (1 - u.enter.value)));
    cyclePhotos(dt);
    placePhotos(t, spread, form);
    snowflakes.visible = !reduced;
    party.step(dt);
    renderer.render(scene, camera);
    // Only lower resolution after sustained slow frames. Ignore tab switches.
    if (raw < 1.4 && elapsed > 1) {
      frameTime += raw;
      frames++;
    }
    if (frameTime > 2.5) {
      if (frames / frameTime < 31 && quality > 0.65) {
        quality = Math.max(0.64, quality * 0.83);
        adjustResolution();
      } else if (frames / frameTime > 52 && quality < 1) {
        quality = Math.min(1, quality + 0.08);
        adjustResolution();
      }
      frameTime = 0;
      frames = 0;
    }
  }
  function tick(ms) {
    if (paused) return;
    if (!document.hidden && ms - last > 1000 / 65) draw(ms);
    requestAnimationFrame(tick);
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    paused = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    paused = false;
    requestAnimationFrame(tick);
  });
  requestAnimationFrame(tick);
  return {
    select,
    rotate,
    setZoom,
    setTheme,
    setAlbum,
    hit,
    get zoom() {
      return goalZoom;
    },
    get mode() {
      return mode;
    },
    get turn() {
      return turn;
    },
    set turn(t) {
      turn = t;
    },
    set dragging(d) {
      dragging = d;
    },
    fire() {
      party.start(palette);
    },
    snapshot() {
      if (bgTimer) paintSky();
      const scale = quality;
      if (scale < 1) {
        quality = 1;
        adjustResolution();
      }
      uniforms.unit.value = layout.unit * uniforms.pixel.value * root.scale.x;
      renderer.render(scene, camera);
      const shot = document.createElement('canvas');
      shot.width = canvas.width;
      shot.height = canvas.height;
      shot.getContext('2d').drawImage(canvas, 0, 0);
      if (scale < 1) {
        quality = scale;
        adjustResolution();
      }
      return shot;
    },
  };
}
