// Hero de Inicio en 3D: mapa real de los volcanes de Colima -> datos -> cohete -> órbita.
import * as T from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { Cohete, Base, revelar } from './modelo.js';

const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
let s0 = 4711; const R = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const C = h => new T.Color(h).convertLinearToSRGB(); // colores en espacio de pantalla para mis shaders

function ruido() { // textura de nubes que se repite sin costuras
  const N = 256, d = new Uint8Array(N * N * 4), g = [4, 8, 16, 32, 64].map(k => Float32Array.from({ length: k * k * 4 }, R)), f = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) { let v = 0, a = .5; g.forEach((G, o) => { const k = 4 << o, X = x / N * k, Y = y / N * k, i = Math.floor(X), j = Math.floor(Y), u = f(X - i), w = f(Y - j), q = (m, n) => G[((n % k) * k + (m % k)) * 4 + c]; v += a * mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), w); a *= .5; }); d[(y * N + x) * 4 + c] = clamp((v - .18) * 1.55) * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

async function crear(canvas, D) {
  const movil = window.innerWidth < 768, ren = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12; ren.setClearColor(0xf5f3ee, 1);
  const aniso = Math.min(8, ren.capabilities.getMaxAnisotropy()), esc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .4, 2600), nz = ruido();
  if (document.fonts) await Promise.all(['500 80px "Big Shoulders Display"', '600 80px "Big Shoulders Display"', '500 20px "IBM Plex Mono"'].map(f => document.fonts.load(f, 'INTEGRITY').catch(() => 0)));
  const tierraImg = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = D.tierra; });
  const U = { t: { value: 0 }, dia: { value: 1 }, cre: { value: 0 }, nz: { value: nz } };

  /* ---------- Relieve real ---------- */
  const n0 = D.n, bin = atob(D.relieve), alt = new Float32Array(n0 * n0); for (let i = 0; i < alt.length; i++) alt[i] = (bin.charCodeAt(i * 2) | bin.charCodeAt(i * 2 + 1) << 8) / 65535 * D.max;
  const LADO = 150, PU = .51, PV = .845, KY = LADO / 37000 * 1.45; // km reales con el alto exagerado 1.45
  const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const px = (i, j) => alt[clamp(j, 0, n0 - 1) * n0 + clamp(i, 0, n0 - 1)];
  const metros = (u, v) => { const X = clamp(u) * (n0 - 1), Y = clamp(v) * (n0 - 1), i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j; return cr(...[-1, 0, 1, 2].map(k => cr(px(i - 1, j + k), px(i, j + k), px(i + 1, j + k), px(i + 2, j + k), a)), b); };
  const m0 = metros(PU, PV), suelo = (x, z) => { const h = (metros(x / LADO + PU, z / LADO + PV) - m0) * KY, k = smooth(5.5, 15, Math.hypot(x, z)); return -1.3 + h * k; };
  const n = movil ? 220 : 340, geo = new T.PlaneGeometry(LADO, LADO, n - 1, n - 1); geo.rotateX(-Math.PI / 2); geo.translate((.5 - PU) * LADO, 0, (.5 - PV) * LADO);
  { const P = geo.attributes.position, m = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, suelo(x, z)); m[i] = metros(x / LADO + PU, z / LADO + PV); } geo.setAttribute('aM', new T.BufferAttribute(m, 1)); geo.computeVertexNormals(); }
  const uT = { ...U, cur: { value: new T.Vector3(0, 0, 0) }, ver: { value: 1 }, luz: { value: 0 }, dpr: { value: 1 } };
  const terreno = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: uT, transparent: true, vertexShader: `
    attribute float aM; uniform vec3 cur; varying float vM; varying vec3 vN, vP; varying float vD;
    void main(){ vec3 p = position; float g = cur.z * exp(-dot(p.xz - cur.xy, p.xz - cur.xy) / 150.); vM = aM + g * 120.; p.y += g * 1.5; vN = normal; vP = p; vec4 q = modelViewMatrix * vec4(p, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`, fragmentShader: `
    uniform float t, dia, ver, luz, dpr, cre; uniform sampler2D nz; varying float vM, vD; varying vec3 vN, vP;
    float curva(float h, float paso, float w){ float x = h / paso, f = abs(fract(x - .5) - .5), d = fwidth(x); return (1. - smoothstep(d * w * .5, d * (w * .5 + 1.), f)) * (1. - smoothstep(.28, .75, d)); }
    void main(){
      vec3 N = normalize(vN); float som = dot(N, normalize(vec3(-.62, .62, -.48))), l1 = curva(vM, 60., .8 * dpr), l2 = curva(vM, 300., 1.35 * dpr), cima = curva(vM - 3300., 6000., 1.7 * dpr);
      vec2 bo = abs(vP.xz - vec2(${((.5 - PU) * LADO).toFixed(2)}, ${((.5 - PV) * LADO).toFixed(2)})) / ${(LADO / 2).toFixed(1)}; float borde = 1. - smoothstep(.74, .99, max(bo.x, bo.y));
      // Papel: mapa impreso con sombreado de relieve
      vec3 papel = vec3(.961, .953, .933), tinta = vec3(.063, .071, .063);
      float hs = clamp(som, 0., 1.); vec3 P = papel * mix(1., mix(.86, 1.035, smoothstep(.2, .95, hs)), borde * .8);
      P = mix(P, tinta, (l1 * .17 + l2 * .28) * borde); P = mix(P, vec3(.12, .29, .21), cima * .85 * borde);
      // Noche: roca oscura, luna fría y curvas encendidas
      float lu = max(dot(N, normalize(vec3(-.55, .42, .3))), 0.), hh = clamp((vM - 900.) / 3200., 0., 1.), det = texture2D(nz, vP.xz * .11).r * .6 + texture2D(nz, vP.xz * .37).g * .4;
      vec3 noc = mix(vec3(.020, .032, .028), vec3(.135, .205, .178), pow(lu, 1.25) * (.5 + .9 * det) * (.6 + .85 * hh));
      noc += vec3(.62, .36, .18) * cre * pow(max(dot(N, normalize(vec3(.5, .30, -.8))), 0.), 1.4) * .55; noc += vec3(.36, .74, .54) * (l1 * .13 + l2 * .26) * (.4 + .8 * hh) + vec3(.55, .95, .72) * cima * .28;
      float dp = length(vP.xz); noc += vec3(.95, .62, .32) * luz * exp(-dp * dp / 130.) * (.25 + .5 * det) * .8 + vec3(.75, .84, .74) * exp(-dp * dp / 70.) * .10 * (1. - dia);
      float ni = 1. - exp(-max(0., vD - 40.) * .0125); vec3 hz = mix(mix(vec3(.060, .118, .102), vec3(.175, .150, .125), cre), vec3(.62, .52, .40), smoothstep(.0, .5, dia) * (1. - smoothstep(.5, 1., dia))); noc = mix(noc, hz, ni * .92);
      // Hora dorada entre el mapa y la noche: luz rasante cálida, sombra azul verdosa
      float ra = max(dot(N, normalize(vec3(.78, .34, -.30))), 0.); vec3 oro = mix(vec3(.085, .150, .150), vec3(1., .70, .42), pow(ra, 1.35) * (.72 + .4 * det)); oro = mix(oro, vec3(.98, .86, .66), (l1 * .16 + l2 * .34)); oro = mix(oro, vec3(.16, .42, .30), cima * .8); oro = mix(oro, vec3(.93, .72, .50), (1. - exp(-max(0., vD - 55.) * .012)) * .7);
      vec3 c = mix(noc, oro, smoothstep(.04, .46, dia)); c = mix(c, P, smoothstep(.50, .90, dia));
      gl_FragColor = vec4(c, mix(1., borde, smoothstep(.5, 1., dia)) * ver);
    }` })); terreno.renderOrder = 2; esc.add(terreno);

  /* ---------- Cielo, Vía Láctea y estrellas ---------- */
  const uC = { ...U, esp: { value: 0 }, sol: { value: new T.Vector3(.36, -.27, -1).normalize() } };
  const cielo = new T.Mesh(new T.SphereGeometry(1500, 48, 32), new T.ShaderMaterial({ uniforms: uC, side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); }', fragmentShader: `
    uniform float t, dia, esp, cre; uniform vec3 sol; uniform sampler2D nz; varying vec3 d;
    void main(){ vec3 v = normalize(d); float e = v.y, h = exp(-max(e, 0.) * 5.5), k = exp(-max(e, 0.) * 13.);
      vec3 noche = mix(vec3(.012, .018, .020), vec3(.030, .058, .055), h) + vec3(.07, .15, .115) * k * .8; float ld = exp(-pow((atan(v.x, -v.z) - .10) * 1.5, 2.)); float eb = max(e + .135, 0.); noche += (vec3(.88, .43, .23) * exp(-eb * 21.) * .62 + vec3(.52, .36, .25) * exp(-eb * 10.) * .26 + vec3(.07, .19, .19) * exp(-eb * 4.2) * .62) * cre * (.22 + .78 * ld);
      vec3 ocaso = mix(vec3(.20, .33, .30), vec3(.93, .73, .52), h) + vec3(.10, .03, -.02) * k; vec3 papel = vec3(.961, .953, .933);
      float o = smoothstep(.02, .55, dia); vec3 c = mix(noche, ocaso, o); c = mix(c, papel, smoothstep(.55, 1., dia));
      c = mix(c, vec3(.022, .036, .031), smoothstep(-.17, -.30, e) * (1. - dia)); c = mix(c, vec3(.010, .015, .017), esp);
      vec3 eje = normalize(vec3(.62, .52, .30)); float b = dot(v, eje); vec2 q = vec2(atan(v.x, -v.z) * .8, b * 1.4);
      float f = texture2D(nz, q * .9).r * .6 + texture2D(nz, q * 2.3 + .3).g * .4, vl = exp(-b * b * 26.) * smoothstep(.25, .95, f), po = smoothstep(.5, .85, texture2D(nz, q * 1.6 + .6).b) * exp(-b * b * 90.);
      c += (vec3(.16, .24, .22) * vl + vec3(.10, .08, .05) * vl * vl) * (1. - po * .75) * (1. - smoothstep(0., .3, dia)) * smoothstep(-.12, .22, e + esp * .4) * .85;
      c += (texture2D(nz, gl_FragCoord.xy / 97.).a - .5) * .006;
      gl_FragColor = vec4(c, 1.); }` })); cielo.renderOrder = -10; cielo.frustumCulled = false; esc.add(cielo);
  const nE = movil ? 1300 : 3200, ep = new Float32Array(nE * 3), ea = new Float32Array(nE * 3), eje = new T.Vector3(.62, .52, .30).normalize(), v3 = new T.Vector3();
  for (let i = 0; i < nE; i++) { do { v3.set(R() * 2 - 1, R() * 1.5 - .5, -R()).normalize(); } while (i % 3 === 0 && Math.abs(v3.dot(eje)) > .16); ep.set([v3.x * 1400, v3.y * 1400, v3.z * 1400], i * 3); ea.set([Math.pow(R(), 7), R(), R()], i * 3); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); eg.setAttribute('a', new T.BufferAttribute(ea, 3)); const uE = { ...U, ver: { value: 0 }, dpr: uT.dpr };
  const estrellas = new T.Points(eg, new T.ShaderMaterial({ uniforms: uE, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 a; uniform float t, dpr; varying float al; varying vec3 co; void main(){ gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); float s = .9 + a.x * 3.1; gl_PointSize = s * 1.7 * dpr; al = (.28 + .72 * a.x + .3 * a.y) * (.75 + .25 * sin(t * (.6 + a.z * 2.) + a.y * 40.)); co = mix(vec3(1., .84, .68), vec3(.72, .86, 1.), a.z); }`, fragmentShader: `uniform float ver; varying float al; varying vec3 co; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) ; gl_FragColor = vec4(co * a * al * ver, 1.); }` })); estrellas.renderOrder = -9; estrellas.frustumCulled = false; esc.add(estrellas);

  /* ---------- Luces y reflejos de estudio ---------- */
  { const e = new T.Scene(), p = new T.PMREMGenerator(ren); e.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ float y = normalize(d).y; vec3 c = mix(vec3(.018, .03, .026), vec3(.045, .07, .075), smoothstep(-.1, .7, y)); c += vec3(.10, .16, .13) * exp(-abs(y) * 9.); gl_FragColor = vec4(c, 1.); }' })));
    const pl = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    pl(-22, 8, 16, 7, 34, 0xeaf4ff, 5.5); pl(26, 6, -6, 5, 40, 0x9ff0c8, 6); pl(8, 26, 18, 22, 6, 0xffffff, 1.6); pl(-26, 2, -16, 3, 30, 0xbfe0ff, 3.2); esc.environment = p.fromScene(e, .02).texture; p.dispose(); }
  const luna = new T.DirectionalLight(0xe6f0ff, 1.5), borde = new T.DirectionalLight(0x9dffd0, 1.5), hemi = new T.HemisphereLight(0x4a665f, 0x0a0f0c, .45); luna.position.set(-12, 7, 5); borde.position.set(9, 4, -8); esc.add(luna, borde, hemi);
  const fuego = new T.PointLight(0xffa04a, 0, 60, 1.5), foco1 = new T.PointLight(0xffe2b8, 0, 26, 1.4), foco2 = new T.PointLight(0xd8ffe8, 0, 26, 1.4); foco1.position.set(-5, 2.4, 4.5); foco2.position.set(5.5, 3, 4); esc.add(fuego, foco1, foco2);

  /* ---------- Cohete y torre ---------- */
  const LG = window.IRP_LOGO.LOGO, K = Cohete(LG, { movil, aniso }), B = Base({ movil, aniso }, LG); esc.add(K.raiz, B.g); K.raiz.rotation.y = -1.18; K.raiz.traverse(o => { o.frustumCulled = false; });

  /* ---------- Resplandores ---------- */
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,255,255,.55)'); g.addColorStop(.4, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const brillo = (c, s, p) => { const m = new T.Sprite(new T.SpriteMaterial({ map: halo, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, opacity: 0 })); m.scale.setScalar(s); if (p) m.position.copy(p); m.renderOrder = 9; esc.add(m); return m; };
  const bFocos = B.focos.map(p => brillo(0xfff0d2, 2.6, p)), bTorre = B.luzTorre.map(p => brillo(0xff4a32, 1.3, p)), bMotor = brillo(0xffb060, 9), bMotor2 = brillo(0xa8d8ff, 4), bSol = brillo(0xffd9a0, 120);

  /* ---------- Datos: de las curvas de nivel al fuselaje ---------- */
  const N = movil ? 15000 : 46000, pa = new Float32Array(N * 3), pb = new Float32Array(N * 3), pc = new Float32Array(N * 4);
  const mallas = []; K.raiz.updateMatrixWorld(true); K.raiz.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position.count > 200) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, a = (b.max.y - b.min.y) * Math.max(b.max.x - b.min.x, b.max.z - b.min.z); if (a > .15 && o.material.side !== T.BackSide) mallas.push([o, a]); } });
  { const tot = mallas.reduce((s, m) => s + m[1], 0); let i = 0; mallas.forEach(([o, a], k) => { const sm = new MeshSurfaceSampler(o).setRandomGenerator(R).build(), hasta = k === mallas.length - 1 ? N : Math.min(N, i + Math.ceil(a / tot * N)); for (; i < hasta; i++) { sm.sample(v3); v3.applyMatrix4(o.matrixWorld); pb.set([v3.x, v3.y, v3.z], i * 3); } }); }
  for (let i = 0; i < N; i++) { // cae sobre la curva de nivel más cercana
    let x, z; if (i % 5) { x = (R() * 2 - 1) * 62; z = 10 - Math.pow(R(), .8) * 78; } else { const a = R() * TAU, r = Math.sqrt(R()) * 20; x = (.522 - PU) * LADO + Math.cos(a) * r; z = (.64 - PV) * LADO + Math.sin(a) * r; }
    const m = (X, Z) => metros(X / LADO + PU, Z / LADO + PV), niv = Math.round(m(x, z) / 60) * 60; for (let k = 0; k < 3; k++) { const e = .3, h = m(x, z), gx = (m(x + e, z) - m(x - e, z)) / (2 * e), gz = (m(x, z + e) - m(x, z - e)) / (2 * e), g2 = gx * gx + gz * gz; if (g2 < 1) break; const s = clamp((h - niv) / g2, -.06, .06) ; x -= gx * s; z -= gz * s; if (Math.abs(h - niv) < 1) break; }
    pa.set([x, suelo(x, z) + .05, z], i * 3); pc.set([R(), R(), R(), Math.round(niv / 60) % 5 === 0 ? 1 : 0], i * 4);
  }
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3)); pg.setAttribute('b', new T.BufferAttribute(pb, 3)); pg.setAttribute('s', new T.BufferAttribute(pc, 4));
  const uP = { ...U, ver: { value: 0 }, form: { value: 0 }, fin: { value: 0 }, dpr: uT.dpr, alto: { value: 900 } };
  const datos = new T.Points(pg, new T.ShaderMaterial({ uniforms: uP, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `
    attribute vec3 b; attribute vec4 s; uniform float t, form, fin, ver, dpr, alto; varying float al; varying vec3 co;
    void main(){ float k = clamp(form * 1.9 - b.y * .055 - s.x * .36, 0., 1.); k = k * k * (3. - 2. * k); float m = sin(k * 3.14159);
      vec3 a = position; a.y += .10 * (.5 + .5 * sin(t * .9 + a.x * .5 + a.z * .4)) ; float an = (1. - k) * (3.2 + s.y * 3.), c = cos(an), q = sin(an);
      vec3 gi = vec3(b.x * c - b.z * q, b.y, b.x * q + b.z * c); vec3 cu = mix(a, gi, k); cu.y += m * (3.4 + s.z * 6.); cu.xz += vec2(sin(s.x * 40. + t * .7), cos(s.y * 40. + t * .6)) * m * (.7 + s.z * 1.8);
      vec4 v = modelViewMatrix * vec4(cu, 1.); gl_Position = projectionMatrix * v; float d = -v.z;
      gl_PointSize = clamp(alto * .0021 * mix(mix(1.5, 2.3, s.w), 1.05, k) * 34. / d, 1., 5.) * dpr; float lejos = smoothstep(125., 40., d);
      al = ver * mix(mix(.30, .85, s.w) * lejos * (.7 + .3 * sin(t * 1.3 + s.x * 30.)), .62, k) * (1. - smoothstep(fin * 12. - 1.2, fin * 12. - .2, 11. - b.y) * step(.001, fin) * 0. ) * (1. - fin * smoothstep(0., 1., k)); co = mix(vec3(.52, .92, .70), vec3(.95, .97, .90), max(k * .8, s.w * .5)) + vec3(.2, .3, .2) * m; }`, fragmentShader: 'varying float al; varying vec3 co; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = 1. - smoothstep(.45, 1., r); gl_FragColor = vec4(co * a * al, 1.); }' })); datos.frustumCulled = false; datos.renderOrder = 5; esc.add(datos);

  /* ---------- Fuego: penachos de cada tobera y envolvente ---------- */
  const lg = new T.CylinderGeometry(1, 1, 1, 40, 48, true); lg.translate(0, -.5, 0);
  const llama = (r0, r1, l, c1, c2, c3, k, rombos) => { const u = { ...U, r0: { value: r0 }, r1: { value: r1 }, l: { value: l }, f: { value: 0 }, c1: { value: C(c1) }, c2: { value: C(c2) }, c3: { value: C(c3) }, k: { value: k }, ro: { value: rombos } }; const m = new T.Mesh(lg, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: `
    uniform float r0, r1, l, t; varying vec2 vU; varying float vF; void main(){ float y = -position.y; float r = mix(r0, r1, pow(y, .6)) * (1. + .06 * sin(y * 26. - t * 31.) * y) * (1. - .35 * smoothstep(.55, 1., y)); vec3 p = vec3(position.x * r, -y * l, position.z * r); vec3 N = normalize(normalMatrix * vec3(normal.x, .0, normal.z)); vec4 v = modelViewMatrix * vec4(p, 1.); vF = abs(dot(N, normalize(-v.xyz))); vU = vec2(uv.x, y); gl_Position = projectionMatrix * v; }`, fragmentShader: `
    uniform float t, f, k, ro; uniform vec3 c1, c2, c3; uniform sampler2D nz; varying vec2 vU; varying float vF; void main(){ float y = vU.y, n = texture2D(nz, vec2(vU.x * 3., y * 1.3 - t * 2.6)).r, n2 = texture2D(nz, vec2(vU.x * 5. + .3, y * 2.6 - t * 4.3)).g; float a = pow(vF, k) * pow(1. - smoothstep(.02 + n * .30, .62 + n2 * .38, y), 1.3); a *= .55 + .8 * n * n2 * 1.7; a *= 1. + ro * pow(max(0., cos(y * 44.)), 6.) * exp(-y * 5.) * 1.4; vec3 c = mix(c1, c2, smoothstep(0., .28, y + n * .1)); c = mix(c, c3, smoothstep(.25, .85, y)); gl_FragColor = vec4(c * a * f, 1.); }` })); m.frustumCulled = false; m.renderOrder = 7; m.userData.u = u; return m; };
  const chorros = K.toberas.map(([x, z]) => { const m = llama(.15, .3, 3.4, 0xfffaf0, 0xffd08a, 0xff7a2a, 1.6, 1); m.position.set(x, -.44, z); K.e1.add(m); return m; });
  const manto = llama(.62, 1.35, 8.5, 0xffc27a, 0xff8a3c, 0x9c3a1a, 2.2, 0); manto.position.y = -.5; K.e1.add(manto); const vacio = llama(.24, 2.3, 7, 0xe8f6ff, 0x8fc6ff, 0x4bbf97, 1.5, .4); vacio.position.y = 5.32; K.e2.add(vacio);

  /* ---------- Humo y nubes: volutas con volumen fingido ---------- */
  const qg = new T.PlaneGeometry(1, 1);
  function volutas(M, sem, vs, fs, u) { const g = new T.InstancedBufferGeometry(); g.index = qg.index; g.setAttribute('position', qg.attributes.position); g.setAttribute('uv', qg.attributes.uv); const s = new Float32Array(M * 4); for (let i = 0; i < M; i++) s.set(sem(i), i * 4); g.setAttribute('s', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = M; const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; esc.add(m); return m; }
  const VS = cuerpo => `attribute vec4 s; uniform float t, ry, ver, q; varying vec2 vU; varying float al, sd, lz; void main(){ vec3 c; float e = 1.; al = 1.; lz = 0.; ${cuerpo} vec4 v = viewMatrix * vec4(c, 1.); float g = s.y * 6.28 + t * .12 * (s.x - .5); vec2 k = position.xy * e; v.xy += vec2(k.x * cos(g) - k.y * sin(g), k.x * sin(g) + k.y * cos(g)); vU = uv; sd = s.w; gl_Position = projectionMatrix * v; }`;
  const FS = col => `uniform float t, q; uniform sampler2D nz; varying vec2 vU; varying float al, sd, lz; void main(){ vec2 p = vU - .5; float r = length(p) * 2.; vec2 o = vec2(sd * 7.3, sd * 3.1); float n = texture2D(nz, vU * .42 + o + t * .006).r, n2 = texture2D(nz, vU * .95 + o * 1.7 - t * .012).g, d = n * .65 + n2 * .35; float a = smoothstep(.0, .62, (1. - r) * 1.15 + (d - .62) * 1.0) * smoothstep(1., .72, r); if (a * al < .004) discard; float nl = texture2D(nz, vU * .42 + o + vec2(-.035, .04)).r; float li = clamp(.5 + (n - nl) * 3.2 + p.y * .55, 0., 1.); ${col} }`;
  const uH = { ...U, ry: { value: 0 }, ver: { value: 0 }, q: { value: 0 } };
  volutas(movil ? 70 : 190, () => [R(), R(), R(), R()], VS(`
    float vi = fract(t * (.10 + s.z * .07) + s.x), a = s.y * 6.2832; if (s.w < .62) { float r = 1.2 + pow(vi, .62) * (7. + 11. * s.z); c = vec3(cos(a) * r, -1. + vi * vi * 3.2 * s.x + vi * .8, sin(a) * r * .8); e = 1.6 + vi * 6.5; }
    else { float b = ry - 1.6 - s.x * min(ry + 1., 46.) * 1.; float ab = (ry - b); c = vec3(cos(a) * (.2 + ab * .045), max(b, -1.) , sin(a) * (.2 + ab * .045)); c.x += sin(b * .3 + s.z * 6.) * ab * .02; e = 1.1 + ab * .17 + s.z * .8; vi = .25 + .4 * s.z; }
    al = ver * smoothstep(0., .08, vi) * (1. - smoothstep(.55, 1., vi)) * .62; float dd = length(c - vec3(0., max(ry - 1.5, -.5), 0.)); lz = exp(-dd * .23) * q;`), FS(`vec3 c = mix(vec3(.12, .155, .15), vec3(.58, .62, .60), li); c = mix(c, mix(vec3(.62, .36, .20), vec3(1., .87, .68), li), clamp(lz * 1.35, 0., .94)); c += vec3(1., .62, .30) * lz * lz * .25; gl_FragColor = vec4(c, a * al);`), uH).renderOrder = 6;
  const uF = { ...U, ry: { value: 0 }, ver: { value: 0 }, q: { value: 0 } }, cx = (.516 - PU) * LADO, cz = (.6415 - PV) * LADO, cy = suelo(cx, cz);
  volutas(16, i => [i / 16, R(), R(), R()], VS(`float vi = fract(t * .022 + s.x); c = vec3(${cx.toFixed(2)} + vi * 7. + sin(vi * 5. + s.z * 6.) * .5, ${cy.toFixed(2)} + vi * 5.5, ${cz.toFixed(2)}); e = .9 + vi * 5.; al = ver * smoothstep(0., .1, vi) * (1. - smoothstep(.35, 1., vi)) * .34;`), FS('gl_FragColor = vec4(mix(vec3(.09, .13, .118), vec3(.33, .42, .38), li), a * al);'), uF).renderOrder = 3;
  const uN = { ...U, ry: { value: 0 }, ver: { value: 0 }, q: { value: 0 } };
  volutas(movil ? 36 : 84, i => [R(), R(), R(), R()], VS(`float z = s.z < .72 ? -6. - s.z * 74. : 5. + s.x * 5.; c = vec3((s.y * 2. - 1.) * (16. + abs(z) * .62), 40. + s.x * 46. + s.w * 7., z); e = 17. + s.w * 20.; al = ver * (z > 0. ? .12 : .34);`).replace('vec2 k = position.xy * e;', 'g *= .06; vec2 k = position.xy * vec2(e * 1.9, e * .62);'), FS('gl_FragColor = vec4(mix(vec3(.060, .095, .095), vec3(.42, .54, .53), li * li), a * a * al);'), uN).renderOrder = 4;

  /* ---------- La Tierra: luces de ciudades, nubes y amanecer ---------- */
  const RT = 600, at = new T.Texture(tierraImg); at.generateMipmaps = true; at.minFilter = T.LinearMipmapLinearFilter; at.anisotropy = aniso; at.needsUpdate = true;
  const uW = { ...U, at: { value: at }, sol: uC.sol, ver: { value: 0 }, cT: { value: new T.Vector3() }, cen: { value: new T.Vector2(15 * Math.PI / 180, -103 * Math.PI / 180) } };
  const orbe = new T.Mesh(new T.SphereGeometry(RT, 256, 160, 0, TAU, 0, 1.25), new T.ShaderMaterial({ uniforms: uW, transparent: true, depthWrite: false, vertexShader: 'varying vec3 o, w; void main(){ o = normalize(position); vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `
    uniform sampler2D at, nz; uniform vec3 sol; uniform vec2 cen; uniform float ver, t; varying vec3 o, w;
    float cap(vec2 u, float i){ u = clamp(u, .004, .996); return texture2D(at, vec2((u.x + i) / 3., u.y)).r; }
    void main(){ vec3 n = normalize(o), V = normalize(cameraPosition - w); float sf = sin(cen.x), cf = cos(cen.x), sl = sin(cen.y), cl = cos(cen.y);
      vec3 P = n.y * vec3(cf * cl, cf * sl, sf) + n.x * vec3(-sl, cl, 0.) - n.z * vec3(-sf * cl, -sf * sl, cf); vec2 u = vec2((degrees(atan(P.y, P.x)) + 138.) / 70., (degrees(asin(P.z)) + 16.) / 70.);
      float lu = cap(u, 0.), di = cap(u, 1.), nu = cap(u + vec2(t * .00012, 0.), 2.), som = cap(u + vec2(.0035, -.003), 2.); nu = clamp(nu * (.8 + .5 * texture2D(nz, u * 26.).r), 0., 1.);
      float agua = 1. - smoothstep(.16, .30, di), s = dot(n, sol), am = smoothstep(-.20, .20, s), cre = exp(-pow((s + .02) / .10, 2.));
      vec3 tierra = mix(vec3(.10, .155, .13), vec3(.42, .46, .38), di * 1.3), mar = vec3(.022, .062, .078) + vec3(.05, .13, .14) * di * 1.6; vec3 b = mix(tierra, mar, agua) * (1. - som * .35);
      vec3 noc = b * .42 + vec3(.30, .39, .40) * nu * .52; noc += (vec3(1., .72, .38) * pow(lu, 1.25) * 1.5 + vec3(1., .9, .7) * pow(lu, 4.) * .9) * (1. - nu * .72);
      vec3 dia = b * 1.7 + vec3(.95, .93, .88) * nu; vec3 c = mix(noc, dia, am) + vec3(.95, .42, .16) * cre * (.10 + nu * .55);
      float f = 1. - max(dot(n, V), 0.); float sl2 = pow(max(dot(normalize(vec3(w.x - cameraPosition.x, 0., w.z - cameraPosition.z)), normalize(vec3(sol.x, 0., sol.z))), 0.), 14.);
      vec3 atm = mix(vec3(.13, .42, .44), vec3(1., .66, .38), sl2 * .7); c = mix(c, atm, clamp(pow(f, 5.) * .85, 0., 1.)); c += atm * pow(f, 3.) * .18;
      gl_FragColor = vec4(c, ver); }` })); orbe.renderOrder = -6; orbe.frustumCulled = false; esc.add(orbe);
  const aire = new T.Mesh(new T.SphereGeometry(RT * 1.12, 96, 48), new T.ShaderMaterial({ uniforms: uW, transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `
    uniform vec3 sol, cT; uniform float ver; varying vec3 w; void main(){ vec3 d = normalize(w - cameraPosition), L = cT - cameraPosition; float tc = dot(L, d), h = (sqrt(max(dot(L, L) - tc * tc, 0.)) - ${RT.toFixed(1)}); if (h < -1.5) discard; h = max(h, 0.);
      float sl = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sol.x, 0., sol.z))), 0.), 26.), sa = pow(max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(sol.x, 0., sol.z))), 0.), 5.);
      vec3 c = vec3(.62, .96, .90) * exp(-h * 1.5) * .42 + vec3(.12, .52, .56) * exp(-h * .42) * .40 + vec3(.05, .20, .32) * exp(-h * .13) * .26; c *= .34 + sa * .9;
      c += (vec3(1., .80, .52) * exp(-h * .85) * 1.0 + vec3(1., .43, .17) * exp(-h * .30) * .42 + vec3(.40, .13, .12) * exp(-h * .10) * .28) * sl; gl_FragColor = vec4(c * ver, 1.); }` })); aire.renderOrder = -7; aire.frustumCulled = false; esc.add(aire);
  // Línea de Kármán: arco sobre el horizonte
  const kg = new T.BufferGeometry(), kn = 3000, kp = new Float32Array(kn * 3); for (let i = 0; i < kn; i++) { const a = (i / (kn - 1) - .5) * 1.0; kp.set([Math.sin(a), Math.cos(a), i], i * 3); } kg.setAttribute('position', new T.BufferAttribute(kp, 3));
  const uK = { ...U, ver: { value: 0 }, cT: uW.cT, rr: { value: 0 } }, karman = new T.Line(kg, new T.ShaderMaterial({ uniforms: uK, transparent: true, depthWrite: false, vertexShader: 'uniform vec3 cT; uniform float rr; varying float i; varying float x; void main(){ i = position.z; vec4 q = projectionMatrix * viewMatrix * vec4(cT + vec3(position.x * rr, position.y * rr, 0.), 1.); x = q.x / q.w; gl_Position = q; }', fragmentShader: 'uniform float ver, t; varying float i, x; void main(){ if (fract(i * .5 - t * .25) > .55) discard; gl_FragColor = vec4(.56, .82, .67, ver * smoothstep(-.28, .1, x)); }' })); karman.frustumCulled = false; karman.renderOrder = -5; esc.add(karman);

  /* ---------- Cámara: cuadros clave ligados al desplazamiento ---------- */
  //            p     inclin  dist   tx   ty    tz    fov  corrimiento
  const zc = (.565 - PV) * LADO;
  const CL = [[0, -90, 128, 0, 0, zc, 28, .235], [.05, -89, 126, 0, 0, zc, 28, .235], [.215, -13, 74, 0, 9.5, -27, 29, .10], [.38, -7.5, 60, 0, 8.2, -22, 29, .12], [.49, -4, 30, 0, 5.0, 0, 28, .2], [.565, -2, 27.5, 0, 4.7, 0, 28, .2], [.62, 1.5, 29, 0, 4.2, 0, 29, .2], [.70, 4, 31, 0, 3.6, 0, 30, .2], [.78, -9, 33, 0, 4.0, 0, 30, .2], [.88, -11.5, 33, 0, 3.8, 0, 30, .2], [1, -9.5, 40, 0, 4.4, 0, 30, .2]];
  const clave = p => { let i = 0; while (i < CL.length - 2 && p > CL[i + 1][0]) i++; const a = CL[Math.max(0, i - 1)], b = CL[i], c = CL[i + 1], d = CL[Math.min(CL.length - 1, i + 2)], h = c[0] - b[0], t = clamp((p - b[0]) / h), t2 = t * t, t3 = t2 * t; return b.map((v, k) => { if (!k) return p; const m1 = i ? (c[k] - a[k]) / (c[0] - a[0]) * h : 0, m2 = (d === c) ? 0 : (d[k] - v) / (d[0] - b[0]) * h, lim = (m, x) => Math.sign(m) !== Math.sign(x) ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(x)), x = c[k] - v; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * lim(m1, x) + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * lim(m2, x); }); };

  let W = 0, H = 0, bajo = 0, solto = 0; const ptr = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 }, ray = new T.Vector3();
  if (window.matchMedia('(hover: hover)').matches) { window.addEventListener('pointermove', e => { ptr.tx = e.clientX / window.innerWidth * 2 - 1; ptr.ty = e.clientY / window.innerHeight * 2 - 1; ptr.ta = 1; }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { ptr.ta = 0; }); }
  const dir = new T.Euler(0, 0, 0, 'YXZ'), fr = new T.Vector3();
  const api = {
    resize(w, h, low) { W = w; H = h; bajo = low; const d = Math.min(window.devicePixelRatio || 1, low ? 1 : movil ? 1.5 : 1.75); ren.setPixelRatio(d); ren.setSize(w, h, false); uT.dpr.value = d; uP.alto.value = h; cam.aspect = w / h; },
    draw(p, ms) {
      if (!W) return null; const t = ms / 1000 % 3600, port = W / H < .8; U.t.value = t; U.cre.value = smooth(.14, .2, p) * (1 - smooth(.42, .64, p) * .72) * (1 - smooth(.66, .74, p));
      ptr.x += (ptr.tx - ptr.x) * .05; ptr.y += (ptr.ty - ptr.y) * .05; ptr.a += (ptr.ta - ptr.a) * .05;
      const dia = 1 - smooth(.055, .215, p), form = smooth(.36, .53, p), solido = smooth(.455, .565, p), enc = smooth(.572, .612, p), sube = clamp((p - .605) / .175), ry = 130 * Math.pow(sube, 2.35) , esp = smooth(.70, .80, p), sep = smooth(.885, 1, p), corte = 1 - smooth(.872, .892, p), enc2 = smooth(.915, .95, p), cof = smooth(.95, 1, p), gira = smooth(.70, .95, p);
      U.dia.value = dia; uC.esp.value = esp; uE.ver.value = smooth(.13, .26, p) * mix(.85, 1, esp);
      const k = clave(p), [, inc, dis, tx, ty, tz, fov, cor] = k, ap = smooth(.05, .2, p), temblor = enc * (1 - esp) * .02;
      dir.set((inc + ptr.y * -1.1 * ap) * Math.PI / 180, (ptr.x * -2.6 * ap) * Math.PI / 180, 0); cam.rotation.copy(dir); fr.set(0, 0, -1).applyEuler(dir);
      const seg = ry - 3.4 * Math.sin(Math.PI * clamp(sube * 1.25)) * (sube < .8 ? 1 : 0), lejos = port ? mix(1.0, 1.5, smooth(.38, .5, p)) : 1; cam.position.set(tx, ty + (p > .6 ? seg : 0), tz).addScaledVector(fr, -dis * lejos); cam.position.x += Math.sin(t * 43) * temblor; cam.position.y += Math.sin(t * 51) * temblor;
      if (cam.position.y < 1.2) cam.position.y = 1.2; cam.fov = fov * (port ? mix(1.3, 1.12, ap) : 1); cam.setViewOffset(W, H, port ? -cor * W * .28 * (1 - ap) : -cor * W, port ? H * mix(.12, .222, smooth(.3, .48, p)) : 0, W, H); cam.updateMatrixWorld();
      // Relieve que se levanta bajo el cursor (vista de mapa)
      if (dia > .3 && ptr.a > .01) { ray.set(ptr.x, -ptr.y, .5).unproject(cam).sub(cam.position).normalize(); const d = -cam.position.y / ray.y; uT.cur.value.set(cam.position.x + ray.x * d, cam.position.z + ray.z * d, ptr.a * smooth(.3, .9, dia)); } else uT.cur.value.z = 0;
      const tierra = 1 - smooth(48, 100, ry); terreno.visible = tierra > .002; uT.ver.value = tierra; uT.luz.value = enc * (.85 + .15 * Math.sin(t * 37)) * (1 - smooth(6, 40, ry));
      uP.ver.value = smooth(.12, .25, p) * tierra; uP.form.value = form; uP.fin.value = smooth(.52, .585, p); datos.visible = p > .1 && p < .72;
      // Cohete
      const vis = p > .45; K.raiz.visible = vis; B.g.visible = vis && ry < 60; revelar.value = p > .58 ? 1e4 : mix(-2, 15.2, solido); K.raiz.position.set(Math.sin(t * 47) * temblor * .6, ry + Math.sin(t * .8) * .05 * esp, 0); K.raiz.rotation.set(0, 0, 0); K.raiz.rotateZ(-gira * (port ? .24 : .36)); K.raiz.rotateY(-1.18 + gira * .9 + Math.sin(t * .16) * .16 * smooth(.6, .8, p) + ptr.x * .12 * solido);
      K.e1.position.set(-sep * .5, -sep * 3.1, sep * .8); K.e1.rotation.set(sep * .16, 0, sep * .11); K.e2.position.y = sep * .75;
      const ab = cof * .8; K.cofiaA.position.set(ab * .95, ab * .5, 0); K.cofiaB.position.set(-ab * .95, ab * .5, 0); K.cofiaA.rotation.z = -ab * .5; K.cofiaB.rotation.z = ab * .5; K.sat.visible = cof > .01; K.sat.position.y = 8.2 + cof * .5; K.sat.scale.setScalar(mix(.95, 1.25, cof)); K.alas.forEach((a, i) => { a.scale.x = mix(.08, 1, smooth(.5, 1, cof)); });
      B.brazos.forEach((b, i) => { b.rotation.y = -smooth(.55 + i * .008, .6 + i * .006, p) * 1.05; });
      // Fuego, humo y luz
      const pul = .9 + .1 * Math.sin(t * 61) * Math.sin(t * 23), ex = smooth(20, 130, ry), f = enc * corte * pul; for (const c of chorros) { c.visible = f > .01; const u = c.userData.u; u.f.value = f * mix(.62, .5, ex); u.r1.value = mix(.27, .62, ex); u.l.value = mix(1.4, 3.6, enc) * mix(1, 1.45, ex); } manto.visible = f > .01; manto.userData.u.f.value = f * mix(.52, .34, ex); manto.userData.u.r1.value = mix(1.05, 3.1, ex); manto.userData.u.l.value = mix(3, 8, enc) * mix(1, 1.35, ex);
      vacio.visible = enc2 > .01; vacio.userData.u.f.value = enc2 * .75 * pul; K.brasa.emissiveIntensity = f * 3;
      v3.set(0, -.9, 0).applyMatrix4(K.e1.matrixWorld); fuego.position.copy(v3); fuego.intensity = f * mix(150, 40, ex); bMotor.position.copy(v3); bMotor.material.opacity = f * .55; bMotor.scale.setScalar(mix(8, 6, ex) * (.95 + .05 * pul)); v3.set(0, 5.1, 0).applyMatrix4(K.e2.matrixWorld); bMotor2.position.copy(v3); bMotor2.material.opacity = enc2 * .7;
      uH.ry.value = ry; uH.ver.value = smooth(.575, .62, p) * (1 - smooth(55, 110, ry)); uH.q.value = f * 1.3; uF.ver.value = smooth(.14, .27, p) * tierra; uN.ver.value = smooth(12, 40, ry) * (1 - smooth(104, 130, ry));
      const lp = solido * (1 - smooth(8, 40, ry)); foco1.intensity = lp * 13; foco2.intensity = lp * 10; bFocos.forEach((b, i) => { b.material.opacity = lp * .75; }); bTorre.forEach((b, i) => { b.material.opacity = lp * (Math.sin(t * 2.4 + i * 2) > .2 ? .9 : .12); });
      luna.intensity = mix(1.45, 2.1, esp); borde.intensity = mix(1.5, 2.6, esp); borde.color.setHex(esp > .5 ? 0xffd2a0 : 0x9dffd0); esc.environmentIntensity = mix(.62, .8, esp);
      // Tierra
      const hE = mix(14, 34, smooth(.76, 1, p)), ve = esp; orbe.visible = aire.visible = ve > .003; uW.ver.value = ve; orbe.position.set(cam.position.x * .0, cam.position.y - RT - hE, 0); aire.position.copy(orbe.position); uW.cT.value.copy(orbe.position); orbe.rotation.y = 0;
      karman.visible = p > .8; uK.ver.value = smooth(.83, .92, p) * .85; uK.rr.value = RT + hE + mix(7, -.6, smooth(.82, .95, p));
      bSol.position.copy(cam.position).add(v3.copy(uC.sol.value).setY(-.215).normalize().multiplyScalar(500)); bSol.material.opacity = ve * .5; bSol.visible = ve > .01;
      ren.render(esc, cam); return true;
    }, ren
  };
  api.resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, 0); revelar.value = 1e4; K.raiz.visible = B.g.visible = true; try { await ren.compileAsync(esc, cam); } catch (e) { /* se compila al dibujar */ } return api;
}

window.IRP_ESCENA = { crear };
