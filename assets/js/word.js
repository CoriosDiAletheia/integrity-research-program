/* =========================================================================
   Integrity Research Program — INTEGRITY, curvas de nivel (pie de página)
   Un mapa topográfico en movimiento se contrae hasta que el relieve es la
   palabra (1.8 s). Al terminar queda el texto normal y la GPU descansa.
   Sin WebGL2 o con "reducir movimiento" se muestra el texto, sin animación.
   ========================================================================= */
(function () {
  'use strict';
  const word = document.querySelector('.footer-word');
  if (!word || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const footer = word.closest('.site-footer'), sub = footer.querySelector('.footer-sub');
  const DUR = 1.8, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  const canvas = document.createElement('canvas');
  canvas.className = 'footer-word__canvas'; canvas.setAttribute('aria-hidden', 'true');
  let gl = null;
  try { gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) { /* sin WebGL */ }
  if (!gl) return;

  const VS = `#version 300 es
  in vec2 a; out vec2 vP; void main(){ vP = a; gl_Position = vec4(a.x, -a.y, 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uT; uniform float uU, uPx, uWW, uTime; uniform vec2 uHalf;
  float h(vec2 p){ uvec2 q = uvec2(ivec2(p) + 4096); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; return float(n ^ (n >> 13)) / 4294967295.; }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float line(float v, float w){ float f = abs(fract(v - .5) - .5) / max(fwidth(v), 1e-4); return 1. - smoothstep(w - .5, w + .6, f); }
  void main(){
    vec2 p = vec2(vP.x, -vP.y) * uHalf, sz = vec2(uWW + .8, 1.7), q = p / sz + .5, c = clamp(q, .002, .998);
    float d = texture(uT, c).r + length((q - c) * sz);
    float x = p.x / uWW + .5, u = clamp(uU * 1.45 - x * .45, 0., 1.), e = u * u * (3. - 2. * u);
    mat2 r1 = mat2(.8, .6, -.6, .8); vec2 p1 = r1 * p, p2 = r1 * p1, p3 = r1 * p2;
    float n = ns(p1 * 1.9 + uTime * .5) * .64 + ns(p2 * 3.7 - uTime * .6) * .26 + ns(p3 * 7.3 + 3.) * .1;
    float rel = mix((n - .42) * 1.1, d, e);               // del relieve a la palabra
    float lv = rel * mix(15., 22., e) + uTime * mix(1.6, 3., e);
    float far = smoothstep(.75, .05, d), keep = 1. - smoothstep(.7, 1., u);
    float a1 = line(lv, 1.) * mix(.5, .85, e) * keep * mix(1., far, e), a5 = line(lv / 4., 1.4) * keep * mix(1., far, e);
    float fill = (1. - smoothstep(-uPx, uPx, d + (1. - smoothstep(.45, .95, u)) * .09)) * smoothstep(.4, .75, u);
    float edge = (1. - smoothstep(uPx, uPx * 2.5, abs(d))) * smoothstep(.2, .5, u) * (1. - smoothstep(.85, 1., u));
    float born = smoothstep(0., .12, uU), vig = smoothstep(1., .66, abs(vP.y)) * smoothstep(1., .93, abs(vP.x));
    vec3 col = mix(vec3(.56, .815, .667), vec3(.914, .906, .878), fill);
    float al = max(fill, max(edge, max(a1 * .55, a5 * .9) * vig) * born);
    o = vec4(col * al, al);
  }`;

  /* ---------- Campo de distancia de la palabra ---------- */
  function edt1(f, d, v, z, n) {
    v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1, k = 0; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); }
  }
  const nap = () => new Promise(r => setTimeout(r));
  async function edt(g, w, h) { // por partes, sin congelar la página
    const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, d, v, z, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; if (x % 160 === 159) await nap(); }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, d, v, z, w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; if (y % 80 === 79) await nap(); }
  }
  async function sdf(TW, TH, P, paint) {
    const SS = 2, BW = TW * SS, BH = TH * SS, c = document.createElement('canvas'); c.width = BW; c.height = BH;
    const x = c.getContext('2d', { willReadFrequently: true }); x.scale(SS, SS); paint(x);
    const D = x.getImageData(0, 0, BW, BH).data, N = BW * BH, o = new Float64Array(N), n = new Float64Array(N);
    for (let i = 0; i < N; i++) { const a = D[i * 4 + 3] / 255; if (a >= 1) n[i] = 1e20; else if (a <= 0) o[i] = 1e20; else { const e = .5 - a; o[i] = e > 0 ? e * e : 0; n[i] = e < 0 ? e * e : 0; } }
    await edt(o, BW, BH); await edt(n, BW, BH);
    const A = new Float32Array(TW * TH), B = new Float32Array(TW * TH);
    for (let y = 0; y < BH; y++) for (let q = 0; q < BW; q++) { const i = y * BW + q; A[(TH - 1 - (y / SS | 0)) * TW + (q / SS | 0)] += (Math.sqrt(o[i]) - Math.sqrt(n[i])) / (P * SS * SS * SS); }
    for (let y = 0; y < TH; y++) for (let q = 0; q < TW; q++) { const k = y * TW; B[k + q] = (A[k + Math.max(0, q - 1)] + 2 * A[k + q] + A[k + Math.min(TW - 1, q + 1)]) / 4; }
    for (let y = 0; y < TH; y++) for (let q = 0; q < TW; q++) A[y * TW + q] = (B[Math.max(0, y - 1) * TW + q] + 2 * B[y * TW + q] + B[Math.min(TH - 1, y + 1) * TW + q]) / 4;
    return A;
  }

  /* ---------- Estado ---------- */
  const U = {};
  let WW = 0, ready = false, raf = 0, state = 'idle', scale = 1, inView = false, box = null, built = false;
  const hide = () => { word.style.opacity = 0; if (sub) sub.style.opacity = 0; };
  const show = () => { word.style.opacity = ''; if (sub) sub.style.opacity = ''; canvas.style.display = 'none'; };
  const font = s => { const cs = getComputedStyle(word); return cs.fontWeight + ' ' + s + 'px ' + cs.fontFamily; };
  const spacing = s => { const cs = getComputedStyle(word); return cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) * s; };

  function layout() { // alinea el lienzo exactamente con el texto del pie
    const fr = footer.getBoundingClientRect(), fs = parseFloat(getComputedStyle(word).fontSize);
    const m = document.createElement('span'); m.style.cssText = 'display:inline-block;width:0;height:0'; word.appendChild(m);
    const base = m.getBoundingClientRect().bottom - fr.top; m.remove();
    const p = document.createElement('canvas').getContext('2d'); p.font = font(400);
    const H = p.measureText('I').actualBoundingBoxAscent / 400 * fs, rg = document.createRange(); rg.selectNodeContents(word.firstChild);
    const left = rg.getBoundingClientRect().left - fr.left, cx = left + WW * H / 2, h = H * 1.75, w = Math.max(cx, fr.width - cx) * 2;
    const d = Math.min(window.devicePixelRatio || 1, 2) * scale; box = { H, w, h, d };
    canvas.style.left = cx - w / 2 + 'px'; canvas.style.width = w + 'px'; canvas.style.top = base - H / 2 - h / 2 + 'px'; canvas.style.height = h + 'px';
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw(t) {
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uHalf, box.w / 2 / box.H, box.h / 2 / box.H); gl.uniform1f(U.uU, clamp(t / (DUR - .05))); gl.uniform1f(U.uTime, Math.min(t, DUR));
    gl.uniform1f(U.uPx, .75 / (box.H * box.d)); gl.uniform1f(U.uWW, WW); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  function play() {
    if (!ready || state === 'play') return;
    state = 'play'; layout(); hide(); canvas.style.display = 'block';
    let t = 0, last = 0, lag = 0;
    const tick = now => {
      raf = 0; const gap = last ? now - last : 16; last = now; t += Math.min(60, gap) / 1000;
      lag = gap > 30 ? lag + 1 : 0; if (lag > 3 && scale > .5) { scale *= .75; lag = 0; layout(); } // equipo lento
      if (sub && t > DUR - .5) sub.style.opacity = 1;
      if (t >= DUR) { state = 'done'; show(); return; }
      draw(t); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  async function init() {
    try {
      if (document.fonts) { await document.fonts.load('500 100px "Big Shoulders Display"', 'INTEGRITY'); await document.fonts.ready; }
      const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); ['uU', 'uPx', 'uWW', 'uTime', 'uHalf'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const mc = document.createElement('canvas').getContext('2d'); mc.font = font(400); if ('letterSpacing' in mc) mc.letterSpacing = spacing(400) + 'px';
      const cap = mc.measureText('I').actualBoundingBoxAscent; WW = mc.measureText('INTEGRITY').width / cap;
      const P = window.innerWidth < 768 ? 110 : 170, TW = Math.round((WW + .8) * P), TH = Math.round(1.7 * P);
      const A = await sdf(TW, TH, P, x => { const k = P / cap; x.translate(TW / 2 - WW * P / 2, TH / 2 + P / 2); x.scale(k, k); x.font = font(400); if ('letterSpacing' in x) x.letterSpacing = spacing(400) + 'px'; x.fillText('INTEGRITY', 0, 0); });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, TW, TH, 0, gl.RED, gl.FLOAT, A);
      if (gl.getError()) throw new Error('gl');
      footer.appendChild(canvas); ready = true;
      if (inView) play(); else { state = 'armed'; hide(); }
    } catch (e) { show(); canvas.remove(); }
  }
  // Se prepara al acercarse al pie; se reproduce cada vez que la palabra entra en pantalla
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !built) { built = true; init(); } }, { rootMargin: '2400px 0px' }).observe(footer);
  new IntersectionObserver(([e]) => {
    inView = e.intersectionRatio > .4;
    if (inView) { if (ready && state !== 'done') play(); }
    else if (!e.isIntersecting && ready) { cancelAnimationFrame(raf); raf = 0; canvas.style.display = 'none'; state = 'armed'; hide(); }
  }, { threshold: [0, .41, .8] }).observe(word);
  // Respaldo: nunca dejar la palabra oculta si ya está a la vista
  setInterval(() => { if (state !== 'armed' || document.hidden) return; const b = word.getBoundingClientRect(); if (b.top < window.innerHeight - b.height * .45 && b.bottom > b.height * .45) play(); }, 1200);
  let lw = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === lw) return; lw = window.innerWidth; if (state === 'play') { cancelAnimationFrame(raf); raf = 0; state = 'done'; show(); } });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); ready = false; state = 'done'; show(); });
})();
