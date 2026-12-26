import { PHOTO_LIMIT, DISPLAY_SLOTS, importPhotos } from './photos.js';

const note = '最多 ' + PHOTO_LIMIT + ' 张，仅本次浏览可见，照片不会上传。';
const $ = (id) => document.getElementById(id);

// Keep File handles, not decoded originals. Older browsers and SVGs may need Image.decode().
async function decode(file, consume) {
  if (file.type && !file.type.startsWith('image/')) throw Error('Unsupported type');
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (bitmap) {
      try {
        consume(bitmap);
        return;
      } finally {
        bitmap.close();
      }
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    consume(img);
  } finally {
    img.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}
function paint(canvas, source, maxSide) {
  const w = source.naturalWidth || source.width,
    h = source.naturalHeight || source.height;
  if (!w || !h) throw Error('Empty image');
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * ratio));
  canvas.height = Math.max(1, Math.round(h * ratio));
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
}
async function thumbnail(file) {
  const thumb = document.createElement('canvas');
  await decode(file, (source) => paint(thumb, source, 192));
  return { file, thumb };
}

export function initAlbum(app, toast) {
  const dialog = $('gallery'),
    photos = [],
    input = $('files'),
    button = $('choose'),
    preview = $('photo'),
    slider = $('jump'),
    status = $('album-note'),
    progress = $('import-progress'),
    stop = $('stop-import');
  let index = 0,
    batch = null,
    touch = 0,
    pending = null,
    decoding = false,
    timer,
    revision = 0;

  function clearPreview() {
    clearTimeout(timer);
    pending = null;
    revision++;
    preview.width = preview.height = 1;
  }
  // Rapid scrubbing replaces the pending request. Only one large preview can decode at once.
  async function loadPreview() {
    if (decoding) return;
    decoding = true;
    try {
      while (pending) {
        const { file, id } = pending;
        pending = null;
        try {
          await decode(file, (source) => {
            if (id === revision && dialog.open) paint(preview, source, 1600);
          });
        } catch {
          if (id === revision && !batch) status.textContent = '原文件无法读取，正在显示缩略图。';
        }
      }
    } finally {
      decoding = false;
    }
  }

  function updateControls() {
    const n = photos.length;
    $('empty').hidden = !!n;
    $('viewer').hidden = !n;
    $('remove').hidden = !n;
    $('remove').disabled = !!batch;
    $('prev').disabled = $('next').disabled = n < 2;
    $('album').classList.toggle('populated', !!n);
    button.disabled = !!batch || n >= PHOTO_LIMIT;
    $('importing').hidden = !batch;
    slider.hidden = n <= DISPLAY_SLOTS;
    slider.max = Math.max(n, 1);
    slider.value = index + 1;
    $('count').textContent = n ? index + 1 + ' / ' + n : '';
  }
  function show(which = index) {
    const n = photos.length;
    index = n ? (which + n) % n : 0;
    updateControls();
    clearPreview();
    if (!n || !dialog.open) return;
    const { file, thumb } = photos[index];
    paint(preview, thumb, 192);
    preview.setAttribute('aria-label', '第 ' + (index + 1) + ' 张照片');
    const id = revision;
    timer = setTimeout(() => {
      pending = { file, id };
      loadPreview();
    }, 75);
  }
  function open(which = -1) {
    if (!dialog.open) {
      if (document.querySelector('dialog[open]')) return;
      dialog.showModal();
    }
    if (!batch) status.textContent = note;
    show(which >= 0 ? which : index);
  }
  async function add(files) {
    if (!files.length) return;
    if (batch) {
      status.textContent = '正在导入上一批，请稍候。';
      return;
    }
    if (!dialog.open) open();
    if (!dialog.open) return;
    const first = photos.length;
    if (first >= PHOTO_LIMIT) {
      status.textContent = '已满 ' + PHOTO_LIMIT + ' 张，请先移除照片。';
      return;
    }
    let firstShown = false;
    batch = new AbortController();
    progress.max = files.length;
    progress.value = 0;
    stop.disabled = false;
    updateControls();
    status.textContent = '正在导入 0 / ' + files.length;
    try {
      const result = await importPhotos(
        files,
        photos,
        thumbnail,
        (read) => {
          progress.value = read;
          status.textContent =
            '已处理 ' + read + ' / ' + files.length + ' · 相册 ' + photos.length + ' / ' + PHOTO_LIMIT;
          if (!firstShown && photos.length > first) {
            firstShown = true;
            show(first);
          } else updateControls();
        },
        batch.signal,
      );
      if (result.added) {
        app.setAlbum(photos, first);
        if (app.mode === 'heart') app.select('tree');
      }
      const messages = [(result.cancelled ? '已停止，' : '') + '已添加 ' + result.added + ' 张'];
      if (result.failed) messages.push(result.failed + ' 张无法读取');
      if (result.skipped && !result.cancelled)
        messages.push('超出上限的 ' + result.skipped + ' 张已跳过');
      status.textContent = messages.join('，');
      if (!dialog.open) toast(status.textContent);
    } finally {
      batch = null;
      updateControls();
    }
  }
  stop.onclick = () => {
    batch?.abort();
    stop.disabled = true;
  };
  $('album').onclick = () => open();
  button.onclick = () => input.click();
  input.onchange = () => {
    const files = Array.from(input.files);
    input.value = '';
    add(files);
  };
  $('remove').onclick = () => {
    if (batch || !photos.length) return;
    const [removed] = photos.splice(index, 1);
    removed.thumb.width = removed.thumb.height = 1;
    status.textContent = note;
    show(Math.min(index, photos.length - 1));
    app.setAlbum(photos, index);
  };
  $('next').onclick = () => show(index + 1);
  $('prev').onclick = () => show(index - 1);
  slider.oninput = () => show(Number(slider.value) - 1);
  preview.ontouchstart = (e) => (touch = e.touches[0].clientX);
  preview.ontouchend = (e) => {
    const delta = e.changedTouches[0].clientX - touch;
    if (Math.abs(delta) > 35) show(index - Math.sign(delta));
  };
  dialog.onkeydown = (e) => {
    if (e.target === slider) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (e.key === 'Home' || e.key === 'End') show(e.key === 'Home' ? 0 : photos.length - 1);
      else show(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
  };
  dialog.onclose = () => {
    if (!dialog.open) clearPreview();
  };
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    add(Array.from(e.dataTransfer.files));
  });
  status.textContent = note;
  return {
    open,
    close() {
      dialog.close();
    },
    pick(i = -1) {
      if (i < 0 && photos.length > 1)
        i = (index + 1 + Math.floor(Math.random() * (photos.length - 1))) % photos.length;
      open(i);
    },
  };
}
