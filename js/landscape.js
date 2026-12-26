import { TAU, random, mix, clamp } from './common.js';

// The sky, mountain silhouettes and distant village are baked once per layout.
function clouds(r) {
  const v = Float32Array.from({ length: 256 * 256 }, r);
  function value(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y);
    let u = x - a,
      t = y - b;
    u = u * u * (3 - 2 * u);
    t = t * t * (3 - 2 * t);
    const row = (j) => mix(v[(j & 255) * 256 + (a & 255)], v[(j & 255) * 256 + ((a + 1) & 255)], u);
    return mix(row(b), row(b + 1), t);
  }
  return (x, y) => {
    let sum = 0;
    for (let f = 1; f < 64; f *= 2) sum += (value(f * x, f * y) - 0.5) * Math.pow(f, -0.72);
    return sum;
  };
}
export function landscape(canvas, layout, palette) {
  const { w, h, unit, cy, cx } = layout;
  const scale = Math.min(2400 / w, 1600 / h, 1.8);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d'),
    rnd = random(80315),
    noise = clouds(rnd);
  const base = cy + unit * 4.38,
    horizon = base - Math.min(0.115 * h, unit * 1.5);
  const sky = document.createElement('canvas');
  sky.width = 620;
  sky.height = Math.round((620 * horizon) / w) + 2;
  const c = sky.getContext('2d'),
    image = c.createImageData(sky.width, sky.height);
  for (let y = 0, i = 0; y < sky.height; y++)
    for (let x = 0; x < sky.width; x++, i += 4) {
      const u = x / sky.width,
        t = y / sky.height;
      const n = noise(u * 5, t * 3.8);
      const diagonal = t - 0.73 + 0.68 * u + 0.18 * n;
      const dust = Math.exp(-diagonal * diagonal * 28) * Math.max(0, 0.28 + n);
      const a =
        0.15 + t * t * 1.15 + 0.22 * n + 0.35 * Math.exp(-(((u - 0.5) * 4) ** 2 + ((t - 0.5) * 2) ** 2));
      const band = Math.exp(-Math.pow((t - 0.38 - 0.17 * Math.sin(6 * u + 2.1) + 0.09 * n) * 6, 2));
      const polar = band * Math.max(0, u - 0.35) * (0.5 + 0.5 * noise(50 * u + 6 * t, 2 * t));
      const rim = Math.pow(t, 7) * (0.83 + 0.28 * n);
      image.data[i] = 4 + palette.sky[0] * a + 30 * dust + 38 * rim;
      image.data[i + 1] = 8 + palette.sky[1] * a + 38 * dust + 40 * rim + 37 * polar;
      image.data[i + 2] = 18 + palette.sky[2] * a + 70 * dust + 34 * rim + 32 * polar;
      image.data[i + 3] = 255;
    }
  c.putImageData(image, 0, 0);
  ctx.scale(scale, scale);
  ctx.drawImage(sky, 0, 0, w, horizon + 2);
  function glow(x, y, rx, ry, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(0.37, color + '66');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function poly(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }
  function dot(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
  glow(cx, cy, unit * 6, unit * 6, palette.glow, 0.12);
  for (let i = 0; i < w * h * 0.0027; i++) {
    const u = rnd(),
      x = u * w,
      y = horizon * (i % 3 ? rnd() : 0.73 - 0.68 * u + (rnd() - 0.5) * 0.27);
    const rad = (0.16 + Math.pow(rnd(), 8) * 0.85) * (layout.compact ? 0.8 : 1);
    const color = rnd() > 0.75 ? palette.light : '#d0eaff';
    ctx.globalAlpha = 0.22 + 0.64 * rnd();
    dot(x, y, rad, color);
    ctx.globalAlpha = 1;
    if (rad > 0.88) glow(x, y, 6, 6, color, 0.18);
  }
  for (let i = 0; i < Math.max(16, w / 40); i++) {
    const x = rnd() * w,
      y = rnd() * horizon * 0.93,
      s = 2 + 4 * rnd();
    const shade = i % 3 === 0 ? palette.moon : '#daeeff';
    glow(x, y, s * 2.2, s * 2.2, shade, 0.36);
    poly(shade, [
      [x, y - s],
      [x + 0.54, y - 0.46],
      [x + s * 0.68, y],
      [x + 0.54, y + 0.46],
      [x, y + s],
      [x - 0.54, y + 0.46],
      [x - s * 0.68, y],
      [x - 0.54, y - 0.46],
    ]);
  }
  // Crescent with an illuminated rim.
  const mx = w * (layout.compact ? 0.86 : 0.829),
    my = h * (layout.compact ? 0.292 : 0.237),
    mr = Math.min(w * 0.034, h * 0.037);
  glow(mx, my, mr * 4, mr * 4, palette.moon, 0.18);
  glow(mx, my, mr * 1.65, mr * 1.65, palette.moon, 0.26);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-0.57);
  ctx.fillStyle = palette.light;
  ctx.beginPath();
  ctx.arc(0, 0, mr, -1.35, 1.35, true);
  ctx.arc(0.438 * mr, 0, mr, Math.PI - 1.35, Math.PI + 1.35);
  ctx.fill();
  ctx.restore();
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, '#627a98');
  ground.addColorStop(0.38, '#29405e');
  ground.addColorStop(0.75, '#15243e');
  ground.addColorStop(1, '#080f21');
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, h - horizon);
  const mheight = Math.min(w * 0.42, h);
  for (let layer = 0; layer < 3; layer++) {
    const edge = [];
    const heights = [0.175, 0.119, 0.069],
      inks = ['#384e70', '#253a57', '#172941'];
    for (let x = 0; x <= w + 2; x += 2) {
      const u = x / w,
        v = 1 - Math.abs(2 * u - 1);
      const t = noise(u * (7 + layer * 1.4), layer * 36 + 2);
      const y =
        horizon -
        mheight * (heights[layer] * (0.87 - 0.68 * v) + 0.17 * t) +
        rnd() * 1.2 +
        layer * 0.016 * h;
      edge.push([x, y]);
    }
    poly(inks[layer], [...edge, [w, horizon + 4], [0, horizon + 4]]);
    if (layer !== 2)
      for (let k = 2; k < edge.length; k++) {
        const [x, y] = edge[k],
          a = edge[k - 2][1] - y;
        const len = Math.max(0, a + 1) * rnd() * 3 + mheight * 0.008;
        poly(a > 0 ? '#acc7de44' : '#99bfeb16', [edge[k - 1], edge[k], [x - len, y + len * 1.7]]);
      }
  }
  function pine(x, y, size, ink, snow) {
    ctx.fillStyle = ink;
    ctx.fillRect(x - size * 0.016, y - size * 0.82, size * 0.032, size * 0.83);
    for (let j = 1; j <= 10; j++) {
      const a = y - size + j * 0.091 * size,
        rad = size * (0.028 + j * 0.017);
      const depth = size * (0.097 + 0.016 * j);
      for (let side = -1; side <= 1; side += 2) {
        const tip = x + side * rad * (0.77 + 0.42 * rnd());
        poly(ink, [
          [x, a - depth],
          [tip, a],
          [mix(x, tip, 0.72), a - 0.01 * size],
          [tip + 0.02 * side * size, a + 0.032 * size],
          [x, a - 0.006 * size],
        ]);
        if (snow)
          poly('#b9daff49', [
            [x, a - depth],
            [tip, a],
            [mix(x, tip, 0.4), a - 0.39 * depth],
          ]);
      }
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let x = -1; x < w; x += 2 + rnd() * 6) {
      const y = horizon + (row * 0.025 + 0.016 * Math.sin((x / w) * 11 + row)) * h;
      pine(
        x,
        y,
        (0.012 + 0.062 * rnd() + row * 0.009) * mheight,
        ['#1a304a', '#11253e', '#0b1c34'][row],
      );
    }
  }
  function house(x, y, s) {
    const wall = '#172437',
      roof = '#0b1627';
    ctx.fillStyle = wall;
    ctx.fillRect(x - s, y - s * 0.65, s * 2, s * 0.67);
    poly(roof, [
      [x - s * 1.18, y - s * 0.62],
      [x - 0.66 * s, y - s * 1.18],
      [x + s * 0.64, y - s * 1.18],
      [x + 1.18 * s, y - 0.62 * s],
    ]);
    poly('#91aac1', [
      [x - 1.22 * s, y - s * 0.73],
      [x - 0.69 * s, y - s * 1.24],
      [x + s * 0.67, y - s * 1.24],
      [x + 1.12 * s, y - 0.73 * s],
    ]);
    poly(wall, [
      [x + 0.12 * s, y - s * 0.64],
      [x + 0.63 * s, y - s * 1.19],
      [x + 1.14 * s, y - s * 0.64],
    ]);
    ctx.fillStyle = roof;
    ctx.fillRect(x - 0.5 * s, y - 1.45 * s, 0.19 * s, 0.45 * s);
    for (let i = -2; i <= 2; i++) {
      const wx = x + i * s * 0.38,
        wy = y - s * 0.33;
      ctx.fillStyle = '#ffdf95';
      ctx.fillRect(wx - s * 0.073, wy - s * 0.13, s * 0.13, s * 0.23);
      glow(wx, wy, s * 0.53, s * 0.53, '#ff9e39', 0.49);
    }
    glow(x, y + 1, s * 1.5, s * 0.23, '#ffc169', 0.27);
  }
  for (let i = 0; i < w * 0.15; i++) {
    const x = w * rnd(),
      y = horizon + h * (0.015 + rnd() * 0.034);
    glow(x, y, 6, 5, '#ffab4a', 0.45);
    dot(x, y, 0.5 + rnd(), '#ffe1a3');
  }
  for (const [u, dy, s] of [
    [0.13, 0.061, 0.024],
    [0.21, 0.07, 0.015],
    [0.88, 0.04, 0.02],
    [0.786, 0.059, 0.032],
    [0.845, 0.069, 0.022],
    [0.743, 0.063, 0.015],
  ])
    house(u * w, horizon + dy * h, s * mheight);
  for (const side of [0, 1]) {
    for (let j = 0; j < 32; j++) {
      const f = rnd() ** 2 * 0.265,
        x = side ? w * (1 - f) : w * f;
      const s = (1 - f / 0.32) ** 2 * (0.08 + rnd() * 0.29) * mheight;
      pine(x, base - h * 0.04 + rnd() * 0.046 * h, s, '#0a182d', s > mheight * 0.12);
    }
    for (let j = 0; j < 7; j++) {
      const f = (j - 0.6) * 0.027,
        x = side ? w * (1 - f) : w * f;
      const s = (0.4 + rnd() * 0.1) * (1 - f / 0.22) ** 1.6 * mheight;
      pine(x, base + 0.01 * h + Math.sin(j) * h * 0.025, s, '#061121', true);
    }
  }
  for (let i = 0; i < 430; i++)
    glow(
      rnd() * w,
      base + (rnd() - 0.2) * 0.27 * h,
      rnd() * w * 0.16 + 1,
      1 + rnd() * 2,
      '#b1c8fc',
      0.05 * rnd(),
    );
  glow(cx, base, unit * 5.8, unit * 1.16, palette.glow, 0.34);
  glow(cx, base, unit * 3.96, unit * 0.62, palette.light, 0.38);
  glow(cx, base, unit * 3.46, unit * 0.48, '#090e18', 0.98);
  for (let i = 0; i < 780; i++) {
    const x = rnd() * w,
      y = base + h * (rnd() * 0.18 - 0.03);
    ctx.globalAlpha = rnd() * 0.55;
    dot(x, y, rnd() * 0.86, '#e5efff');
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 125; i++) {
    const x = cx + (rnd() - 0.5) * 9.6 * unit,
      y = base + (rnd() - 0.27) * unit * 0.86;
    const d = rnd() ** 3 * 2;
    glow(x, y, 2 + 5 * d, 1 + 3 * d, palette.glow, 0.46);
    dot(x, y, 0.36 + d, palette.light);
  }
}
