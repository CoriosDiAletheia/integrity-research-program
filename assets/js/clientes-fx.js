/* =========================================================================
   Integrity Research Program — movimiento de las páginas de clientes.
   Solo presentación: observa qué bloques muestran clientes.js y admin.js
   (clase "oculto") y los anima. No lee ni cambia datos de pago.
   Si GSAP o Lenis no cargan, o hay "reducir movimiento", todo queda visible.
   ========================================================================= */
(function () {
  'use strict';
  const gsap = window.gsap;
  if (!gsap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(...[window.ScrollTrigger, window.SplitText, window.DrawSVGPlugin].filter(Boolean));
  gsap.defaults({ ease: 'expo.out', duration: 1 });

  /* ---------- Desplazamiento suave (solo con ratón o trackpad) ---------- */
  if (window.Lenis && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const lenis = new window.Lenis({ lerp: 0.12, anchors: true });
    if (window.ScrollTrigger) lenis.on('scroll', window.ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    // El menú móvil bloquea el desplazamiento de la página
    new MutationObserver(() => (document.body.classList.contains('menu-open') ? lenis.stop() : lenis.start()))
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  const visible = (el) => !el.classList.contains('oculto');
  const entrar = (els, extra = {}) => els.length && gsap.from(els, { y: 26, autoAlpha: 0, stagger: 0.07, clearProps: 'transform,opacity,visibility', ...extra });

  /* ---------- Entrada de la tarjeta ---------- */
  document.querySelectorAll('[data-fx="tarjeta"]').forEach((t) => {
    gsap.from(t, { y: 60, rotationX: -10, transformPerspective: 1200, transformOrigin: '50% 100%', autoAlpha: 0, duration: 1.4, delay: 0.25, clearProps: 'all' });
  });
  entrar(document.querySelectorAll('.garantias li'), { delay: 0.6 });

  /* ---------- Qué hacer cuando aparece cada bloque ---------- */
  const monto = (el) => {
    if (!el || !window.SplitText || !el.textContent) return;
    // Las cifras suben ya completas: nunca se muestra un monto distinto al real.
    const s = new window.SplitText(el, { type: 'chars', mask: 'chars' });
    gsap.from(s.chars, { yPercent: 110, stagger: 0.028, duration: 0.9, delay: 0.15, onComplete: () => s.revert() });
  };
  const sello = (el) => {
    const svg = el.querySelector('.sello');
    if (!svg || !window.DrawSVGPlugin) return;
    gsap.timeline()
      .from(svg.querySelectorAll('.sello__orbita'), { drawSVG: '0%', duration: 1.5, stagger: 0.14, ease: 'power3.inOut' })
      .from(svg.querySelector('.sello__marca'), { drawSVG: '0%', duration: 0.7, ease: 'power2.out' }, '-=0.45')
      .from(svg.querySelectorAll('.sello__nodo'), { scale: 0, transformOrigin: '50% 50%', stagger: 0.08, duration: 0.6, ease: 'back.out(3)' }, '-=0.5');
  };
  const proyectos = (raiz) => {
    raiz.querySelectorAll('.barra > span').forEach((b) => gsap.from(b, {
      width: 0, duration: 1.6, ease: 'power3.out', scrollTrigger: window.ScrollTrigger && { trigger: b.parentElement, start: 'top 92%' }
    }));
  };
  const alAparecer = (el) => {
    entrar([...el.children].filter((c) => visible(c) && !c.matches('.monto, .sello')));
    monto(el.querySelector('.monto'));
    sello(el);
    if (el.matches('[data-panel]')) proyectos(el);
  };

  document.querySelectorAll('[data-detalle], [data-ok], [data-oxxo], [data-pendiente], [data-entrar], [data-panel], [data-vista]').forEach((el) => {
    let antes = visible(el);
    if (antes) alAparecer(el);
    new MutationObserver(() => {
      const ahora = visible(el);
      if (ahora && !antes) alAparecer(el);
      antes = ahora;
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  // Avisos que aparecen después (error, enviado, guardado)
  document.querySelectorAll('.aviso').forEach((el) => {
    let antes = visible(el);
    new MutationObserver(() => {
      const ahora = visible(el);
      if (ahora && !antes) gsap.from(el, { y: 10, autoAlpha: 0, duration: 0.5, clearProps: 'all' });
      antes = ahora;
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  // Métricas del panel: se pintan después de pedirlas al servidor
  const metricas = document.querySelector('[data-metricas]');
  if (metricas) {
    new MutationObserver(() => {
      entrar(metricas.querySelectorAll('.kpi'), { stagger: 0.05 });
      const barras = metricas.querySelectorAll('.serie > span');
      if (barras.length) gsap.from(barras, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.9, stagger: { amount: 0.5 }, clearProps: 'transform' });
    }).observe(metricas, { childList: true });
  }
})();
