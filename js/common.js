export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const themes = [
  {
    gold: '#ffd589',
    light: '#fff4d6',
    berry: '#e22138',
    metal: '#ffbf51',
    pine: '#157765',
    glow: '#ffaf36',
    heart: '#ff4567',
    sky: [13, 37, 67],
    moon: '#ffe3a3',
  },
  {
    gold: '#aadaff',
    light: '#eefaff',
    berry: '#317cec',
    metal: '#c8efff',
    pine: '#307caa',
    glow: '#50baff',
    heart: '#61abff',
    sky: [12, 51, 94],
    moon: '#d3f1ff',
  },
  {
    gold: '#ffc1e0',
    light: '#fff1f7',
    berry: '#ca52ab',
    metal: '#ffafc9',
    pine: '#795593',
    glow: '#ff80cb',
    heart: '#ff72db',
    sky: [44, 29, 87],
    moon: '#ffe1f4',
  },
];
