/* =========================================================================
   Integrity Research Program — Topografía generativa
   Curvas de nivel animadas (ruido de Perlin + marching squares) en canvas,
   con pausa fuera de pantalla, calidad adaptativa y modo estático para
   "reducir movimiento". Además: trayectoria Tierra → Kármán en el hero.
   ========================================================================= */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Ruido de Perlin 2D ---------- */
  const perm = new Uint8Array(512);
  (function seed(s) {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      const j = s % (i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  })(19243);
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y) => {
    switch (h & 7) {
      case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y;
      case 4: return x; case 5: return -x; case 6: return y; default: return -y;
    }
  };
  function noise(x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = perm[X] + Y, b = perm[X + 1] + Y;
    const l1 = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y));
    const l2 = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1));
    return l1 + v * (l2 - l1);
  }

  /* ---------- Componente de topografía ---------- */
  function Topo(canvas) {
    const mode = canvas.dataset.topo || 'hero';
    const vivo = mode === 'noche', soft = mode === 'soft' || vivo; // noche: curvas en movimiento con estrellas, para paneles oscuros
    const ctx = canvas.getContext('2d');
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    let W = 0, H = 0, cols = 0, rows = 0;
    let step = soft ? 18 : (isMobile ? 14 : 12);
    let field = null;
    let t = Math.random() * 100;
    let running = false, visible = true, raf = 0, last = 0;
    let costSamples = [], degraded = 0;
    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, a: 0, ta: 0 };

    // Picos (volcán) en coordenadas relativas
    const peaks = soft
      ? [{ x: 0.82, y: 0.55, r: 0.32, h: 0.9 }]
      : [{ x: 0.74, y: 0.46, r: 0.26, h: 1.25 }, { x: 0.93, y: 0.18, r: 0.16, h: 0.45 }];

    const estrellas = vivo ? Array.from({ length: 90 }, (_, i) => ({ x: (Math.sin(i * 127.1) * 43758.5453 % 1 + 1) % 1, y: (Math.sin(i * 311.7) * 24634.6345 % 1 + 1) % 1, r: .5 + (i % 7) / 7, f: i * 1.7 })) : [];
    const levels = [];
    const lv0 = -0.9, lv1 = soft ? 1.3 : 1.75, lvStep = soft ? 0.12 : 0.085;
    for (let v = lv0, i = 0; v <= lv1; v += lvStep, i++) levels.push({ v, index: i % 5 === 0 });

    const ink = soft ? 'rgba(16,18,16,0.10)' : 'rgba(16,18,16,0.13)';
    const inkIndex = soft ? 'rgba(16,18,16,0.20)' : 'rgba(16,18,16,0.26)';
    const greenLine = 'rgba(31,75,53,0.55)';

    function resize() {
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      allocate();
      draw();
    }
    function allocate() {
      cols = Math.ceil(W / step) + 1;
      rows = Math.ceil(H / step) + 1;
      field = new Float32Array(cols * rows);
    }

    function sample() {
      const s = 1 / (soft ? 420 : 340);
      const minDim = Math.min(W, H);
      const pR = 120 * 120;
      for (let j = 0; j < rows; j++) {
        const y = j * step;
        for (let i = 0; i < cols; i++) {
          const x = i * step;
          let v = 0.62 * noise(x * s + t * 0.05, y * s - t * 0.03)
                + 0.28 * noise(x * s * 2.1 + 7.3 - t * 0.04, y * s * 2.1 + 1.7)
                + 0.10 * noise(x * s * 4.3 + 3.1, y * s * 4.3 - t * 0.06);
          for (const p of peaks) {
            const dx = (x - p.x * W) / (p.r * minDim * 1.6), dy = (y - p.y * H) / (p.r * minDim * 1.6);
            v += p.h * Math.exp(-(dx * dx + dy * dy));
          }
          if (pointer.a > 0.001) {
            const dx = x - pointer.x, dy = y - pointer.y;
            v += pointer.a * 0.55 * Math.exp(-(dx * dx + dy * dy) / pR / 2.2);
          }
          field[j * cols + i] = v;
        }
      }
    }

    function contour(level, path) {
      const f = field;
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = f[j * cols + i], b = f[j * cols + i + 1];
          const c = f[(j + 1) * cols + i + 1], d = f[(j + 1) * cols + i];
          let idx = 0;
          if (a > level) idx |= 8; if (b > level) idx |= 4; if (c > level) idx |= 2; if (d > level) idx |= 1;
          if (idx === 0 || idx === 15) continue;
          const x = i * step, y = j * step;
          const top = () => [x + step * (level - a) / (b - a), y];
          const right = () => [x + step, y + step * (level - b) / (c - b)];
          const bottom = () => [x + step * (level - d) / (c - d), y + step];
          const left = () => [x, y + step * (level - a) / (d - a)];
          const seg = (p, q) => { path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]); };
          switch (idx) {
            case 1: case 14: seg(left(), bottom()); break;
            case 2: case 13: seg(bottom(), right()); break;
            case 3: case 12: seg(left(), right()); break;
            case 4: case 11: seg(top(), right()); break;
            case 5: seg(left(), top()); seg(bottom(), right()); break;
            case 6: case 9: seg(top(), bottom()); break;
            case 7: case 8: seg(left(), top()); break;
            case 10: seg(left(), bottom()); seg(top(), right()); break;
          }
        }
      }
    }

    function draw() {
      if (!field) return;
      const t0 = performance.now(), night = !!canvas.closest('[data-tone="night"]');
      sample();
      ctx.clearRect(0, 0, W, H);
      const pNormal = new Path2D(), pIndex = new Path2D();
      let pGreen = null;
      const greenLevel = levels[levels.length - 6];
      for (const L of levels) {
        if (!soft && L === greenLevel) { pGreen = new Path2D(); contour(L.v, pGreen); continue; }
        contour(L.v, L.index ? pIndex : pNormal);
      }
      ctx.lineWidth = 1; ctx.strokeStyle = night ? 'rgba(160,215,184,0.13)' : ink; ctx.stroke(pNormal);
      ctx.lineWidth = 1.25; ctx.strokeStyle = night ? 'rgba(170,225,195,0.32)' : inkIndex; ctx.stroke(pIndex);
      if (pGreen) { ctx.lineWidth = 1.25; ctx.strokeStyle = greenLine; ctx.stroke(pGreen); }
      if (vivo) for (const e of estrellas) { ctx.globalAlpha = .25 + .6 * (.5 + .5 * Math.sin(t * 4 * (.5 + e.r * .4) + e.f)); ctx.fillStyle = '#e9e7e0'; ctx.beginPath(); ctx.arc(e.x * W, e.y * H, e.r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
      return performance.now() - t0;
    }

    function frame(now) {
      raf = 0;
      if (!running || !visible) return;
      if (now - last >= 40 && !canvas.dataset.paused) { // ~25 fps: suficiente para un movimiento lento y fluido
        const dt = Math.min(80, now - last);
        last = now;
        t += dt * (vivo ? 0.0004 : 0.0011);
        pointer.x += (pointer.tx - pointer.x) * 0.12;
        pointer.y += (pointer.ty - pointer.y) * 0.12;
        pointer.a += (pointer.ta - pointer.a) * 0.06;
        const cost = draw();
        adapt(cost);
      }
      raf = requestAnimationFrame(frame);
    }

    // Calidad adaptativa: si un cuadro cuesta demasiado, se reduce la resolución;
    // si aun así es lento, se queda en un cuadro estático.
    function adapt(cost) {
      costSamples.push(cost);
      if (costSamples.length < 20) return;
      const avg = costSamples.reduce((s, c) => s + c, 0) / costSamples.length;
      costSamples = [];
      if (avg > 14) {
        degraded++;
        if (degraded > 2) { stop(); return; }
        step = Math.round(step * 1.35);
        allocate();
      }
    }

    function start() {
      if (reduceMotion || running) return;
      running = true; last = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    // Puntero: eleva suavemente el terreno bajo el cursor (solo escritorio)
    if (canHover && !soft && !reduceMotion) {
      const host = canvas.parentElement;
      host.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        pointer.tx = e.clientX - r.left; pointer.ty = e.clientY - r.top;
        if (pointer.x < -999) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
        pointer.ta = 1;
      });
      host.addEventListener('pointerleave', () => { pointer.ta = 0; });
    }

    let rt;
    const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(resize, 120); });
    ro.observe(canvas);
    resize();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      }).observe(canvas);
    }
    document.addEventListener('visibilitychange', () => {
      visible = !document.hidden;
      if (visible && running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });

    // Espera a que el navegador esté libre para no competir con la carga inicial
    const idle = window.requestIdleCallback || (cb => setTimeout(cb, 200));
    idle(start, { timeout: 900 });
  }

  /* ---------- Trayectoria del hero ---------- */
  function Trajectory(svg) {
    const path = svg.querySelector('.traj-path');
    const maskPath = svg.querySelector('.traj-mask');
    const nodes = [...svg.querySelectorAll('.traj-node')];
    const labels = [...svg.querySelectorAll('.traj-label-g')];
    if (!path || !maskPath) return;
    const len = path.getTotalLength();

    nodes.forEach((n, i) => {
      const at = parseFloat(n.dataset.at);
      const p = path.getPointAtLength(len * at);
      n.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      const lab = labels[i];
      if (lab) lab.setAttribute('transform', `translate(${(p.x + (lab.dataset.dx ? +lab.dataset.dx : 18)).toFixed(1)} ${(p.y + 4).toFixed(1)})`);
    });

    if (reduceMotion) {
      maskPath.style.strokeDasharray = 'none';
      nodes.concat(labels).forEach(el => el.classList.add('is-on'));
      return;
    }
    maskPath.style.strokeDasharray = `${len} ${len}`;
    maskPath.style.strokeDashoffset = `${len}`;
    const dur = 3200, delay = 500;
    let t0 = 0;
    const ease = x => 1 - Math.pow(1 - x, 3);
    const tick = now => {
      if (!t0) t0 = now;
      const p = Math.min(1, Math.max(0, (now - t0 - delay) / dur));
      const e = ease(p);
      maskPath.style.strokeDashoffset = `${len * (1 - e)}`;
      nodes.forEach((n, i) => {
        if (e >= parseFloat(n.dataset.at) - 0.01) { n.classList.add('is-on'); labels[i]?.classList.add('is-on'); }
      });
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  document.querySelectorAll('canvas[data-topo]').forEach(c => Topo(c));
  document.querySelectorAll('[data-trajectory]').forEach(s => Trajectory(s));
})();
