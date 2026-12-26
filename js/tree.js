import * as T from 'three';
import { TAU, random, clamp } from './common.js';

const Y = new T.Vector3(0, 1, 0);
const position = (a, y, r) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
export const radiusAt = (y) => 0.065 + 3.13 * clamp((3.94 - y) / 7.65, 0, 1) ** 0.88;

// A branch is made of a spine, smaller twigs and hundreds of individual needles.
function branchTexture() {
  const c = document.createElement('canvas'),
    r = random(330);
  c.width = 320;
  c.height = 400;
  const ctx = c.getContext('2d');
  ctx.lineCap = 'round';
  function stroke(x, y, u, v, width, k) {
    ctx.strokeStyle = 'hsl(0 0% ' + k + '%)';
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  function twig(x0, y0, x1, y1) {
    stroke(x0, y0, x1, y1, 3, 44);
    for (let i = 0; i < 75; i++) {
      const t = i / 75,
        x = x0 + (x1 - x0) * t,
        y = y0 + (y1 - y0) * t;
      const a = Math.atan2(y1 - y0, x1 - x0) + (i % 2 ? 1 : -1) * (0.27 + r() * 0.78);
      const length = 10 + 22 * r();
      stroke(
        x,
        y,
        x + Math.cos(a) * length,
        y + Math.sin(a) * length,
        1.1 + r() * 1.5,
        28 + r() * 47 + 20 * t,
      );
    }
  }
  stroke(160, 0, 160, 380, 6, 30);
  for (let j = 0; j < 26; j++) {
    const y = j * 12 + 4;
    for (const sign of [-1, 1])
      twig(160, y, 160 + sign * (0.66 + r() * 0.34) * (133 - y * 0.29), y + 44 + 44 * r());
  }
  twig(160, 292, 160, 368);
  return new T.CanvasTexture(c);
}
function pine(group, r, pal) {
  const planes = [],
    colors = [];
  for (let row = 0; row < 16; row++) {
    const tip = -3.78 + row * 0.48;
    const n = 48 - row * 2;
    for (let j = 0; j < n; j++) {
      const a = ((j + r() * 0.77) * TAU) / n + row * 2.3,
        y = tip + 0.24 * (r() - 0.5);
      const rad = radiusAt(y);
      for (let ring = 0; ring < 2; ring++) {
        const radial = position(a, 0, 1);
        const L = 0.58 + rad * 0.46;
        const end = position(a, y, rad * (1.03 - ring * 0.15) * (0.924 + r() * 0.14));
        const dir = radial
          .clone()
          .multiplyScalar(-(0.54 + r() * 0.42))
          .addScaledVector(Y, 0.45 + 0.36 * r())
          .normalize();
        const q = new T.Quaternion().setFromAxisAngle(Y, a);
        const m = new T.Object3D();
        m.position.copy(end).addScaledVector(dir, L * 0.5);
        m.quaternion.copy(q);
        m.rotateX(Math.atan2(-Math.hypot(dir.x, dir.z), dir.y));
        m.rotateY((r() - 0.5) * 1.45);
        m.rotateZ((r() - 0.5) * 0.34);
        m.scale.set((0.46 + rad * 0.2) * (0.71 + 0.5 * r()), L, 1);
        m.updateMatrix();
        planes.push(m.matrix);
        colors.push(
          new T.Color(pal.pine)
            .lerp(new T.Color(0x8fa888), r() ** 3 * 0.32)
            .multiplyScalar(0.22 + r() * 0.82 - ring * 0.11),
        );
      }
    }
  }
  const mat = new T.MeshBasicMaterial({ map: branchTexture(), alphaTest: 0.41, side: T.DoubleSide });
  const foliage = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, planes.length);
  planes.forEach((m, k) => {
    foliage.setMatrixAt(k, m);
    foliage.setColorAt(k, colors[k]);
  });
  group.add(foliage);
  const core = new T.Mesh(
    new T.ConeGeometry(2.67, 7.64, 32),
    new T.MeshBasicMaterial({ color: new T.Color(pal.pine).multiplyScalar(0.075) }),
  );
  core.position.y = 0.06;
  group.add(core);
  const trunk = new T.Mesh(
    new T.CylinderGeometry(0.22, 0.36, 1.45),
    new T.MeshStandardMaterial({ color: 0x553a21 }),
  );
  trunk.position.y = -3.78;
  group.add(trunk);
}
function fiveStar() {
  const vertices = [],
    colors = [];
  for (let side of [1, -1])
    for (let i = 0; i < 10; i++) {
      const pair = [i, i + 1].map((k) => {
        const a = (k * TAU) / 10,
          r = k % 2 ? 0.428 : 1;
        return [Math.sin(a) * r, Math.cos(a) * r, 0];
      });
      vertices.push(0, 0, 0.32 * side, ...pair[0], ...pair[1]);
      const bright = i % 2 === 0;
      colors.push(
        1,
        0.95,
        0.68,
        ...(bright ? [1, 1, 0.93, 1, 0.71, 0.16] : [1, 0.48, 0.045, 0.76, 0.22, 0.014]),
      );
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return g;
}
function presents(group, r, pal) {
  const boxes = [],
    ribbons = [],
    shadows = [];
  const surface = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec2 coords;
    void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 coords;
    void main(){float a=1.-smoothstep(.17,.5,length(coords-.5));gl_FragColor=vec4(.026,.035,.05,.72*a);}`,
  });
  const red = new T.Color(pal.berry),
    gold = new T.Color(pal.metal),
    white = new T.Color(pal.light),
    blue = new T.Color(pal.pine);
  const add = (parent, dim, pos, color, angle = 0) => {
    const ob = new T.Object3D();
    ob.scale.set(...dim);
    ob.position.set(...pos);
    ob.rotation.y = angle;
    ob.updateMatrix();
    boxes.push([new T.Matrix4().multiplyMatrices(parent, ob.matrix), color]);
  };
  for (let side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const [x, z, w, h] = [
        [2.74, 0.05, 0.91, 1.09],
        [3.31, 0.65, 0.72, 0.61],
        [2.32, 1.04, 0.82, 0.71],
        [1.68, 1.28, 0.69, 0.51],
        [2.87, 1.64, 0.42, 0.4],
      ][i];
      const parent = new T.Object3D();
      parent.position.set(side * x, -4.39, z);
      parent.rotation.y = side * (r() - 0.34) * 1.1;
      parent.updateMatrix();
      shadows.push(
        parent.matrix
          .clone()
          .multiply(new T.Matrix4().makeRotationX(-Math.PI / 2))
          .multiply(new T.Matrix4().makeScale(w * 2.46, w * 2.28, 1)),
      );
      const base = (side < 0 ? [red, blue, white, red, red] : [blue, red, red, gold, white])[i],
        bow = base === white || base === gold ? red : gold;
      add(parent.matrix, [w, h, w], [0, h / 2, 0], base);
      add(parent.matrix, [w * 1.055, h * 0.21, w * 1.055], [0, h * 0.927, 0], base);
      add(parent.matrix, [w * 0.155, h * 1.06, w * 1.065], [0, h * 0.53, 0], bow);
      add(parent.matrix, [w * 1.065, h * 1.06, w * 0.155], [0, h * 0.53, 0], bow);
      for (let j = 0; j < 4; j++) {
        const mat = parent.matrix
          .clone()
          .multiply(new T.Matrix4().makeTranslation(0, h * 1.05, 0))
          .multiply(new T.Matrix4().makeRotationY((j * TAU) / 4));
        ribbons.push([mat.multiply(new T.Matrix4().makeScale(w, w, w)), bow]);
      }
    }
  const batch = (list, geo) => {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.21 }),
      list.length,
    );
    list.forEach(([m, c], k) => {
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c);
    });
    group.add(mesh);
  };
  const shadow = new T.InstancedMesh(new T.PlaneGeometry(), surface, shadows.length);
  shadows.forEach((m, i) => shadow.setMatrixAt(i, m));
  group.add(shadow);
  batch(boxes, new T.BoxGeometry());
  batch(
    ribbons,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0.14, 0.17, 0.01],
          [0.28, 0.17, 0.02],
          [0.29, 0.09, 0.01],
          [0, 0, 0],
        ].map((p) => new T.Vector3(...p)),
      ),
      14,
      0.037,
      5,
    ),
  );
}
function ornaments(group, balls) {
  // A small procedural environment reflection is shared by every bauble.
  const material = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 n; varying vec3 tint;
      void main(){
        n=normalMatrix*mat3(instanceMatrix)*normal;
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 n; varying vec3 tint;
      void main(){
        vec3 v=normalize(n);
        float rim=pow(1.-abs(v.z),2.);
        float light=smoothstep(-.4,.75,v.y-.4*v.x);
        float stripe=exp(-abs(v.y+.32+.15*sin(v.x*6.))*8.);
        vec3 c=tint*(.28+.78*light+.64*stripe+.5*rim);
        c+=vec3(.95,.81,.61)*rim*.64;
        c+=vec3(1.,.96,.79)*pow(max(0.,dot(v,normalize(vec3(-.46,.54,.78)))),46.)*1.32;
        c+=vec3(.91,.87,.77)*pow(max(0.,dot(v,normalize(vec3(.69,.35,.66)))),88.);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const geo = new T.SphereGeometry(1, 18, 12),
    mesh = new T.InstancedMesh(geo, material, balls.length);
  const ob = new T.Object3D();
  balls.forEach(([p, size, color], i) => {
    ob.position.copy(p);
    ob.scale.setScalar(size);
    ob.updateMatrix();
    mesh.setMatrixAt(i, ob.matrix);
    mesh.setColorAt(i, new T.Color(color).convertLinearToSRGB());
  });
  group.add(mesh);
}
export function createTree(pal) {
  const r = random(188),
    group = new T.Group(),
    spangles = [],
    balls = [];
  pine(group, r, pal);
  presents(group, r, pal);
  const star = new T.Mesh(
    fiveStar(),
    new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, color: pal.light }),
  );
  star.position.set(0, 4.29, 0);
  star.scale.setScalar(0.615);
  group.add(star);
  const minis = [];
  for (let i = 0; i < 232; i++) {
    const y = 3.72 - Math.sqrt((i + 0.2) / 232) * 7.3;
    const a = i * 2.39996 + 0.55 * r();
    const rad = radiusAt(y),
      sz = Math.min(0.077 + 0.114 * r() ** 1.7, 0.061 + rad * 0.118);
    const color = r() < 0.5 ? pal.berry : r() < 0.86 ? pal.metal : pal.light;
    const p = position(a, y, rad + 0.02 + 0.1 * r());
    if (i % 9 === 0) minis.push([p, sz, a]);
    else balls.push([p, sz, color]);
    spangles.push([p, color, sz * 1.8, 0]);
  }
  ornaments(group, balls);
  const stars = new T.InstancedMesh(star.geometry, star.material, minis.length);
  const ob = new T.Object3D();
  minis.forEach(([p, sz, a], i) => {
    ob.position.copy(p);
    ob.rotation.set(0, a, r() - 0.5);
    ob.scale.setScalar(sz * 1.46);
    ob.updateMatrix();
    stars.setMatrixAt(i, ob.matrix);
  });
  group.add(stars);
  // A two-strand, slightly draped light garland.
  for (let strand = 0; strand < 2; strand++) {
    const pts = [];
    for (let i = 0; i <= 900; i++) {
      const t = i / 900,
        a = TAU * (t * 6.15 + 0.2);
      const y =
        3.91 -
        t * 7.55 +
        0.215 * Math.cos(a * 2 + 0.56) * t -
        (0.065 + 0.11 * Math.sin(a + 0.6)) * strand;
      const rad = radiusAt(y) + 0.13 + 0.058 * Math.cos(a * 3);
      const p = position(a, y, rad);
      pts.push(p);
      if (i % [3, 8][strand] === 0) spangles.push([p, pal.light, 0.067 + r() * 0.055, 1]);
      if (!strand)
        for (let j = 0; j < 3; j++) {
          const q = p.clone().add(new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.38));
          spangles.push([q, r() > 0.4 ? pal.glow : pal.light, 0.022 + 0.066 * r() ** 3, 2]);
        }
    }
    const garland = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 720, strand ? 0.007 : 0.013, 4),
      new T.MeshBasicMaterial({ color: strand ? pal.metal : pal.light }),
    );
    group.add(garland);
  }
  for (let i = 0; i < 3600; i++) {
    const y = 3.98 - 7.8 * Math.sqrt(r()),
      a = TAU * r();
    spangles.push([
      position(a, y, radiusAt(y) * (0.75 + r() * 0.36)),
      r() < 0.28 ? pal.berry : r() < 0.58 ? pal.metal : pal.light,
      0.027 + 0.097 * r() ** 3,
      i % 11 === 0 ? 1 : 2,
    ]);
  }
  return { group, star, spangles };
}
