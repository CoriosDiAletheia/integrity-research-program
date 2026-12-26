/* =========================================================================
   Integrity Research Program — Capa aeroespacial
   1) Fondo permanente: el mapa real de los volcanes de Colima (se recorre de
      norte a sur al bajar) y el símbolo dibujado con epiciclos de Fourier
   2) Mapa 3D del encabezado de Inicio y película del cohete del encabezado de Proyectos
      (los dos usan la misma escena: assets/js/cohete.js)
   3) Profundidad: tonos por sección, fotos que siguen al cursor con sombra, inclinación y parallax
   Se pausa fuera de pantalla y respeta "reducir movimiento".
   ========================================================================= */
(function () {
  'use strict';
  const RAIZ = document.currentScript ? new URL('../../', document.currentScript.src).href : '';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => window.innerWidth < 768;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const rgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(',')})`;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  function fit(canvas, w, h, cap) {
    const d = Math.min(window.devicePixelRatio || 1, cap);
    const W = Math.round(w * d), H = Math.round(h * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return ctx;
  }

  /* ---------- 1) Fondo ---------- */
  // Curvas de nivel reales (INEGI/SRTM) en assets/img/mapa-colima.svg. RUTAS: tramos por donde corren las luces.
  const RUTAS = ['2048,467 1983,474 1937,461 1913,519 1899,608 1907,642 1922,666 1936,770 1931,828 1898,976 1839,968 1833,984 1853,988 1875,1006 1867,1041 1834,1069 1852,1081 1851,1095 1823,1115 1804,1115 1795,1131 1747,1160 1694,1155 1751,1181 1801,1165 1807,1197 1823,1211 1782,1285 1735,1275 1746,1299 1739,1313 1767,1353 1745,1391 1715,1418 1699,1397 1679,1391 1641,1443 1599,1449 1601,1474 1531,1471 1562,1505 1560,1537 1541,1536 1525,1515 1481,1525 1463,1518 1473,1553 1463,1587 1476,1605 1447,1613 1447,1631 1404,1661 1407,1711 1387,1723 1367,1753 1367,1794 1281,1808 1263,1838 1231,1847 1197,1877 1171,1878 1160,1901 1143,1916 1109,1929 1115,1969 1105,1989 1083,1978 1004,1965 982,1977 946,1945 868,1916 824,1911 738,1931 716,1916 672,1912 646,1864 610,1849 596,1819 626,1795 646,1814 674,1810 704,1830 726,1825 765,1767 792,1747 788,1731 768,1725 762,1691 748,1683 767,1653 740,1649 718,1655 719,1637 683,1589 666,1535 584,1534 600,1499 612,1497 628,1475 628,1462 572,1468 552,1491 506,1498 482,1525 490,1481 479,1459 513,1437 516,1407 486,1422 464,1422 446,1435 434,1431 436,1423 459,1415 473,1367 448,1371 434,1360 409,1369 413,1349 388,1337 386,1327 416,1297 357,1291 390,1261 429,1243 404,1229 355,1233 396,1203 406,1185 396,1168 372,1180 344,1173 379,1131 362,1109 314,1108 347,1083 308,1078 302,1071 366,1057 368,1047 336,1042 329,1031 364,1000 400,988 392,978 395,968 444,930 408,925 344,957 234,990 233,966 266,934 235,930 243,908 260,894 220,897 209,882 183,870 202,862 208,838 228,814 276,800 237,780 223,752 289,740 221,700 229,684 260,686 255,668 271,658 250,636 240,582 248,538 265,522 258,503 216,483 192,446 222,436 255,400 287,396 283,378 320,338 288,316 284,292 330,299 366,292 362,278 379,270 361,248 380,236 323,208 359,196 364,172 324,114 316,74 337,0',
    '980,508 996,516 1000,549 1039,575 1055,576 1063,555 1101,593 1131,598 1157,619 1187,609 1205,636 1205,661 1241,642 1267,674 1303,672 1323,662 1361,704 1369,726 1368,750 1401,772 1388,802 1406,822 1409,862 1425,896 1478,924 1503,924 1522,950 1463,972 1385,948 1366,950 1384,976 1373,986 1353,988 1353,1006 1383,1018 1392,1047 1383,1071 1397,1097 1385,1123 1363,1137 1355,1155 1375,1169 1375,1219 1348,1237 1325,1268 1303,1279 1295,1304 1265,1317 1209,1362 1179,1395 1147,1452 1117,1475 1059,1503 1012,1464 966,1446 930,1403 924,1383 894,1365 873,1339 841,1241 852,1163 823,1137 825,1113 808,1088 785,1081 773,1045 727,996 754,996 791,980 783,956 796,936 788,910 799,890 786,850 767,834 731,820 741,780 756,756 814,765 809,744 817,730 836,712 874,697 879,662 842,649 844,635 860,630 912,645 941,632 943,614 955,602 972,598 985,554 967,526 980,508',
    '277,2048 262,2025 264,2003 230,1997 226,1973 196,1977 190,1927 180,1922 162,1931 168,1913 144,1902 112,1869 136,1860 142,1843 190,1840 219,1827 214,1813 234,1788 304,1727 276,1724 212,1766 162,1787 114,1794 88,1761 108,1723 102,1695 70,1706 53,1699 39,1675 40,1659 29,1649 36,1631 26,1615 38,1587 68,1567 90,1573 100,1585 120,1577 129,1565 108,1545 124,1533 126,1513 202,1483 184,1477 172,1448 108,1471 82,1457 42,1496 6,1494 0,1480',
    '1082,786 1125,787 1133,794 1145,824 1130,890 1155,903 1163,923 1191,946 1185,978 1196,996 1192,1020 1200,1039 1193,1061 1149,1093 1153,1121 1113,1132 1089,1121 1076,1105 1020,1088 1020,1063 978,1048 949,998 976,970 957,932 968,902 962,882 979,852 995,840 1002,816 1031,792 1045,790 1063,803 1082,786'].map(r => { const p = r.split(' ').map(q => q.split(',').map(Number)), l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, l, total: l[l.length - 1] }; });
  const CIMAS = [[1109, 1005, 'Nevado de Colima'], [1063, 1313, 'Volcán de Colima']];

  // El símbolo se descompone en círculos (serie de Fourier compleja). Al bajar
  // por la página se suman más términos: la forma se vuelve nítida con los datos.
  function Epicycles(host, opts) {
    const c = document.createElement('canvas'); c.className = opts.className; c.setAttribute('aria-hidden', 'true'); host.prepend(c);
    const LG = window.IRP_LOGO.LOGO, NMAX = 64, M = 512, STEP = 640, dark = opts.dark;
    const pieces = [LG.top, LG.bot].map(d => {
      const P = (d.match(/-?[\d.]+ -?[\d.]+/g) || []).map(s => s.split(' ').map(Number)), cum = [0];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const pts = []; let j = 0;
      for (let m = 0; m < M; m++) { const g = m / M * cum[P.length]; while (cum[j + 1] < g) j++; const u = (g - cum[j]) / ((cum[j + 1] - cum[j]) || 1), a = P[j], b = P[(j + 1) % P.length]; pts.push([(mix(a[0], b[0], u) - 77.4) / 290, (mix(a[1], b[1], u) - 290.4) / 290]); }
      const T = [];
      for (let q = -100; q <= 100; q++) { let x = 0, y = 0; for (let m = 0; m < M; m++) { const w = -TAU * q * m / M, k = Math.cos(w), s = Math.sin(w); x += pts[m][0] * k - pts[m][1] * s; y += pts[m][0] * s + pts[m][1] * k; } T.push({ q, x: x / M, y: y / M, r: Math.hypot(x, y) / M }); }
      return { c0: T.find(t => t.q === 0), terms: T.filter(t => t.q).sort((a, b) => b.r - a.r).slice(0, NMAX), curve: new Float32Array((STEP + 1) * 2), n: -1 };
    });
    const R = rng(opts.seed), stars = Array.from({ length: 110 }, () => ({ x: R(), y: R(), s: R(), p: R() * TAU, cross: R() > .86 }));
    const night = () => dark || document.body.classList.contains('tone-night') ? 1 : 0;
    let W = 0, H = 0, ctx, on = true, last = 0, raf = 0, tone = night(), N = 16, pos = null, lite = 0, slow = 0;
    const weight = (k, n) => clamp(n - k);
    // Lugar del símbolo: se calcula UNA vez para toda la página (al cargar o cambiar el tamaño),
    // con un carril por tramo que evita textos, controles y fotos. Nunca cruza la pantalla:
    // si el siguiente tramo pide otro lado, se desvanece y reaparece ahí.
    const TXT = 'main :is(h1,h2,h3,h4,p,li,dt,dd,td,th,label,input,select,textarea,summary,blockquote,.btn,.fact,.chip,.panel,img,video,.escala)', CAJA = '.btn,.fact,.chip,.panel,.escala', CW = 32, REJ = document.createRange();
    let ruta = null, claro = 0, mapa = null, tinta = [], texto = null;
    if (!dark) { const im = new Image(); im.onload = () => { mapa = im; entinta(); wake(); }; im.src = RAIZ + 'assets/img/mapa-colima.svg'; }
    const ladoMapa = () => Math.max(W * 1.1, 1500);
    // El mapa se dibuja una vez en tinta (papel) y otra en menta (noche); después solo se desplaza
    function entinta() {
      if (!mapa || !W) return; const L = ladoMapa(), d = Math.min(window.devicePixelRatio || 1, small() ? 1.25 : 1.6);
      tinta = ['#1f4b35', '#8fd0aa'].map((color, i) => { if (dark || document.body.classList.contains('tone-night') !== Boolean(i)) return null; const k = document.createElement('canvas'); k.width = k.height = Math.round(L * d); const x = k.getContext('2d'); x.drawImage(mapa, 0, 0, k.width, k.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, k.width, k.height); return k; });
    }
    const en = (r, u) => { const g = u * r.total; let i = 1; while (i < r.l.length - 1 && r.l[i] < g) i++; const f = (g - r.l[i - 1]) / ((r.l[i] - r.l[i - 1]) || 1), a = r.p[i - 1], b = r.p[i]; return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };
    function pintaMapa(t, q, sy, tone, I, G) {
      const k = tinta[tone > .5 ? 1 : 0]; if (!k) return; const L = ladoMapa(), e = L / 2048, port = W < 768, ox = W * (port ? .55 : .66) - 1085 * e, oy = reduce ? (H - L) / 2 : -q * (L - H);
      ctx.save(); ctx.globalAlpha = mix(.34, .3, tone); ctx.drawImage(k, ox, oy, L, L); ctx.globalAlpha = 1;
      // luces que recorren las curvas, como mediciones en marcha
      ctx.lineCap = 'round'; const n = lite || port ? 2 : RUTAS.length;
      for (let i = 0; i < n; i++) { const r = RUTAS[i], u = (t * 34 / r.total + i * .37) % 1; ctx.beginPath(); for (let j = 0; j <= 16; j++) { const v = u - j * 9 / r.total; if (v < 0) break; const [x, y] = en(r, v); j ? ctx.lineTo(ox + x * e, oy + y * e) : ctx.moveTo(ox + x * e, oy + y * e); } ctx.strokeStyle = G(mix(.4, .55, tone)); ctx.lineWidth = 1.6; ctx.stroke(); const [x, y] = en(r, u); ctx.beginPath(); ctx.arc(ox + x * e, oy + y * e, 2.6, 0, TAU); ctx.fillStyle = G(mix(.75, .95, tone)); ctx.fill(); }
      ctx.font = '500 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'left';
      for (const [x, y, nombre] of CIMAS) { const X = ox + x * e, Y = oy + y * e; ctx.strokeStyle = G(.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X, Y - 6); ctx.lineTo(X + 5.5, Y + 4); ctx.lineTo(X - 5.5, Y + 4); ctx.closePath(); ctx.stroke(); if (!port) { ctx.fillStyle = G(.75); ctx.fillText(nombre, X + 13, Y + 4); } }
      // se disuelve detrás de textos, controles y fotos
      ctx.restore(); borraTexto(sy, .86);
    }
    function borraTexto(sy, f) { if (!texto) return; ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = f; ctx.imageSmoothingEnabled = true; ctx.drawImage(texto, 0, sy / CW, W / CW, H / CW, 0, 0, W, H); ctx.restore(); }
    function planea() {
      if (!W || dark) return; const alto = document.documentElement.scrollHeight, sy = window.scrollY, nx = Math.ceil(W / CW), ny = Math.ceil(alto / CW) + 1, g = new Uint8Array(nx * ny);
      const fijos = [...document.querySelectorAll('main *')].filter(e => getComputedStyle(e).position === 'sticky' && e !== lado);
      for (const e of document.querySelectorAll(TXT)) {
        let c = e.getBoundingClientRect(); if (!c.width || !c.height) continue;
        if (e.firstChild && !e.matches(CAJA)) { REJ.selectNodeContents(e); c = REJ.getBoundingClientRect(); }
        const f = fijos.find(x => x.contains(e)); // lo que acompaña al desplazamiento ocupa toda su columna
        if (f) { const q = f.parentElement.getBoundingClientRect(); c = { left: c.left, right: c.right, top: q.top, bottom: q.bottom }; }
        for (let j = Math.max(0, Math.floor((c.top + sy - 8) / CW)); j < Math.min(ny, Math.ceil((c.bottom + sy + 8) / CW)); j++) for (let i = Math.max(0, Math.floor((c.left - 10) / CW)); i < Math.min(nx, Math.ceil((c.right + 10) / CW)); i++) g[j * nx + i] = 1;
      }
      texto = document.createElement('canvas'); texto.width = nx; texto.height = ny; { const x = texto.getContext('2d'), m = x.createImageData(nx, ny); for (let i = 0; i < g.length; i++) m.data[i * 4 + 3] = g[i] * 255; x.putImageData(m, 0, 0); }
      const I = new Float32Array((nx + 1) * (ny + 1)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) I[(j + 1) * (nx + 1) + i + 1] = g[j * nx + i] + I[j * (nx + 1) + i + 1] + I[(j + 1) * (nx + 1) + i] - I[j * (nx + 1) + i];
      const S = radio(), ds = H * .2, m = Math.max(1, Math.ceil((alto - H) / ds) + 1), port = W < 768, L = port ? [.3, .5, .7] : Array.from({ length: 15 }, (_, i) => .11 + i * .0557), nL = L.length;
      const caja = (x, y) => { const lim = (v, b) => Math.max(0, Math.min(b, v)), x0 = lim(Math.floor((x - S * .4) / CW), nx), x1 = lim(Math.ceil((x + S * .4) / CW), nx), y0 = lim(Math.floor((y - S * .95) / CW), ny), y1 = lim(Math.ceil((y + S * .95) / CW), ny), f = nx + 1; return (I[y1 * f + x1] - I[y0 * f + x1] - I[y1 * f + x0] + I[y0 * f + x0]) / Math.max(1, (x1 - x0) * (y1 - y0)); };
      const oc = [], cos = [], de = []; // camino más limpio con muy pocos cambios de lado
      for (let k = 0; k < m; k++) { oc.push(L.map(l => caja(l * W, k * ds + H * .52))); cos.push([]); de.push([]); for (let i = 0; i < nL; i++) { let v = 0, d = i; if (k) { v = 1e9; for (let q = 0; q < nL; q++) { const c = cos[k - 1][q] + (q === i ? 0 : 1.1); if (c < v) { v = c; d = q; } } } cos[k].push(v + oc[k][i] + Math.abs(L[i] - .78) * .06); de[k].push(d); } }
      let i = cos[m - 1].indexOf(Math.min(...cos[m - 1])); const x = [], o = []; for (let k = m - 1; k >= 0; k--) { x[k] = L[i]; o[k] = oc[k][i]; i = de[k][i]; } ruta = { ds, x, o };
    }
    const radio = () => W < 768 ? Math.min(H * .3, W * .66) : H * .35;
    // En páginas con índice lateral, el símbolo vive debajo del índice, donde nunca hay texto
    const lado = !dark && document.querySelector('.con-fila > :is(.svc-index, .ruta-lado)'); let hueco = 0;
    let tp = 0; const replanea = () => { clearTimeout(tp); tp = setTimeout(planea, 260); };
    function solve(p, n) { // curva parcial con n términos (el siguiente entra suave)
      if (Math.abs(p.n - n) < .12) return; p.n = n; const m = Math.min(NMAX, Math.ceil(n));
      for (let i = 0; i <= STEP; i++) { let x = p.c0.x, y = p.c0.y; const t = i / STEP * TAU; for (let k = 0; k < m; k++) { const e = p.terms[k], w = weight(k, n), a = Math.cos(e.q * t), b = Math.sin(e.q * t); x += w * (e.x * a - e.y * b); y += w * (e.x * b + e.y * a); } p.curve[i * 2] = x; p.curve[i * 2 + 1] = y; }
    }
    const size = () => { const b = c.getBoundingClientRect(); W = b.width; H = b.height; if (W) ctx = fit(c, W, H, lite ? 1 : 1.5); };
    function draw(now) {
      if (!ctx || !W) return;
      const t = reduce ? 5 : now / 1000, sy = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight, q = clamp(sy / Math.max(1, max)), want = night();
      tone += reduce ? want - tone : (want - tone) * .07;
      const hero = document.querySelector('.hero'), A = !dark && document.querySelector('[data-logo-stage]') ? smooth(H * .3, H * .75, sy) : dark || !hero ? 1 : smooth(hero.offsetHeight - window.innerHeight * .9, hero.offsetHeight - window.innerHeight * .25, sy);
      c.style.opacity = A; ctx.clearRect(0, 0, W, H); if (A === 0) return;
      const tri = (a, b) => a.map((v, i) => Math.round(mix(v, b[i], tone))).join(','), ink = tri([16, 18, 16], [233, 231, 224]), gr = tri([31, 75, 53], [143, 208, 170]);
      const I = a => 'rgba(' + ink + ',' + a.toFixed(3) + ')', G = a => 'rgba(' + gr + ',' + a.toFixed(3) + ')';
      for (const s of stars) {
        const y = ((s.y * H * 1.2 - (dark ? 0 : sy * (.03 + s.s * .09)) + t * (1 + s.s * 2)) % (H * 1.2) + H * 1.2) % (H * 1.2) - H * .1, x = s.x * W;
        ctx.fillStyle = ctx.strokeStyle = I(mix(.22, .62, tone) * (.35 + .65 * (.5 + .5 * Math.sin(t * .8 + s.p))));
        if (s.cross) { ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 3.5, y); ctx.lineTo(x + 3.5, y); ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y + 3.5); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(x, y, .6 + s.s * 1.1, 0, TAU); ctx.fill(); }
      }
      if (dark) return;
      if (!ruta) planea(); if (!ruta) return;
      pintaMapa(t, q, sy, tone, I, G);
      if (lado && W >= 1024) { const b = lado.getBoundingClientRect(); ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = .82; ctx.filter = 'blur(10px)'; ctx.fillRect(b.left - 6, b.top - 6, b.width * .82, b.height + 12); ctx.restore(); }
      let fijo = null; if (lado && W >= 1024) { const b = lado.getBoundingClientRect(), h = H - Math.max(b.bottom, 80), fin = lado.parentElement.getBoundingClientRect().bottom; if (h > 210 && fin > H * .8) fijo = [b.left + b.width * .42, b.bottom + h / 2, Math.min(h * .43, 185)]; hueco += ((fijo ? 1 : 0) - hueco) * (reduce ? 1 : .08); if (!fijo) return; }
      const port = W < 768, S = fijo ? fijo[2] : radio(), k0 = clamp(sy / ruta.ds, 0, ruta.x.length - 1), i0 = Math.round(k0), f0 = Math.floor(k0), oc = mix(ruta.o[f0], ruta.o[Math.min(f0 + 1, ruta.o.length - 1)], k0 - f0);
      const tx = ruta.x[i0] * W, ty = H * .52 - (k0 - i0) * H * .012, limpio = 1 - smooth(.04, .3, oc);
      if (!pos || reduce) { pos = [tx, ty]; claro = limpio; }
      const otro = Math.abs(tx - pos[0]) > 2; claro += ((otro ? -.03 : limpio) - claro) * (otro ? .16 : .05); if (otro && claro < .015) { pos[0] = tx; claro = 0; } pos[1] += (ty - pos[1]) * .06;
      const goal = 14 + Math.pow(q, 1.1) * 48; N += reduce ? goal - N : (goal - N) * .03;
      const vis = claro < 0 ? 0 : claro, ph = (t / 26) % 1; let al = mix(port ? .42 : .7, port ? .5 : 1, tone) * (otro ? vis : mix(.5, 1, vis));
      if (fijo) { pos = [fijo[0], fijo[1]]; al = hueco; }
      if (al < .004) return;
      ctx.save(); ctx.translate(pos[0], pos[1]); ctx.rotate(.1 + Math.sin(t * .1) * .018); ctx.lineJoin = ctx.lineCap = 'round';
      pieces.forEach((p, pi) => {
        solve(p, N); const V = p.curve, X = i => V[i * 2] * S, Y = i => V[i * 2 + 1] * S, gx = p.c0.x * S, gy = p.c0.y * S;
        const traza = k => { ctx.beginPath(); for (let i = 0; i < STEP; i += 2) { const x = gx + (X(i) - gx) * k, y = gy + (Y(i) - gy) * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
        // cuerpo: relleno que se apaga hacia abajo, contorno y ecos interiores (como curvas de nivel)
        const de = ctx.createLinearGradient(gx, gy - S * .5, gx, gy + S * .5); de.addColorStop(0, G(mix(.10, .13, tone) * al)); de.addColorStop(1, G(.012 * al));
        traza(1); ctx.fillStyle = de; ctx.fill(); ctx.strokeStyle = G(mix(.38, .46, tone) * al); ctx.lineWidth = 1; ctx.stroke();
        for (let e = 1; e < (lite || port ? 3 : 5); e++) { traza(1 - e * .17); ctx.strokeStyle = G(mix(.2, .22, tone) * al * (1 - e * .17)); ctx.lineWidth = .8; ctx.stroke(); }
        // trazo vivo: cola larga y continua que se afina
        const u = (ph + pi * .5) % 1, head = u * STEP, K = lite ? 40 : 96, tail = STEP * .62;
        const at = v => { const w = ((v % STEP) + STEP) % STEP, i0 = Math.floor(w), f = w - i0; return [mix(X(i0), X(i0 + 1), f), mix(Y(i0), Y(i0 + 1), f)]; };
        ctx.lineCap = 'butt';
        for (let g = 0; g < K; g++) {
          const a = head - tail * (g + 1.15) / K, b = head - tail * g / K, fr = 1 - g / K; ctx.beginPath();
          for (let i = Math.floor(a); i <= Math.ceil(b); i++) { const [x, y] = at(Math.max(a, Math.min(b, i))); i === Math.floor(a) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
          ctx.strokeStyle = G(Math.pow(fr, 2.1) * .95 * al); ctx.lineWidth = .5 + Math.pow(fr, 1.4) * 2; ctx.stroke();
        }
        // solo los círculos grandes; el resto de la serie se resume en el último brazo
        const [hx, hy] = at(head); let x = p.c0.x, y = p.c0.y; const th = u * TAU, m = port ? 3 : 5;
        for (let k = 0; k <= m; k++) {
          const e = p.terms[k], fin = k === m, a = Math.cos(e.q * th), b = Math.sin(e.q * th), nx = fin ? hx / S : x + e.x * a - e.y * b, ny = fin ? hy / S : y + e.x * b + e.y * a, rr = e.r * S;
          if (!fin) { ctx.beginPath(); ctx.arc(x * S, y * S, rr, 0, TAU); ctx.strokeStyle = I(mix(.13, .2, tone) * al * (1 - k * .13)); ctx.lineWidth = .8; ctx.stroke(); }
          if (!k && !port) { ctx.beginPath(); for (let j = 0; j < 60; j++) { const v = j / 60 * TAU, r2 = rr - (j % 5 ? 3 : 7); ctx.moveTo(x * S + Math.cos(v) * rr, y * S + Math.sin(v) * rr); ctx.lineTo(x * S + Math.cos(v) * r2, y * S + Math.sin(v) * r2); } ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(x * S, y * S); ctx.lineTo(nx * S, ny * S); ctx.strokeStyle = I(mix(.3, .48, tone) * al); ctx.lineWidth = Math.max(.7, 1.3 - k * .14); ctx.stroke();
          ctx.beginPath(); ctx.arc(x * S, y * S, k ? 1.7 : 2.6, 0, TAU); ctx.fillStyle = I(.55 * al); ctx.fill(); x = nx; y = ny;
        }
        const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 26); glow.addColorStop(0, G(mix(.26, .6, tone) * al)); glow.addColorStop(1, G(0));
        ctx.fillStyle = glow; ctx.fillRect(hx - 26, hy - 26, 52, 52); ctx.beginPath(); ctx.arc(hx, hy, 2.8, 0, TAU); ctx.fillStyle = G(al); ctx.fill();
      });
      ctx.restore(); if (!fijo) borraTexto(sy, .72);
      if (W > 1180) { ctx.save(); ctx.translate(26, H / 2 + 90); ctx.rotate(-Math.PI / 2); ctx.font = '400 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'left'; ctx.fillStyle = I(mix(.5, .6, tone)); ctx.fillText('z(t) = Σ cₙ eⁱⁿᵗ   n = ' + Math.round(N), 0, 0); ctx.restore(); }
    }
    const loop = now => { raf = 0; if (!on || document.hidden) { last = 0; return; } const gap = now - last; if (gap > (lite ? 30 : 15)) { if (last && gap > 30 && gap < 200) { if (++slow > 40 && !lite) { lite = 1; size(); } } else if (slow) slow -= .5; last = now; draw(now); } raf = requestAnimationFrame(loop); };
    const wake = () => { if (reduce) draw(0); else if (on && !raf && !document.hidden) raf = requestAnimationFrame(loop); };
    new ResizeObserver(() => { const w0 = W; size(); if (W !== w0) entinta(); replanea(); draw(performance.now()); wake(); }).observe(c);
    if (!dark) { new ResizeObserver(replanea).observe(document.body); document.addEventListener('irp:lang', replanea); }
    if (dark) { on = false; new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(c); }
    document.addEventListener('visibilitychange', wake);
    if (reduce) window.addEventListener('scroll', () => draw(0), { passive: true });
    size(); wake();
  }

  /* ---------- 2) Escena 3D: mapa (Inicio) y película (Proyectos) ---------- */
  let escena = null; // se pide una sola vez, cuando la página ya cargó
  function pideEscena(lienzo) {
    if (escena) return escena; if (!window.WebGL2RenderingContext) return Promise.reject(new Error('sin WebGL'));
    const trae = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
    escena = new Promise(ok => { const libre = () => (window.requestIdleCallback || (f => setTimeout(f, 150)))(ok, { timeout: 1200 }); if (document.readyState === 'complete') libre(); else window.addEventListener('load', libre, { once: true }); })
      .then(() => Promise.all(['assets/js/cohete-datos.js?v=1', 'assets/js/cohete.js?v=2'].map(trae))).then(() => window.IRP_ESCENA.crear(lienzo, window.IRP_COHETE_DATOS));
    return escena;
  }
  // Baja la resolución por pasos si el equipo no da los cuadros; nunca se queda trabado
  function ritmo(aplica) { const pasos = small() ? [1.5, 1.2, 1] : [1.5, 1.2, 1, .8]; let i = 0, lentos = 0, u = 0; return { dpr: () => Math.min(window.devicePixelRatio || 1, pasos[i]), mide(ahora) { const d = ahora - u; u = ahora; if (d > 22 && d < 200) lentos++; else if (lentos > 0) lentos -= .4; if (lentos > 14 && i < pasos.length - 1) { i++; lentos = 0; aplica(); } }, corta() { u = 0; } }; }

  function MapaInicio(puerto) {
    const lienzo = puerto.querySelector('.mapa3d'); if (!lienzo || reduce) return;
    let rk = null, visto = true, raf = 0; const R = ritmo(() => mide());
    const mide = () => { if (!rk) return; const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w) return; rk.resize(w, h, 0); rk.ren.setPixelRatio(R.dpr()); rk.ren.setSize(w, h, false); };
    const cuadro = ahora => {
      raf = 0; if (!visto || document.hidden) { R.corta(); return; }
      const q = clamp(window.scrollY / puerto.offsetHeight); lienzo.style.opacity = (1 - smooth(.35, 1.05, q)).toFixed(3); // al bajar se disuelve en el mapa de fondo
      rk.draw(q * .03, ahora); R.mide(ahora); raf = requestAnimationFrame(cuadro);
    };
    const anda = () => { if (rk && visto && !raf && !document.hidden) raf = requestAnimationFrame(cuadro); };
    pideEscena(lienzo).then(e => { rk = e; mide(); rk.draw(0, performance.now()); puerto.classList.add('is-3d'); const m = puerto.querySelector('.hero__canvas'); if (m) m.dataset.paused = '1'; anda(); }).catch(e => console.warn('Mapa 3D no disponible:', e && e.message));
    new IntersectionObserver(([e]) => { visto = e.isIntersecting; anda(); }, { rootMargin: '0px 0px 12% 0px' }).observe(puerto); document.addEventListener('visibilitychange', anda);
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(mide, 160); }).observe(lienzo);
  }

  // Se reproduce sola, sin tener que bajar: de la montaña a la órbita en 20 segundos, y vuelve a empezar
  function Cohete(sec) {
    const lienzo = sec.querySelector('.cohete__gl'), km = sec.querySelector('[data-km]'), barra = sec.querySelector('.cohete__bar i'), frases = [...sec.querySelectorAll('[data-frase]')], capas = [...sec.querySelectorAll('[data-capa]')], btn = sec.querySelector('.video-pausa');
    const P0 = .2, DUR = 20, FIN = 3.2; let rk = null, visto = true, raf = 0, t = 0, ant = 0, pausado = false, capa = -1, frase = -1; const R = ritmo(() => mide());
    const mide = () => { if (!rk) return; const w = lienzo.clientWidth, h = lienzo.clientHeight; if (!w) return; rk.resize(w, h, 0); rk.ren.setPixelRatio(R.dpr()); rk.ren.setSize(w, h, false); };
    const pinta = ahora => {
      const p = P0 + (1 - P0) * clamp(t / DUR), alt = .5 + 99.5 * smooth(.58, .9, p); rk.draw(p, ahora);
      lienzo.style.opacity = (smooth(0, .8, t) * (1 - smooth(DUR + FIN - .9, DUR + FIN, t))).toFixed(3);
      km.textContent = alt.toFixed(1); barra.style.transform = `scaleY(${(alt / 100).toFixed(4)})`;
      const c = alt < 12 ? 0 : alt < 50 ? 1 : alt < 85 ? 2 : alt < 99.5 ? 3 : 4; if (c !== capa) { capa = c; capas.forEach((e, k) => { e.hidden = k !== c; }); }
      const f = p < .43 ? 0 : p < .7 ? 1 : 2; if (f !== frase) { frase = f; frases.forEach((e, k) => e.classList.toggle('on', k === f)); }
    };
    const cuadro = ahora => { raf = 0; if (!visto || pausado || document.hidden) { ant = 0; R.corta(); return; } if (ant) t += Math.min(80, ahora - ant) / 1000; ant = ahora; if (t > DUR + FIN) t = 0; pinta(ahora); R.mide(ahora); raf = requestAnimationFrame(cuadro); };
    const anda = () => { if (rk && visto && !pausado && !raf && !document.hidden) raf = requestAnimationFrame(cuadro); };
    pideEscena(lienzo).then(e => { rk = e; mide(); sec.classList.add('is-3d'); if (reduce) { t = DUR * .456; pinta(performance.now()); lienzo.style.opacity = 1; return; } if (btn) btn.hidden = false; anda(); }).catch(e => console.warn('Película 3D no disponible:', e && e.message));
    if (btn) btn.addEventListener('click', () => { pausado = !pausado; btn.classList.toggle('pausado', pausado); anda(); });
    new IntersectionObserver(([e]) => { visto = e.isIntersecting; anda(); }).observe(sec); document.addEventListener('visibilitychange', anda);
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { mide(); if (rk && (reduce || pausado)) pinta(performance.now()); }, 160); }).observe(lienzo);
  }

  /* ---------- 3) Profundidad ---------- */
  // Ventanas nocturnas: se abren suavemente al entrar en pantalla (sin voltear la página)
  function Tones() {
    const win = [...document.querySelectorAll('main > [data-tone="night"], body > [data-tone="night"]')]; if (!win.length) return;
    const prevOf = el => el.tagName === 'FOOTER' ? document.querySelector('main')?.lastElementChild : el.previousElementSibling;
    const groups = [];
    for (const el of win) { const g = groups.find(g => g[g.length - 1] === prevOf(el)); if (g) g.push(el); else groups.push([el]); }
    groups.forEach(g => { g.forEach((el, i) => { if (i > 0) el.style.setProperty('--wr-t', '0px'); if (i < g.length - 1) el.style.setProperty('--wr-b', '0px'); }); });
    let st = 0;
    const run = () => {
      st = 0; const vh = window.innerHeight, vw = window.innerWidth, mMin = Math.min(20, Math.max(8, vw * .014)), mMax = Math.min(80, Math.max(18, vw * .06));
      for (const g of groups) {
        const top = g[0].getBoundingClientRect().top;
        const k = reduce ? 1 : smooth(vh * .98, vh * .38, top);
        const m = (mMax + (mMin - mMax) * k).toFixed(1) + 'px';
        g.forEach(el => el.style.setProperty('--wm-x', m));
      }
    };
    window.addEventListener('scroll', () => { if (!st) st = requestAnimationFrame(run); }, { passive: true });
    window.addEventListener('resize', run); run();
  }
  function Tilt() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduce) return;
    document.querySelectorAll('.mode, .example, .objective, .pillar, .cta__card, .karman, .nivel').forEach(el => {
      el.classList.add('tilt'); const max = el.offsetWidth > 520 ? 4 : 8;
      el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; el.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg'); el.style.setProperty('--gx', ((x + .5) * 100).toFixed(1) + '%'); el.style.setProperty('--gy', ((y + .5) * 100).toFixed(1) + '%'); });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }
  function Parallax() {
    if (reduce) return; const im = [...document.querySelectorAll('.photo-wrap > img.photo')]; if (!im.length) return; im.forEach(i => i.classList.add('plx'));
    let st = 0;
    const run = () => { st = 0; const vh = window.innerHeight; for (const i of im) { const b = i.parentElement.getBoundingClientRect(); if (b.bottom < -80 || b.top > vh + 80) continue; i.style.translate = '0 ' + (-((b.top + b.height / 2) / vh - .5) * 7).toFixed(2) + '%'; } };
    window.addEventListener('scroll', () => { if (!st) st = requestAnimationFrame(run); }, { passive: true }); run();
  }
  /* Fotos: bordes que se funden con el fondo (CSS) y, con mouse, se inclinan hacia el cursor
     y su sombra cae del lado contrario. Vale para toda foto con .photo-wrap, sin tocar el HTML. */
  function Fotos() {
    const F = [...document.querySelectorAll('.photo-wrap, .real__img, .hojas a')].filter(e => !e.closest('.video-bg')).map(e => { const c = document.createElement('div'); c.className = 'foto3d'; if (e.matches('.hojas a')) c.classList.add('foto3d--hoja'); e.before(c); c.appendChild(e); return { c, x: 0, y: 0, tx: 0, ty: 0, k: 0 }; });
    if (!F.length || reduce || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let mx = innerWidth / 2, my = innerHeight / 2, raf = 0, dentro = false; const vistas = new Set();
    const io = new IntersectionObserver(es => { es.forEach(e => { const f = F.find(q => q.c === e.target); if (e.isIntersecting) vistas.add(f); else vistas.delete(f); }); pide(); }, { rootMargin: '10%' }); F.forEach(f => io.observe(f.c));
    const cuadro = () => {
      raf = 0; let vivo = false;
      const cajas = [...vistas].map(f => [f, f.c.getBoundingClientRect()]); // primero se lee todo y luego se escribe
      for (const [f, b] of cajas) {
        const dx = (mx - b.left - b.width / 2) / innerWidth, dy = (my - b.top - b.height / 2) / innerHeight, cerca = 1 - clamp((Math.hypot(dx, dy) - .1) / .8) * .65, g = dentro ? cerca : 0, gira = b.width > 520 ? 7 : 11;
        f.tx = clamp(dx * 2, -1, 1) * g; f.ty = clamp(dy * 2, -1, 1) * g; f.x += (f.tx - f.x) * .09; f.y += (f.ty - f.y) * .09;
        if (Math.abs(f.tx - f.x) + Math.abs(f.ty - f.y) > .002) vivo = true;
        const s = f.c.style; s.setProperty('--ry', (f.x * gira).toFixed(2) + 'deg'); s.setProperty('--rx', (-f.y * gira * .8).toFixed(2) + 'deg'); s.setProperty('--sx', (-f.x * 26).toFixed(1) + 'px'); s.setProperty('--sy', (14 - f.y * 22).toFixed(1) + 'px');
      }
      if (vivo) pide();
    };
    const pide = () => { if (!raf) raf = requestAnimationFrame(cuadro); };
    window.addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; dentro = true; pide(); }, { passive: true }); window.addEventListener('scroll', pide, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { dentro = false; pide(); });
  }

  /* ---------- Arranque ---------- */
  Epicycles(document.body, { className: 'space-bg', seed: 4242, dark: false });
  const footer = document.querySelector('.site-footer');
  if (footer) Epicycles(footer, { className: 'space-bg space-bg--footer', seed: 977, dark: true });
  document.querySelectorAll('[data-mapa3d]').forEach(MapaInicio); document.querySelectorAll('[data-cohete]').forEach(Cohete);
  Fotos(); Tones(); Tilt(); Parallax();
})();
