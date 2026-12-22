/* =========================================================================
   Integrity Research Program — Capa aeroespacial
   1) Fondo permanente: el mapa real de los volcanes de Colima (se recorre de
      norte a sur al bajar) y el símbolo dibujado con epiciclos de Fourier
   2) Ascenso del hero (Inicio): cielo, Tierra y textos
   3) Profundidad: tonos por sección, inclinación 3D y parallax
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
    const TXT = 'main :is(h1,h2,h3,h4,p,li,dt,dd,td,th,label,input,select,textarea,summary,blockquote,.btn,.fact,.chip,.panel,img,video,.alt-gauge)', CAJA = '.btn,.fact,.chip,.panel,.alt-gauge', CW = 32, REJ = document.createRange();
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
      if (texto) { ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = .86; ctx.imageSmoothingEnabled = true; ctx.drawImage(texto, 0, sy / CW, W / CW, H / CW, 0, 0, W, H); }
      ctx.restore();
    }
    function planea() {
      if (!W || dark) return; const alto = document.documentElement.scrollHeight, sy = window.scrollY, nx = Math.ceil(W / CW), ny = Math.ceil(alto / CW) + 1, g = new Uint8Array(nx * ny);
      const fijos = [...document.querySelectorAll('main *')].filter(e => getComputedStyle(e).position === 'sticky' && !e.matches('.hero'));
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
    let tp = 0; const replanea = () => { clearTimeout(tp); tp = setTimeout(planea, 260); };
    function solve(p, n) { // curva parcial con n términos (el siguiente entra suave)
      if (Math.abs(p.n - n) < .02) return; p.n = n; const m = Math.min(NMAX, Math.ceil(n));
      for (let i = 0; i <= STEP; i++) { let x = p.c0.x, y = p.c0.y; const t = i / STEP * TAU; for (let k = 0; k < m; k++) { const e = p.terms[k], w = weight(k, n), a = Math.cos(e.q * t), b = Math.sin(e.q * t); x += w * (e.x * a - e.y * b); y += w * (e.x * b + e.y * a); } p.curve[i * 2] = x; p.curve[i * 2 + 1] = y; }
    }
    const size = () => { const b = c.getBoundingClientRect(); W = b.width; H = b.height; if (W) ctx = fit(c, W, H, lite ? 1 : small() ? 1.75 : 2); };
    function draw(now) {
      if (!ctx || !W) return;
      const t = reduce ? 5 : now / 1000, sy = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight, q = clamp(sy / Math.max(1, max)), want = night();
      tone += reduce ? want - tone : (want - tone) * .07;
      const hero = document.querySelector('[data-ascent]'), A = !dark && document.querySelector('[data-logo-stage]') ? smooth(H * .3, H * .75, sy) : dark || !hero ? 1 : smooth(hero.offsetHeight - window.innerHeight * .9, hero.offsetHeight - window.innerHeight * .25, sy);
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
      const port = W < 768, S = radio(), k0 = clamp(sy / ruta.ds, 0, ruta.x.length - 1), i0 = Math.round(k0), f0 = Math.floor(k0), oc = mix(ruta.o[f0], ruta.o[Math.min(f0 + 1, ruta.o.length - 1)], k0 - f0);
      const tx = ruta.x[i0] * W, ty = H * .52 - (k0 - i0) * H * .012, limpio = 1 - smooth(.04, .3, oc);
      if (!pos || reduce) { pos = [tx, ty]; claro = limpio; }
      const otro = Math.abs(tx - pos[0]) > 2; claro += ((otro ? -.03 : limpio) - claro) * (otro ? .16 : .05); if (otro && claro < .015) { pos[0] = tx; claro = 0; } pos[1] += (ty - pos[1]) * .06;
      const goal = 14 + Math.pow(q, 1.1) * 48; N += reduce ? goal - N : (goal - N) * .03;
      const vis = claro < 0 ? 0 : claro, ph = (t / 26) % 1, al = mix(port ? .42 : .7, port ? .5 : 1, tone) * (otro ? vis : mix(.2, 1, vis) * Math.min(1, vis * 30 + (reduce ? 1 : .0)));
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
      ctx.restore();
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

  /* ---------- 2) Ascenso ---------- */
  function Ascent(root) {
    const hero = root.querySelector('.hero'), canvas = root.querySelector('.ascent__canvas');
    const content = hero.querySelector('.hero__content'), foot = hero.querySelector('.hero__foot');
    const topo = hero.querySelector('.hero__canvas'), traj = hero.querySelector('.hero__trajectory'), wash = hero.querySelector('.hero__wash');
    const hud = root.querySelector('.ascent__hud'), km = root.querySelector('[data-ascent-km]');
    const layers = [...root.querySelectorAll('[data-layer]')], caps = [...root.querySelectorAll('.ascent__cap')];
    const bar = root.querySelector('.ascent__bar i');
    const glc = root.querySelector('.ascent__gl'); let rk = null; // escena 3D: se carga cuando la página ya está lista
    const R = rng(7919), stars = Array.from({ length: 170 }, () => ({ x: R(), y: R(), s: R(), p: R() * TAU }));
    let W = 0, H = 0, ctx = null, raf = 0, visible = true, lite = 0, slow = 0, lastF = 0, p = 0, shown = -1, active = false;

    function arm() {
      // Solo se fija si el contenido cabe (evita cortes en móviles apaisados)
      hero.style.height = 'auto'; const need = hero.offsetHeight; hero.style.height = '';
      const ok = !reduce && window.innerHeight >= 520 && need <= window.innerHeight + 4;
      active = ok; root.classList.toggle('is-on', ok);
      const r = hero.getBoundingClientRect(); W = r.width; H = r.height;
      if (ok) { ctx = fit(canvas, W, H, lite ? 1 : small() ? 1.5 : 2); if (rk) rk.resize(W, H, lite); else carga(); }
      if (!ok) { [content, foot, topo, traj, wash].forEach(e => { e.style.opacity = ''; e.style.visibility = ''; e.style.transform = ''; }); delete topo.dataset.paused; hero.style.background = ''; hero.style.clipPath = ''; }
      update();
    }
    // Escena 3D (assets/js/cohete.js). Mientras llega, o si no hay WebGL, queda el dibujo 2D.
    let pidio = false;
    function carga() {
      if (pidio || !window.WebGL2RenderingContext) return; pidio = true;
      const trae = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
      const va = () => Promise.all(['assets/js/cohete-datos.js?v=1', 'assets/js/cohete.js?v=1'].map(trae)).then(() => window.IRP_ESCENA.crear(glc, window.IRP_COHETE_DATOS)).then(e => { rk = e; rk.resize(W, H, lite); rk.draw(p, performance.now()); root.classList.add('is-3d'); slow = 0; update(); }).catch(e => console.warn('Hero 3D no disponible:', e && e.message));
      const libre = () => (window.requestIdleCallback || (f => setTimeout(f, 150)))(va, { timeout: 1200 });
      if (document.readyState === 'complete') libre(); else window.addEventListener('load', libre, { once: true });
    }
    const target = () => { const r = root.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - window.innerHeight)); };

    function dom() {
      const out = smooth(.025, rk ? .095 : .17, p), s = (e, o, tr) => { e.style.opacity = o >= 1 ? '' : o.toFixed(3); e.style.visibility = o <= .01 ? 'hidden' : ''; if (tr !== undefined) e.style.transform = tr; };
      s(content, 1 - out, out ? `translate3d(0,${(-60 * out).toFixed(1)}px,0)` : '');
      s(foot, 1 - smooth(.02, .1, p)); s(traj, 1 - smooth(.03, rk ? .07 : .16, p));
      const g = 1 - smooth(.1, .26, p);
      s(topo, g, p > .01 ? `translate3d(0,${(p * 26).toFixed(2)}%,0) scale(${(1 - Math.min(.3, p) * .7).toFixed(3)})` : ''); s(wash, rk ? 1 - smooth(.06, .125, p) : g);
      if (p > .05 || rk) topo.dataset.paused = '1'; else delete topo.dataset.paused;
      // Cielo: del papel al anochecer conforme sube el cohete (gradual, ligado al desplazamiento)
      const sky = rk ? 0 : smooth(.04, .19, p), mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');
      hero.style.background = sky > .001 ? `linear-gradient(0deg, rgb(${mx([245, 243, 238], [27, 37, 31], sky)}) 0%, rgb(${mx([245, 243, 238], [12, 16, 14], Math.min(1, sky * 1.35))}) 62%)` : '';
      const e = smooth(.9, 1, p), wm = Math.min(20, Math.max(8, window.innerWidth * .014)) * e;
      hero.style.clipPath = e > .001 ? `inset(0 ${wm.toFixed(1)}px)` : '';
      const h = smooth(.16, .24, p); hud.style.opacity = h; hud.style.visibility = h ? 'visible' : 'hidden';
      const alt = .5 + 99.5 * smooth(.58, .9, p);
      km.textContent = alt.toFixed(1); bar.style.transform = `scaleY(${(alt / 100).toFixed(4)})`;
      const i = alt < 12 ? 0 : alt < 50 ? 1 : alt < 85 ? 2 : alt < 99.5 ? 3 : 4;
      if (i !== shown) { shown = i; layers.forEach((l, k) => { l.hidden = k !== i; }); }
      caps.forEach((c, k) => {
        const [a, b] = [[.19, .4], [.45, .66], [.74, 2]][k];
        const o = smooth(a, a + .06, p) * (1 - smooth(b - .05, b, p));
        c.style.opacity = o; c.style.visibility = o > .01 ? 'visible' : 'hidden'; c.style.transform = `translate3d(0,${((1 - smooth(a, a + .08, p)) * 40 - smooth(b - .05, b, p) * 30).toFixed(1)}px,0)`;
      });
    }

    function draw(now) {
      if (rk) { rk.draw(p, now); return; }
      if (!ctx) return;
      const t = now / 1000; ctx.clearRect(0, 0, W, H);
      const veil = smooth(.04, .16, p); if (veil <= 0) return;
      ctx.globalAlpha = veil;
      const n = smooth(.05, .19, p), g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, rgb([214, 224, 216], [7, 10, 9], n)); g.addColorStop(.6, rgb([226, 232, 224], [11, 18, 15], n)); g.addColorStop(1, rgb([245, 243, 238], [26, 48, 38], n));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const sa = smooth(.14, .34, p);
      for (let i = 0, m = lite ? 70 : stars.length; i < m; i++) { const s = stars[i];
        const y = ((s.y * H + p * H * (.25 + s.s * .7) + t * (1 + s.s * 2)) % H);
        ctx.globalAlpha = veil * sa * (.45 + .55 * s.s) * (.65 + .35 * Math.sin(t * 1.4 + s.p));
        ctx.fillStyle = '#e9e7e0'; ctx.beginPath(); ctx.arc(s.x * W, y, .6 + s.s * 1.5, 0, TAU); ctx.fill();
      }
      // Curvatura de la Tierra y atmósfera
      const er = mix(Math.max(W, H) * 5, Math.max(W * .95, H * .9), smooth(.55, 1, p)), ey = mix(H * 1.14, H * .84, smooth(.56, .94, p)), cx = W * .5;
      ctx.globalAlpha = veil;
      for (let i = lite ? 4 : 9; i >= 1; i--) { ctx.beginPath(); ctx.arc(cx, ey + er, er + i * i * .9, Math.PI, TAU); ctx.strokeStyle = `rgba(140,205,168,${(.16 / i + .012).toFixed(3)})`; ctx.lineWidth = i * 2.4; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(cx, ey + er, er, 0, TAU); ctx.fillStyle = '#0b1511'; ctx.fill();
      ctx.strokeStyle = 'rgba(190,232,206,.75)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(140,205,168,.13)'; ctx.lineWidth = 1;
      for (let i = 1; i < (lite ? 4 : 8); i++) { ctx.beginPath(); for (let x = -20; x <= W + 20; x += 16) { const dx = x - cx, y = ey + er - Math.sqrt(Math.max(0, er * er - dx * dx)) + i * 24 + Math.sin(x * .009 + i * 1.7 + t * .12) * 9 * i * .5; x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
      ctx.restore();
      // Línea de Kármán: baja a nuestro encuentro
      const kl = smooth(.72, .9, p), px = W * (small() ? .74 : .7), py = mix(H * 1.2, H * .42, smooth(.4, .8, p));
      if (kl > 0) { const y = mix(-20, H * (small() ? .2 : .24), kl); ctx.globalAlpha = veil * kl * .7; ctx.strokeStyle = '#8fd0aa'; ctx.lineWidth = 1; ctx.setLineDash([4, 8]); ctx.lineDashOffset = -t * 10; ctx.beginPath(); ctx.moveTo(W, y); ctx.lineTo(small() ? 0 : W * .46, y); ctx.stroke(); ctx.setLineDash([]); }
      { // sin WebGL: silueta de cohete
        const h = Math.min(H * .42, 340), k = h / 100; ctx.globalAlpha = veil * smooth(.4, .55, p); ctx.save(); ctx.translate(px, py - h / 2); ctx.rotate(smooth(.68, .96, p) * .4); ctx.scale(k, k); ctx.fillStyle = '#f5f3ee';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(5, 6, 7, 14, 7, 24); ctx.lineTo(7, 92); ctx.lineTo(16, 104); ctx.lineTo(7, 102); ctx.lineTo(4, 106); ctx.lineTo(-4, 106); ctx.lineTo(-7, 102); ctx.lineTo(-16, 104); ctx.lineTo(-7, 92); ctx.lineTo(-7, 24); ctx.bezierCurveTo(-7, 14, -5, 6, 0, 0); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0; if (!active || !visible || document.hidden) return;
      // Equipo lento: baja resolución y detalle en vez de perder fluidez
      const gap = now - lastF; lastF = now; if (gap > 24 && gap < 200) slow++; else if (slow) slow -= .5;
      if (!lite && slow > (rk ? 30 : 10)) { lite = 1; ctx = fit(canvas, W, H, 1); if (rk) rk.resize(W, H, 1); }
      const q = target(); p += (q - p) * .16; if (Math.abs(q - p) < .0004) p = q;
      dom(); draw(now);
      raf = requestAnimationFrame(frame);
    }
    function update() { if (active && visible && !raf) raf = requestAnimationFrame(frame); }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(root);
    window.addEventListener('scroll', update, { passive: true }); document.addEventListener('visibilitychange', update);
    let lw = 0, lh = 0, rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (window.innerWidth !== lw || Math.abs(window.innerHeight - lh) > 140) { lw = window.innerWidth; lh = window.innerHeight; arm(); } }, 160); });
    lw = window.innerWidth; lh = window.innerHeight; p = target(); arm();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(arm);
    document.addEventListener('irp:lang', () => setTimeout(arm, 60));
  }

  /* ---------- 3) Profundidad ---------- */
  // Ventanas nocturnas: se abren suavemente al entrar en pantalla (sin voltear la página)
  function Tones() {
    const win = [...document.querySelectorAll('main > [data-tone="night"], body > [data-tone="night"]')]; if (!win.length) return;
    const ascent = document.querySelector('[data-ascent]');
    const prevOf = el => el.tagName === 'FOOTER' ? document.querySelector('main')?.lastElementChild : el.previousElementSibling;
    const groups = [];
    for (const el of win) { const g = groups.find(g => g[g.length - 1] === prevOf(el)); if (g) g.push(el); else groups.push([el]); }
    groups.forEach(g => { g.attached = !!ascent && ascent.classList.contains('is-on') && prevOf(g[0]) === ascent; g.forEach((el, i) => { if (i > 0 || g.attached) el.style.setProperty('--wr-t', '0px'); if (i < g.length - 1) el.style.setProperty('--wr-b', '0px'); }); });
    let st = 0;
    const run = () => {
      st = 0; const vh = window.innerHeight, vw = window.innerWidth, mMin = Math.min(20, Math.max(8, vw * .014)), mMax = Math.min(80, Math.max(18, vw * .06));
      for (const g of groups) {
        const top = g[0].getBoundingClientRect().top;
        const k = reduce || g.attached ? 1 : smooth(vh * .98, vh * .38, top);
        const m = (mMax + (mMin - mMax) * k).toFixed(1) + 'px';
        g.forEach(el => el.style.setProperty('--wm-x', m));
      }
    };
    window.addEventListener('scroll', () => { if (!st) st = requestAnimationFrame(run); }, { passive: true });
    window.addEventListener('resize', run); run();
  }
  function Tilt() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduce) return;
    document.querySelectorAll('.project-card__media, .mode, .example, .objective, .pillar, .cta__card, .post-card__media, .karman').forEach(el => {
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
  // Vista previa flotante en la lista de servicios (escritorio)
  function Peek() {
    const list = document.querySelector('.svc-list'); if (!list || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const F = { mira: '4033019', ibe: '38145576', campo: '11620153', prototipado: '31137405', datos: '577210', consultoria: '716661', web: '6424583' };
    const box = document.createElement('div'); box.className = 'peek'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, show = 0;
    const loop = () => { x += (tx - x) * .14; y += (ty - y) * .14; box.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ((tx - x) * .05).toFixed(2) + 'deg)'; raf = show || Math.abs(tx - x) > .5 ? requestAnimationFrame(loop) : 0; };
    list.querySelectorAll('.svc-row').forEach(a => {
      const k = a.getAttribute('href').split('#')[1]; if (!F[k]) return; let img = null;
      a.addEventListener('pointerenter', () => { if (!img) { img = new Image(); img.alt = ''; img.className = 'photo'; img.src = 'assets/img/fotos/pexels-' + F[k] + '-900x675.webp'; box.appendChild(img); } box.querySelectorAll('img').forEach(i => i.classList.toggle('on', i === img)); show = 1; box.classList.add('on'); if (!raf) loop(); });
    });
    list.addEventListener('pointermove', e => { tx = Math.min(e.clientX + 28, window.innerWidth - 320); ty = e.clientY - 110; if (!box.classList.contains('on')) { x = tx; y = ty; } }, { passive: true });
    list.addEventListener('pointerleave', () => { show = 0; box.classList.remove('on'); });
  }

  /* ---------- Arranque ---------- */
  Epicycles(document.body, { className: 'space-bg', seed: 4242, dark: false });
  const footer = document.querySelector('.site-footer');
  if (footer) Epicycles(footer, { className: 'space-bg space-bg--footer', seed: 977, dark: true });
  document.querySelectorAll('[data-ascent]').forEach(Ascent);
  Tones(); Tilt(); Parallax(); Peek();
})();
