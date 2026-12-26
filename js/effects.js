import * as T from 'three';
import { random, TAU } from './common.js';

function points(data, uniforms, vertexShader, fragmentShader) {
  const geo = new T.BufferGeometry();
  for (const [key, [arr, n]] of Object.entries(data))
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, n));
  const cloud = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  cloud.frustumCulled = false;
  return cloud;
}
const rgb = (hex) => new T.Color(hex).convertLinearToSRGB().toArray();
export function constellation(items, palette, uniforms) {
  const r = random(983),
    pos = [],
    particle = [],
    tint = [],
    scatter = [],
    heart = [];
  for (const [p, color, size, kind] of items) {
    pos.push(...p.toArray());
    particle.push(size, kind, r());
    tint.push(...rgb(color));
    const a = r() * TAU,
      rad = 1 + 7.2 * Math.pow(r(), 0.68),
      z = r() - 0.5;
    scatter.push(
      rad * Math.sin(a),
      z * (2 + rad * 0.32) + Math.cos(a) * rad * 0.4 + 0.26 * rad * Math.sin(a),
      rad * Math.cos(a),
    );
    // Compensate for the zero derivative at the two cusps of the heart curve.
    const side = r() > 0.5 ? 1 : -1;
    const t = Math.acos(r() * 2 - 1) * side,
      thick = (r() - 0.5) * 2;
    const f = 0.26 * (1 - thick ** 2 * 0.12) * (0.49 + 0.51 * r() ** 0.28);
    heart.push(
      16 * Math.sin(t) ** 3 * f + (r() - 0.5) * 0.19,
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * f + 0.45,
      thick * 1.62,
    );
  }
  return points(
    {
      position: [pos, 3],
      part: [particle, 3],
      tint: [tint, 3],
      scatter: [scatter, 3],
      heart: [heart, 3],
    },
    { ...uniforms, warm: { value: rgb(palette.glow) }, pink: { value: rgb(palette.heart) } },
    `attribute vec3 scatter,heart,part,tint;
    uniform float time,unit,form,spread,enter;
    uniform vec3 warm,pink;
    varying vec3 shade; varying float kind,blink,alpha;
    void main(){
      float phase=part.z*6.283185;
      float wave=sin(1.7*time+phase*5.);
      float other=form+spread;
      vec3 p=position*(1.-other)+scatter*spread+heart*form*(1.+.024*sin(3.45*time));
      p.y+=.14*spread*wave;
      p=mix(p,scatter*1.43,enter);
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      float nearSide=smoothstep(-.26,.35,(modelMatrix*vec4(p,1.)).z);
      alpha=mix(.11+nearSide*.89,1.,min(1.,other+enter));
      kind=part.y;
      blink=.80+.20*wave;
      float s=mix(part.x, .029+.083*part.z*part.z,other);
      alpha*=1.-.38*form;
      if(part.y<.5) s=mix(part.x,.15,other);
      float glare=part.y==1.?6.:part.y==0.?1.6:2.7;
      gl_PointSize=clamp(unit*s*glare*(26./-view.z)*blink,1.5,170.);
      shade=mix(tint,part.y==1.?warm:tint,.6);
      shade=mix(shade,mix(pink,vec3(1.,.88,.62),step(.8,part.z)),form);
      if(kind<.5) alpha*=max(other,enter);
    }`,
    `varying vec3 shade; varying float kind,blink,alpha;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float d=2.*length(uv); if(d>1.)discard;
      float k=exp(-d*d*6.);
      if(kind==1.){
        vec2 v=abs(uv);
        float rays=pow(max(0.,1.-min(v.x,v.y)*45.),3.)*(1.-d);
        k=exp(-d*d*5.)*.22+exp(-d*d*41.)*.54+exp(-d*d*154.)*1.85+rays*.44;
      }
      gl_FragColor=vec4(shade*k*alpha*blink*.86,1.);
    }`,
  );
}
export function flare(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.translate(128, 128);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.18, '#fffb');
  g.addColorStop(0.36, '#fff4');
  g.addColorStop(0.68, '#fff1');
  g.addColorStop(1, '#fff0');
  ctx.fillStyle = g;
  ctx.fillRect(-128, -128, 256, 256);
  for (let i = 0; i < 10; i++) {
    ctx.rotate(TAU / 10);
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(0, i % 2 ? 119 : 82);
    ctx.lineTo(3, 0);
    ctx.fill();
  }
  const m = new T.SpriteMaterial({
    map: new T.CanvasTexture(c),
    color,
    blending: T.AdditiveBlending,
    opacity: 0.9,
    depthWrite: false,
  });
  const sprite = new T.Sprite(m);
  sprite.position.set(0, 4.29, -0.1);
  sprite.scale.set(3.48, 3.48, 1);
  return sprite;
}

// Snow falls in screen space. Depth controls drift, apparent speed, focus and size.
export function snow(uniforms) {
  const r = random(927),
    positions = Array.from({ length: 4200 * 3 }, r);
  const cloud = points(
    { position: [positions, 3] },
    uniforms,
    `
    uniform float time,pixel;uniform vec2 screen;
    varying float alpha,depth;
    void main(){
      float z=pow(position.z,4.);
      vec2 xy=position.xy*screen;
      float phase=position.x*34.;
      xy+=vec2(8.*time+21.*sin(time*.62+phase),-time*(14.+z*48.))*(.73+z*.51);
      xy=mod(xy,screen)/screen;
      gl_Position=vec4(xy*2.-1.,0.,1.);
      gl_PointSize=(1.2+z*5.+pow(z,6.)*11.)*pixel;
      alpha=(.35+position.y*.58)*(1.-pow(z,6.)*.7)*(.83+.17*sin(phase+time));
      depth=z;
    }`,
    `varying float alpha,depth;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float k=(1.-smoothstep(.15,1.,d))*alpha*(1.-depth*.38);
      gl_FragColor=vec4(vec3(.78,.88,1.)*k,1.);
    }`,
  );
  cloud.renderOrder = 5;
  return cloud;
}
export function fireworks(uniforms) {
  const r = random(8400),
    verts = [];
  for (let i = 0; i < 104; i++) {
    const a = r() * TAU,
      speed = 0.35 + 0.65 * r() ** 0.54;
    for (let j = 0; j < 16; j++) verts.push(Math.cos(a) * speed, Math.sin(a) * speed, j / 16);
  }
  const bursts = Array.from({ length: 8 }, () => {
    const local = { age: { value: 2 }, origin: { value: [0, 0] }, color: { value: [1, 1, 1] } };
    const cloud = points(
      { position: [verts, 3] },
      { ...uniforms, ...local },
      `
      uniform float age,pixel;uniform vec2 origin,screen;varying float power;
      void main(){
        float t=max(0.,age-position.z*.23);
        float s=min(screen.x*.2,screen.y*.2);
        vec2 offset=position.xy*s*(1.-exp(-3.35*t));
        offset.y-=.48*s*t*t;
        gl_Position=vec4((origin+offset/screen)*2.-1.,0.,1.);
        gl_PointSize=(4.6-position.z*3.2)*pixel;
        power=(1.-position.z)*(1.-smoothstep(.32,1.58,t))*step(0.,age);
      }`,
      `uniform vec3 color;varying float power;
      void main(){
        float k=pow(max(0.,1.-length(gl_PointCoord-.5)*2.),2.);
        gl_FragColor=vec4(color*power*k,1.);
      }`,
    );
    cloud.visible = false;
    cloud.renderOrder = 6;
    return { local, cloud };
  });
  let cursor = 0;
  return {
    objects: bursts.map((b) => b.cloud),
    start(pal) {
      for (let j = 0; j < 4; j++) {
        const { local, cloud } = bursts[cursor++ % bursts.length];
        local.origin.value = [(j % 2 ? 0.12 : 0.67) + r() * 0.22, 0.54 + r() * 0.24];
        local.color.value = rgb([pal.metal, pal.heart, pal.light, pal.glow][j]);
        local.age.value = -j * 0.34;
        cloud.visible = true;
      }
    },
    step(dt) {
      for (const { cloud, local } of bursts)
        if (cloud.visible && (local.age.value += dt) > 1.9) cloud.visible = false;
    },
  };
}
