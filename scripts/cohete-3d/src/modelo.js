// Cohete, torre y plataforma: geometría y pieles dibujadas por código.
import * as T from 'three';
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
let s0 = 90210; const R = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;

/* ---------- Revelado de abajo hacia arriba (compartido por todos los materiales sólidos) ---------- */
export const revelar = { value: -5 };
export function conRevelado(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uRev = revelar;
    s.vertexShader = 'varying float vRy;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wr = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        wr = instanceMatrix * wr;
      #endif
      vRy = (modelMatrix * wr).y;`);
    s.fragmentShader = 'uniform float uRev; varying float vRy;\n' + s.fragmentShader
      .replace('void main() {', 'void main() { if (vRy > uRev) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.35, 1., .62) * 2.2 * pow(1. - clamp((uRev - vRy) / .5, 0., 1.), 3.);');
  };
  return m;
}
const std = o => conRevelado(new T.MeshStandardMaterial(o));

/* ---------- Piel del fuselaje ---------- */
function piel(w, h, f, aniso) {
  const mk = c => { const e = document.createElement('canvas'); e.width = w; e.height = h; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, h); return [e, x]; };
  const [cc, c] = mk('#e8e5dc'), [cb, b] = mk('#808080'), [cr, r] = mk('#8a8a8a'); f(c, b, r, w, h);
  const tx = (e, srgb) => { const t = new T.CanvasTexture(e); t.wrapS = T.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: tx(cc, true), bumpMap: tx(cb), roughnessMap: tx(cr) };
}
function paneles(c, b, r, w, h, cols, filas) {
  for (let i = 0; i < cols; i++) for (let j = 0; j < filas.length - 1; j++) { const k = R(); c.fillStyle = k > .5 ? `rgba(255,255,255,${(k - .5) * .16})` : `rgba(40,44,40,${(.5 - k) * .13})`; const x = i / cols * w, y = filas[j] * h; c.fillRect(x, y, w / cols, (filas[j + 1] - filas[j]) * h); r.fillStyle = `rgba(${k > .5 ? 255 : 0},${k > .5 ? 255 : 0},${k > .5 ? 255 : 0},${Math.abs(k - .5) * .3})`; r.fillRect(x, y, w / cols, (filas[j + 1] - filas[j]) * h); }
  for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, l = (.05 + R() * .3) * h, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(60,58,48,${.05 + R() * .07})`); g.addColorStop(1, 'rgba(60,58,48,0)'); c.fillStyle = g; c.fillRect(x, y, 1 + R() * 5, l); }
  const u = w / 2048;
  const costura = (x0, y0, x1, y1) => { for (const [k, col, a, lw] of [[c, '#2b2f2b', .5, 2.2], [b, '#101010', 1, 4]]) { k.strokeStyle = col; k.globalAlpha = a; k.lineWidth = lw * u; k.beginPath(); k.moveTo(x0, y0); k.lineTo(x1, y1); k.stroke(); k.globalAlpha = 1; } };
  const remache = (x, y) => { b.fillStyle = '#e8e8e8'; b.beginPath(); b.arc(x, y, 3 * u, 0, TAU); b.fill(); c.fillStyle = 'rgba(40,44,40,.32)'; c.beginPath(); c.arc(x, y + 1.2 * u, 2.6 * u, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - .6 * u, y - .6 * u, 1.3 * u, 0, TAU); c.fill(); };
  for (const f of filas) { const y = f * h; costura(0, y, w, y); for (let x = 0; x < w; x += 16 * u) { remache(x + 8 * u, y - 11 * u); remache(x + 8 * u, y + 11 * u); } }
  for (let i = 0; i < cols; i++) { const x = (i + .5) / cols * w; costura(x, 0, x, h); for (let y = 0; y < h; y += 22 * u) remache(x + 9 * u, y); }
}
function simbolo(c, LG, x, y, alto, color) { const k = alto / 581; c.save(); c.translate(x - 77.4 * k, y - 290.5 * k); c.scale(k, k); c.fillStyle = color; c.fill(new Path2D(LG.top)); c.fill(new Path2D(LG.bot)); c.restore(); }
function letrero(c, t, x, y, px, fuente, color, giro = 0, esp = 0, peso = 500) { c.save(); c.translate(x, y); c.rotate(giro); c.font = `${peso} ${px}px ${fuente}`; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = esp + 'px'; c.fillText(t, 0, 0); c.restore(); }

const torno = (perfil, seg) => new T.LatheGeometry(perfil.map(([r, y]) => new T.Vector2(Math.max(r, .0001), y)), seg);
const parejo = (n, y0, y1, fr) => Array.from({ length: n + 1 }, (_, i) => { const y = mix(y0, y1, i / n); return [fr(y), y]; });

/* Barras instanciadas entre dos puntos */
export class Barras {
  constructor() { this.l = []; }
  add(a, b, g = .05, g2 = g) { this.l.push([new T.Vector3(...a), new T.Vector3(...b), g, g2]); return this; }
  malla(mat) {
    const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, this.l.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), d = new T.Vector3();
    this.l.forEach(([a, b, g, g2], i) => { d.subVectors(b, a); const L = d.length(); q.setFromUnitVectors(up, d.normalize()); M.compose(a.clone().add(b).multiplyScalar(.5), q, new T.Vector3(g, L, g2)); m.setMatrixAt(i, M); });
    m.frustumCulled = false; return m;
  }
}

/* ---------- Cohete: 10 unidades de alto ---------- */
export const RA = .68, RB = .57;
export function Cohete(LG, { movil, aniso }) {
  const seg = movil ? 56 : 112, Q = movil ? 1024 : 2048, disp = '"Big Shoulders Display", "Arial Narrow", sans-serif', mono = '"IBM Plex Mono", monospace';
  const raiz = new T.Group(), e1 = new T.Group(), e2 = new T.Group(), cofiaA = new T.Group(), cofiaB = new T.Group(); raiz.add(e1, e2); e2.add(cofiaA, cofiaB);
  const verde = '#1f5a3d', negro = '#151816';
  const metal = std({ color: 0xaeb2ad, metalness: .95, roughness: .3 }), grafito = std({ color: 0x23282a, metalness: .55, roughness: .52 }), oscuro = std({ color: 0x0e1110, metalness: .3, roughness: .8 }), blanco = std({ color: 0xe4e1d8, metalness: .1, roughness: .45 });
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };

  // Primera etapa
  const s1 = piel(Q, Q, (c, b, r, w, h) => {
    paneles(c, b, r, w, h, 12, [.03, .12, .24, .36, .48, .6, .72, .845, .97]);
    c.fillStyle = verde; c.fillRect(0, h * .03, w, h * .034); c.fillStyle = 'rgba(31,90,61,.9)'; c.fillRect(0, h * .072, w, h * .007);
    for (let i = 0; i < 4; i++) if (i % 2) { c.fillStyle = negro; c.fillRect(i * w / 4, h * .845, w / 4, h * .125); r.fillStyle = '#6a6a6a'; r.fillRect(i * w / 4, h * .845, w / 4, h * .125); }
    c.fillStyle = negro; for (let i = 0; i < 4; i++) if (!(i % 2)) c.fillRect(i * w / 4, h * .9, w / 4, h * .012);
    for (const u of [.25, .75]) { simbolo(c, LG, u * w, h * .5, h * .5, verde); letrero(c, 'IRP — 01', u * w, h * .795, w * .021, mono, '#2b302b', 0, w * .003); }
    for (const u of [0, .5, 1]) { letrero(c, 'INTEGRITY', u * w, h * .47, w * .135, disp, negro, -Math.PI / 2, 0, 600); }
    for (const u of [0, .5, 1]) { letrero(c, 'RESEARCH PROGRAM', u * w + w * .078, h * .47, w * .023, mono, verde, -Math.PI / 2, w * .006); letrero(c, 'COLIMA, MX', u * w, h * .8, w * .017, mono, '#2b302b', 0, w * .002); }
    for (const u of [.125, .375, .625, .875]) { c.strokeStyle = 'rgba(30,34,30,.6)'; c.lineWidth = w * .0016; const x = u * w, y = h * .2, k = w * .022; c.strokeRect(x - k, y - k, k * 2, k * 2); b.fillStyle = '#5c5c5c'; b.fillRect(x - k, y - k, k * 2, k * 2); letrero(c, 'LOX', x, y + k * 1.7, w * .011, mono, '#2b302b'); }
    const g = c.createLinearGradient(0, h, 0, h * .72); g.addColorStop(0, 'rgba(24,22,18,.62)'); g.addColorStop(1, 'rgba(24,22,18,0)'); c.fillStyle = g; c.fillRect(0, h * .72, w, h * .28);
  }, aniso);
  add(e1, torno(parejo(24, .55, 5.3, () => RA), seg), std({ ...s1, bumpScale: 1.4, metalness: .12, roughness: .8 }));
  // Faldón de motores con largueros
  add(e1, torno([[RA, .55], [RA + .025, .53], [RA + .05, .2], [RA + .05, .02], [RA - .02, 0]], seg), grafito);
  const lar = new Barras(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, c = Math.cos(a), s = Math.sin(a); lar.add([c * (RA + .055), .03, s * (RA + .055)], [c * (RA + .03), .5, s * (RA + .03)], .03, .03); }
  // Entre-etapas acanalado
  add(e1, torno([[RA, 5.3], [RA + .02, 5.31], [RA + .02, 5.38], [RA - .01, 5.4], [RB + .02, 5.98], [RB + .035, 6.0], [RB + .035, 6.06], [RB, 6.07]], seg), grafito);
  for (let i = 0; i < 56; i++) { const a = i / 56 * TAU, c = Math.cos(a), s = Math.sin(a); lar.add([c * (RA - .002), 5.42, s * (RA - .002)], [c * (RB + .028), 5.96, s * (RB + .028)], .022, .022); }
  e1.add(lar.malla(grafito));
  add(e1, new T.CircleGeometry(RB, 48).rotateX(-Math.PI / 2), oscuro, 0, 5.72, 0);
  // Anillos y pernos
  const per = [], ani = (g, y, r, k = .018) => add(g, new T.TorusGeometry(r, k, 10, seg).rotateX(Math.PI / 2), metal, 0, y, 0);
  ani(e1, .55, RA + .004); ani(e1, 5.3, RA + .008); ani(e1, 2.9, RA + .001, .009);
  for (const [y, r] of [[.6, RA], [5.24, RA], [6.03, RB + .035]]) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; per.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const pm = new T.InstancedMesh(new T.SphereGeometry(.016, 8, 6), metal, per.length), M = new T.Matrix4(); per.forEach((p, i) => pm.setMatrixAt(i, M.makeTranslation(...p))); e1.add(pm);
  // Canaletas de cables y tuberías
  for (const [a, w] of [[.55, .11], [.55 + Math.PI, .08]]) {
    const g = new T.Group(); g.rotation.y = a; e1.add(g); add(g, new T.BoxGeometry(w, 4.5, .07), blanco, 0, 2.95, RA + .025); add(g, new T.CylinderGeometry(w / 2, w / 2, .07, 20, 1).rotateX(Math.PI / 2), blanco, 0, 5.2, RA + .025);
    const ab = new Barras(); for (let i = 0; i < 12; i++) ab.add([-w * .72, .9 + i * .37, RA + .05], [w * .72, .9 + i * .37, RA + .05], .035, .05); g.add(ab.malla(metal));
    add(g, new T.CylinderGeometry(.016, .016, 4.3, 8), metal, w * .95, 2.95, RA + .016); add(g, new T.CylinderGeometry(.011, .011, 4.3, 8), metal, w * 1.25, 2.95, RA + .01);
  }
  // Aletas
  const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(.72, -.28); f.lineTo(.78, .22); f.lineTo(.3, 1.28); f.lineTo(0, 1.62); f.closePath();
  const fg = new T.ExtrudeGeometry(f, { depth: .045, bevelEnabled: true, bevelThickness: .022, bevelSize: .022, bevelSegments: 3 }); fg.translate(0, 0, -.0225);
  const tip = new T.Shape(); tip.moveTo(.5, -.195); tip.lineTo(.72, -.28); tip.lineTo(.78, .22); tip.lineTo(.56, .69); tip.closePath(); const tg = new T.ExtrudeGeometry(tip, { depth: .05, bevelEnabled: true, bevelThickness: .024, bevelSize: .024, bevelSegments: 2 }); tg.translate(0, 0, -.025);
  const mv = std({ color: 0x1f5a3d, metalness: .15, roughness: .42 });
  for (let i = 0; i < 4; i++) {
    const g = new T.Group(); g.rotation.y = i / 4 * TAU + TAU / 8; e1.add(g); add(g, fg, blanco, RA - .01, .16, 0); add(g, tg, mv, RA - .01, .16, 0);
    const nb = new Barras(); for (const [y, l] of [[.18, .7], [.55, .52], [.92, .32]]) for (const z of [-.05, .05]) nb.add([RA, y, z], [RA + l, y - l * .2, z], .012, .012); g.add(nb.malla(metal));
    add(g, new T.CylinderGeometry(.045, .045, 1.5, 14), metal, RA + .01, .95, 0);
  }
  // Motores: cinco toberas con canales de enfriamiento
  const bell = (r0, r1, l) => Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [r0 + (r1 - r0) * Math.pow(t, .62), -l * t]; });
  const canales = piel(1024, 256, (c, b, r, w, h) => { c.fillStyle = '#b9a184'; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6f757c'); g.addColorStop(.35, '#a98a6a'); g.addColorStop(.7, '#7f6f86'); g.addColorStop(1, '#4a4d58'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = i / 90 * w; b.fillStyle = '#2a2a2a'; b.fillRect(x, 0, 4, h); b.fillStyle = '#dcdcdc'; b.fillRect(x + 5, 0, 4, h); } r.fillStyle = '#6a6a6a'; r.fillRect(0, 0, w, h); }, aniso);
  const mt = std({ ...canales, bumpScale: 1.2, metalness: 1, roughness: .7, side: T.DoubleSide }), brasa = std({ color: 0x120c08, roughness: .9, side: T.BackSide, emissive: 0xff8a3a, emissiveIntensity: 0 });
  const motor = (g, x, z, k, y = .04) => { const m = new T.Group(); m.position.set(x, y, z); g.add(m); const p = bell(.055 * k, .19 * k, .5 * k); add(m, torno(p, 48), mt); add(m, torno(p.map(([r, y]) => [r * .96, y]), 32), brasa); add(m, new T.TorusGeometry(.19 * k, .011 * k, 8, 48).rotateX(Math.PI / 2), metal, 0, -.5 * k, 0); add(m, new T.TorusGeometry(.105 * k, .015 * k, 8, 36).rotateX(Math.PI / 2), metal, 0, -.13 * k, 0); add(m, new T.CylinderGeometry(.06 * k, .06 * k, .16 * k, 20), metal, 0, .07 * k, 0); add(m, new T.SphereGeometry(.05 * k, 14, 10), grafito, .1 * k, .02 * k, 0); return m; };
  add(e1, new T.CircleGeometry(RA + .02, 48).rotateX(Math.PI / 2), oscuro, 0, .03, 0);
  const toberas = [[0, 0]]; for (let i = 0; i < 4; i++) toberas.push([Math.cos(i / 4 * TAU) * .4, Math.sin(i / 4 * TAU) * .4]); toberas.forEach(([x, z]) => motor(e1, x, z, 1));

  // Segunda etapa
  const s2 = piel(Q, Q / 2, (c, b, r, w, h) => {
    paneles(c, b, r, w, h, 10, [.04, .3, .62, .95]); c.fillStyle = verde; c.fillRect(0, h * .84, w, h * .075); c.fillStyle = negro; c.fillRect(0, h * .05, w, h * .05);
    for (const u of [.25, .75]) letrero(c, 'AD ASTRA', u * w, h * .45, w * .074, disp, negro, 0, w * .006); for (const u of [0, .5, 1]) { letrero(c, '19.2433° N', u * w, h * .4, w * .02, mono, '#2b302b', 0, w * .002); letrero(c, '103.7250° O', u * w, h * .5, w * .02, mono, '#2b302b', 0, w * .002); }
  }, aniso);
  add(e2, torno(parejo(10, 6.07, 7.5, () => RB), seg), std({ ...s2, bumpScale: 1.2, metalness: .12, roughness: .8 })); ani(e2, 6.08, RB + .004); ani(e2, 7.5, RB + .008);
  motor(e2, 0, 0, 1.55, 6.06); add(e2, new T.CircleGeometry(RB, 48).rotateX(Math.PI / 2), oscuro, 0, 6.075, 0);
  const rcs = new T.CylinderGeometry(.026, .038, .07, 12); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .3; add(e2, new T.BoxGeometry(.12, .2, .07), grafito, Math.sin(a) * (RB + .02), 7.28, Math.cos(a) * (RB + .02)).rotation.y = a; const t = add(e2, rcs, metal, Math.sin(a) * (RB + .08), 7.3, Math.cos(a) * (RB + .08)); t.rotation.set(Math.PI / 2, 0, -a); }

  // Cofia en dos mitades (se abre al final) y satélite
  const rf = y => y < 7.62 ? mix(RB, .635, (y - 7.5) / .12) : y < 8.55 ? .635 : .635 * Math.pow(Math.max(0, 1 - Math.pow((y - 8.55) / 1.45, 1.9)), .72);
  const s3 = piel(Q, Q / 2, (c, b, r, w, h) => { paneles(c, b, r, w, h, 8, [.18, .42, .7, .97]); for (const u of [.25, .75]) simbolo(c, LG, u * w, h * .76, h * .3, verde); const g = c.createLinearGradient(0, 0, 0, h * .2); g.addColorStop(0, '#1f5a3d'); g.addColorStop(.62, '#1f5a3d'); g.addColorStop(.63, 'rgba(31,90,61,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h * .2); for (const u of [0, .5, 1]) { c.fillStyle = 'rgba(20,24,22,.75)'; c.fillRect(u * w - w * .0022, 0, w * .0044, h); } }, aniso);
  const pf = parejo(56, 7.5, 9.985, rf), mc = std({ ...s3, bumpScale: 1, metalness: .1, roughness: .72 }), mi = std({ color: 0x9a9384, roughness: .75, side: T.BackSide });
  [[cofiaA, 0], [cofiaB, Math.PI]].forEach(([g, a]) => { const L = pf.map(([r, y]) => new T.Vector2(Math.max(r, .0001), y)), geo = new T.LatheGeometry(L, seg / 2, a, Math.PI), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + a / TAU); g.add(new T.Mesh(geo, mc), new T.Mesh(geo, mi)); });
  add(cofiaA, new T.SphereGeometry(.035, 16, 12), metal, 0, 9.985, 0);
  const sat = new T.Group(); sat.position.y = 8.2; e2.add(sat); const oro = std({ color: 0xe8b658, metalness: .75, roughness: .36, emissive: 0x3a2208, emissiveIntensity: .9 }), celda = std({ color: 0x2f5f9a, metalness: .45, roughness: .3, emissive: 0x16365e, emissiveIntensity: .8 });
  add(sat, new T.BoxGeometry(.42, .6, .42), oro); add(sat, new T.CylinderGeometry(.18, .3, .3, 24), grafito, 0, -.46, 0); add(sat, new T.SphereGeometry(.2, 24, 12, 0, TAU, 0, 1.1), blanco, 0, .42, 0).rotation.x = Math.PI;
  const alas = [-1, 1].map(d => { const g = new T.Group(); g.position.x = d * .22; sat.add(g); for (let i = 0; i < 3; i++) { add(g, new T.BoxGeometry(.3, .5, .012), celda, d * (.2 + i * .32), 0, 0); add(g, new T.BoxGeometry(.02, .54, .02), metal, d * (.04 + i * .32), 0, 0); } return g; });
  return { raiz, e1, e2, cofiaA, cofiaB, sat, alas, brasa, toberas };
}

/* ---------- Torre y plataforma ---------- */
export function Base({ movil, aniso }, LG) {
  const g = new T.Group(), acero = std({ color: 0x4d5a55, metalness: .7, roughness: .5 }), amar = std({ color: 0x9fb8a8, metalness: .4, roughness: .5 }), conc = std({ color: 0x6d726c, roughness: .92, metalness: .02 });
  const B = new Barras(), x0 = 2.05, x1 = 3.35, z0 = -.65, z1 = .65, H = 12, n = 15, V = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (const [x, z] of V) B.add([x, -.2, z], [x, H, z], .1);
  for (let i = 0; i <= n; i++) { const y = i / n * H; for (let k = 0; k < 4; k++) { const a = V[k], b = V[(k + 1) % 4]; B.add([a[0], y, a[1]], [b[0], y, b[1]], .055); if (i < n) { const y2 = (i + 1) / n * H; (i + k) % 2 ? B.add([a[0], y, a[1]], [b[0], y2, b[1]], .034) : B.add([b[0], y, b[1]], [a[0], y2, a[1]], .034); } } }
  for (let i = 0; i < 30; i++) { const y = .3 + i * .38; B.add([x1 + .1, y, -.16], [x1 + .1, y, .16], .02); } B.add([x1 + .1, 0, -.17], [x1 + .1, H, -.17], .026).add([x1 + .1, 0, .17], [x1 + .1, H, .17], .026);
  B.add([2.7, H, 0], [2.7, H + 2.6, 0], .05).add([2.7, H, 0], [1.2, H + .5, 0], .07).add([1.2, H + .5, 0], [1.2, H - .2, 0], .02); g.add(B.malla(acero));
  for (const y of [3.2, 6.4, 9.6]) { const p = new T.Mesh(new T.BoxGeometry(1.7, .06, 1.7), acero); p.position.set(2.7, y, 0); g.add(p); const r = new Barras(); for (const [a, b] of [[[1.85, -.85], [3.55, -.85]], [[1.85, .85], [3.55, .85]], [[3.55, -.85], [3.55, .85]]]) for (const h of [.18, .36]) r.add([a[0], y + h, a[1]], [b[0], y + h, b[1]], .018); g.add(r.malla(amar)); }
  const brazos = [[3.9, .72], [6.65, .6], [8.6, .66]].map(([y, r]) => { const p = new T.Group(); p.position.set(x0, y, z0); g.add(p); const b = new Barras(), L = x0 - r; for (const [yy, z] of [[0, .4], [0, .75], [.26, .4], [.26, .75]]) b.add([0, yy, z], [-L, yy, z], .035); for (let i = 0; i <= 6; i++) { const x = -i / 6 * L; b.add([x, 0, .4], [x, .26, .75], .02).add([x, 0, .75], [x, .26, .4], .02).add([x, 0, .4], [x, 0, .75], .02); } p.add(b.malla(amar)); const t = new T.Mesh(new T.CylinderGeometry(.045, .045, L, 10).rotateZ(Math.PI / 2), acero); t.position.set(-L / 2, -.06, .58); p.add(t); const q = new T.Mesh(new T.BoxGeometry(.1, .4, .46), acero); q.position.set(-L, .1, .58); p.add(q); return p; });
  // Plataforma
  const S = movil ? 512 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), m = S / 2; c.fillStyle = '#7b807a'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R() > .5 ? '255,255,255' : '10,14,12'},${R() * .05})`; c.beginPath(); c.arc(R() * S, R() * S, R() * S * .03, 0, TAU); c.fill(); }
  c.strokeStyle = 'rgba(20,26,22,.5)'; c.lineWidth = S * .0025; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(i / 10 * S, 0); c.lineTo(i / 10 * S, S); c.moveTo(0, i / 10 * S); c.lineTo(S, i / 10 * S); c.stroke(); }
  c.strokeStyle = '#cfe6d8'; c.lineWidth = S * .008; for (const r of [.3, .455]) { c.beginPath(); c.arc(m, m, r * S, 0, TAU); c.stroke(); } for (let i = 0; i < 48; i++) { if (i % 2) continue; c.beginPath(); c.arc(m, m, S * .435, i / 48 * TAU, (i + 1) / 48 * TAU); c.lineWidth = S * .022; c.strokeStyle = '#1f5a3d'; c.stroke(); }
  const gr = c.createRadialGradient(m, m, 0, m, m, S * .3); gr.addColorStop(0, 'rgba(8,8,7,.96)'); gr.addColorStop(.5, 'rgba(12,12,10,.75)'); gr.addColorStop(1, 'rgba(12,12,10,0)'); c.fillStyle = gr; c.fillRect(0, 0, S, S);
  const tp = new T.CanvasTexture(cv); tp.colorSpace = T.SRGBColorSpace; tp.anisotropy = aniso;
  const losa = new T.Mesh(new T.CylinderGeometry(4.4, 4.9, .55, 8, 1), [conc, std({ map: tp, roughness: .85 }), conc]); losa.position.y = -1.02; losa.rotation.y = TAU / 16; g.add(losa);
  const an = new T.Mesh(torno([[.78, -.75], [1.12, -.75], [1.0, -.36], [.82, -.36], [.78, -.75]], 40), acero); g.add(an);
  const so = new Barras(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, cc = Math.cos(a), s = Math.sin(a); so.add([cc * 1.1, -.75, s * 1.1], [cc * .74, .1, s * .74], .11).add([cc * 1.35, -.75, s * 1.35], [cc * 1.0, -.3, s * 1.0], .07); }
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, a2 = (i + 1.5) / 8 * TAU, r = 4.25; for (const h of [.2, .4]) so.add([Math.cos(a) * r, -.75 + h, Math.sin(a) * r], [Math.cos(a2) * r, -.75 + h, Math.sin(a2) * r], .02); so.add([Math.cos(a) * r, -.75, Math.sin(a) * r], [Math.cos(a) * r, -.32, Math.sin(a) * r], .03); }
  const focos = [[-5.4, 2.4], [5.8, 2.6], [-5.6, -3.4], [6.2, -3.2]]; for (const [x, z] of focos) { so.add([x, -1.3, z], [x, 3.1, z], .08).add([x - .4, 3.1, z], [x + .4, 3.1, z], .22, .1); for (let i = 0; i < 5; i++) so.add([x - .12, -1 + i * .8, z], [x + .12, -.6 + i * .8, z], .02); }
  g.add(so.malla(acero));
  return { g, brazos, focos: focos.map(([x, z]) => new T.Vector3(x, 3.1, z)), luzTorre: [new T.Vector3(2.7, H + 2.6, 0), new T.Vector3(3.35, 6.4, .65)] };
}
