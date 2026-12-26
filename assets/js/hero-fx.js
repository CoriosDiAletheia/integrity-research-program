/* =========================================================================
   Integrity Research Program — Animación de cada encabezado interior
   <canvas data-hero-fx="datos|globo|ideas|senal|perdida">
   datos   Servicios: mediciones dispersas que terminan formando una curva
   globo   Ficha de GloCo (Proyectos): globo que sube, revienta en la meta y baja en paracaídas
   ideas   Bitácora: una luz que recorre una constelación (una estrella por artículo)
   senal   Contacto: tu pregunta viaja y vuelve la respuesta
   perdida Página 404: la señal se apaga antes de llegar
   Se coloca sola en el espacio libre junto al texto, se pausa fuera de
   pantalla y con "reducir movimiento" queda como una imagen fija.
   ========================================================================= */
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = a => 'rgba(143,208,170,' + clamp(a).toFixed(3) + ')', P = a => 'rgba(239,236,228,' + clamp(a).toFixed(3) + ')';
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

  /* Cada escena: { dura: segundos del ciclo, foto: segundo que se muestra sin movimiento,
     prepara(zona) → datos, dibuja(ctx, zona, datos, t) } */
  const ESCENAS = {
    datos: {
      dura: 14, foto: 9,
      prepara(z) {
        const R = rng(3301), n = Math.round(clamp(z.w / 3.4, 80, 250)), g = () => (R() + R() + R() + R() - 2) * .9;
        return Array.from({ length: n }, (_, i) => { const u = (i + R()) / n, lejos = R() > .94; return { u, e: g() * (lejos ? .3 : .055), lejos, x: R(), y: R(), p: R() * TAU, r: .9 + R() * 1.1 }; });
      },
      f: u => .8 - .56 * Math.exp(-Math.pow((u - .64) / .13, 2)) - .24 * Math.exp(-Math.pow((u - .3) / .1, 2)),
      dibuja(c, z, D, t) {
        const X = u => z.x + u * z.w, Y = v => z.y + v * z.h, suelta = smooth(12, 13.8, t);
        const traza = smooth(4.4, 7.4, t) * (1 - suelta), base = .9;
        // eje con marcas
        c.strokeStyle = P(.2); c.lineWidth = 1; c.beginPath(); c.moveTo(X(0), Y(base + .06)); c.lineTo(X(1), Y(base + .06));
        for (let i = 0; i <= 24; i++) { c.moveTo(X(i / 24), Y(base + .06)); c.lineTo(X(i / 24), Y(base + .06) + (i % 6 ? 4 : 9)); } c.stroke();
        // banda de confianza y curva ajustada
        if (traza > 0) {
          const m = 120, k = Math.max(2, Math.floor(m * smooth(4.4, 7.4, t))), al = 1 - suelta;
          c.beginPath(); for (let i = 0; i <= k; i++) c.lineTo(X(i / m), Y(this.f(i / m) - .075)); for (let i = k; i >= 0; i--) c.lineTo(X(i / m), Y(this.f(i / m) + .075)); c.closePath(); c.fillStyle = G(.1 * al); c.fill();
          c.beginPath(); for (let i = 0; i <= k; i++) c.lineTo(X(i / m), Y(this.f(i / m))); c.strokeStyle = G(.95 * al); c.lineWidth = 2; c.stroke();
          if (k < m) { c.fillStyle = G(al); dot(c, X(k / m), Y(this.f(k / m)), 3.4); }
        }
        for (const d of D) {
          const llega = smooth(1.4 + d.u * 2.2, 3.2 + d.u * 2.2, t) * (1 - suelta), w = 1 - llega;
          const x = mix(X(d.x) + Math.cos(t * .5 + d.p) * 7, X(d.u), llega), y = mix(Y(d.y * .92) + Math.sin(t * .6 + d.p) * 7, Y(clamp(this.f(d.u) + d.e, .02, .92)), llega);
          // los datos atípicos se quedan a la vista: círculo sin relleno
          if (d.lejos) { c.strokeStyle = P(.34 + .4 * llega); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 2.8, 0, TAU); c.stroke(); }
          else { c.fillStyle = P(.3 + .3 * llega + .1 * w * Math.sin(t + d.p)); dot(c, x, y, d.r); }
        }
      }
    },

    globo: {
      dura: 23, foto: 10.5,
      prepara() { const R = rng(8080); return Array.from({ length: 70 }, () => ({ a: R() * TAU, v: .4 + R(), s: R() })); },
      dibuja(c, z, D, t) {
        const suelo = z.y + z.h * .97, techo = z.y + z.h * .3, km = k => mix(suelo, techo, k / 35), chico = z.w < 420;
        const sube = clamp(t / 14), alt = 35 * (1 - Math.pow(1 - sube, 1.25)), baja = clamp((t - 14.3) / 6.9), kmH = t < 14 ? alt : 35 * (1 - (1 - Math.pow(1 - baja, 1.5)));
        const RX = a => z.x + z.w * (.3 + .36 * Math.pow(a / 35, .8)) + Math.sin(a * .33) * z.w * .035, CX = b => RX(35) + z.w * .2 * b + Math.sin(b * 9) * 6;
        const fin = 1 - smooth(21.4, 22.8, t), x = t < 14 ? RX(alt) : CX(baja), y = km(kmH);
        // capas de la atmósfera
        c.font = '400 11px "IBM Plex Mono", monospace'; c.lineWidth = 1; c.textAlign = 'right';
        [0, 12, 35].forEach(k => { const paso = kmH >= k - .2; c.strokeStyle = k === 0 ? P(.3) : G(paso ? .5 : .28); c.setLineDash(k ? [3, 7] : []); c.beginPath(); c.moveTo(z.x, km(k)); c.lineTo(z.x + z.w - 78, km(k)); c.stroke(); c.fillStyle = P(paso ? .8 : .55); c.fillText((k === 35 ? '30–35' : k) + ' km', z.x + z.w, km(k) + 4); });
        c.setLineDash([]);
        // recorrido
        c.setLineDash([2, 6]); c.strokeStyle = P(.42 * fin); c.beginPath();
        for (let i = 0; i <= 60; i++) { const a = Math.min(alt, 35) * i / 60; c.lineTo(RX(a), km(a)); } c.stroke();
        if (t > 14.3) { c.strokeStyle = G(.42 * fin); c.beginPath(); for (let i = 0; i <= 50; i++) { const b = baja * i / 50; c.lineTo(CX(b), km(35 * Math.pow(1 - b, 1.5))); } c.stroke(); }
        c.setLineDash([]);
        const r = mix(.055, .19, sube) * z.h, cuerda = clamp(z.h * .1, 18, 34), bal = Math.sin(t * 1.3) * 3;
        if (t < 14) { // globo de anillos punteados que se expande al subir
          const by = y - cuerda - r * 1.08;
          c.fillStyle = 'rgba(12,16,14,.72)'; c.beginPath(); c.ellipse(x, by, r, r * 1.1, 0, 0, TAU); c.fill();
          for (let i = 1; i < 15; i++) { const f = i / 15 * Math.PI, rx = Math.sin(f) * r * (f > 1.9 ? 1 - (f - 1.9) * .16 : 1), ry = by - Math.cos(f) * r * 1.1; c.setLineDash([1.6, 2.6]); c.lineDashOffset = -t * 5; c.strokeStyle = i % 5 ? P(.72) : G(1); c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, ry, rx, rx * .2, 0, 0, TAU); c.stroke(); }
          c.setLineDash([]); c.strokeStyle = P(.6); c.lineWidth = 1; c.beginPath(); c.moveTo(x, by + r * 1.1); c.quadraticCurveTo(x + bal, y - cuerda * .5, x + bal * .6, y - 4); c.stroke();
        } else {
          const b = clamp((t - 14) / 1.4); if (b < 1) for (const d of D) { c.fillStyle = P((1 - b) * .9); const q = r * (1 + d.v * 1.5 * (1 - Math.pow(1 - b, 3))); dot(c, RX(35) + Math.cos(d.a) * q, km(35) - cuerda - r + Math.sin(d.a) * q + b * b * 24, .7 + d.s * 1.2); }
          const o = smooth(14.2, 15.2, t), pr = 17 * o, py = y - 24; // paracaídas
          c.strokeStyle = G(fin); c.lineWidth = 1.5; c.beginPath(); c.arc(x, py, pr, Math.PI, TAU); c.closePath(); c.fillStyle = G(.16 * fin); c.fill(); c.stroke();
          c.strokeStyle = P(.5 * fin); c.lineWidth = 1; c.beginPath(); for (const s of [-1, -.35, .35, 1]) { c.moveTo(x + s * pr, py); c.lineTo(x, y - 4); } c.stroke();
        }
        const cx = t < 14 ? x + bal * .6 : x; c.fillStyle = P(fin); c.fillRect(cx - 5, y - 4, 10, 8); c.fillStyle = G(fin); c.fillRect(cx - 2, y - 1.5, 4, 3);
        if (!chico) { c.textAlign = 'left'; c.fillStyle = G(fin); c.fillText(kmH.toFixed(1) + ' km', cx + 16, y + 4); }
      }
    },

    ideas: {
      dura: 15, foto: 10,
      prepara(z) {
        const n = clamp((window.IRP_POSTS || []).length || 8, 5, 14), R = rng(515), N = [];
        for (let i = 0; i < n; i++) { const u = (i + .5) / n; N.push({ x: z.x + z.w * (.03 + .94 * u), y: z.y + z.h * (.5 + (i % 2 ? .26 : -.24) + (R() - .5) * .34), r: 2.2 + R() * 1.6 }); }
        const L = N.slice(1).map((b, i) => [i, i + 1]); for (let i = 0; i + 2 < n; i += 3) L.push([i, i + 2]);
        const polvo = Array.from({ length: Math.round(clamp(z.w / 9, 34, 110)) }, () => ({ x: z.x + R() * z.w, y: z.y + R() * z.h, s: R(), p: R() * TAU }));
        return { N, L, polvo };
      },
      dibuja(c, z, D, t) {
        const n = D.N.length, paso = 8.5 / n, apaga = 1 - smooth(12.6, 14.8, t), Q = i => ({ x: D.N[i].x + Math.sin(t * .5 + i * 2) * 3, y: D.N[i].y + Math.cos(t * .45 + i) * 3 });
        const luz = i => smooth(.6 + i * paso, 1.3 + i * paso, t) * apaga, cabeza = (t - .95) / paso, hi = Math.floor(cabeza);
        const foco = cabeza > 0 && hi < n - 1 ? (() => { const a = Q(hi), b = Q(hi + 1), k = smooth(0, 1, cabeza - hi); return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }; })() : null;
        for (const s of D.polvo) { const cerca = foco ? Math.exp(-(Math.pow(s.x - foco.x, 2) + Math.pow(s.y - foco.y, 2)) / 9000) : 0; c.fillStyle = cerca > .15 ? G(.3 + cerca * .7) : P(.16 + .2 * s.s + .08 * Math.sin(t * 1.2 + s.p)); dot(c, s.x, s.y, .6 + s.s * .9 + cerca); }
        c.lineWidth = 1;
        for (const [a, b] of D.L) {
          const A = Q(a), B = Q(b), k = b - a === 1 ? clamp(cabeza - a) : luz(b);
          c.setLineDash([2, 6]); c.strokeStyle = P(.16); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); c.setLineDash([]);
          if (k > 0) { const e = b - a === 1 ? smooth(0, 1, k) : k; c.strokeStyle = G((b - a === 1 ? .75 : .28) * apaga); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(mix(A.x, B.x, e), mix(A.y, B.y, e)); c.stroke(); }
        }
        D.N.forEach((d, i) => { const q = Q(i), l = luz(i);
          if (l > 0) { const h = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 30); h.addColorStop(0, G(.42 * l)); h.addColorStop(1, G(0)); c.fillStyle = h; c.fillRect(q.x - 30, q.y - 30, 60, 60); }
          c.fillStyle = l > .5 ? P(1) : P(.45 + l * .5); dot(c, q.x, q.y, d.r + l * 1.4);
          c.strokeStyle = G(.7 * l); c.beginPath(); c.moveTo(q.x - 11 * l, q.y); c.lineTo(q.x + 11 * l, q.y); c.moveTo(q.x, q.y - 11 * l); c.lineTo(q.x, q.y + 11 * l); c.stroke(); });
        if (foco) { c.fillStyle = G(1); dot(c, foco.x, foco.y, 3.4); }
      }
    },

    senal: {
      dura: 11, foto: 2.3, prepara: () => null,
      dibuja(c, z, D, t, perdida) {
        const m = Math.min(46, z.w * .12), A = [z.x + m, z.y + z.h * .68], B = [z.x + z.w - m, z.y + z.h * .34], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, amp = Math.min(z.h * .24, 74);
        const ida = clamp((t - .5) / 3.6), vuelta = perdida ? 0 : clamp((t - 5.4) / 3.6), activa = t < 4.6 ? ida : vuelta, regreso = t >= 4.6, hd = (regreso ? 1 - vuelta : ida) * L, viva = (activa > 0 && activa < 1 ? 1 : 0) * smooth(0, .08, activa) * (perdida ? 1 - smooth(.35, .7, activa) : 1 - smooth(.94, 1, activa)), sg = Math.max(46, L * .11);
        for (let s = 0; s <= L;) {
          const e = Math.exp(-Math.pow((s - hd) / sg, 2)) * viva, d = e * amp * Math.sin(s * .085 - t * 5), x = A[0] + dx * s / L + nx * d, y = A[1] + dy * s / L + ny * d;
          const corte = perdida ? 1 - smooth(.45, .8, s / L) * .85 : 1;
          c.fillStyle = e > .03 ? (regreso ? G(.35 + e) : P(.35 + e)) : P(.24 * corte); dot(c, x, y, .9 + e * .8);
          s += mix(4.5, 1.1, clamp(e * 2.2)); // más puntos donde la onda es alta: se lee como un trazo
        }
        const punto = ([x, y], verde, t0) => {
          const k = clamp((t - t0) / 1.9);
          for (let i = 0; i < 3; i++) { const q = clamp(k * 1.5 - i * .22); if (q > 0 && q < 1) { c.strokeStyle = (verde ? G : P)(.75 * (1 - q)); c.lineWidth = 1.3; c.beginPath(); c.arc(x, y, 9 + q * 44, 0, TAU); c.stroke(); } }
          c.strokeStyle = (verde ? G : P)(.55); c.lineWidth = 1; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.stroke(); c.fillStyle = (verde ? G : P)(1); dot(c, x, y, 3.6);
        };
        punto(A, false, t < 5 ? .1 : 8.9); if (perdida) { c.setLineDash([2, 5]); c.strokeStyle = P(.4); c.beginPath(); c.arc(B[0], B[1], 9, 0, TAU); c.stroke(); c.setLineDash([]); } else punto(B, true, t < 5 ? 4 : 5.2);
      }
    }
  };
  ESCENAS.perdida = { dura: 7, foto: 1.9, prepara: () => null, dibuja(c, z, D, t) { ESCENAS.senal.dibuja(c, z, D, t, true); } };

  document.querySelectorAll('canvas[data-hero-fx]').forEach(canvas => {
    const E = ESCENAS[canvas.dataset.heroFx], hero = canvas.closest('.page-hero') || canvas.closest('[data-fx-caja]'); if (!E || !hero) return;
    const h1 = hero.querySelector('h1'), lado = hero.querySelector('.page-hero__aside'), caja = hero.querySelector('.container') || hero, c = canvas.getContext('2d');
    let W = 0, H = 0, z = null, datos = null, visto = true, raf = 0, ultimo = 0, t = 0, dpr = 1, lentos = 0;

    // Zona libre: a la derecha del título y por encima del texto lateral
    function acomoda() {
      const r = canvas.getBoundingClientRect(); if (!r.width) return;
      W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, lentos > 40 ? 1 : 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const k = getComputedStyle(caja), b = caja.getBoundingClientRect(), izq = b.left - r.left + parseFloat(k.paddingLeft), der = b.right - r.left - parseFloat(k.paddingRight);
      if (getComputedStyle(canvas).position === 'absolute' && lado) {
        const t1 = h1.getBoundingClientRect(), l = lado.getBoundingClientRect(), x = t1.right - r.left + 40;
        z = { x, y: 36, w: Math.max(180, der - x), h: Math.max(170, l.top - r.top - 36 - 40) };
      } else if (caja === hero) z = { x: 0, y: 8, w: W, h: H - 16 }; // panel suelto, sin contenedor
      else z = { x: izq, y: 8, w: der - izq, h: H - 16 };
      datos = E.prepara(z); pinta();
    }
    function pinta() {
      if (!z) return; const s = reduce ? E.foto : t % E.dura;
      c.clearRect(0, 0, W, H); c.save(); c.lineCap = c.lineJoin = 'round'; E.dibuja(c, z, datos, s); c.restore();
    }
    function cuadro(ahora) {
      raf = 0; if (!visto || document.hidden) { ultimo = 0; return; }
      const d = ahora - ultimo; if (ultimo && d > 34 && d < 200 && ++lentos === 41) acomoda();
      if (ultimo) t += Math.min(80, d) / 1000; ultimo = ahora; pinta(); raf = requestAnimationFrame(cuadro);
    }
    const anda = () => { if (!reduce && visto && !raf && !document.hidden) raf = requestAnimationFrame(cuadro); };
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(acomoda, 100); }).observe(hero);
    document.addEventListener('irp:lang', () => setTimeout(acomoda, 60));
    new IntersectionObserver(([e]) => { visto = e.isIntersecting; anda(); }).observe(canvas);
    document.addEventListener('visibilitychange', anda);
    acomoda(); anda(); setTimeout(acomoda, 1600); // al terminar de entrar los textos
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(acomoda);
  });
})();
