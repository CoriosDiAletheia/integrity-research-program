/* =========================================================================
   Integrity Research Program — Capa aeroespacial
   1) Epiciclos de Fourier que dibujan el símbolo (fondo permanente)
   2) Ascenso del hero (Inicio): cielo, Tierra y textos
   3) Profundidad: tonos por sección, inclinación 3D y parallax
   Se pausa fuera de pantalla y respeta "reducir movimiento".
   ========================================================================= */
(function () {
  'use strict';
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

  /* ---------- 1) Epiciclos de Fourier ---------- */
  // El símbolo se descompone en círculos (serie de Fourier compleja). Al bajar
  // por la página se suman más términos: la forma se vuelve nítida con los datos.
  function Epicycles(host, opts) {
    const c = document.createElement('canvas'); c.className = opts.className; c.setAttribute('aria-hidden', 'true'); host.prepend(c);
    const LG = window.IRP_LOGO.LOGO, NMAX = 64, M = 512, STEP = 420, dark = opts.dark;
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
    let W = 0, H = 0, ctx, on = true, last = 0, raf = 0, tone = night(), N = 3, pos = null, lite = 0, slow = 0;
    const weight = (k, n) => clamp(n - k);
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
      const port = W < 768, S = port ? Math.min(H * .33, W * .72) : H * .37;
      const cx = parseFloat(document.body.dataset.orbita), tx = W * (port ? .5 + .2 * Math.cos(q * 9) : cx ? cx + .06 * Math.sin(q * TAU) : .5 + .31 * Math.cos(q * TAU * 1.15)), ty = H * (.52 + .04 * Math.sin(q * 11));
      if (!pos || reduce) pos = [tx, ty]; else { pos[0] += (tx - pos[0]) * .035; pos[1] += (ty - pos[1]) * .05; }
      const goal = 4 + Math.pow(q, 1.2) * 58; N += reduce ? goal - N : (goal - N) * .05;
      const ph = (t / 15) % 1, al = mix(port ? .36 : .62, port ? .42 : .95, tone);
      ctx.save(); ctx.translate(pos[0], pos[1]); ctx.rotate(.1 + Math.sin(t * .12) * .03); ctx.lineJoin = ctx.lineCap = 'round';
      pieces.forEach((p, pi) => {
        solve(p, Math.max(1, N)); const V = p.curve, X = i => V[i * 2] * S, Y = i => V[i * 2 + 1] * S;
        // rastro completo, muy tenue
        ctx.beginPath(); for (let i = 0; i <= STEP; i++) i ? ctx.lineTo(X(i), Y(i)) : ctx.moveTo(X(i), Y(i));
        ctx.strokeStyle = G(mix(.26, .34, tone) * al); ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = G(.028 * al + .03 * tone); ctx.fill();
        // trazo vivo con cola que se desvanece
        const u = (ph + pi * .5) % 1, head = u * STEP, K = lite ? 24 : 48, tail = STEP * .8;
        const at = v => { const w = ((v % STEP) + STEP) % STEP, i0 = Math.floor(w), f = w - i0; return [mix(X(i0), X(i0 + 1), f), mix(Y(i0), Y(i0 + 1), f)]; };
        for (let g = 0; g < K; g++) {
          const a = head - tail * (g + 1) / K, b = head - tail * g / K, fr = 1 - g / K; ctx.beginPath();
          for (let i = Math.floor(a); i <= Math.ceil(b); i++) { const [x, y] = at(Math.max(a, Math.min(b, i))); i === Math.floor(a) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
          ctx.strokeStyle = G(Math.pow(fr, 1.6) * .85 * al); ctx.lineWidth = .7 + fr * 1.9; ctx.stroke();
        }
        // cadena de círculos
        let x = p.c0.x, y = p.c0.y; const th = u * TAU, m = Math.min(Math.ceil(N), port ? 16 : 30);
        for (let k = 0; k < m; k++) {
          const e = p.terms[k], w = weight(k, N), a = Math.cos(e.q * th), b = Math.sin(e.q * th), nx = x + w * (e.x * a - e.y * b), ny = y + w * (e.x * b + e.y * a), rr = e.r * w * S;
          if (rr < .7) { x = nx; y = ny; continue; }
          ctx.beginPath(); ctx.arc(x * S, y * S, rr, 0, TAU); ctx.strokeStyle = I(mix(.1, .22, tone) * al + (k === 0 ? .04 : 0)); ctx.lineWidth = 1; ctx.stroke();
          if (k < 2 && !port) { const tk = k ? 24 : 48; ctx.beginPath(); for (let j = 0; j < tk; j++) { const v = j / tk * TAU + e.q * th, r2 = rr - (j % 4 ? 3 : 7); ctx.moveTo(x * S + Math.cos(v) * rr, y * S + Math.sin(v) * rr); ctx.lineTo(x * S + Math.cos(v) * r2, y * S + Math.sin(v) * r2); } ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(x * S, y * S); ctx.lineTo(nx * S, ny * S); ctx.strokeStyle = I(mix(.28, .5, tone) * al); ctx.lineWidth = Math.max(.6, 1.4 - k * .05); ctx.stroke();
          if (k < 8) { ctx.beginPath(); ctx.arc(x * S, y * S, 1.6, 0, TAU); ctx.fillStyle = I(.45 * al); ctx.fill(); }
          x = nx; y = ny;
        }
        const [hx, hy] = at(head), glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 18); glow.addColorStop(0, G(mix(.22, .6, tone) * al)); glow.addColorStop(1, G(0));
        ctx.fillStyle = glow; ctx.fillRect(hx - 18, hy - 18, 36, 36); ctx.beginPath(); ctx.arc(hx, hy, 3, 0, TAU); ctx.fillStyle = G(1); ctx.fill();
      });
      ctx.restore();
      if (W > 1180) { ctx.save(); ctx.translate(26, H / 2 + 90); ctx.rotate(-Math.PI / 2); ctx.font = '400 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'left'; ctx.fillStyle = I(mix(.5, .6, tone)); ctx.fillText('z(t) = Σ cₙ eⁱⁿᵗ   n = ' + Math.round(Math.max(1, N)), 0, 0); ctx.restore(); }
    }
    const loop = now => { raf = 0; if (!on || document.hidden) { last = 0; return; } const gap = now - last; if (gap > (lite ? 30 : 15)) { if (last && gap > 30 && gap < 200) { if (++slow > 40 && !lite) { lite = 1; size(); } } else if (slow) slow -= .5; last = now; draw(now); } raf = requestAnimationFrame(loop); };
    const wake = () => { if (reduce) draw(0); else if (on && !raf && !document.hidden) raf = requestAnimationFrame(loop); };
    new ResizeObserver(() => { size(); draw(performance.now()); wake(); }).observe(c);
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
    const rk = window.IRP_ROCKET, glc = root.querySelector('.ascent__gl');
    const R = rng(7919), stars = Array.from({ length: 170 }, () => ({ x: R(), y: R(), s: R(), p: R() * TAU }));
    let W = 0, H = 0, ctx = null, raf = 0, visible = true, lite = 0, slow = 0, lastF = 0, p = 0, shown = -1, active = false;

    function arm() {
      // Solo se fija si el contenido cabe (evita cortes en móviles apaisados)
      hero.style.height = 'auto'; const need = hero.offsetHeight; hero.style.height = '';
      const ok = !reduce && window.innerHeight >= 520 && need <= window.innerHeight + 4;
      active = ok; root.classList.toggle('is-on', ok);
      const r = hero.getBoundingClientRect(); W = r.width; H = r.height;
      if (ok) { ctx = fit(canvas, W, H, lite ? 1 : small() ? 1.5 : 2); if (rk) rk.resize(W, H, lite); }
      if (!ok) { [content, foot, topo, traj, wash].forEach(e => { e.style.opacity = ''; e.style.visibility = ''; e.style.transform = ''; }); delete topo.dataset.paused; hero.style.background = ''; hero.style.clipPath = ''; }
      update();
    }
    const target = () => { const r = root.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - window.innerHeight)); };

    function dom() {
      const out = smooth(.03, .17, p), s = (e, o, tr) => { e.style.opacity = o >= 1 ? '' : o.toFixed(3); e.style.visibility = o <= .01 ? 'hidden' : ''; if (tr !== undefined) e.style.transform = tr; };
      s(content, 1 - out, out ? `translate3d(0,${(-60 * out).toFixed(1)}px,0)` : '');
      s(foot, 1 - smooth(.02, .1, p)); s(traj, 1 - smooth(.04, .16, p));
      const g = 1 - smooth(.1, .26, p);
      s(topo, g, p > .01 ? `translate3d(0,${(p * 26).toFixed(2)}%,0) scale(${(1 - Math.min(.3, p) * .7).toFixed(3)})` : ''); s(wash, g);
      if (p > .05) topo.dataset.paused = '1'; else delete topo.dataset.paused;
      // Cielo: del papel al anochecer conforme sube el cohete (gradual, ligado al desplazamiento)
      const sky = smooth(.04, .19, p), mx = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',');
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
      if (!ctx) return;
      const t = now / 1000; ctx.clearRect(0, 0, W, H);
      const veil = smooth(.04, .16, p); if (glc) glc.style.visibility = veil > 0 ? '' : 'hidden'; if (veil <= 0) return;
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
      const kl = smooth(.72, .9, p), at = rk ? rk.draw(p, now) : null, px = at ? at.x : W * (small() ? .74 : .7), py = at ? at.y : mix(H * 1.2, H * .42, smooth(.4, .8, p));
      if (kl > 0) { const y = mix(-20, H * (small() ? .2 : .24), kl); ctx.globalAlpha = veil * kl * .7; ctx.strokeStyle = '#8fd0aa'; ctx.lineWidth = 1; ctx.setLineDash([4, 8]); ctx.lineDashOffset = -t * 10; ctx.beginPath(); ctx.moveTo(W, y); ctx.lineTo(small() ? 0 : W * .46, y); ctx.stroke(); ctx.setLineDash([]); }
      if (!rk) { // sin WebGL: silueta de cohete
        const h = Math.min(H * .42, 340), k = h / 100; ctx.globalAlpha = veil * smooth(.4, .55, p); ctx.save(); ctx.translate(px, py - h / 2); ctx.rotate(smooth(.68, .96, p) * .4); ctx.scale(k, k); ctx.fillStyle = '#f5f3ee';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(5, 6, 7, 14, 7, 24); ctx.lineTo(7, 92); ctx.lineTo(16, 104); ctx.lineTo(7, 102); ctx.lineTo(4, 106); ctx.lineTo(-4, 106); ctx.lineTo(-7, 102); ctx.lineTo(-16, 104); ctx.lineTo(-7, 92); ctx.lineTo(-7, 24); ctx.bezierCurveTo(-7, 14, -5, 6, 0, 0); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0; if (!active || !visible || document.hidden) return;
      // Equipo lento: baja resolución y detalle en vez de perder fluidez
      const gap = now - lastF; lastF = now; if (gap > 24 && gap < 200) slow++; else if (slow) slow -= .5;
      if (!lite && slow > 10) { lite = 1; ctx = fit(canvas, W, H, 1); if (rk) rk.resize(W, H, 1); }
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
    const F = { mira: '1630959305790-4c956ce6c0b6', ibe: '1640955785023-1854685dae05', campo: '1473968512647-3e447244af8f', prototipado: '1758387933125-5ac945b4e2cd', datos: '1551288049-bebda4e38f71', consultoria: '1542621334-a254cf47733d', web: '1515879218367-8466d910aaa4' };
    const box = document.createElement('div'); box.className = 'peek'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, show = 0;
    const loop = () => { x += (tx - x) * .14; y += (ty - y) * .14; box.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ((tx - x) * .05).toFixed(2) + 'deg)'; raf = show || Math.abs(tx - x) > .5 ? requestAnimationFrame(loop) : 0; };
    list.querySelectorAll('.svc-row').forEach(a => {
      const k = a.getAttribute('href').split('#')[1]; if (!F[k]) return; let img = null;
      a.addEventListener('pointerenter', () => { if (!img) { img = new Image(); img.alt = ''; img.className = 'photo'; img.src = 'assets/img/fotos/photo-' + F[k] + '-900x675.webp'; box.appendChild(img); } box.querySelectorAll('img').forEach(i => i.classList.toggle('on', i === img)); show = 1; box.classList.add('on'); if (!raf) loop(); });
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
