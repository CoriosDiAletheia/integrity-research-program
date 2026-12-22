/* =========================================================================
   Integrity Research Program — panel interno (admin.html).
   Se entra con contraseña; el servidor responde con una sesión de 12 horas que
   vive solo en sessionStorage de esta pestaña.
   Todo lo que llega del servidor se pinta con textContent.
   ========================================================================= */
(function () {
  'use strict';

  const CFG = window.IRP_CONFIG || {};
  const API = (CFG.apiBase || '').replace(/\/+$/, '');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mostrar = (el, si = true) => el && el.classList.toggle('oculto', !si);
  const raiz = $('[data-admin]');
  if (!raiz) return;
  const CLAVE = 'irp-admin';
  let token = '';
  try { token = sessionStorage.getItem(CLAVE) || ''; } catch (_) { /* nada */ }

  const el = (tag, props = {}, hijos = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const h of [].concat(hijos)) if (h != null && h !== false) n.append(h);
    return n;
  };
  const error = (msg) => { const e = $('[data-error]', raiz); e.textContent = msg || ''; mostrar(e, Boolean(msg)); };

  const METODOS = { card: 'Tarjeta / Google Pay / Apple Pay', customer_balance: 'SPEI', oxxo: 'OXXO', link: 'Link', transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };

  // Cómo pagar, dicho para el cliente. SPEI solo aparece si el servidor lo tiene encendido.
  function formasDePago(metodos) {
    const m = Array.isArray(metodos) && metodos.length ? metodos : ['card'];
    const n = [];
    if (m.includes('card')) n.push('con tarjeta, Google Pay o Apple Pay');
    if (m.includes('customer_balance')) n.push('por transferencia SPEI');
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' o ' + n[n.length - 1] : n[0] || 'con tarjeta';
  }

  const SIN_RED = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
  async function api(ruta, { metodo = 'GET', datos } = {}) {
    const pide = () => fetch(API + ruta, {
      method: metodo, credentials: 'omit',
      headers: { authorization: 'Bearer ' + token, ...(datos ? { 'content-type': 'application/json' } : {}) },
      body: datos ? JSON.stringify(datos) : undefined
    });
    let r;
    try { r = await pide(); }
    catch (_) { // un corte de un instante: las consultas se repiten una vez; lo que guarda datos, nunca
      if (metodo !== 'GET') throw new Error(SIN_RED);
      await new Promise(s => setTimeout(s, 700));
      try { r = await pide(); } catch (_e) { throw new Error(SIN_RED); }
    }
    let c = {}; try { c = await r.json(); } catch (_) { /* vacío */ }
    if (r.status === 401) { salir(); throw new Error('Tu sesión terminó. Vuelve a entrar.'); }
    if (!r.ok) throw new Error(c.error || 'Error ' + r.status);
    return c;
  }

  function copiar(texto, boton) {
    navigator.clipboard?.writeText(texto).then(() => {
      const t = boton.textContent; boton.textContent = 'Copiado'; setTimeout(() => (boton.textContent = t), 1400);
    });
  }
  const filaLiga = (etiqueta, url, telefono, mensaje) => {
    const wa = telefono ? 'https://wa.me/52' + telefono.replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(mensaje + '\n' + url) : null;
    return el('div', { class: 'copy-row' }, [
      el('span', { class: 'copy-row__text mono', text: etiqueta + ': ' + url }),
      el('button', { class: 'copy-btn mono', type: 'button', text: 'Copiar', onclick: (e) => copiar(url, e.currentTarget) }),
      wa ? el('a', { class: 'copy-btn mono', href: wa, target: '_blank', rel: 'noopener', text: 'Abrir en WhatsApp' }) : null
    ]);
  };

  function salir() {
    token = '';
    try { sessionStorage.removeItem(CLAVE); } catch (_) { /* nada */ }
    mostrar($('[data-zona]', raiz), false);
    mostrar($('[data-salir]', raiz), false);
    mostrar($('[data-ayuda-clave]', raiz));
    $('#a-token').value = '';
  }

  function entrar(conLlaveInicial = false) {
    mostrar($('[data-zona]', raiz));
    mostrar($('[data-salir]', raiz));
    mostrar($('[data-aviso-llave]', raiz), conLlaveInicial);
    mostrar($('[data-ayuda-clave]', raiz), false);
    tab('nuevo');
  }

  function guardarSesion(s) {
    token = s;
    try { sessionStorage.setItem(CLAVE, s); } catch (_) { /* nada */ }
  }

  function tab(nombre, idDoc) {
    $$('[data-vista]', raiz).forEach(v => mostrar(v, v.dataset.vista === nombre));
    $$('[data-tab]', raiz).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === nombre)));
    if (nombre === 'proyectos') cargarProyectos();
    if (nombre === 'metricas') cargarMetricas(30);
    if (nombre === 'documentos') cargarDocs(idDoc);
    if (nombre === 'ajustes') cargarEstado();
  }

  /* ---------- Nueva cotización ---------- */
  function leerPlan(texto) {
    return texto.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [concepto, pct] = l.split('|').map(s => s.trim());
      return { concepto, porcentaje: Number(String(pct).replace('%', '')) };
    });
  }

  $('[data-form-nuevo]', raiz).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    error('');
    const f = ev.currentTarget, v = (n) => f.elements[n].value.trim();
    const b = f.querySelector('button[type=submit]'); b.setAttribute('aria-busy', 'true');
    try {
      const r = await api('/api/admin/proyectos', { metodo: 'POST', datos: {
        cliente: { email: v('email'), nombre: v('nombre'), organizacion: v('organizacion'), telefono: v('telefono') },
        servicio: v('servicio'), titulo: v('titulo'), descripcion: v('descripcion'), total: v('total'),
        pagos: leerPlan(f.elements.plan.value), publicacion: v('publicacion')
      } });
      const nombre = v('nombre').split(' ')[0];
      const res = $('[data-resultado]', raiz);
      res.replaceChildren(
        el('p', { class: 'aviso', text: 'Proyecto ' + r.proyecto.codigo + ' creado. Manda la liga del primer pago al cliente.' }),
        ...r.pagos.map(p => filaLiga(p.concepto + ' (' + p.monto + ')', p.liga, v('telefono'),
          'Hola ' + nombre + ', te comparto la liga para el ' + p.concepto.toLowerCase() + ' de tu proyecto con Integrity (' + r.proyecto.codigo + '). Puedes pagar ' + formasDePago(r.metodos) + ':'))
      );
      mostrar(res);
      f.reset();
      f.elements.plan.value = 'Anticipo 50 % | 50\nLiquidación 50 % | 50';
    } catch (e) { error(e.message); }
    b.removeAttribute('aria-busy');
  });

  /* ---------- Proyectos y pagos ---------- */
  const ESTADOS = ['cotizado', 'activo', 'en_revision', 'entregado', 'cerrado', 'cancelado'];
  const ESTADO_TXT = { cotizado: ['Cotizado', ''], activo: ['Activo', 'ok'], en_revision: ['En revisión', 'espera'], entregado: ['Entregado', 'ok'], cerrado: ['Cerrado', ''], cancelado: ['Cancelado', 'mal'] };
  const PAGO_TXT = { pendiente: ['Pendiente', 'espera'], esperando_pago: ['Espera transferencia', 'espera'], esperando_oxxo: ['Espera OXXO', 'espera'], pagado: ['Pagado', 'ok'], fallido: ['Fallido', 'mal'], cancelado: ['Cancelado', ''] };
  const pill = ([txt, tipo]) => el('span', { class: 'pill' + (tipo ? ' pill--' + tipo : ''), text: txt });
  const PUB = { pendiente: 'Pendiente', coautoria: 'Coautoría', anonimizado: 'Anonimizado', no_publicar: 'No publicar' };

  function tarjeta(p) {
    let entregables = [];
    try { entregables = JSON.parse(p.entregables || '[]'); } catch (_) { /* nada */ }
    const sel = (nombre, opciones, actual) => el('select', { name: nombre }, opciones.map(([v, t]) => {
      const o = el('option', { value: v, text: t }); if (v === actual) o.selected = true; return o;
    }));
    const form = el('form', { class: 'form stack' }, [
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Estado' }), sel('estado', ESTADOS.map(e => [e, ESTADO_TXT[e][0]]), p.estado)]),
        el('div', { class: 'field' }, [el('label', { text: 'Publicación' }), sel('publicacion', Object.entries(PUB), p.publicacion)])
      ]),
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Etapa (la ve el cliente)' }), el('input', { name: 'etapa', value: p.etapa || '' })]),
        el('div', { class: 'field' }, [el('label', { text: 'Avance %' }), el('input', { name: 'avance', type: 'number', min: '0', max: '100', value: String(p.avance || 0) })])
      ]),
      el('div', { class: 'field' }, [
        el('label', { text: 'Entregables (una línea: nombre | https://liga)' }),
        el('p', { class: 'help', text: 'Sube los archivos a la carpeta de Integrity en Drive (cuenta integrity.innovate), no a tu Drive personal, y comparte cada uno como «cualquiera con la liga puede ver». Al guardar, el cliente los ve en su portal.' }),
        el('textarea', { name: 'entregables', rows: '3' }, entregables.map(e => e.nombre + ' | ' + e.url).join('\n'))
      ]),
      el('button', { class: 'btn btn--primary btn--sm', type: 'submit', text: 'Guardar cambios' })
    ]);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); error('');
      const fd = new FormData(form);
      const lista = String(fd.get('entregables')).split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const i = l.lastIndexOf('|'); return { nombre: l.slice(0, i).trim(), url: l.slice(i + 1).trim() };
      });
      try {
        await api('/api/admin/proyectos/' + p.id, { metodo: 'POST', datos: {
          estado: fd.get('estado'), publicacion: fd.get('publicacion'), etapa: fd.get('etapa'), avance: fd.get('avance'), entregables: lista
        } });
        cargarProyectos();
      } catch (e) { error(e.message); }
    });

    const pagos = el('table', { class: 'tabla tabla--fichas' }, [
      el('thead', {}, el('tr', {}, ['Concepto', 'Monto', 'Estado', 'Método', ''].map(t => el('th', { text: t })))),
      el('tbody', {}, p.pagos.map(x => el('tr', {}, [
        el('td', { text: x.concepto }), el('td', { class: 'num', 'data-t': 'Monto', text: x.monto }), el('td', { 'data-t': 'Estado' }, pill(PAGO_TXT[x.estado] || [x.estado, ''])),
        el('td', { 'data-t': 'Método', text: METODOS[x.metodo] || x.metodo || '—' }),
        el('td', {}, ['pendiente', 'fallido'].includes(x.estado) ? el('div', { class: 'flex wrap gap-s' }, [
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Copiar liga', onclick: (e) => copiar(x.liga, e.currentTarget) }),
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Marcar pagado (transferencia)', onclick: async () => {
            if (!confirm('¿Confirmas que ya ves ' + x.monto + ' en tu cuenta? Avísale tú al cliente: los correos automáticos todavía no están activos.')) return;
            try { await api('/api/admin/pagos/' + x.id + '/manual', { metodo: 'POST', datos: { metodo: 'transferencia' } }); cargarProyectos(); }
            catch (e) { error(e.message); }
          } })
        ]) : (x.factura_stripe_url && /^https:\/\//.test(x.factura_stripe_url) ? el('a', { class: 'link-arrow', href: x.factura_stripe_url, target: '_blank', rel: 'noopener', text: 'Comprobante' }) : ''))
      ])))
    ]);

    return el('article', { class: 'panel proy' }, [
      el('div', { class: 'proy__head' }, [
        el('div', {}, [
          el('p', { class: 'etiqueta', text: p.codigo + ' · ' + p.servicio + ' · ' + (p.creado || '').slice(0, 10) }),
          el('p', { class: 'h3', text: p.titulo }),
          el('p', { class: 'muted', text: p.cliente_nombre + ' · ' + p.cliente_email + (p.cliente_org ? ' · ' + p.cliente_org : '') })
        ]),
        pill(ESTADO_TXT[p.estado] || [p.estado, ''])
      ]),
      el('div', { class: 'tabla-scroll' }, pagos),
      el('div', { class: 'flex wrap gap-s' }, [el('button', { class: 'copy-btn mono', type: 'button', text: 'Contrato y notas', onclick: () => tab('documentos', p.id) })]),
      cajaPdfs(p),
      el('details', {}, [el('summary', { text: 'Editar estado, avance y entregables' }), form])
    ]);
  }

  /* ---------- Documentos PDF (LaTeX) que arma el servidor en cada paso ---------- */
  const TIPOS_PDF = { cotizacion: 'Cotización', contrato: 'Contrato', 'anexo-b': 'Anexo B', bienvenida: 'Bienvenida', 'nota-de-cobro': 'Nota de cobro', entrega: 'Entrega' };
  const PDF_TXT = { listo: ['Listo', 'ok'], pendiente: ['Compilando', 'espera'], sin_compilador: ['Sin compilador', 'espera'], error: ['Error', 'mal'] };
  async function abrirPdf(id, nombre) {
    const r = await fetch(API + '/api/admin/documentos/' + id + '/pdf', { credentials: 'omit', headers: { authorization: 'Bearer ' + token } });
    if (!r.ok) { let c = {}; try { c = await r.json(); } catch (_) { /* nada */ } throw new Error(c.error || 'Error ' + r.status); }
    const url = URL.createObjectURL(await r.blob());
    const a = el('a', { href: url, download: nombre || 'documento.pdf', target: '_blank', rel: 'noopener' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function cajaPdfs(p) {
    const lista = el('div', { class: 'stack' }, el('p', { class: 'muted', text: 'Cargando…' }));
    const pagosPagados = (p.pagos || []).filter(x => x.estado === 'pagado');
    const tipo = el('select', { 'aria-label': 'Tipo de documento' }, Object.entries(TIPOS_PDF).map(([v, t]) => el('option', { value: v, text: t })));
    const pago = el('select', { 'aria-label': 'Pago del documento' }, [el('option', { value: '', text: 'Sin pago' }), ...pagosPagados.map(x => el('option', { value: x.id, text: x.concepto + ' (' + x.monto + ')' }))]);
    const cargar = async () => {
      lista.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
      try {
        const r = await api('/api/admin/documentos?proyecto=' + encodeURIComponent(p.id));
        const filas = r.documentos.map(d => el('li', {}, [
          el('div', {}, [
            el('p', { class: 'revision__t', text: d.titulo }),
            el('p', { class: 'muted', text: (d.creado || '').slice(0, 16).replace('T', ' ') + (d.bytes ? ' · ' + Math.round(d.bytes / 1024) + ' KB' : '') + (d.enviado ? ' · enviado al cliente' : '') + (d.error ? ' · ' + d.error : '') })
          ]),
          el('div', { class: 'flex wrap gap-s' }, [
            pill(PDF_TXT[d.estado] || [d.estado, '']),
            d.estado === 'listo' ? el('button', { class: 'copy-btn mono', type: 'button', text: 'Abrir PDF', onclick: async () => { try { await abrirPdf(d.id, p.codigo + '-' + d.tipo + '.pdf'); } catch (e) { error(e.message); } } }) : ''
          ])
        ]));
        const aviso = r.compilador && !r.compilador.compilador ? el('p', { class: 'aviso aviso--alerta', text: 'El compilador de PDF no está conectado todavía. Falta: ' + r.compilador.falta.join(', ') + '.' }) : '';
        lista.replaceChildren(aviso, filas.length ? el('ul', { class: 'revision' }, filas) : el('p', { class: 'muted', text: 'Este proyecto todavía no tiene PDF.' }));
      } catch (e) { lista.replaceChildren(el('p', { class: 'aviso aviso--alerta', text: e.message === 'Ruta no encontrada.' ? 'Tu servidor todavía es la versión anterior: publica la nueva para ver los PDF.' : e.message })); }
    };
    const pedir = el('button', { class: 'copy-btn mono', type: 'button', text: 'Generar PDF', onclick: async () => {
      error('');
      try { await api('/api/admin/documentos', { metodo: 'POST', datos: { proyecto_id: p.id, tipo: tipo.value, pago_id: pago.value || undefined } }); }
      catch (e) { error(e.message); }
      cargar();
    } });
    const caja = el('details', {}, [
      el('summary', { text: 'Documentos PDF' }),
      el('div', { class: 'stack' }, [
        lista,
        el('div', { class: 'flex wrap gap-s' }, [tipo, pago, pedir, el('button', { class: 'copy-btn mono', type: 'button', text: 'Actualizar', onclick: cargar })]),
        el('p', { class: 'help', text: 'Los PDF se arman solos al crear el proyecto y con cada pago. Tardan alrededor de un minuto en aparecer.' })
      ])
    ]);
    caja.addEventListener('toggle', () => { if (caja.open) cargar(); });
    return caja;
  }

  async function cargarProyectos() {
    const lista = $('[data-lista]', raiz);
    lista.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
    try {
      const r = await api('/api/admin/proyectos');
      lista.replaceChildren(...(r.proyectos.length ? r.proyectos.map(tarjeta) : [el('p', { class: 'muted', text: 'Aún no hay proyectos.' })]));
    } catch (e) { error(e.message); lista.replaceChildren(); }
  }

  $('[data-form-enlace]', raiz).addEventListener('submit', async (ev) => {
    ev.preventDefault(); error('');
    const email = ev.currentTarget.elements.email.value.trim();
    try {
      const r = await api('/api/admin/enlace-portal', { metodo: 'POST', datos: { email } });
      const box = $('[data-enlace]', raiz);
      box.replaceChildren(filaLiga('Portal', r.enlace), el('p', { class: 'note', text: 'Sirve una vez y caduca en 72 horas. Mándalo solo al cliente.' }));
      mostrar(box);
    } catch (e) { error(e.message); }
  });

  /* ---------- Documentos (contrato, cotización, nota de cobro) ---------- */
  const SERVICIO_TXT = { mira: 'Microensayo MIRA', ibe: 'Investigación bajo encargo', prototipado: 'Diseño y prototipado', datos: 'Análisis de datos avanzado', web: 'Desarrollo web', campo: 'Exploración técnica de campo', consultoria: 'Consultoría científica' };
  const PUB_LETRA = { coautoria: 'A', anonimizado: 'B', no_publicar: 'C' };
  const MIS_DATOS = 'irp-prestador';
  const fDoc = $('[data-form-doc]', raiz);
  let docsProyectos = [];
  const dinero = (c) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(c / 100);
  const aCentavos = (s) => { const t = String(s ?? '').replace(/[$,\s]|MXN/gi, ''); if (!t) return NaN; const n = Number(t); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
  const sinCentavos = (c) => String(c / 100);
  const hoyISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const campoDoc = (n) => fDoc.elements[n];
  const valDoc = (n) => (campoDoc(n)?.value || '').trim();
  const ponerDoc = (n, v) => { if (campoDoc(n)) campoDoc(n).value = v == null ? '' : String(v); };

  // Mis datos: se guardan en el servidor (los usan los PDF automáticos); este navegador guarda una copia.
  const notaMios = $('[data-mis-datos-nota]', raiz);
  const leerMios = () => Object.fromEntries($$('[data-mio]', fDoc).map(x => [x.name, x.value.trim()]));
  const avisarRfc = () => { if (notaMios) mostrar(notaMios, !valDoc('prestador_rfc')); };
  try {
    const mios = JSON.parse(localStorage.getItem(MIS_DATOS) || '{}');
    for (const [k, v] of Object.entries(mios)) if (campoDoc(k)?.hasAttribute('data-mio') && v) ponerDoc(k, v);
  } catch (_) { /* nada */ }
  let misDatosCargados = false;
  async function cargarMisDatos() {
    if (misDatosCargados) return;
    try {
      const r = await api('/api/admin/mis-datos');
      misDatosCargados = true;
      const servidor = r.datos || {};
      if (Object.keys(servidor).length) {
        for (const [k, v] of Object.entries(servidor)) if (campoDoc(k)?.hasAttribute('data-mio')) ponerDoc(k, v);
      } else {
        const locales = Object.fromEntries(Object.entries(leerMios()).filter(([, v]) => v));
        if (Object.keys(locales).length) await api('/api/admin/mis-datos', { metodo: 'POST', datos: locales });
      }
    } catch (_) { /* servidor anterior: se queda la copia local */ }
    avisarRfc();
  }
  $$('[data-mio]', fDoc).forEach(i => i.addEventListener('change', async () => {
    const mios = leerMios();
    try { localStorage.setItem(MIS_DATOS, JSON.stringify(mios)); } catch (_) { /* nada */ }
    avisarRfc();
    try { await api('/api/admin/mis-datos', { metodo: 'POST', datos: mios }); } catch (e) { error(e.message); }
  }));
  // Limpia documentos que nunca se abrieron (más de un día).
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('irp-doc:')) { const v = JSON.parse(localStorage.getItem(k) || '{}'); if (!v.creado || Date.now() - v.creado > 864e5) localStorage.removeItem(k); }
    }
  } catch (_) { /* nada */ }
  ponerDoc('fecha', hoyISO());

  function cuandoPago(i, n) {
    if (i === 0) return 'a la firma, para iniciar';
    if (i === n - 1) return 'a la entrega de resultados, antes de liberar los archivos finales';
    return 'según el calendario del Anexo B';
  }

  function llenarDesdeProyecto(p) {
    if (!p) return;
    marcarPrueba(false);
    const moral = p.fiscal_rfc ? p.fiscal_rfc.length === 12 : Boolean(p.cliente_org);
    ponerDoc('codigo', p.codigo);
    ponerDoc('cliente_nombre', p.fiscal_razon || p.cliente_org || p.cliente_nombre);
    ponerDoc('cliente_tipo', moral ? 'moral' : 'fisica');
    ponerDoc('cliente_representante', moral ? p.cliente_nombre : '');
    ponerDoc('cliente_rfc', p.fiscal_rfc || '');
    ponerDoc('cliente_domicilio', p.fiscal_cp ? 'C.P. ' + p.fiscal_cp : '');
    ponerDoc('cliente_correo', p.cliente_email);
    ponerDoc('cliente_tel', p.cliente_tel || '');
    ponerDoc('servicio', SERVICIO_TXT[p.servicio] || p.servicio);
    ponerDoc('titulo', p.titulo);
    ponerDoc('total', sinCentavos(p.total_centavos));
    ponerDoc('pagos', p.pagos.map((x, i) => x.concepto + ' | ' + sinCentavos(x.monto_centavos) + ' | ' + cuandoPago(i, p.pagos.length)).join('\n'));
    ponerDoc('conceptos', (SERVICIO_TXT[p.servicio] || p.servicio) + ': ' + p.titulo + ' | 1 | ' + sinCentavos(p.total_centavos));
    let ent = [];
    try { ent = JSON.parse(p.entregables || '[]').map(e => e.nombre).filter(Boolean); } catch (_) { /* nada */ }
    ponerDoc('entregables', (ent.length ? ent : ['Reporte técnico en PDF con métodos, resultados y recomendaciones', 'Datos y figuras del análisis']).join('\n'));
    ponerDoc('publicacion', PUB_LETRA[p.publicacion] || '');
  }

  async function cargarDocs(idElegido) {
    cargarMisDatos();
    const sel = campoDoc('proyecto');
    try {
      const r = await api('/api/admin/proyectos');
      docsProyectos = r.proyectos;
      const actual = idElegido || sel.value;
      sel.replaceChildren(el('option', { value: '', text: 'Sin proyecto: llenar a mano' }),
        ...docsProyectos.map(p => el('option', { value: p.id, text: p.codigo + ' · ' + p.titulo + ' · ' + p.cliente_nombre })));
      if (actual && docsProyectos.some(p => p.id === actual)) { sel.value = actual; if (idElegido) llenarDesdeProyecto(docsProyectos.find(p => p.id === actual)); }
    } catch (e) { error(e.message); }
  }
  campoDoc('proyecto').addEventListener('change', (ev) => llenarDesdeProyecto(docsProyectos.find(p => p.id === ev.currentTarget.value)));

  const lineas = (n) => valDoc(n).split('\n').map(l => l.trim()).filter(Boolean).map(l => l.split('|').map(s => s.trim()));

  function armarDocumento(tipo) {
    const avisos = [];
    const total = aCentavos(valDoc('total'));
    const pagos = lineas('pagos').map(([concepto, monto, cuando], i, todos) => ({ concepto: concepto || 'Pago ' + (i + 1), monto: aCentavos(monto), cuando: cuando || cuandoPago(i, todos.length) }));
    if (pagos.some(x => !(x.monto > 0))) avisos.push('Revisa los montos de los pagos (formato: concepto | monto | cuándo).');
    else if (total > 0 && pagos.length && pagos.reduce((a, x) => a + x.monto, 0) !== total) avisos.push('Los pagos suman ' + dinero(pagos.reduce((a, x) => a + x.monto, 0)) + ' y el total es ' + dinero(total) + '.');
    const conceptos = lineas('conceptos').map(([concepto, cant, precio]) => {
      const c = Number(String(cant || '1').replace(',', '.')); const p = aCentavos(precio);
      return { concepto: concepto || '', cant: c > 0 ? c : 1, precio: p };
    });
    if (conceptos.some(x => !(x.precio >= 0))) avisos.push('Revisa los precios de los conceptos (formato: concepto | cantidad | precio).');
    const sumaConceptos = conceptos.reduce((a, x) => a + Math.round(x.cant * x.precio), 0);
    if (tipo !== 'contrato' && conceptos.length && total > 0 && sumaConceptos !== total) avisos.push('Los conceptos suman ' + dinero(sumaConceptos) + ' y el total es ' + dinero(total) + '.');
    const totalDoc = tipo === 'contrato' ? total : (conceptos.length ? sumaConceptos : total);
    if (!(totalDoc > 0)) avisos.push('Falta el total.');

    const proyecto = docsProyectos.find(p => p.id === valDoc('proyecto'));
    const conIva = valDoc('iva') === 'incluido';
    const retenciones = aCentavos(valDoc('retenciones')) || 0;
    const subtotal = conIva ? Math.round(totalDoc / 1.16) : totalDoc;
    const fecha = valDoc('fecha') ? new Date(valDoc('fecha') + 'T12:00:00') : new Date();
    const moral = valDoc('cliente_tipo') === 'moral';
    const representante = moral ? valDoc('cliente_representante') : '';
    const banco = valDoc('banco'), clabe = valDoc('clabe').replace(/\s/g, '');
    if (clabe && !/^\d{18}$/.test(clabe)) avisos.push('La CLABE debe tener 18 dígitos.');
    const pend = (proyecto?.pagos || []).filter(x => ['pendiente', 'fallido'].includes(x.estado) && x.liga);
    const nombres = { contrato: 'Contrato', cotizacion: 'Cotización', nota: 'Nota de cobro' };
    const codigo = valDoc('codigo');
    const pub = valDoc('publicacion');

    const d = {
      creado: Date.now(),
      titulo_doc: nombres[tipo] + (codigo ? ' ' + codigo : '') + ' — Integrity Research Program',
      doc_titulo: nombres[tipo], es_cotizacion: tipo === 'cotizacion',
      folio: codigo, codigo, cotizacion_folio: codigo,
      fecha_larga: fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      fecha_corta: fecha.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      lugar: valDoc('lugar'),
      prestador_nombre: valDoc('prestador_nombre'), prestador_rfc: valDoc('prestador_rfc').toUpperCase(),
      prestador_regimen: valDoc('prestador_regimen'), prestador_domicilio: valDoc('prestador_domicilio'),
      prestador_correo: valDoc('prestador_correo'),
      cliente_nombre: valDoc('cliente_nombre'), cliente_representante: representante,
      cliente_tipo_txt: moral ? 'ser una sociedad constituida conforme a las leyes mexicanas' : 'ser persona física mayor de edad',
      cliente_rfc: valDoc('cliente_rfc').toUpperCase(), cliente_domicilio: valDoc('cliente_domicilio'),
      cliente_correo: valDoc('cliente_correo'), cliente_tel: valDoc('cliente_tel'),
      cliente_contacto: representante || (moral ? '' : valDoc('cliente_nombre')),
      telefonos: [valDoc('prestador_tel'), valDoc('cliente_tel')].filter(Boolean).join(' y '),
      firma_cliente: representante || valDoc('cliente_nombre'), firma_cliente_org: representante ? valDoc('cliente_nombre') : '',
      servicio: valDoc('servicio'), titulo: valDoc('titulo'),
      entregables: lineas('entregables').map(x => x.join(' | ')),
      entregables_txt: lineas('entregables').map(x => x.join(' | ')).join('; '),
      plazo: valDoc('plazo'), dias_inicio: valDoc('dias_inicio'), dias_revision: valDoc('dias_revision'), anios_conf: valDoc('anios_conf'),
      monto_c: aCentavos(valDoc('monto_c')) > 0 ? dinero(aCentavos(valDoc('monto_c'))) + ' MXN' : '',
      marcas: pub ? ['pub-' + pub] : [],
      total: totalDoc > 0 ? dinero(totalDoc) : '',
      iva_txt: conIva ? 'IVA incluido' : '',
      subtotal: conIva ? dinero(subtotal) : '', iva: conIva ? dinero(totalDoc - subtotal) : '',
      retenciones: retenciones > 0 ? '−' + dinero(retenciones) : '',
      pagos_txt: pagos.length && pagos.every(x => x.monto > 0)
        ? pagos.map((x, i) => '(' + 'abcdef'[i] + ') ' + x.concepto + ', ' + dinero(x.monto) + ', ' + x.cuando).join('; ') : '',
      pagos: pagos.every(x => x.monto > 0) ? pagos.map(x => [x.concepto, x.cuando.charAt(0).toUpperCase() + x.cuando.slice(1), dinero(x.monto)]) : [],
      conceptos: conceptos.every(x => x.precio >= 0) ? conceptos.map(x => [x.concepto, String(x.cant), dinero(x.precio), dinero(Math.round(x.cant * x.precio))]) : [],
      ligas_txt: pend.length ? pend.map(x => x.concepto + ': ' + x.liga).join(' · ') : 'la liga segura que te enviamos por WhatsApp',
      banco: banco && clabe ? banco : '', clabe: banco && clabe ? clabe : '', beneficiario: valDoc('beneficiario'),
      banco_txt: banco && clabe ? banco + ', CLABE ' + clabe + ', a nombre de ' + (valDoc('beneficiario') || valDoc('prestador_nombre')) : ''
    };
    if (retenciones > 0 && tipo !== 'contrato') d.total = dinero(totalDoc - retenciones);
    return { d, avisos };
  }

  /* ---------- Datos de prueba (assets/js/datos-prueba.js, se carga al abrirlo) ---------- */
  let prueba = null; const cajaPrueba = $('[data-prueba-caja]', raiz);
  function marcarPrueba(juego) { prueba = juego || null; mostrar($('[data-prueba-activa]', raiz), Boolean(juego)); }
  let cargaPrueba = null;
  const conPrueba = () => cargaPrueba || (cargaPrueba = new Promise((si, no) => {
    const s = document.createElement('script'); s.src = 'assets/js/datos-prueba.js?v=1'; s.onload = () => si(window.IRP_PRUEBA); s.onerror = () => { cargaPrueba = null; no(new Error('No se pudieron cargar los datos de prueba.')); }; document.head.append(s);
  }));
  function llenarPrueba(P) {
    const j = P.generar();
    campoDoc('proyecto').value = '';
    for (const [k, v] of Object.entries(j.campos)) ponerDoc(k, v);
    ponerDoc('servicio', SERVICIO_TXT[j.clave] || j.clave); ponerDoc('fecha', hoyISO());
    ponerDoc('pagos', j.pagos.map(([c, m], i) => c + ' | ' + m + ' | ' + cuandoPago(i, j.pagos.length)).join('\n'));
    ponerDoc('conceptos', j.conceptos.map(x => x.join(' | ')).join('\n'));
    marcarPrueba(j); error(''); mostrar($('[data-doc-aviso]', fDoc), false);
  }
  $('[data-prueba-abrir]', raiz).addEventListener('click', async (ev) => {
    const abrir = ev.currentTarget.getAttribute('aria-expanded') !== 'true'; ev.currentTarget.setAttribute('aria-expanded', String(abrir)); mostrar(cajaPrueba, abrir);
    if (abrir) try { const c = (await conPrueba()).cuantos; $('[data-prueba-cuantos]', raiz).textContent = `${c.nombres} nombres, ${c.empresas} empresas, ${c.domicilios} domicilios y ${c.proyectos} proyectos`; } catch (e) { error(e.message); }
  });
  $('[data-prueba-llenar]', raiz).addEventListener('click', async () => { try { llenarPrueba(await conPrueba()); } catch (e) { error(e.message); } });
  $$('[data-prueba-doc]', raiz).forEach(b => b.addEventListener('click', () => { if (!window.IRP_PRUEBA) return; llenarPrueba(window.IRP_PRUEBA); generarDocumento(b.dataset.pruebaDoc); }));
  $('[data-prueba-quitar]', raiz).addEventListener('click', () => {
    const mios = Object.fromEntries($$('[data-mio]', fDoc).map(x => [x.name, x.value])); fDoc.reset();
    for (const [k, v] of Object.entries(mios)) ponerDoc(k, v); ponerDoc('fecha', hoyISO()); marcarPrueba(null);
  });

  $$('[data-generar]', fDoc).forEach(b => b.addEventListener('click', () => generarDocumento(b.dataset.generar)));
  function generarDocumento(tipo) {
    error('');
    const { d, avisos } = armarDocumento(tipo);
    if (prueba) { d.prueba = true; for (const [k, v] of Object.entries(prueba.prestador)) if (!d[k]) d[k] = v; }
    const caja = $('[data-doc-aviso]', fDoc);
    caja.textContent = avisos.join(' ');
    mostrar(caja, avisos.length > 0);
    if (avisos.some(a => a.startsWith('Falta el total') || a.startsWith('Revisa') || a.startsWith('La CLABE'))) return;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join('');
    try { localStorage.setItem('irp-doc:' + id, JSON.stringify(d)); }
    catch (_) { return error('El navegador no permitió guardar el documento. Revisa que no estés en modo privado.'); }
    const pagina = tipo === 'contrato' ? 'plantillas/contrato-prestacion-servicios.html' : 'plantillas/nota-de-cobro.html';
    const v = window.open(pagina + '?doc=' + id, '_blank');
    if (!v) { localStorage.removeItem('irp-doc:' + id); error('El navegador bloqueó la ventana nueva. Permite ventanas emergentes para este sitio y vuelve a intentarlo.'); }
  }

  /* ---------- Métricas ---------- */
  const NOMBRES = {
    vista: 'Vistas de página', clic_whatsapp: 'Clics a WhatsApp', clic_correo: 'Clics a correo', clic_pagar: 'Clics en Pagar',
    checkout_iniciado: 'Pagos iniciados', pago_exitoso: 'Pagos confirmados', portal_acceso: 'Entradas al portal',
    clic_servicio: 'Clics a servicios', clic_diagnostico: 'Clics a diagnóstico'
  };
  async function cargarMetricas(dias) {
    const box = $('[data-metricas]', raiz);
    $$('[data-dias]', raiz).forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.dias) === dias)));
    box.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
    let m;
    try { m = await api('/api/admin/metricas?dias=' + dias); } catch (e) { error(e.message); return box.replaceChildren(); }
    const ev = Object.fromEntries(m.eventos.map(x => [x.evento, x.total]));
    const contactos = (ev.clic_whatsapp || 0) + (ev.clic_correo || 0) + (ev.clic_diagnostico || 0);
    const conv = ev.vista ? ((contactos / ev.vista) * 100).toFixed(1) + ' %' : '—';
    const kpi = (k, v) => el('div', { class: 'kpi' }, [el('span', { class: 'kpi__k', text: k }), el('span', { class: 'kpi__v', text: String(v) })]);
    // El servidor solo manda los días con visitas: se completan los vacíos para que
    // el eje sea de tiempo real. En 12 meses cada barra es una semana.
    const DIA = 864e5, iso = n => new Date(n).toISOString().slice(0, 10), porDia = new Map(m.serie.map(d => [d.dia, d]));
    const ult = m.serie.length ? m.serie[m.serie.length - 1].dia : '', hoy = iso(Date.now()), fin = Date.parse(ult > hoy ? ult : hoy), grupo = m.dias > 120 ? 7 : 1, barras = [];
    for (let i = Math.ceil(m.dias / grupo) - 1; i >= 0; i--) {
      const b = { dia: iso(fin - (i * grupo + grupo - 1) * DIA), vistas: 0, contactos: 0 };
      for (let j = 0; j < grupo; j++) { const d = porDia.get(iso(fin - (i * grupo + j) * DIA)); if (d) { b.vistas += d.vistas; b.contactos += d.contactos; } }
      barras.push(b);
    }
    const unidad = grupo > 1 ? 'una semana' : 'un día';
    const max = Math.max(1, ...barras.map(d => d.vistas));
    const serie = el('div', { class: 'serie', role: 'img', 'aria-label': 'Vistas por ' + (grupo > 1 ? 'semana' : 'día') + ' (barra clara) y contactos (parte intensa)' },
      barras.map(d => {
        const s = el('span', { title: (grupo > 1 ? 'Semana del ' : '') + d.dia + ': ' + d.vistas + ' vistas, ' + d.contactos + ' contactos', 'data-c': '' });
        s.style.height = Math.max(1, (d.vistas / max) * 100) + '%';
        s.style.setProperty('--c', d.vistas ? Math.min(100, (d.contactos / d.vistas) * 100) + '%' : '0%');
        return s;
      }));
    const tabla = (titulo, filas) => el('div', { class: 'panel stack' }, [
      el('p', { class: 'h4', text: titulo }),
      el('table', { class: 'tabla' }, el('tbody', {}, filas.map(([a, b]) => el('tr', {}, [el('td', { text: a }), el('td', { class: 'num', text: String(b) })]))))
    ]);
    box.replaceChildren(el('div', { class: 'stack' }, [
      el('div', { class: 'kpis' }, [
        kpi('Cobrado', m.ingresos.cobrado), kpi('Por cobrar', m.ingresos.por_cobrar), kpi('Pagos recibidos', m.ingresos.pagos),
        kpi('Vistas', ev.vista || 0), kpi('Contactos', contactos), kpi('Vista → contacto', conv)
      ]),
      el('div', { class: 'panel stack' }, [el('p', { class: 'h4', text: 'Últimos ' + m.dias + ' días' }),
        el('p', { class: 'leyenda' }, [el('span', { text: 'Vistas (máx. ' + max + ' en ' + unidad + ')' }), el('span', { text: 'Contactos' })]), serie,
        el('p', { class: 'serie__eje mono muted' }, [el('span', { text: barras[0].dia }), el('span', { text: iso(fin) })])]),
      el('div', { class: 'tablas' }, [
        tabla('Eventos', m.eventos.map(x => [NOMBRES[x.evento] || x.evento, x.total])),
        tabla('Páginas más vistas', m.paginas.map(x => [x.pagina, x.total])),
        tabla('Cobrado por servicio', m.por_servicio.map(x => [x.servicio, x.cobrado])),
        tabla('Proyectos por estado', m.proyectos_por_estado.map(x => [x.estado, x.n]))
      ])
    ]));
  }

  /* ---------- Ajustes: contraseña, estado del sistema y sesiones ---------- */
  const fClave = $('[data-form-clave]', raiz), okClave = $('[data-clave-ok]', raiz);
  const verClaves = (si) => {
    ['actual', 'nueva', 'repite'].forEach(n => { fClave.elements[n].type = si ? 'text' : 'password'; });
    const b = $('[data-ver-claves]', raiz); b.textContent = si ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-pressed', String(si));
  };
  $('[data-ver-claves]', raiz).addEventListener('click', (e) => verClaves(e.currentTarget.getAttribute('aria-pressed') !== 'true'));
  // Sílabas al azar, fáciles de teclear y dictar (unos 60 bits: imposible de adivinar probando)
  $('[data-sugerir]', raiz).addEventListener('click', () => {
    const c = 'bcdfglmnprstvz', v = 'aeiou', al = (n) => { const x = new Uint32Array(1), tope = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(x); while (x[0] >= tope); return x[0] % n; };
    const palabra = (n) => Array.from({ length: n }, () => c[al(c.length)] + v[al(v.length)]).join('');
    fClave.elements.nueva.value = fClave.elements.repite.value = [palabra(3), palabra(3), palabra(2), palabra(2)].join('-');
    verClaves(true); mostrar(okClave, false);
  });
  fClave.addEventListener('submit', async (ev) => {
    ev.preventDefault(); error(''); mostrar(okClave, false);
    const v = (n) => fClave.elements[n].value, b = fClave.querySelector('button[type=submit]');
    if (v('nueva') !== v('repite')) { error('Las dos contraseñas nuevas no coinciden.'); fClave.elements.repite.focus(); return; }
    b.setAttribute('aria-busy', 'true');
    try {
      const r = await api('/api/admin/contrasena', { metodo: 'POST', datos: { actual: v('actual'), nueva: v('nueva') } });
      guardarSesion(r.sesion); fClave.reset(); verClaves(false); mostrar($('[data-aviso-llave]', raiz), false);
      okClave.textContent = 'Contraseña guardada. Desde ahora entras con ella y las demás sesiones quedaron cerradas.'; mostrar(okClave); cargarEstado();
    } catch (e) { error(e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message); raiz.scrollIntoView({ block: 'start' }); }
    b.removeAttribute('aria-busy');
  });
  const AVISO_VIEJO = 'El servidor todavía tiene la versión anterior. Actualízalo con doble clic en servidor/herramientas/PUBLICAR SERVIDOR.cmd.';

  async function cargarEstado() {
    const caja = $('[data-estado]', raiz), nota = $('[data-clave-estado]', raiz); caja.replaceChildren(el('p', { class: 'muted', text: 'Revisando…' }));
    let s; try { s = await api('/api/admin/estado'); } catch (e) { nota.textContent = ''; caja.replaceChildren(el('p', { class: 'aviso aviso--alerta', text: e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message })); return; }
    nota.textContent = s.contrasena.propia ? 'Ya tienes contraseña propia, guardada el ' + new Date(s.contrasena.desde.replace(' ', 'T') + 'Z').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Todavía entras con la llave inicial. Elige aquí tu contraseña.';
    const c = s.cobro, cta = c.cuenta, av = c.aviso, SI = ['Listo', 'ok'], OJO = ['Revisar', 'espera'], NO = ['Falta', 'mal'], OPC = ['Opcional', ''];
    const nombres = { card: 'tarjeta (con Google Pay y Apple Pay)', customer_balance: 'SPEI', oxxo: 'OXXO', link: 'Link' }, lista = (x) => x.map(m => nombres[m] || m).join(', ');
    const filas = [
      ['Base de datos', s.base.lista ? SI : NO, s.base.lista ? s.base.proyectos + (s.base.proyectos === 1 ? ' proyecto guardado.' : ' proyectos guardados.') : 'El servidor no pudo leer la base.'],
      ['Contraseña del panel', s.contrasena.propia ? SI : OJO, s.contrasena.propia ? 'Contraseña propia.' : 'Sigues usando la llave inicial.'],
      ['Llave de Stripe', !c.llave ? NO : c.modo === 'real' ? SI : OJO, !c.llave ? 'Sin ella no se puede cobrar.' : c.modo === 'real' ? 'Modo real: los cobros son de verdad.' : 'Modo de prueba: no se cobra dinero real.'],
      c.llave && ['Cuenta de Stripe', !cta ? OJO : cta.cobra && cta.deposita && !cta.pendientes ? SI : NO, !cta ? 'La llave no tiene permiso para revisarla.' : !cta.cobra ? 'Stripe todavía no te permite cobrar.' : cta.pendientes ? 'Stripe te pide ' + cta.pendientes + ' dato(s) más.' : 'Puede cobrar y depositar.' + (cta.deposito_manual ? ' Los depósitos a tu banco son manuales: tienes que pedirlos en Stripe.' : '')],
      ['Aviso de pagos (webhook)', !c.secreto_webhook ? NO : !av ? OJO : av.existe && av.activo && !av.faltan.length ? SI : NO, !c.secreto_webhook ? 'Falta el secreto de firma: los pagos no se marcarían solos.' : !av ? 'La llave no tiene permiso para revisarlo.' : !av.existe ? 'Stripe no tiene registrado este servidor.' : !av.activo ? 'Está apagado en Stripe.' : av.faltan.length ? 'Faltan eventos: ' + av.faltan.join(', ') : 'Stripe avisa a este servidor y los pagos se marcan solos.'],
      ['Métodos de pago', !c.encendidos ? OJO : c.encendidos.length === c.metodos.length ? SI : OJO, !c.encendidos ? 'Se piden: ' + lista(c.metodos) + '. No pude confirmar cuáles están encendidos en Stripe.' : c.encendidos.length === c.metodos.length ? 'Encendidos: ' + lista(c.encendidos) + '.' + (c.metodos.includes('oxxo') ? ' La ficha OXXO dura ' + c.oxxo_dias + ' días.' : '') : 'Enciende en Stripe: ' + lista(c.metodos.filter(m => !c.encendidos.includes(m))) + '.'],
      s.notificaciones && ['Avisos al celular', s.notificaciones.celular ? SI : NO, s.notificaciones.celular ? 'Te llega un aviso con cada pago, acceso al portal y cambio.' : 'Falta el secreto NTFY_TOPIC en Cloudflare: todavía no te llegan avisos instantáneos.'],
      s.documentos && ['Documentos PDF', s.documentos.compilador ? SI : NO, s.documentos.compilador ? 'Los PDF se compilan en GitHub (' + s.documentos.repo + ').' : 'Falta: ' + s.documentos.falta.join(', ') + '. Sin esto no se arman los PDF automáticos.'],
      ['Correos automáticos', s.correos ? SI : OPC, s.correos ? 'Encendidos.' : 'Apagados: necesitan dominio propio. Mientras tanto, mandas las ligas por WhatsApp.'],
      ['Anti-spam del portal', s.antispam ? SI : OPC, s.antispam ? 'Turnstile encendido.' : 'Sin configurar. Hace falta cuando los clientes pidan su enlace por correo.']
    ].filter(Boolean);
    caja.replaceChildren(el('ul', { class: 'revision' }, filas.map(([t, p, d]) => el('li', {}, [el('div', {}, [el('p', { class: 'revision__t', text: t }), el('p', { class: 'muted', text: d })]), pill(p)]))));
  }
  $('[data-revisar]', raiz).addEventListener('click', cargarEstado);
  $('[data-aviso-prueba]', raiz)?.addEventListener('click', async () => {
    error(''); const o = $('[data-aviso-ok]', raiz); mostrar(o, false);
    try {
      const r = await api('/api/admin/aviso-prueba', { metodo: 'POST', datos: {} });
      o.textContent = r.celular?.enviado ? 'Mandé un aviso de prueba. Revisa tu celular.' : r.celular?.motivo === 'sin_tema' ? 'No salió ningún aviso: falta configurar NTFY_TOPIC en Cloudflare.' : 'ntfy no aceptó el aviso. Revisa el tema en Cloudflare.';
      mostrar(o);
    } catch (e) { error(e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message); }
  });
  $('[data-ir-ajustes]', raiz).addEventListener('click', () => { tab('ajustes'); $('#c-actual').focus(); });
  $('[data-cerrar-sesiones]', raiz).addEventListener('click', async () => {
    error(''); const o = $('[data-sesiones-ok]', raiz); mostrar(o, false);
    try { const r = await api('/api/admin/cerrar-sesiones', { metodo: 'POST', datos: {} }); guardarSesion(r.sesion); o.textContent = 'Listo. Solo sigue abierta esta sesión.'; mostrar(o); } catch (e) { error(e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message); }
  });

  /* Cambia la contraseña por una sesión. Si el servidor aún es el anterior (no conoce esta ruta),
     responde "No autorizado." y se usa la llave directa, como antes. */
  async function iniciar(contrasena) {
    const r = await fetch(API + '/api/admin/entrar', { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contrasena }) });
    let c = {}; try { c = await r.json(); } catch (_) { /* vacío */ }
    if (r.ok) { guardarSesion(c.sesion); return c.con_llave_inicial; }
    if (r.status === 401 && c.error === 'No autorizado.' && /^[\x21-\x7e]+$/.test(contrasena)) {
      const p = await fetch(API + '/api/admin/metricas?dias=1', { credentials: 'omit', headers: { authorization: 'Bearer ' + contrasena } });
      if (p.ok) { guardarSesion(contrasena); return false; }
      throw new Error('Contraseña incorrecta.');
    }
    throw new Error(c.error || 'Error ' + r.status);
  }

  /* ---------- Arranque ---------- */
  if (!API) { mostrar($('[data-sin-api]', raiz)); return; }
  $('[data-form-token]', raiz).addEventListener('submit', async (ev) => {
    ev.preventDefault(); error('');
    const b = ev.currentTarget.querySelector('button[type=submit]'); b.setAttribute('aria-busy', 'true');
    try { entrar(await iniciar($('#a-token').value.trim())); $('#a-token').value = ''; }
    catch (e) { error(/fetch/i.test(e.message) ? SIN_RED : e.message); }
    b.removeAttribute('aria-busy');
  });
  $('[data-salir]', raiz).addEventListener('click', salir);
  $$('[data-tab]', raiz).forEach(b => b.addEventListener('click', () => tab(b.dataset.tab)));
  $$('[data-dias]', raiz).forEach(b => b.addEventListener('click', () => cargarMetricas(Number(b.dataset.dias))));
  if (token) entrar();
})();
