/* =========================================================================
   Integrity Research Program — De los datos al cohete (hero de Inicio)
   Miles de puntos forman el terreno medido; con el scroll se reorganizan en
   un cohete dibujado por curvas de nivel, despega y separa etapas. WebGL2.
   ========================================================================= */
(function () {
  'use strict';
  const root = document.querySelector('[data-ascent]');
  if (!root) return;
  const canvas = root.querySelector('.ascent__gl');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let gl = null; try { gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { /* */ }
  if (!gl) return;
  const TAU = Math.PI * 2, small = window.innerWidth < 768;
  let seed = 31337; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* ---------- Geometría ---------- */
  const RB = .074, prof = y => y < .5 ? RB : y < .545 ? RB + (.062 - RB) * (y - .5) / .045 : y < .76 ? .062 : .062 * Math.sqrt(Math.max(0, 1 - Math.pow((y - .76) / .24, 2.1)));
  const slope = y => (prof(Math.min(.998, y + .004)) - prof(Math.max(0, y - .004))) / .008;
  const pts = []; // rocket xyz, normal xyz, tipo
  const P = (x, y, z, nx, ny, nz, k) => pts.push([x, y, z, nx, ny, nz, k]);
  const K = small ? .6 : 1;
  const bands = [.0, .012, .155, .165, .5, .545, .6, .755, .765];
  const rings = Math.round(112 * K), seg = Math.round(168 * K);
  for (let i = 0; i < rings; i++) { const y = i / (rings - 1) * .996, r = prof(y), s = slope(y), n = Math.max(14, Math.round(seg * r / RB)), o = i * .37; for (let j = 0; j < n; j++) { const a = (j + o) / n * TAU, l = Math.hypot(1, s); P(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) / l, -s / l, Math.sin(a) / l, 0); } }
  for (const y of bands) { const r = prof(y) * 1.012, n = Math.round(260 * K); for (let j = 0; j < n; j++) { const a = j / n * TAU; P(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 1); } }
  for (let q = 0; q < 4; q++) { // aletas
    const a = q / 4 * TAU + TAU / 8, c = Math.cos(a), s = Math.sin(a), N = Math.round(620 * K);
    for (let j = 0; j < N; j++) { const v = j / N, rows = 15, row = Math.floor(v * rows), t = (v * rows) % 1, y = -.035 + row / rows * .19, w = y < .03 ? .085 : .085 * (1 - (y - .03) / .125), rr = RB + t * Math.max(0, w), sd = j % 2 ? 1 : -1; P(c * rr - s * .004 * sd, y - t * .03, s * rr + c * .004 * sd, -s * sd, 0, c * sd, t > .93 ? 1 : 0); }
  }
  for (let i = 0; i < 14; i++) { const v = i / 13, y = -.062 * v, r = .032 + .03 * Math.sqrt(v), n = Math.round(90 * K); for (let j = 0; j < n; j++) { const a = j / n * TAU; P(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), -.4, Math.sin(a), i === 13 ? 1 : 2); } } // tobera
  // el símbolo de Integrity, pintado en el fuselaje
  const LG = window.IRP_LOGO && window.IRP_LOGO.LOGO;
  if (LG) { const t2 = document.createElement('canvas').getContext('2d'), A = new Path2D(LG.top), B = new Path2D(LG.bot), N = Math.round(9000 * K); for (let j = 0; j < N; j++) { const u = R() * 154.8, v = R() * 581; if (!t2.isPointInPath(A, u, v) && !t2.isPointInPath(B, u, v)) continue; for (const off of [0, Math.PI]) { const a = off + (u - 77.4) / 581 * .2 / RB * -1, y = .33 + (290 - v) / 581 * .2, r = RB * 1.014; P(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), 4); } } }
  const body = pts.length, plume = Math.round((small ? 2200 : 4200)); for (let i = 0; i < plume; i++) P(R(), R(), R(), 0, 0, 0, 3);
  const n = pts.length;
  // Terreno: volcán con curvas de nivel
  const h = (x, z) => { const d = Math.hypot(x - .15, z + .1); return .62 * Math.exp(-d * d * 2.6) - .13 * Math.exp(-d * d * 60) + .2 * Math.exp(-(Math.pow(x + .95, 2) + Math.pow(z + .55, 2)) * 3) + .05 * Math.sin(x * 4.1 + z * 2.2) + .035 * Math.sin(x * 7.3 - z * 6.1 + 1) + .02 * Math.sin(x * 15 + z * 13); };
  const F = 14, data = new Float32Array(n * F), side = Math.ceil(Math.sqrt(body * 1.9));
  for (let i = 0; i < n; i++) {
    const p = pts[i]; let x, z; { const q = i * .618033988749 % 1, w = (i + .5) / body; x = (q * 2 - 1) * 2.5; z = ((w % 1) * 2 - 1) * 1.7; }
    const y = h(x, z), lv = Math.abs(((y * 20) % 1 + 1) % 1 - .5) * 2; // 1 sobre la curva
    data.set([p[0], p[1], p[2], p[3], p[4], p[5], p[6], x, y, z, lv, R(), R(), R()], i * F);
  }

  const VS = `#version 300 es
  layout(location=0) in vec3 aR; layout(location=1) in vec3 aN; layout(location=2) in float aK;
  layout(location=3) in vec4 aT; layout(location=4) in vec3 aS;
  uniform float uTime, uForm, uShow, uFire, uSep, uTilt, uYaw, uAsp, uPx, uScale, uTer; uniform vec2 uPos, uPtr;
  out vec4 vC;
  mat3 ry(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 rx(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 rz(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  void main(){
    float sz = 1.; vec3 col = vec3(.93,.92,.88); float al = 1.;
    mat3 M = rz(-uTilt) * rx(.16 + uPtr.y * .12) * ry(uYaw + uPtr.x * .5);
    if (aK > 2.5 && aK < 3.5) { // pluma del motor
      float life = fract(aR.x + uTime * (.5 + aR.y * .7)), ang = aR.z * 6.2832 + uTime * .6, w = .012 + life * life * .13 * (.5 + aR.y);
      vec3 p = vec3(cos(ang) * w * aS.x, -.06 - life * (.55 + .5 * aS.y), sin(ang) * w * aS.x);
      vec3 q = M * ((p - vec3(0., .45, 0.)) * uScale);
      vec3 v = q + vec3(uPos, 0.); float d = 3.4 - v.z;
      gl_Position = vec4(v.x * 3.4 / d / uAsp, v.y * 3.4 / d, 0., 1.);
      al = uFire * pow(1. - life, 1.7) * .55 * uShow; col = mix(vec3(1., .97, .86), vec3(.42, .82, .58), smoothstep(.02, .4, life));
      gl_PointSize = uPx * (2.2 + life * 5.) * uScale; vC = vec4(col * al, al * .35); return;
    }
    // se ensambla de abajo hacia arriba
    float t = clamp(uForm * 1.75 - aR.y * .5 - aS.x * .25, 0., 1.); t = t * t * (3. - 2. * t);
    vec3 r = aR; float up = step(.52, r.y); r.y += up * uSep * .07; r.y -= (1. - up) * uSep * .11; r.x += (1. - up) * uSep * .02;
    vec3 a = M * ((r - vec3(0., .45, 0.)) * uScale) + vec3(uPos, 0.);
    vec3 T = aT.xyz; T.y += .012 * sin(uTime * .9 + T.x * 5. + T.z * 4.);
    vec3 b = rx(.5) * ry(uTime * .05 + uPtr.x * .12) * T + vec3(uTer, -.62, -.35);
    vec3 sw = vec3(sin(aS.x * 40. + uTime), sin(aS.y * 37. + uTime * .8), sin(aS.z * 43.)) * .34 * sin(t * 3.14159);
    vec3 v = mix(b, a, t) + sw; float d = 3.4 - v.z;
    gl_Position = vec4(v.x * 3.4 / d / uAsp, v.y * 3.4 / d, 0., 1.);
    vec3 N = M * aN; float face = N.z, li = max(dot(N, normalize(vec3(-.62, .45, .64))), 0.), rim = pow(1. - abs(face), 2.5);
    float ra = face > -.05 ? (.2 + .8 * li) + rim * .35 : .035;
    vec3 rc = mix(vec3(.5,.66,.57), vec3(.97,.96,.92), clamp(li * 1.15, 0., 1.)) + vec3(.2,.5,.34) * rim * .5;
    if (aK > .5 && aK < 1.5) { rc = vec3(.66,.95,.78); ra = face > -.05 ? .95 : .06; }
    if (aK > 1.5 && aK < 2.5) { rc *= .6; }
    if (aK > 3.5) { rc = vec3(.12,.5,.3); ra = face > .02 ? 1. : 0.; sz = 1.15; }
    float lv = smoothstep(.6, .95, aT.w), fog = smoothstep(2.9, 1.2, length(aT.xz)) ;
    vec3 tc = mix(vec3(.45,.62,.52), vec3(.72,.97,.82), lv); float ta = (.2 + .8 * lv) * fog;
    if (aK > 3.5) ta = .0;
    col = mix(tc, rc, t); al = mix(ta, ra, t) * uShow;
    gl_PointSize = uPx * sz * mix(2.3, 1.9, t) * (3.4 / d) * mix(1., 1. + .25 * lv, 1. - t);
    vC = vec4(col * al, al);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec4 vC; out vec4 o;
  void main(){ vec2 q = gl_PointCoord - .5; float a = 1. - smoothstep(.28, .5, length(q)); if (a < .01) discard; o = vC * a; }`;
  const mk = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  let prog; try { prog = gl.createProgram(); gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); } catch (e) { console.warn(e.message); return; }
  gl.useProgram(prog); const U = {}; for (const k of ['uTime', 'uForm', 'uShow', 'uFire', 'uSep', 'uTilt', 'uYaw', 'uAsp', 'uPx', 'uScale', 'uTer', 'uPos', 'uPtr']) U[k] = gl.getUniformLocation(prog, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 3], [2, 1, 6], [3, 4, 7], [4, 3, 11]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, F * 4, o * 4); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let W = 0, H = 0, dpr = 1, lite = 0; const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  if (window.matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', e => { ptr.tx = e.clientX / window.innerWidth * 2 - 1; ptr.ty = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });
  window.IRP_ROCKET = {
    resize(w, hh, low) { W = w; H = hh; lite = low; dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2); canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr); gl.viewport(0, 0, canvas.width, canvas.height); },
    draw(p, ms) {
      const show = smooth(.13, .22, p); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (show <= 0 || !W) return null;
      const t = ms / 1000, asp = W / H, port = asp < .8;
      ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06;
      const form = smooth(.38, .57, p), fire = smooth(.57, .64, p) * (1 - smooth(.9, .97, p) * .55), rise = smooth(.6, .86, p), tilt = smooth(.68, .96, p) * (port ? .2 : .36), sep = smooth(.89, 1, p);
      const scale = port ? .92 : 1.42, px = port ? .48 * asp : Math.min(.46 * asp, .78), y0 = port ? .16 : -.1, jit = fire * (1 - rise * .6) * .004;
      const py = y0 + Math.sin(rise * Math.PI) * .1 + rise * (port ? .3 : .06) + Math.sin(t * 1.1) * .008;
      gl.uniform1f(U.uTime, t); gl.uniform1f(U.uForm, form); gl.uniform1f(U.uShow, show); gl.uniform1f(U.uFire, fire); gl.uniform1f(U.uSep, sep); gl.uniform1f(U.uTilt, tilt);
      gl.uniform1f(U.uYaw, t * .22 + p * 4); gl.uniform1f(U.uAsp, asp); gl.uniform1f(U.uPx, dpr * Math.max(.95, Math.min(1.35, H / 820))); gl.uniform1f(U.uScale, scale); gl.uniform1f(U.uTer, port ? .1 : .25);
      gl.uniform2f(U.uPos, px + Math.sin(t * 47) * jit, py + Math.sin(t * 53) * jit); gl.uniform2f(U.uPtr, ptr.x, ptr.y);
      gl.drawArrays(gl.POINTS, 0, n);
      return { x: (px / asp * .5 + .5) * W, y: (.5 - py * .5) * H };
    }
  };
})();
