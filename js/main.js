import { drawIcon } from './icons.js';
import { stage } from './scene.js';
import { themes } from './common.js';
import { initAlbum } from './album.js';
import { setupGestures } from './gestures.js';
import { controls } from './interaction.js';

const $ = (id) => document.getElementById(id);
const all = (query) => document.querySelectorAll(query);
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2800);
}
const canvas = $('view');
let app;
try {
  app = stage(canvas);
  $('loading').hidden = true;
} catch (e) {
  $('loading').textContent = '无法启动 3D 场景，请使用支持 WebGL 的浏览器并开启硬件加速。';
  document.querySelector('.ui').hidden = true;
  throw e;
}
const select = app.select;
app.select = (mode) => {
  select(mode);
  all('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
};
all('[data-mode]').forEach((b) => (b.onclick = () => app.select(b.dataset.mode)));
all('[data-theme]').forEach(
  (b) =>
    (b.onclick = () => {
      const n = Number(b.dataset.theme);
      if (b.getAttribute('aria-pressed') === 'true') return;
      all('[data-theme]').forEach((el) => el.setAttribute('aria-pressed', b === el));
      $('theme-label').textContent = b.title;
      for (const k of ['gold', 'light'])
        document.documentElement.style.setProperty('--' + k, themes[n][k]);
      app.setTheme(n);
      toast(b.title);
    }),
);

const album = initAlbum(app, toast);
setupGestures(app, album, toast);
for (const d of all('dialog')) {
  d.querySelector('.close').onclick = () => d.close();
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const b = d.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      d.close();
  });
}
$('help').onclick = () => $('guide').showModal();
$('edit').onclick = () => {
  $('text').value = $('greeting').textContent;
  $('wish').showModal();
  $('text').select();
};
$('wish-form').onsubmit = (e) => {
  e.preventDefault();
  const value = $('text').value.trim();
  if (!value) {
    $('text').focus();
    return;
  }
  $('greeting').textContent = value;
  try {
    localStorage.setItem('winterglow-wish', value);
  } catch {}
  $('wish').close();
};
try {
  const saved = localStorage.getItem('winterglow-wish');
  if (saved) $('greeting').textContent = saved.slice(0, 24);
} catch {}
function reveal(hidden) {
  const ui = document.querySelector('.ui');
  ui.classList.toggle('off', hidden);
  ui.inert = hidden;
  $('reveal').hidden = !hidden;
}
$('hide').onclick = () => reveal(true);
$('reveal').onclick = () => reveal(false);
if (!document.fullscreenEnabled) $('expand').hidden = true;
$('expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast('当前浏览器不支持全屏');
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  drawIcon($('expand').querySelector('i'), full ? 'minimize' : 'maximize');
  $('expand').title = (full ? '退出全屏' : '全屏') + '（F）';
  $('expand').setAttribute('aria-label', full ? '退出全屏' : '全屏');
});
function updateTurn() {
  $('rotate').setAttribute('aria-pressed', app.turn);
  const label = app.turn ? '暂停自转' : '开启自转';
  $('rotate').title = label + '（R）';
  $('rotate').setAttribute('aria-label', label);
}
$('rotate').onclick = () => {
  app.turn = !app.turn;
  updateTurn();
  toast(app.turn ? '已开启自转' : '已暂停自转');
};
updateTurn();
$('fire').onclick = () => app.fire();

// Render a clean keepsake without controls, video or transient messages.
$('save').onclick = async () => {
  await document.fonts.ready;
  const source = app.snapshot(),
    output = document.createElement('canvas');
  output.width = source.width;
  output.height = source.height;
  const ctx = output.getContext('2d'),
    k = output.width / innerWidth;
  ctx.drawImage(source, 0, 0);
  ctx.scale(k, k);
  if ($('reveal').hidden) {
    const bounds = $('message').getBoundingClientRect(),
      style = getComputedStyle(document.querySelector('h1'));
    const compact = getComputedStyle(document.querySelector('h1 span')).display === 'inline';
    const size = parseFloat(style.fontSize),
      x = bounds.left + bounds.width / 2;
    ctx.fillStyle = getComputedStyle($('message')).color;
    ctx.shadowColor = '#0008';
    ctx.shadowBlur = 6;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(x, bounds.top + size * 0.84);
    ctx.rotate(compact ? -0.07 : -0.12);
    ctx.font = size + 'px Script';
    if (compact) ctx.fillText('Merry Christmas', 0, 0);
    else {
      ctx.fillText('Merry', 0, 0);
      ctx.fillText('Christmas', 0, 0.9 * size);
    }
    ctx.restore();
    const edit = $('edit').getBoundingClientRect();
    ctx.font = getComputedStyle($('edit')).fontSize + ' "Songti SC",serif';
    ctx.fillText($('greeting').textContent, x, edit.bottom - 5, bounds.width * 0.93);
  }
  output.toBlob((blob) => {
    if (!blob) {
      toast('保存失败，请重试');
      return;
    }
    const a = document.createElement('a');
    a.download = 'Winterglow-' + Date.now() + '.png';
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast('已生成纪念画面');
  });
};
controls(canvas, app, album, {
  1: () => app.select('tree'),
  2: () => app.select('scatter'),
  3: () => album.open(),
  4: () => app.select('heart'),
  ' ': () => app.fire(),
  r: $('rotate').onclick,
  s: $('save').onclick,
  h: () => reveal($('reveal').hidden),
  f: $('expand').onclick,
  '?': $('help').onclick,
  escape: () => {
    reveal(false);
    app.select('tree');
  },
  arrowup: () => app.rotate(0, -0.09),
  arrowdown: () => app.rotate(0, 0.09),
  arrowleft: () => app.rotate(-0.16, 0),
  arrowright: () => app.rotate(0.16, 0),
  '+': () => app.setZoom(app.zoom * 1.1),
  '=': () => app.setZoom(app.zoom * 1.1),
  '-': () => app.setZoom(app.zoom / 1.1),
});
