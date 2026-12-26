/* =========================================================================
   Integrity Research Program — JS base
   Encabezado/pie compartidos, idioma ES/EN, animaciones de entrada,
   interacciones de navegación y componentes ligeros.
   ========================================================================= */
(function () {
  'use strict';

  /* ---------- Configuración editable (datos de contacto de ejemplo) ---------- */
  const CONFIG = {
    email: 'integrity.innovate@gmail.com',
    phone: '+52 312 200 7068',
    phoneHref: '+523122007068',
    whatsappNumber: '523122007068',               // formato internacional sin "+" para wa.me
    // Gmail en la web: funciona dentro de vistas incrustadas, donde mailto: suele fallar
    emailHref: 'https://mail.google.com/mail/?view=cm&fs=1&to=integrity.innovate@gmail.com',
    whatsapp: 'https://wa.me/523122007068?text=' + encodeURIComponent('Hola, Integrity Research Program. Me gustaría más información.'),
    city: 'Colima, México',
    // Sistema de clientes y cobros (ver IMPLEMENTAR.md). Mientras apiBase esté vacío,
    // las páginas de pago y portal muestran un aviso y no se envía ninguna medición.
    apiBase: 'https://integrity-api.integrity-servidor.workers.dev',
    turnstileSiteKey: '',                          // llave pública de Cloudflare Turnstile (anti-spam)
    whatsappClientes: '523122007068'               // WhatsApp para pagos y portal (contenido nuevo)
  };
  window.IRP_CONFIG = CONFIG;

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Logo (trazado optimizado del logotipo original) ---------- */
  const LOGO = {
    viewBox: '0 0 154.8 580.9',
    top: 'M25.8 10L40 11L53.1 13.1L63.2 16L71.8 20L80.9 26L88.2 32.8L94.4 41L99.6 50.8L102.8 59.3L105.5 68.9L107.9 79.6L110 92.2L113 118.5L118.8 184.6L121.3 204.2L124.3 221.6L127.9 238L132.2 252.8L136.2 264L143.8 280.8L144.8 284.1L144.4 285.1L143.5 285.8L139 285.9L128.4 284.3L113.1 281.2L90.4 275.3L78.8 271.4L68.7 267.4L61.2 263.8L54.3 260.1L48.4 256.3L43.4 252.4L39.8 249L37.2 245.6L34.1 240.6L31.5 235.2L28.8 228L26.5 219.7L24.5 210.4L22.9 199.6L20.5 172.5L19 136.6L18.3 81.8L18.9 50.5L20 37L21.5 25.3L23.6 15.9L25.8 10Z',
    bot: 'M129 570.9L114.8 569.9L101.7 567.8L91.6 564.9L83 560.9L73.8 554.9L66.5 548.1L60.3 539.9L55.2 530L52 521.6L49.3 512L46.9 501.4L44.8 488.7L41.8 462.1L36 396.4L33.5 376.7L30.5 359.4L26.9 342.9L22.6 328.2L18.6 316.9L11 300.2L10 296.9L10.4 295.8L11.3 295.2L15.7 295.1L26.4 296.6L41.5 299.7L64.4 305.6L76 309.5L86.1 313.6L100.4 320.8L106.4 324.6L111.4 328.6L115 331.9L117.6 335.4L120.7 340.3L123.3 345.7L126 353L128.3 361.2L130.3 370.8L131.9 381.5L134.3 408.7L135.8 444.9L136.5 498.9L135.9 530.5L134.8 544L133.3 555.7L131.2 565.1L129 570.9Z'
  };
  const logoSVG = (cls = 'wordmark__mark') =>
    `<svg class="${cls}" viewBox="${LOGO.viewBox}" aria-hidden="true" focusable="false"><path class="piece-top" d="${LOGO.top}"/><path class="piece-bot" d="${LOGO.bot}"/></svg>`;
  window.IRP_LOGO = { LOGO, logoSVG };

  const ARROW = '<svg class="arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg>';
  window.IRP_ARROW = ARROW;
  const WA = '<svg class="send__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.6l-4.5.9z"/><path d="M9 8.6c.3 2.6 2.2 4.8 4.9 5.6l1.3-1.2 1.9.9c-.3 1.2-1.3 1.9-2.6 1.7C10.7 15 8 12.3 7.5 8.6c-.2-1.2.6-2.2 1.7-2.5l.9 1.9z"/></svg>';

  const t = (es, en) => `<span lang="es">${es}</span><span lang="en">${en}</span>`;

  /* ---------- Navegación ---------- */
  const NAV = [
    { id: 'inicio', href: 'index.html', es: 'Inicio', en: 'Home' },
    { id: 'servicios', href: 'servicios.html', es: 'Servicios', en: 'Services' },
    { id: 'proyectos', href: 'proyectos.html', es: 'Proyectos', en: 'Projects' },
    { id: 'investigaciones', href: 'investigaciones.html', es: 'Investigaciones', en: 'Research' },
    { id: 'blog', href: 'blog.html', es: 'Bitácora', en: 'Journal' },
    { id: 'nosotros', href: 'nosotros.html', es: 'Nosotros', en: 'About' },
    { id: 'contacto', href: 'contacto.html', es: 'Contacto', en: 'Contact' }
  ];
  // Lo que busca quien ya es cliente. Sale en el encabezado, en el menú del celular y en el pie
  const CLIENTES = [
    { href: 'portal.html', es: 'Portal de clientes', en: 'Client portal', des: 'Avance, entregables y pagos', den: 'Progress, deliverables and payments' },
    { href: 'guia-de-inicio.html', es: 'Guía de inicio', en: 'Onboarding guide', des: 'Cómo trabajamos, paso a paso', den: 'How we work, step by step' },
    { href: 'terminos.html', es: 'Términos del servicio', en: 'Terms of service', des: 'Pagos, cancelaciones y resultados', den: 'Payments, cancellations and results' },
    { href: 'aviso-de-privacidad.html', es: 'Aviso de privacidad', en: 'Privacy notice', des: 'Qué hacemos con tus datos', den: 'What we do with your data' }
  ];
  const page = document.body.dataset.page || '';

  const wordmark = () => `
    <a class="wordmark" href="index.html" aria-label="Integrity Research Program">
      ${logoSVG()}
      <span class="wordmark__text" aria-hidden="true">
        <span class="wordmark__name">INTEGRITY</span>
        <span class="wordmark__sub">RESEARCH PROGRAM</span>
      </span>
    </a>`;

  const langToggle = () => `
    <button class="lang-toggle" type="button" data-lang-toggle aria-label="Cambiar idioma / Change language">
      <span class="lt-es">ES</span><span class="lt-en">EN</span>
    </button>`;

  function renderHeader() {
    const el = document.querySelector('[data-site-header]');
    if (!el) return;
    el.innerHTML = `
      <div class="container site-header__inner">
        ${wordmark()}
        <nav class="nav" aria-label="Principal">
          <ul class="nav__list">
            ${NAV.slice(1).map(n => `<li><a class="nav__link" href="${n.href}" ${n.id === page ? 'aria-current="page"' : ''}>${t(n.es, n.en)}</a></li>`).join('')}
          </ul>
        </nav>
        <div class="header-actions">
          <details class="cli" data-cli>
            <summary>${t('Clientes', 'Clients')}</summary>
            <div class="cli__lista">${CLIENTES.map(c => `<a href="${c.href}"><b>${t(c.es, c.en)}</b><small>${t(c.des, c.den)}</small></a>`).join('')}</div>
          </details>
          ${langToggle()}
          <a class="btn btn--primary btn--sm header-cta" href="contacto.html">${t('Cuéntanos tu idea', 'Tell us your idea')}${ARROW}</a>
          <button class="menu-btn" type="button" aria-expanded="false" aria-controls="mobile-menu" data-menu-btn>
            <span></span><span></span><span class="sr-only" data-menu-txt>${t('Abrir menú', 'Open menu')}</span>
          </button>
        </div>
      </div>`;

    const menu = document.createElement('div');
    menu.className = 'mobile-menu';
    menu.id = 'mobile-menu';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Menú');
    menu.setAttribute('data-en-aria-label', 'Menu');
    menu.innerHTML = `
      <ul class="mobile-menu__list">
        ${NAV.map((n, i) => `<li><a class="mobile-menu__link" href="${n.href}" ${n.id === page ? 'aria-current="page"' : ''}><small>0${i + 1}</small>${t(n.es, n.en)}</a></li>`).join('')}
      </ul>
      <div class="mobile-menu__foot">
        <a class="btn btn--primary" href="contacto.html">${t('Cuéntanos tu idea', 'Tell us your idea')}${ARROW}</a>
        <a class="btn btn--ghost" href="${CONFIG.whatsapp}" target="_blank" rel="noopener">${WA}WhatsApp ${CONFIG.phone}</a>
        <p class="mono muted" data-contact="email">${CONFIG.email}</p>
        <div class="mobile-menu__cli"><p>${t('¿Ya eres cliente?', 'Already a client?')}</p>${CLIENTES.map(c => `<a href="${c.href}">${t(c.es, c.en)}</a>`).join('')}</div>
      </div>`;
    document.body.appendChild(menu);
  }

  function renderFooter() {
    const el = document.querySelector('[data-site-footer]');
    if (!el) return;
    const year = new Date().getFullYear();
    el.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-id">
            ${wordmark()}
            <p class="muted maxw-s">${t(
              'Iniciativa independiente de investigación aplicada. Estudios, prototipos, análisis de datos y sitios web, desde Colima.',
              'Independent applied research initiative. Studies, prototypes, data analysis and websites, from Colima.'
            )}</p>
            <div class="footer-sign">
              <p class="serif footer-sign__motto">Ad Astra</p>
              <p class="footer-sign__by">${t('Detrás de Integrity', 'Behind Integrity')}</p>
              <p class="footer-sign__name"><a class="nombre" href="victor-quintero.html">Victor Quintero</a> <span class="role">${t('Fundador', 'Founder')}</span></p>
            </div>
          </div>
          <div class="footer-nav">
            <p class="footer-title">${t('Navegación', 'Navigate')}</p>
            <ul class="footer-links">
              ${NAV.map(n => `<li><a href="${n.href}">${t(n.es, n.en)}</a></li>`).join('')}
              <li><a href="https://coriosdialetheia.github.io/mis-paginas-web/reales/tenacity-telescope/">Tenacity Telescope</a></li>
            </ul>
          </div>
          <div class="footer-svc">
            <p class="footer-title">${t('Servicios', 'Services')}</p>
            <ul class="footer-links">
              <li><a href="servicios.html#mira">${t('Estudio corto (MIRA)', 'Short study (MIRA)')}</a></li>
              <li><a href="servicios.html#terreno">${t('Estudio de terreno', 'Land study')}</a></li>
              <li><a href="servicios.html#prototipado">${t('Diseño y prototipado', 'Design & prototyping')}</a></li>
              <li><a href="servicios.html#datos">${t('Análisis de datos', 'Data analysis')}</a></li>
              <li><a href="servicios.html#web">${t('Sitios web', 'Websites')}</a></li>
              <li><a href="servicios.html#ibe">${t('Investigación bajo encargo', 'Commissioned research')}</a></li>
              <li><a href="portafolio.html">${t('Portafolio web', 'Web portfolio')}</a></li>
            </ul>
          </div>
          <div class="footer-con">
            <p class="footer-title">${t('Contacto', 'Contact')}</p>
            <ul class="footer-links">
              <li><a href="${CONFIG.emailHref}" data-contact="email">${CONFIG.email}</a></li>
              <li><a href="${CONFIG.whatsapp}" data-contact="phone">${CONFIG.phone}</a></li>
              <li class="muted">${t(CONFIG.city, 'Colima, Mexico')}</li>
              <li class="muted">${t('Mar–Sáb · 9:00–18:00', 'Tue–Sat · 9:00–18:00')}</li>
            </ul>
          </div>
        </div>
        <div class="footer-word" aria-hidden="true">Integrity</div>
        <p class="footer-sub" aria-hidden="true">Research Program</p>
        <div class="footer-bottom muted">
          <span>© ${year} Integrity Research Program · ${t('Uniendo mentes, conectando saberes, expandiendo horizontes.', 'Uniting minds, connecting knowledge, expanding horizons.')}</span>
          <span>${t('Fotos y videos: Pexels y NASA · Relieve: INEGI y SRTM', 'Photos and video: Pexels and NASA · Terrain: INEGI and SRTM')}</span>
          <span class="footer-legal"><a href="portal.html">${t('Portal de clientes', 'Client portal')}</a> · <a href="guia-de-inicio.html">${t('Guía de inicio', 'Onboarding guide')}</a> · <a href="terminos.html">${t('Términos', 'Terms')}</a> · <a href="aviso-de-privacidad.html">${t('Aviso de privacidad', 'Privacy notice')}</a></span>
        </div>
      </div>`;
  }

  /* ---------- Palabra gigante del pie: ajusta al ancho del contenedor ---------- */
  function fitFooterWord() {
    const w = document.querySelector('.footer-word');
    if (!w) return;
    const fit = () => {
      const target = w.parentElement.clientWidth - parseFloat(getComputedStyle(w.parentElement).paddingLeft) * 2;
      w.style.fontSize = '100px';
      const natural = w.scrollWidth;
      if (natural) w.style.fontSize = `${Math.floor((100 * target) / natural)}px`;
    };
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fit, 150); });
  }

  /* ---------- Idioma ---------- */
  const ATTRS = ['alt', 'aria-label', 'placeholder', 'title', 'content'];
  function applyLang(lang) {
    doc.setAttribute('data-lang', lang);
    doc.lang = lang;
    try { localStorage.setItem('irp-lang', lang); } catch (e) { /* almacenamiento no disponible */ }
    ATTRS.forEach(a => {
      document.querySelectorAll(`[data-en-${a}]`).forEach(el => {
        if (!el.hasAttribute(`data-es-${a}`)) el.setAttribute(`data-es-${a}`, el.getAttribute(a) || '');
        el.setAttribute(a, el.getAttribute(`data-${lang}-${a}`));
      });
    });
    const b = document.body;
    if (b.dataset.titleEn) {
      if (!b.dataset.titleEs) b.dataset.titleEs = document.title;
      document.title = lang === 'en' ? b.dataset.titleEn : b.dataset.titleEs;
    }
    document.dispatchEvent(new CustomEvent('irp:lang', { detail: lang }));
  }
  window.IRP_LANG = () => doc.getAttribute('data-lang') || 'es';

  function bindLang() {
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-lang-toggle]');
      if (!btn) return;
      applyLang(window.IRP_LANG() === 'en' ? 'es' : 'en');
    });
    applyLang(window.IRP_LANG());
  }

  /* ---------- Encabezado: estado al desplazar ---------- */
  function bindHeader() {
    const header = document.querySelector('[data-site-header]');
    if (!header) return;
    let lastY = window.scrollY, ticking = false;
    const update = () => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 8);
      const goingDown = y > lastY + 4, goingUp = y < lastY - 4;
      if (goingDown && y > 160 && !document.body.classList.contains('menu-open')) header.classList.add('is-hidden');
      else if (goingUp || y < 160) header.classList.remove('is-hidden');
      if (Math.abs(y - lastY) > 4) lastY = y;
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update();
  }

  /* ---------- Desplegable «Clientes»: se cierra al salir, con Escape o al hacer clic fuera ---------- */
  function bindClientes() {
    const d = document.querySelector('[data-cli]'); if (!d) return;
    document.addEventListener('click', e => { if (d.open && !d.contains(e.target)) d.open = false; });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { d.open = false; d.querySelector('summary').focus(); } });
    d.addEventListener('focusout', e => { if (e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false; });
    window.addEventListener('scroll', () => { if (d.open) d.open = false; }, { passive: true });
  }

  /* ---------- Menú móvil ---------- */
  function bindMenu() {
    const btn = document.querySelector('[data-menu-btn]');
    const menu = document.getElementById('mobile-menu');
    if (!btn || !menu) return;
    const setOpen = open => {
      btn.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      btn.querySelector('[data-menu-txt]').innerHTML = open ? t('Cerrar menú', 'Close menu') : t('Abrir menú', 'Open menu');
      // Con el menú abierto, el teclado y los lectores de pantalla no salen a la página de atrás
      document.querySelectorAll('main, .site-footer, .skip-link').forEach(e => { e.inert = open; });
      if (open) setTimeout(() => menu.querySelector('a')?.focus(), 60);
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); btn.focus(); }
    });
    menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    window.addEventListener('resize', () => { if (window.innerWidth >= 1024) setOpen(false); });
  }

  /* ---------- División de texto en palabras ---------- */
  function splitWords(root) {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const outer = document.createElement('span');
            outer.className = 'split-word';
            const inner = document.createElement('span');
            inner.textContent = p;
            inner.style.setProperty('--i', i++);
            outer.appendChild(inner);
            frag.appendChild(outer);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          if (child.hasAttribute('lang')) i = 0; // reinicia el escalonado por idioma
          walk(child);
        }
      });
    };
    walk(root);
  }

  /* ---------- Revelado al entrar en pantalla ---------- */
  function bindReveal() {
    document.querySelectorAll('[data-split]').forEach(splitWords);
    const targets = document.querySelectorAll('[data-reveal], [data-split], [data-reveal-group]');
    // Escalonado automático en grupos
    document.querySelectorAll('[data-reveal-group]').forEach(g => {
      [...g.querySelectorAll('[data-reveal]')].forEach((el, idx) => {
        if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${idx * 70}ms`);
      });
    });
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('is-in'));
      return;
    }
    const pending = new Set(targets);
    const esFoto = el => el.dataset.reveal === 'media';
    const reveal = el => {
      // Si ya subió a media pantalla (enlace interno o desplazamiento rápido) aparece completo, sin animarse tarde
      const alto = el.getBoundingClientRect().top / window.innerHeight;
      if (listo && (alto < (esFoto(el) ? .62 : .4) || (esFoto(el) && prisa() > 3))) el.classList.add('ya');
      else if (listo && esFoto(el)) enCurso.push([el, performance.now() + 900]);
      el.classList.add('is-in'); pending.delete(el); io.unobserve(el); ioFotos.unobserve(el);
    };
    // Fotos que se están descubriendo: si un desplazamiento rápido las alcanza, se completan en ese momento
    let enCurso = [], y0 = window.scrollY, t0 = 0, vel = 0;
    window.addEventListener('scroll', () => {
      const t = performance.now(), d = t - t0;
      if (d > 12) { vel = Math.abs(window.scrollY - y0) / d; y0 = window.scrollY; t0 = t; }
      if (enCurso.length) enCurso = enCurso.filter(([el, fin]) => { if (t > fin) return false; if (el.getBoundingClientRect().top >= window.innerHeight * .6) return true; el.classList.add('ya'); return false; });
    }, { passive: true });
    const prisa = () => (performance.now() - t0 < 160 ? vel : 0); // px por milisegundo
    let listo = false; setTimeout(() => { listo = true; }, 1600); // la entrada inicial de la página sí se anima completa
    const ver = entries => entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
    const io = new IntersectionObserver(ver, { rootMargin: '0px 0px 2% 0px', threshold: 0 });
    // Las fotos empiezan justo antes de asomarse: al llegar a media pantalla ya están completas
    const ioFotos = new IntersectionObserver(ver, { rootMargin: '0px 0px 14% 0px', threshold: 0 });
    targets.forEach(el => (esFoto(el) ? ioFotos : io).observe(el));

    // Respaldo: si el observador no responde (navegadores antiguos, vistas
    // incrustadas, elementos recortados), se revela por posición en pantalla.
    // Así ningún contenido —sobre todo las fotos— puede quedarse oculto.
    const check = () => {
      if (!pending.size) return;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      pending.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.top < vh * (esFoto(el) ? 1.12 : 1) && r.bottom > 0 && (r.width || r.height)) reveal(el);
      });
    };
    let st = 0;
    const throttled = () => { if (!st) st = setTimeout(() => { st = 0; check(); }, 120); };
    window.addEventListener('scroll', throttled, { passive: true });
    window.addEventListener('resize', throttled);
    window.addEventListener('load', check);
    document.addEventListener('irp:lang', () => setTimeout(check, 50));
    requestAnimationFrame(check); // lo visible al cargar entra de inmediato, sin esperar al observador
    setTimeout(check, 1200);
    window.IRP_REVEAL_CHECK = check;
  }

  /* ---------- Brillo que sigue al puntero en filas de servicio ---------- */
  function bindGlow() {
    if (!canHover) return;
    document.querySelectorAll('.svc-row').forEach(row => {
      row.addEventListener('pointermove', e => {
        const r = row.getBoundingClientRect();
        row.style.setProperty('--mx', `${e.clientX - r.left}px`);
        row.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Bucle de desplazamiento compartido ---------- */
  const scrollFns = [];
  function onScrollFrame(fn) { scrollFns.push(fn); }
  function bindScrollLoop() {
    if (!scrollFns.length) return;
    let ticking = false;
    const run = () => { scrollFns.forEach(f => f()); ticking = false; };
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } };
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    run();
  }

  /* ---------- Metodología: línea de progreso ---------- */
  function bindMethod() {
    document.querySelectorAll('.method').forEach(m => {
      const prog = m.querySelector('.method__progress');
      const steps = [...m.querySelectorAll('.method__step')];
      onScrollFrame(() => {
        const r = m.getBoundingClientRect();
        const mid = window.innerHeight * 0.6;
        const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
        if (prog) prog.style.setProperty('--p', p.toFixed(4));
        steps.forEach(s => s.classList.toggle('is-active', s.getBoundingClientRect().top < mid));
      });
    });
  }

  /* ---------- Tres pasos (Inicio): la ruta se dibuja y los pasos se encienden al bajar ---------- */
  function bindPasos() {
    const caja = document.querySelector('.pasos'); if (!caja) return; const pasos = [...caja.querySelectorAll('.paso')];
    onScrollFrame(() => {
      const r = caja.getBoundingClientRect(), H = window.innerHeight, fila = window.innerWidth >= 900;
      const p = reduceMotion ? 1 : Math.min(1, Math.max(0, fila ? (H * .86 - r.top) / (H * .5) : (H * .7 - r.top) / r.height));
      caja.style.setProperty('--p', p.toFixed(4)); pasos.forEach((e, i) => e.classList.toggle('is-active', p > i / pasos.length + .04));
    });
  }

  /* ---------- Ruta de la investigación (Proyectos): en qué proyecto estás y en qué etapa va ---------- */
  function bindRuta() {
    const lado = document.querySelector('[data-ruta]'), P = [...document.querySelectorAll('.pry')];
    if (!lado || !P.length) return;
    const etapas = [...lado.querySelectorAll('.ruta-v li')], ligas = [...lado.querySelectorAll('.ruta-lado__i a')];
    let act = null;
    onScrollFrame(() => {
      const y = window.innerHeight * .42, p = P.filter(x => x.getBoundingClientRect().top < y).pop() || P[0];
      if (p === act) return;
      act = p; const e = +p.dataset.etapa;
      etapas.forEach((x, i) => { x.className = i < e ? 'hecho' : i === e ? 'ahora' : ''; });
      ligas.forEach(a => { const si = a.hash === '#' + p.id; a.classList.toggle('is-active', si); if (si) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    });
  }

  /* ---------- Fichas plegadas: un enlace directo (proyectos.html#gloco) abre la suya ---------- */
  function bindPlegados() {
    const abre = () => {
      let e = null; try { e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (_) { /* hash con formato inválido */ }
      if (!e) return;
      let cambio = false;
      for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) if (!d.open) { d.open = true; cambio = true; }
      const ficha = e.matches('[data-abre]') && e.querySelector('details'); if (ficha && !ficha.open) { ficha.open = true; cambio = true; }
      if (cambio) requestAnimationFrame(() => e.scrollIntoView());
    };
    window.addEventListener('hashchange', abre); abre();
  }

  /* ---------- Índice de servicios (activo) ---------- */
  function bindServiceIndex() {
    const links = [...document.querySelectorAll('.svc-index a, .fila-indice a')];
    if (!links.length || !('IntersectionObserver' in window)) return;
    const map = new Map(); links.forEach(a => { const id = a.getAttribute('href').slice(1); map.set(id, [...(map.get(id) || []), a]); });
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          links.forEach(l => l.classList.remove('is-active'));
          (map.get(en.target.id) || []).forEach(a => {
            a.classList.add('is-active');
            const fila = a.closest('.fila-indice ul'); // en celular la fila se recorre sola hasta el servicio actual
            if (fila && fila.scrollWidth > fila.clientWidth) fila.scrollTo({ left: a.offsetLeft - (fila.clientWidth - a.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
          });
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- Barra de lectura ---------- */
  function bindReadProgress() {
    const bar = document.querySelector('.progress-bar');
    const art = document.querySelector('.article');
    if (!bar || !art) return;
    onScrollFrame(() => {
      const r = art.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      bar.style.setProperty('--read', p.toFixed(4));
    });
  }

  /* ---------- Logo grande ---------- */
  function bindLogoStage() {
    document.querySelectorAll('[data-logo-stage]').forEach(stage => {
      stage.insertAdjacentHTML('afterbegin', `<span class="logo-stage__ring" aria-hidden="true"></span><span class="logo-stage__axis" aria-hidden="true"></span>${logoSVG('')}`);
      requestAnimationFrame(() => setTimeout(() => stage.classList.add('is-in'), 250));
    });
  }

  /* ---------- Datos de contacto centralizados ---------- */
  function fillContact() {
    // Correo → abre la app/página de correo; teléfono → abre WhatsApp.
    const external = el => { el.target = '_blank'; el.rel = 'noopener'; };
    document.querySelectorAll('[data-contact="email"]').forEach(el => {
      el.textContent = CONFIG.email;
      if (el.tagName === 'A') { el.href = CONFIG.emailHref; external(el); }
    });
    document.querySelectorAll('[data-contact="phone"]').forEach(el => {
      el.textContent = CONFIG.phone;
      if (el.tagName === 'A') { el.href = CONFIG.whatsapp; external(el); el.setAttribute('aria-label', `WhatsApp ${CONFIG.phone}`); }
    });
    document.querySelectorAll('[data-contact="whatsapp"]').forEach(el => { if (el.tagName === 'A') { el.href = CONFIG.whatsapp; external(el); } });
  }

  /* ---------- Arranque ---------- */
  renderHeader();
  renderFooter();
  fitFooterWord();
  fillContact();
  bindLang();
  bindHeader();
  bindMenu();
  bindClientes();
  bindLogoStage();
  bindReveal();
  bindGlow();
  bindMethod();
  bindPasos();
  bindRuta();
  bindServiceIndex();
  bindReadProgress();
  bindPlegados();
  bindScrollLoop();

  /* ---------- Videos de fondo ----------
     <div class="video-bg" data-video="nombre"><img ...></div> dentro de una sección.
     La imagen se ve de inmediato; el video llega después, solo cuando la sección está cerca,
     se detiene fuera de pantalla y tiene botón de pausa. Con "reducir movimiento" o ahorro
     de datos queda la imagen. */
  function bindVideos() {
    const cajas = [...document.querySelectorAll('.video-bg[data-video]')]; if (!cajas.length) return;
    const ahorro = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')); if (reduceMotion || ahorro) return;
    const ICONO = { pausa: '<path d="M5 3v10M11 3v10"/>', play: '<path d="M5 3l8 5-8 5z"/>' };
    cajas.forEach(caja => {
      let v = null, visto = false, pausado = false; const base = 'assets/video/' + caja.dataset.video, btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'video-pausa'; btn.hidden = true;
      const pinta = () => { btn.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${pausado ? ICONO.play : ICONO.pausa}</svg><span class="sr-only">${pausado ? t('Reproducir video de fondo', 'Play background video') : t('Pausar video de fondo', 'Pause background video')}</span>`; };
      const sigue = () => { if (!v) return; if (visto && !pausado && !document.hidden) v.play().catch(() => {}); else v.pause(); };
      const crea = () => {
        v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        // 720p en celular, 1080p normal y 1440p (AV1) en pantallas grandes si existe (data-alta) y el navegador la entiende
        const ancho = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2), alta = 'alta' in caja.dataset && ancho > 2000 && v.canPlayType('video/mp4; codecs="av01.0.12M.10"');
        v.src = base + (window.innerWidth < 768 ? '-m' : alta ? '-g' : '') + '.mp4'; v.addEventListener('playing', () => { v.classList.add('is-on'); btn.hidden = false; }, { once: true }); caja.appendChild(v);
      };
      btn.addEventListener('click', () => { pausado = !pausado; pinta(); sigue(); }); pinta(); caja.after(btn);
      const arranca = () => new IntersectionObserver(([e]) => { visto = e.isIntersecting; if (visto && !v) crea(); sigue(); }, { rootMargin: '15% 0px' }).observe(caja);
      if (document.readyState === 'complete') arranca(); else window.addEventListener('load', arranca, { once: true });
      document.addEventListener('visibilitychange', sigue);
    });
  }
  bindVideos();

  /* ---------- WhatsApp: el mensaje ya escrito sigue el idioma de la página ---------- */
  function waTextos() {
    const en = window.IRP_LANG() === 'en';
    document.querySelectorAll('a[data-wa-es]').forEach(a => { a.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(en ? a.dataset.waEn : a.dataset.waEs)}`; });
  }
  document.addEventListener('irp:lang', waTextos); waTextos();

  /* ---------- WhatsApp fijo en celular ----------
     Solo en páginas públicas. Aparece al bajar y se quita junto al pie y donde ya hay un botón igual. */
  (function waFijo() {
    if (['admin', 'portal', 'pagar', 'pago-recibido', 'terminos', 'privacidad'].includes(page)) return;
    const a = document.createElement('a');
    a.className = 'wa-fijo'; a.target = '_blank'; a.rel = 'noopener'; a.href = CONFIG.whatsapp; a.innerHTML = WA + '<span>WhatsApp</span>'; let t0 = 0;
    a.dataset.waEs = 'Hola, Integrity Research Program. Me gustaría más información.'; a.dataset.waEn = 'Hello, Integrity Research Program. I would like more information.';
    document.body.appendChild(a); waTextos();
    const estorbos = [...document.querySelectorAll('.site-footer, main a[href*="wa.me/"], .send, .video-pausa')];
    const ver = () => {
      const H = window.innerHeight, zona = H - 96;
      const tapa = estorbos.some(e => { const r = e.getBoundingClientRect(); return r.height && r.top < H && r.bottom > (e.matches('.video-pausa') ? zona : 0); });
      const on = window.scrollY > H * .7 && !tapa; a.classList.toggle('on', on); a.tabIndex = on ? 0 : -1;
      if (on && !t0) t0 = setTimeout(() => a.classList.add('corto'), 3200); // se presenta con su nombre y luego queda solo el ícono, para no tapar texto
    };
    window.addEventListener('scroll', ver, { passive: true }); window.addEventListener('resize', ver); ver();
  })();

  window.IRP = { onScrollFrame, splitWords, reduceMotion, canHover, t };

  /* ---------- Medición anónima (sin cookies ni datos personales) ----------
     Cuenta vistas y clics de contacto en el servidor propio (Cloudflare Worker).
     Solo se activa cuando CONFIG.apiBase tiene valor. */
  (function medir() {
    if (!CONFIG.apiBase || !navigator.sendBeacon) return;
    if (navigator.doNotTrack === '1' || window.globalPrivacyControl) return;
    const enviar = (e) => {
      try {
        const p = location.pathname.split('/').pop() || 'index.html';
        navigator.sendBeacon(CONFIG.apiBase + '/api/e', new Blob([JSON.stringify({ e, p: '/' + p })], { type: 'text/plain' }));
      } catch (_) { /* nunca romper la página por una métrica */ }
    };
    window.IRP_MEDIR = enviar;
    enviar('vista');
    document.addEventListener('click', (ev) => {
      const a = ev.target.closest && ev.target.closest('a, button');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (href.includes('wa.me/')) enviar('clic_whatsapp');
      else if (href.startsWith('mailto:') || href.includes('mail.google.com')) enviar('clic_correo');
      else if (/servicios\.html#/.test(href)) enviar('clic_servicio');
      else if (/contacto\.html/.test(href)) enviar('clic_diagnostico');
    }, { capture: true, passive: true });
  })();
})();
