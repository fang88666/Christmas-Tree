const MODEL = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/';
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fingers = (hand) =>
  [8, 12, 16, 20].filter(
    (i) => d(hand[i], hand[0]) > d(hand[i - 2], hand[0]) + d(hand[9], hand[0]) * 0.13,
  ).length;
export function classify(hands) {
  if (!hands.length) return '';
  const [a, b] = hands,
    span = Math.max(0.01, d(a[0], a[9]));
  if (b) {
    if (d(a[8], b[8]) < span * 0.78 && d(a[4], b[4]) < span * 0.84 && d(a[8], a[4]) > span * 0.45)
      return 'heart';
    return fingers(a) <= 1 && fingers(b) <= 1 ? 'tree' : '';
  }
  const n = fingers(a);
  if (n <= 1) return 'photo';
  if (n >= 3 && d(a[8], a[4]) < span * 0.31) return 'pinch';
  return n >= 3 ? 'scatter' : '';
}
let script;
function loadHands() {
  if (window.Hands) return Promise.resolve();
  if (!script)
    script = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = MODEL + 'hands.js';
      s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => {
        script = null;
        s.remove();
        reject(new Error('model'));
      };
      document.head.append(s);
    });
  return script;
}
export function setupGestures(app, album, toast) {
  const btn = document.querySelector('#gesture'),
    panel = document.querySelector('#cam'),
    video = panel.querySelector('video'),
    signal = document.querySelector('#signal');
  const names = {
    tree: '圣诞树',
    scatter: '星尘漫游',
    heart: '星光爱心',
    photo: '查看照片',
    pinch: '捏合缩放',
  };
  let run = 0,
    active = false,
    model = null,
    stream = null,
    timer = 0,
    frame = 0;
  let candidate = '',
    started = 0,
    lastAction = '',
    lastPoint = null,
    pinch = null;
  function results({ multiHandLandmarks: hands = [] }) {
    const now = performance.now(),
      hand = hands[0];
    const type = classify(hands);
    if (pinch && hands.length === 1 && fingers(hand) > 1) {
      const delta = d(hand[4], hand[8]) / Math.max(0.01, d(hand[9], hand[0]));
      app.setZoom(pinch.zoom * (1 + delta - pinch.dist));
      if (delta < 0.93) return;
    }
    pinch = null;
    if (type !== candidate) {
      candidate = type;
      started = now;
      lastPoint = null;
    }
    if (now - started < (type ? 170 : 480)) return;
    signal.textContent = names[type] || '寻找手势';
    if (type !== lastAction) {
      lastAction = type;
      if (type === 'photo') album.pick();
      if (type === 'pinch')
        pinch = { zoom: app.zoom, dist: d(hand[4], hand[8]) / Math.max(0.01, d(hand[9], hand[0])) };
      if (['scatter', 'heart', 'tree'].includes(type)) {
        album.close();
        app.select(type);
      }
    }
    if (type === 'scatter') {
      if (lastPoint) app.rotate((lastPoint.x - hand[9].x) * 6, (hand[9].y - lastPoint.y) * 3);
      lastPoint = hand[9];
    }
  }
  function stop() {
    run++;
    active = false;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    panel.hidden = true;
    const old = model;
    model = null;
    if (old) Promise.resolve(old.close()).catch(() => {});
    btn.setAttribute('aria-pressed', 'false');
    btn.title = '开启摄像头手势控制';
    btn.querySelector('span').textContent = '手势控制';
    lastAction = candidate = '';
    pinch = lastPoint = null;
  }
  function fail(e) {
    stop();
    const messages = {
      NotAllowedError: '未获摄像头权限，可继续使用鼠标或触屏',
      NotFoundError: '没有找到摄像头，可用鼠标或触屏体验',
      NotReadableError: '摄像头被占用，请关闭其他相机应用',
    };
    toast(messages[e?.name] || '手势模型加载失败，请检查网络后重试');
  }
  btn.onclick = async () => {
    if (active) {
      stop();
      toast('已关闭摄像头');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      toast('请通过 HTTPS 或 localhost 开启摄像头');
      return;
    }
    const token = ++run;
    active = true;
    btn.setAttribute('aria-pressed', 'true');
    btn.title = '关闭摄像头';
    btn.querySelector('span').textContent = '连接中…';
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
      if (token !== run) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = input;
      input.getVideoTracks()[0].onended = () => {
        if (token === run) stop();
      };
      video.srcObject = stream;
      timer = setTimeout(() => {
        if (token === run) fail();
      }, 28000);
      await Promise.all([video.play(), loadHands()]);
      if (token !== run) return;
      const m = new window.Hands({ locateFile: (file) => MODEL + file });
      model = m;
      m.setOptions({
        maxNumHands: 2,
        modelComplexity: 0,
        minDetectionConfidence: 0.62,
        minTrackingConfidence: 0.58,
      });
      m.onResults((data) => {
        if (token === run) results(data);
      });
      let prev = 0;
      async function track(now) {
        if (token !== run) return;
        if (now - prev >= 60 && video.readyState >= 2) {
          prev = now;
          try {
            await m.send({ image: video });
          } catch (e) {
            if (token === run) fail(e);
            return;
          }
          if (token !== run) return;
          clearTimeout(timer);
          if (panel.hidden) {
            panel.hidden = false;
            btn.querySelector('span').textContent = '手势已开';
            toast('张开手掌漫游，握拳看照片，双拳复原');
          }
        }
        frame = requestAnimationFrame(track);
      }
      frame = requestAnimationFrame(track);
    } catch (e) {
      if (token === run) fail(e);
    }
  };
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stop();
  });
}
