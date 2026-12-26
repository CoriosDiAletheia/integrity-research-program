/* =========================================================================
   Integrity Research Program — pagar, pago recibido y portal de clientes.
   Habla con el servidor (Cloudflare Worker, carpeta servidor/) en
   window.IRP_CONFIG.apiBase. Todo el texto que viene del servidor se pinta
   con textContent: nunca como HTML.
   ========================================================================= */
(function () {
  'use strict';

  const CFG = window.IRP_CONFIG || {};
  const API = (CFG.apiBase || '').replace(/\/+$/, '');
  const pagina = document.body.dataset.page;
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const mostrar = (el, si = true) => el && el.classList.toggle('oculto', !si);
  const medir = (e) => window.IRP_MEDIR && window.IRP_MEDIR(e);

  function errorEn(raiz, msg) {
    const el = $('[data-error]', raiz);
    if (!el) return;
    el.textContent = msg || '';
    mostrar(el, Boolean(msg));
  }

  async function llamar(ruta, { metodo = 'GET', datos, sesion } = {}) {
    const headers = {};
    if (datos) headers['content-type'] = 'application/json';
    if (sesion) headers.authorization = 'Bearer ' + sesion;
    let r;
    try {
      r = await fetch(API + ruta, { method: metodo, headers, body: datos ? JSON.stringify(datos) : undefined, credentials: 'omit' });
    } catch (_) {
      throw Object.assign(new Error('No pudimos conectar. Revisa tu internet e inténtalo de nuevo.'), { estado: 0 });
    }
    let cuerpo = {};
    try { cuerpo = await r.json(); } catch (_) { /* respuesta vacía */ }
    if (!r.ok) throw Object.assign(new Error(cuerpo.error || 'Algo salió mal. Inténtalo de nuevo.'), { estado: r.status });
    return cuerpo;
  }

  // Solo se siguen ligas https:// a dominios conocidos de Stripe.
  const ligaStripe = (u) => {
    try {
      const x = new URL(u);
      return x.protocol === 'https:' && /(^|\.)stripe\.com$/.test(x.hostname) ? x.href : null;
    } catch (_) { return null; }
  };

  function sinApi(raiz) {
    if (API) return false;
    mostrar($('[data-sin-api]', raiz));
    mostrar($('[data-cargando]', raiz), false);
    return true;
  }

  /* ---------------- pagar.html ---------------- */
  async function iniciarPagar() {
    const raiz = $('[data-pago]');
    if (!raiz || sinApi(raiz)) return;
    const qs = new URLSearchParams(location.search);
    const id = qs.get('p') || '';
    if (!/^pay_[A-Za-z0-9_-]{16,40}$/.test(id)) {
      mostrar($('[data-cargando]', raiz), false);
      return errorEn(raiz, 'Esta liga de pago no es válida. Pídenos una nueva por WhatsApp.');
    }
    try {
      const d = await llamar('/api/pagos/' + encodeURIComponent(id));
      $('[data-proyecto-codigo]', raiz).textContent = 'Proyecto ' + d.proyecto.codigo;
      $('[data-saludo]', raiz).textContent = 'Hola, ' + d.cliente.nombre + '.';
      $('[data-proyecto-titulo]', raiz).textContent = d.proyecto.titulo;
      $('[data-proyecto-servicio]', raiz).textContent = d.proyecto.servicio;
      $('[data-pago-concepto]', raiz).textContent = d.pago.concepto;
      $('[data-pago-monto]', raiz).textContent = d.pago.monto;
      mostrar($('[data-cancelado]', raiz), qs.get('cancelado') === '1' && d.pago.estado !== 'pagado');

      const estado = d.pago.estado;
      mostrar($('[data-pagable]', raiz), estado === 'pendiente' || estado === 'fallido');
      mostrar($('[data-ya-pagado]', raiz), estado === 'pagado');
      if (estado === 'esperando_oxxo') {
        const f = ligaStripe(d.pago.ficha_oxxo_url);
        if (f) $('[data-ficha]', raiz).href = f;
        mostrar($('[data-esperando-oxxo]', raiz));
      }
      if (estado === 'cancelado') errorEn(raiz, 'Esta liga ya no está activa. Escríbenos para darte una nueva.');
      mostrar($('[data-cargando]', raiz), false);
      mostrar($('[data-detalle]', raiz));
    } catch (e) {
      mostrar($('[data-cargando]', raiz), false);
      return errorEn(raiz, e.message);
    }

    const acepto = $('[data-acepto]', raiz);
    const boton = $('[data-pagar]', raiz);
    acepto.addEventListener('change', () => { boton.disabled = !acepto.checked; });
    boton.addEventListener('click', async () => {
      if (!acepto.checked) return;
      errorEn(raiz, '');
      boton.setAttribute('aria-busy', 'true');
      boton.textContent = 'Abriendo pago seguro…';
      medir('clic_pagar');
      try {
        const r = await llamar('/api/checkout', { metodo: 'POST', datos: { pago_id: id } });
        const destino = ligaStripe(r.url);
        if (!destino) throw new Error('Respuesta inesperada. Escríbenos por WhatsApp.');
        medir('checkout_iniciado');
        location.assign(destino);
      } catch (e) {
        errorEn(raiz, e.message);
        boton.removeAttribute('aria-busy');
        boton.textContent = 'Continuar al pago seguro';
      }
    });
  }

  /* ---------------- pago-recibido.html ---------------- */
  async function iniciarRecibido() {
    const raiz = $('[data-recibido]');
    if (!raiz || sinApi(raiz)) return;
    const sid = new URLSearchParams(location.search).get('session_id') || '';
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) {
      mostrar($('[data-cargando]', raiz), false);
      return errorEn(raiz, 'No encontramos el pago. Si ya pagaste, revisa tu correo o escríbenos por WhatsApp.');
    }
    // El webhook de Stripe puede tardar unos segundos: se consulta varias veces.
    for (let i = 0; i < 8; i++) {
      let d;
      try { d = await llamar('/api/checkout/estado?session_id=' + encodeURIComponent(sid)); }
      catch (e) { mostrar($('[data-cargando]', raiz), false); return errorEn(raiz, e.message); }
      if (d.estado === 'pagado') {
        $('[data-concepto]', raiz).textContent = d.concepto;
        $('[data-monto]', raiz).textContent = d.monto;
        $('[data-codigo]', raiz).textContent = 'Proyecto ' + d.codigo;
        const c = ligaStripe(d.factura_stripe_url);
        if (c) { const a = $('[data-comprobante]', raiz); a.href = c; mostrar(a); }
        mostrar($('[data-cargando]', raiz), false);
        mostrar($('[data-ok]', raiz));
        return medir('pago_exitoso');
      }
      if (d.estado === 'esperando_oxxo') {
        const f = ligaStripe(d.ficha_oxxo_url);
        if (f) $('[data-oxxo] [data-ficha]', raiz).href = f;
        mostrar($('[data-cargando]', raiz), false);
        return mostrar($('[data-oxxo]', raiz));
      }
      await new Promise(res => setTimeout(res, 1500 + i * 500));
    }
    mostrar($('[data-cargando]', raiz), false);
    mostrar($('[data-pendiente]', raiz));
  }

  /* ---------------- portal.html ---------------- */
  const CLAVE = 'irp-sesion';
  const ESTADOS = {
    cotizado: ['Cotizado', ''], activo: ['En curso', 'ok'], en_revision: ['En revisión', 'espera'],
    entregado: ['Entregado', 'ok'], cerrado: ['Cerrado', ''], cancelado: ['Cancelado', 'mal']
  };
  const PAGOS = {
    pendiente: ['Por pagar', 'espera'], esperando_oxxo: ['Ficha OXXO en espera', 'espera'], pagado: ['Pagado', 'ok'],
    fallido: ['No se completó', 'mal'], cancelado: ['Cancelado', '']
  };
  const PUBLICACION = {
    coautoria: 'Resultados publicables con coautoría.', anonimizado: 'Resultados publicables solo de forma anónima.',
    no_publicar: 'Resultados confidenciales: no se publican.', pendiente: 'Publicación de resultados: por acordar contigo.'
  };

  const el = (tag, props = {}, hijos = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else n.setAttribute(k, v);
    }
    for (const h of [].concat(hijos)) if (h) n.append(h);
    return n;
  };
  const pill = ([txt, tipo]) => el('span', { class: 'pill' + (tipo ? ' pill--' + tipo : ''), text: txt });
  const fecha = (s) => {
    if (!s) return '';
    const d = new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z'));
    return isNaN(d) ? '' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const ligaSitio = (u) => {
    try { const x = new URL(u, location.href); return x.origin === location.origin && /\/pagar\.html$/.test(x.pathname) ? x.href : null; }
    catch (_) { return null; }
  };

  // "Grupo · Nombre" se muestra bajo el título del grupo; sin " · ", va en la lista de siempre.
  function gruposDe(lista) {
    const grupos = [];
    for (const e of lista) {
      const i = e.nombre.indexOf(' · ');
      const nombre = i > 0 ? e.nombre.slice(0, i) : '';
      let g = grupos.find(x => x.nombre === nombre);
      if (!g) grupos.push(g = { nombre, lista: [] });
      g.lista.push({ nombre: i > 0 ? e.nombre.slice(i + 3) : e.nombre, url: e.url });
    }
    return grupos;
  }
  function liDocumento(e) {
    let href = null; try { const u = new URL(e.url); if (u.protocol === 'https:') href = u.href; } catch (_) { /* nada */ }
    return el('li', {}, href ? el('a', { href, target: '_blank', rel: 'noopener noreferrer', text: e.nombre }) : el('span', { text: e.nombre }));
  }
  // Texto sencillo: "## " abre un apartado, "- " es un punto y lo demás es un párrafo.
  function pintarBrief(txt) {
    const intro = el('div', { class: 'brief__intro' }), apartados = el('div', { class: 'brief__apartados' });
    let donde = intro, ul = null;
    for (const l of String(txt).split('\n').map(x => x.trim())) {
      if (!l) { ul = null; continue; }
      if (l.startsWith('## ')) { donde = el('section', {}, el('h3', { class: 'docs__grupo', text: l.slice(3) })); apartados.append(donde); ul = null; }
      else if (l.startsWith('- ')) { if (!ul) { ul = el('ul', { class: 'check-list' }); donde.append(ul); } ul.append(el('li', {}, el('span', { text: l.slice(2) }))); }
      else { ul = null; donde.append(el('p', { text: l })); }
    }
    return [intro.childNodes.length ? intro : null, apartados.childNodes.length ? apartados : null].filter(Boolean);
  }

  /* Varios proyectos: el más reciente (o el del enlace) va abierto; los demás, plegados con lo esencial a la vista. */
  function plegado(p) {
    const debe = p.pagos.filter(x => x.liga || x.ficha_oxxo).length;
    const t = tarjetaProyecto(p); t.className = 'proy';
    return el('details', { class: 'panel otro' }, [
      el('summary', {}, [
        el('span', { class: 'otro__txt' }, [el('span', { class: 'etiqueta', text: p.codigo + ' · ' + p.servicio + (p.creado ? ' · ' + fecha(p.creado) : '') }), el('b', { text: p.titulo })]),
        el('span', { class: 'flex wrap gap-s' }, [debe && p.estado !== 'cancelado' ? pill([debe === 1 ? '1 pago pendiente' : debe + ' pagos pendientes', 'espera']) : null, pill(ESTADOS[p.estado] || [p.estado, ''])])
      ]), t
    ]);
  }
  function listaProyectos(lista, elegido) {
    if (!lista.length) return [el('p', { class: 'muted', text: 'Todavía no hay proyectos en tu cuenta.' })];
    const primero = lista.find(p => p.codigo === elegido) || lista[0], otros = lista.filter(p => p !== primero);
    return [tarjetaProyecto(primero), otros.length ? el('p', { class: 'h3 otros__t', text: otros.length === 1 ? 'Tu otro proyecto' : 'Tus otros proyectos (' + otros.length + ')' }) : null, ...otros.map(plegado)].filter(Boolean);
  }

  function tarjetaProyecto(p) {
    const avance = Math.max(0, Math.min(100, Number(p.avance) || 0));
    const barra = el('div', { class: 'barra', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(avance) }, el('span'));
    barra.firstChild.style.width = avance + '%';

    const filas = p.pagos.map(x => {
      let accion = el('span', { class: 'muted', text: x.pagado_en ? fecha(x.pagado_en) : '—' });
      const pagar = ligaSitio(x.liga), ficha = ligaStripe(x.ficha_oxxo), comp = ligaStripe(x.comprobante);
      if (pagar) accion = el('a', { class: 'btn btn--primary btn--sm', href: pagar, text: 'Pagar' });
      else if (ficha) accion = el('a', { class: 'link-arrow', href: ficha, target: '_blank', rel: 'noopener', text: 'Ver ficha' });
      else if (comp) accion = el('a', { class: 'link-arrow', href: comp, target: '_blank', rel: 'noopener', text: 'Comprobante' });
      return el('tr', {}, [
        el('td', { text: x.concepto }), el('td', { class: 'num', 'data-t': 'Monto', text: x.monto }),
        el('td', { 'data-t': 'Estado' }, pill(PAGOS[x.estado] || [x.estado, ''])), el('td', {}, accion)
      ]);
    });
    const tabla = el('div', { class: 'tabla-scroll' }, el('table', { class: 'tabla tabla--fichas' }, [
      el('thead', {}, el('tr', {}, ['Concepto', 'Monto', 'Estado', ''].map(t => el('th', { text: t })))),
      el('tbody', {}, filas)
    ]));

    const grupos = gruposDe(p.entregables);
    const agrupado = grupos.some(g => g.nombre);
    const entregables = grupos.length
      ? el('div', { class: agrupado ? 'docs' : '' }, grupos.map(g => el('section', {}, [
          g.nombre ? el('h3', { class: 'docs__grupo', text: g.nombre }) : null,
          el('ul', { class: 'check-list' }, g.lista.map(liDocumento))
        ])))
      : el('p', { class: 'muted', text: 'Aquí aparecerán tus entregables conforme estén listos.' });

    return el('article', { class: 'panel proy' }, [
      el('div', { class: 'proy__head' }, [
        el('div', {}, [el('p', { class: 'etiqueta', text: p.codigo + ' · ' + p.servicio }), el('p', { class: 'h3', text: p.titulo })]),
        pill(ESTADOS[p.estado] || [p.estado, ''])
      ]),
      p.descripcion ? el('p', { class: 'muted', text: p.descripcion }) : null,
      el('div', { class: 'proy__avance' }, [
        el('div', { class: 'proy__etapa' }, [
          el('div', {}, [el('span', { class: 'etiqueta', text: 'Etapa' }), el('b', { text: p.etapa || 'Por iniciar' })]),
          el('span', { class: 'proy__pct', text: avance + ' %' })
        ]),
        barra
      ]),
      p.brief ? el('section', { class: 'brief' }, [el('p', { class: 'etiqueta', text: 'Brief' }), ...pintarBrief(p.brief)]) : null,
      agrupado ? el('section', { class: 'proy__docs' }, [el('p', { class: 'etiqueta', text: 'Documentos' }), entregables]) : null,
      el('div', { class: 'proy__cols' }, [
        el('dl', { class: 'kv' }, [
          el('dt', { text: 'Total' }), el('dd', { text: p.total }),
          el('dt', { text: 'Actualizado' }), el('dd', { text: fecha(p.actualizado) || '—' }),
          el('dt', { text: 'Publicación' }), el('dd', { text: PUBLICACION[p.publicacion] || PUBLICACION.pendiente })
        ]),
        agrupado ? null : el('div', {}, [el('p', { class: 'etiqueta', text: 'Entregables' }), entregables])
      ]),
      el('div', {}, [el('p', { class: 'etiqueta', text: 'Pagos' }), tabla])
    ]);
  }

  function cargarTurnstile(contenedor) {
    if (!CFG.turnstileSiteKey || !contenedor) return Promise.resolve(null);
    return new Promise((res) => {
      window.irpTurnstile = () => {
        const id = window.turnstile.render(contenedor, { sitekey: CFG.turnstileSiteKey, language: 'es', theme: 'dark' });
        res(id);
      };
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=irpTurnstile';
      s.async = true;
      s.onerror = () => res(null);
      document.head.append(s);
    });
  }

  async function iniciarPortal() {
    const raiz = $('[data-portal]');
    if (!raiz || sinApi(raiz)) return;
    const vEntrar = $('[data-entrar]', raiz), vPanel = $('[data-panel]', raiz), vCargando = $('[data-cargando]', raiz);
    let sesion = null;
    try { sesion = sessionStorage.getItem(CLAVE) || localStorage.getItem(CLAVE); } catch (_) { /* almacenamiento bloqueado */ }

    const guardar = (s) => { sesion = s; try { localStorage.setItem(CLAVE, s); } catch (_) { /* nada */ } };
    const olvidar = () => { sesion = null; try { localStorage.removeItem(CLAVE); sessionStorage.removeItem(CLAVE); } catch (_) { /* nada */ } };

    const turnstile = { id: null, listo: null };
    const verEntrada = () => {
      mostrar(vCargando, false); mostrar(vPanel, false); mostrar(vEntrar);
      if (!turnstile.listo) turnstile.listo = cargarTurnstile($('[data-turnstile]', raiz)).then(id => (turnstile.id = id));
    };

    // 1) ¿Viene de un enlace del correo? (#t=...)
    // Abrir otro enlace en esta misma pestaña solo cambia lo que va después de "#": hay que recargar.
    window.addEventListener('hashchange', () => { if (/^#t=/.test(location.hash)) location.reload(); });
    let elegido = null;
    const m = location.hash.match(/^#t=([A-Za-z0-9_.-]+)$/);
    if (m) {
      history.replaceState(null, '', location.pathname); // el token no se queda en la barra ni en el historial
      mostrar(vCargando);
      try {
        const r = await llamar('/api/portal/sesion', { metodo: 'POST', datos: { token: m[1] } });
        guardar(r.sesion); elegido = r.proyecto || null;
        medir('portal_acceso');
      } catch (e) {
        // Enlace caducado, pero este navegador ya tenía una sesión vigente: se sigue con ella.
        if (!sesion || e.estado !== 401) { errorEn(raiz, e.message); verEntrada(); return engancharAcceso(); }
      }
    }

    if (!sesion) { verEntrada(); return engancharAcceso(); }

    // 2) Cargar el panel
    mostrar(vCargando);
    let datos;
    try { datos = await llamar('/api/portal/yo', { sesion }); }
    catch (e) {
      if (e.estado === 401) { olvidar(); errorEn(raiz, e.message); verEntrada(); return engancharAcceso(); }
      mostrar(vCargando, false); return errorEn(raiz, e.message);
    }
    pintarPanel(datos);

    function pintarPanel(d) {
      $('[data-hola]', raiz).textContent = 'Hola, ' + String(d.cliente.nombre).split(' ')[0] + '.';
      $('[data-cuenta]', raiz).textContent = d.cliente.email + (d.cliente.organizacion ? ' · ' + d.cliente.organizacion : '');
      const cont = $('[data-proyectos]', raiz);
      cont.replaceChildren(...listaProyectos(d.proyectos, elegido));
      const f = $('[data-form-fiscal]', raiz);
      if (d.datos_fiscales) for (const [k, v] of Object.entries(d.datos_fiscales)) if (f.elements[k] && v) f.elements[k].value = v;
      mostrar($('[data-facturacion]', raiz), d.puede_facturacion_stripe);
      mostrar(vCargando, false); mostrar(vEntrar, false); mostrar(vPanel);
    }

    $('[data-salir]', raiz).addEventListener('click', () => { olvidar(); location.replace(location.pathname); });

    $('[data-facturacion]', raiz).addEventListener('click', async (ev) => {
      const b = ev.currentTarget; b.setAttribute('aria-busy', 'true');
      try {
        const r = await llamar('/api/portal/facturacion', { metodo: 'POST', datos: {}, sesion });
        const u = ligaStripe(r.url); if (u) location.assign(u);
      } catch (e) { errorEn(raiz, e.message); }
      b.removeAttribute('aria-busy');
    });

    $('[data-form-fiscal]', raiz).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.currentTarget;
      const datosF = Object.fromEntries(new FormData(f).entries());
      errorEn(raiz, ''); mostrar($('[data-fiscal-ok]', raiz), false);
      try {
        await llamar('/api/portal/datos-fiscales', { metodo: 'POST', datos: datosF, sesion });
        mostrar($('[data-fiscal-ok]', raiz));
      } catch (e) { errorEn(raiz, e.message); f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });

    function engancharAcceso() {
      const f = $('[data-form-acceso]', raiz);
      if (f.dataset.listo) return; f.dataset.listo = '1';
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        errorEn(raiz, '');
        const email = f.elements.email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errorEn(raiz, 'Escribe un correo válido.');
        await turnstile.listo;
        const token = turnstile.id != null && window.turnstile ? window.turnstile.getResponse(turnstile.id) : '';
        const b = f.querySelector('button'); b.setAttribute('aria-busy', 'true');
        try {
          const r = await llamar('/api/portal/acceso', { metodo: 'POST', datos: { email, turnstile: token } });
          const ok = $('[data-enviado]', raiz); ok.textContent = r.mensaje; mostrar(ok);
          f.reset();
        } catch (e) { errorEn(raiz, e.message); }
        if (turnstile.id != null && window.turnstile) window.turnstile.reset(turnstile.id);
        b.removeAttribute('aria-busy');
      });
    }
  }

  const iniciar = () => {
    if (pagina === 'pagar') iniciarPagar();
    else if (pagina === 'pago-recibido') iniciarRecibido();
    else if (pagina === 'portal') iniciarPortal();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
