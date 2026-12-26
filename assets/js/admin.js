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
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const h of [].concat(hijos)) if (h != null && h !== false) n.append(h);
    return n;
  };
  const error = (msg) => { const e = $('[data-error]', raiz); e.textContent = msg || ''; mostrar(e, Boolean(msg)); };

  const METODOS = { card: 'Tarjeta', oxxo: 'OXXO', link: 'Link', transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };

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
    if (!r.ok) throw Object.assign(new Error(c.error || 'Error ' + r.status), { datos: c });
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
    token = ''; v2 = null; v3 = false; clientes = null;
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
    tab('nuevo'); traerClientes();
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
    if (nombre === 'clientes') cargarClientes();
    if (nombre === 'historial') cargarHistorial(filtroHist);
  }

  /* El servidor nuevo trae gestión de datos e historial. Con el servidor anterior esas partes se
     esconden y se avisa que hay que actualizarlo; todo lo demás funciona igual. */
  let v2 = null, v3 = false; // v3: clientes que repiten (enlace por proyecto, anular accesos, mover proyectos)
  const leerVersion = (s) => { v2 = (s.version_api || 0) >= 2; v3 = (s.version_api || 0) >= 3; };
  async function capacidades() {
    if (v2 !== null) return v2;
    try { leerVersion(await api('/api/admin/estado')); }
    catch (e) { if (e.message === 'Ruta no encontrada.') v2 = false; else return false; }
    return v2;
  }
  const avisoViejo = () => el('p', { class: 'aviso aviso--alerta', text: AVISO_VIEJO });

  /* ---------- Nueva cotización ---------- */
  function leerPlan(texto) {
    return texto.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [concepto, pct] = l.split('|').map(s => s.trim());
      return { concepto, porcentaje: Number(String(pct).replace('%', '')) };
    });
  }

  /* Clientes que repiten: la lista se usa para sugerir correos y avisar a qué cuenta entra el proyecto. */
  let clientes = null;
  async function traerClientes(otraVez = false) {
    if (clientes && !otraVez) return clientes;
    if (!await capacidades()) return [];
    try { clientes = (await api('/api/admin/clientes')).clientes; } catch (_) { return clientes || []; }
    $('#lista-clientes').replaceChildren(...clientes.map(c => el('option', { value: c.email, text: c.nombre + (c.organizacion ? ' · ' + c.organizacion : '') })));
    return clientes;
  }
  const cuantos = (n) => n + (n === 1 ? ' proyecto' : ' proyectos');
  const fNuevo = $('[data-form-nuevo]', raiz), avisoCliente = $('[data-cliente-conocido]', raiz);
  async function reconocerCliente() {
    const email = fNuevo.elements.email.value.trim().toLowerCase();
    mostrar(avisoCliente, false);
    if (!email) return;
    const c = (await traerClientes()).find(x => x.email.toLowerCase() === email);
    if (!c || fNuevo.elements.email.value.trim().toLowerCase() !== email) return;
    for (const n of ['nombre', 'organizacion', 'telefono']) if (!fNuevo.elements[n].value.trim() && c[n]) fNuevo.elements[n].value = c[n];
    avisoCliente.textContent = 'Cliente frecuente: ' + c.nombre + ', con ' + cuantos(c.proyectos) + '. El nuevo se suma a su misma cuenta y será el primero que vea en su portal.';
    mostrar(avisoCliente);
  }
  fNuevo.elements.email.addEventListener('change', reconocerCliente);

  fNuevo.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    error('');
    const f = ev.currentTarget, v = (n) => f.elements[n].value.trim();
    const b = f.querySelector('button[type=submit]');
    if (b.getAttribute('aria-busy') === 'true') return; // doble Enter
    const plan = leerPlan(f.elements.plan.value), suma = plan.reduce((a, x) => a + x.porcentaje, 0);
    if (plan.some(x => !(x.porcentaje > 0)) || Math.abs(suma - 100) > 0.01) { error('Revisa el plan de pagos: una línea por pago (concepto | %) y que sumen 100.'); return; }
    b.setAttribute('aria-busy', 'true');
    const prueba = f.elements.es_prueba.checked;
    if (prueba && !await capacidades()) { b.removeAttribute('aria-busy'); error(AVISO_VIEJO); return; }
    try {
      const datos = {
        cliente: { email: v('email'), nombre: v('nombre'), organizacion: v('organizacion'), telefono: v('telefono') },
        servicio: v('servicio'), titulo: v('titulo'), descripcion: v('descripcion'), total: v('total'),
        pagos: plan, publicacion: v('publicacion'), es_prueba: prueba
      };
      let r;
      while (!r) {
        try { r = await api('/api/admin/proyectos', { metodo: 'POST', datos }); }
        catch (e) { // el servidor pregunta antes de meter el proyecto a la cuenta de otro o de repetirlo
          const que = e.datos?.codigo;
          if (que === 'cliente_distinto' && !datos.confirmar_cliente && confirm(e.message + '\n\n¿Es la misma cuenta y quieres agregarlo ahí?')) datos.confirmar_cliente = true;
          else if (que === 'posible_duplicado' && !datos.confirmar_duplicado && confirm(e.message + '\n\n¿Crear otro igual de todos modos?')) datos.confirmar_duplicado = true;
          else throw e;
        }
      }
      const email = v('email'), telefono = v('telefono') || (clientes || []).find(c => c.email.toLowerCase() === email.toLowerCase())?.telefono || '';
      const nombre = (r.cliente?.nombre || v('nombre')).split(' ')[0];
      const res = $('[data-resultado]', raiz);
      res.replaceChildren(
        el('p', { class: 'aviso', text: 'Proyecto ' + r.proyecto.codigo + (prueba ? ' de prueba' : '') + ' creado' + (r.cliente?.recurrente ? ' en la cuenta de ' + r.cliente.nombre : '') + '. Manda la liga del primer pago al cliente.' }),
        ...r.pagos.map(p => filaLiga(p.concepto + ' (' + p.monto + ')', p.liga, telefono,
          'Hola ' + nombre + ', te comparto la liga para el ' + p.concepto.toLowerCase() + ' de tu proyecto con Integrity (' + r.proyecto.codigo + '). Puedes pagar con tarjeta o en OXXO:')),
        botonEnlace({ id: r.proyecto.id, codigo: r.proyecto.codigo, cliente_email: email, cliente_nombre: nombre, cliente_tel: telefono })
      );
      mostrar(res);
      f.reset();
      f.elements.plan.value = 'Anticipo 50 % | 50\nLiquidación 50 % | 50';
      mostrar(avisoCliente, false); traerClientes(true);
    } catch (e) { error(e.message); }
    b.removeAttribute('aria-busy');
  });

  /* ---------- Proyectos y pagos ---------- */
  const ESTADOS = ['cotizado', 'activo', 'en_revision', 'entregado', 'cerrado', 'cancelado'];
  const ESTADO_TXT = { cotizado: ['Cotizado', ''], activo: ['Activo', 'ok'], en_revision: ['En revisión', 'espera'], entregado: ['Entregado', 'ok'], cerrado: ['Cerrado', ''], cancelado: ['Cancelado', 'mal'] };
  const PAGO_TXT = { pendiente: ['Pendiente', 'espera'], esperando_oxxo: ['Espera OXXO', 'espera'], pagado: ['Pagado', 'ok'], fallido: ['Fallido', 'mal'], cancelado: ['Cancelado', ''] };
  const pill = ([txt, tipo]) => el('span', { class: 'pill' + (tipo ? ' pill--' + tipo : ''), text: txt });
  const PUB = { pendiente: 'Pendiente', coautoria: 'Coautoría', anonimizado: 'Anonimizado', no_publicar: 'No publicar' };

  const fechaCorta = (s) => { const d = new Date(String(s || '').replace(' ', 'T') + 'Z'); return isNaN(d) ? '' : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); };

  /* Enlace al portal. Con un proyecto, el cliente lo ve primero; los demás siguen abajo, en la misma página. */
  async function pintarEnlace(caja, datos, respaldo = {}) {
    const r = await api('/api/admin/enlace-portal', { metodo: 'POST', datos });
    const nombre = r.cliente?.nombre || respaldo.nombre || '', tel = r.cliente?.telefono || respaldo.tel || '';
    const que = r.primero ? 'Al abrirlo ve primero ' + r.primero.codigo + ' · ' + r.primero.titulo + (r.total > 1 ? ', y abajo ' + (r.total === 2 ? 'su otro proyecto' : 'sus otros ' + (r.total - 1) + ' proyectos') : '') + '. ' : r.total === 0 ? 'Este cliente todavía no tiene proyectos. ' : '';
    caja.replaceChildren(
      filaLiga('Portal' + (nombre ? ' de ' + nombre : ''), r.enlace, tel, 'Hola ' + nombre.split(' ')[0] + ', este es tu enlace personal al portal de Integrity' + (respaldo.codigo ? ' para tu proyecto ' + respaldo.codigo : '') + '. Dura ' + (r.dias || 30) + ' días:'),
      el('p', { class: 'note', text: que + 'Dura ' + (r.dias || 30) + ' días y se puede abrir varias veces. Quien lo tenga puede entrar: mándalo solo al cliente.' }));
    mostrar(caja);
  }
  function botonEnlace(p) {
    const caja = el('div', { class: 'stack oculto' });
    const b = el('button', { class: 'copy-btn mono', type: 'button', text: 'Enlace al portal', onclick: async () => {
      error(''); b.disabled = true;
      try { await pintarEnlace(caja, { email: p.cliente_email, proyecto_id: p.id }, { nombre: p.cliente_nombre, tel: p.cliente_tel, codigo: p.codigo }); } catch (e) { error(e.message); }
      b.disabled = false;
    } });
    return el('div', { class: 'enlace-portal' }, [b, caja]);
  }

  function tarjeta(p) {
    let entregables = [];
    try { entregables = JSON.parse(p.entregables || '[]'); } catch (_) { /* nada */ }
    const sel = (nombre, opciones, actual) => el('select', { name: nombre }, opciones.map(([v, t]) => {
      const o = el('option', { value: v, text: t }); if (v === actual) o.selected = true; return o;
    }));
    const casillaPrueba = el('input', { type: 'checkbox', name: 'es_prueba' });
    casillaPrueba.checked = Boolean(p.es_prueba);
    const form = el('form', { class: 'form stack' }, [
      v2 && el('div', { class: 'field' }, [el('label', { text: 'Título' }), el('input', { name: 'titulo', value: p.titulo || '', maxlength: '160' })]),
      v2 && el('div', { class: 'field' }, [el('label', { text: 'Descripción (la ve el cliente)' }), el('textarea', { name: 'descripcion', rows: '2', maxlength: '2000' }, p.descripcion || '')]),
      v2 && el('div', { class: 'field' }, [el('label', { text: 'Brief (lo ve el cliente; "## " abre un apartado y "- " un punto)' }), el('textarea', { name: 'brief', rows: '5', maxlength: '6000' }, p.brief || '')]),
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Estado' }), sel('estado', ESTADOS.map(e => [e, ESTADO_TXT[e][0]]), p.estado)]),
        el('div', { class: 'field' }, [el('label', { text: 'Publicación' }), sel('publicacion', Object.entries(PUB), p.publicacion)])
      ]),
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Etapa (la ve el cliente)' }), el('input', { name: 'etapa', value: p.etapa || '' })]),
        el('div', { class: 'field' }, [el('label', { text: 'Avance %' }), el('input', { name: 'avance', type: 'number', min: '0', max: '100', value: String(p.avance || 0) })])
      ]),
      el('div', { class: 'field' }, [
        el('label', { text: 'Entregables (una línea: grupo · nombre | https://liga)' }),
        el('textarea', { name: 'entregables', rows: '3' }, entregables.map(e => e.nombre + ' | ' + e.url).join('\n'))
      ]),
      v2 && el('label', { class: 'check-row' }, [casillaPrueba, el('span', { text: 'Proyecto de prueba (no cuenta en métricas y se puede borrar)' })]),
      el('button', { class: 'btn btn--primary btn--sm', type: 'submit', text: 'Guardar cambios' })
    ]);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); error('');
      const fd = new FormData(form);
      const lista = String(fd.get('entregables')).split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const i = l.lastIndexOf('|'); return { nombre: (i > 0 ? l.slice(0, i).trim() : '') || 'Documento', url: l.slice(i + 1).trim() };
      });
      if (fd.get('estado') === 'cancelado' && p.estado !== 'cancelado' && !confirm('¿Cancelar ' + p.codigo + '? Las ligas sin pagar dejan de funcionar. Lo ya cobrado no se toca.')) return;
      const datos = { estado: fd.get('estado'), publicacion: fd.get('publicacion'), etapa: fd.get('etapa'), avance: fd.get('avance'), entregables: lista };
      if (v2) Object.assign(datos, { titulo: fd.get('titulo'), descripcion: fd.get('descripcion'), brief: fd.get('brief'), es_prueba: casillaPrueba.checked });
      try {
        await api('/api/admin/proyectos/' + p.id, { metodo: 'POST', datos });
        cargarProyectos(p.id);
      } catch (e) { error(e.message); }
    });

    const pagos = el('table', { class: 'tabla tabla--fichas' }, [
      el('thead', {}, el('tr', {}, ['Concepto', 'Monto', 'Estado', 'Método', ''].map(t => el('th', { text: t })))),
      el('tbody', {}, p.pagos.map(x => el('tr', {}, [
        el('td', { text: x.concepto }), el('td', { class: 'num', 'data-t': 'Monto', text: x.monto }), el('td', { 'data-t': 'Estado' }, pill(PAGO_TXT[x.estado] || [x.estado, ''])),
        el('td', { 'data-t': 'Método', text: METODOS[x.metodo] || x.metodo || '—' }),
        el('td', {}, x.estado === 'cancelado' && v2 ? el('button', { class: 'copy-btn mono', type: 'button', text: 'Reactivar liga', onclick: () => accionPago(x, 'reactivar') })
          : ['pendiente', 'fallido'].includes(x.estado) ? el('div', { class: 'flex wrap gap-s' }, [
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Copiar liga', onclick: (e) => copiar(x.liga, e.currentTarget) }),
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Marcar pagado (transferencia)', onclick: async () => {
            if (!confirm('¿Confirmas que ya ves ' + x.monto + ' en tu cuenta? Avísale tú al cliente: los correos automáticos todavía no están activos.')) return;
            try { await api('/api/admin/pagos/' + x.id + '/manual', { metodo: 'POST', datos: { metodo: 'transferencia' } }); cargarProyectos(p.id); }
            catch (e) { error(e.message); }
          } }),
          v2 && el('button', { class: 'copy-btn mono', type: 'button', text: 'Cancelar liga', onclick: () => {
            if (confirm('¿Cancelar la liga de ' + x.concepto + ' (' + x.monto + ')? Deja de funcionar al instante; puedes reactivarla después.')) accionPago(x, 'cancelar');
          } })
        ]) : (x.factura_stripe_url && /^https:\/\//.test(x.factura_stripe_url) ? el('a', { class: 'link-arrow', href: x.factura_stripe_url, target: '_blank', rel: 'noopener', text: 'Comprobante' }) : ''))
      ])))
    ]);

    const suyos = proyectos.filter(x => x.cliente_id === p.cliente_id), numero = suyos.length - suyos.indexOf(p);
    return el('article', { class: 'panel proy', 'data-id': p.id, tabindex: '-1' }, [
      el('div', { class: 'proy__head' }, [
        el('div', {}, [
          el('p', { class: 'etiqueta', text: p.codigo + ' · ' + p.servicio + ' · ' + fechaCorta(p.creado) + (p.es_prueba ? ' · PRUEBA' : '') }),
          el('p', { class: 'h3', text: p.titulo }),
          el('p', { class: 'muted', text: p.cliente_nombre + ' · ' + p.cliente_email + (p.cliente_org ? ' · ' + p.cliente_org : '') }),
          suyos.length > 1 ? el('button', { class: 'copy-btn mono', type: 'button', text: 'Cliente frecuente: proyecto ' + numero + ' de ' + suyos.length, onclick: () => verDeCliente(p.cliente_email) }) : null
        ]),
        pill(ESTADO_TXT[p.estado] || [p.estado, ''])
      ]),
      el('div', { class: 'tabla-scroll' }, pagos),
      el('div', { class: 'flex wrap gap-s' }, [el('button', { class: 'copy-btn mono', type: 'button', text: 'Contrato y notas', onclick: () => tab('documentos', p.id) })]),
      botonEnlace(p),
      el('details', {}, [el('summary', { text: 'Editar datos, estado, avance y entregables' }), form]),
      v2 ? el('details', {}, [el('summary', { text: 'Pagos: cambiar, agregar o borrar el proyecto' }), masAcciones(p)]) : null
    ]);
  }

  async function accionPago(x, que) {
    error('');
    try { await api('/api/admin/pagos/' + x.id + '/' + que, { metodo: 'POST', datos: {} }); cargarProyectos(x.proyecto_id); }
    catch (e) { error(e.message); }
  }

  function masAcciones(p) {
    const opciones = p.pagos.map(x => el('option', { value: x.id, text: x.concepto + ' · ' + x.monto + ' · ' + (PAGO_TXT[x.estado] || [x.estado])[0] }));
    const fPago = el('form', { class: 'form stack' }, [
      el('p', { class: 'etiqueta', text: 'Cambiar un pago' }),
      el('div', { class: 'field' }, [el('label', { text: 'Pago' }), el('select', { name: 'pago' }, opciones)]),
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Concepto nuevo (vacío = igual)' }), el('input', { name: 'concepto', maxlength: '80' })]),
        el('div', { class: 'field' }, [el('label', { text: 'Monto nuevo en pesos (vacío = igual)' }), el('input', { name: 'monto', inputmode: 'decimal' })])
      ]),
      el('p', { class: 'help', text: 'El monto solo cambia en pagos pendientes; la liga anterior se cierra en Stripe y la misma liga cobra el monto nuevo. Lo ya cobrado no se modifica.' }),
      el('button', { class: 'btn btn--ghost btn--sm', type: 'submit', text: 'Guardar pago' })
    ]);
    fPago.addEventListener('submit', async (ev) => {
      ev.preventDefault(); error('');
      const x = p.pagos.find(y => y.id === fPago.elements.pago.value), concepto = fPago.elements.concepto.value.trim(), monto = fPago.elements.monto.value.trim();
      if (!concepto && !monto) { error('Escribe un concepto o un monto nuevo.'); return; }
      const datos = {}; if (concepto) datos.concepto = concepto; if (monto) datos.monto = monto;
      if (x.estado === 'pagado') {
        if (monto) { error('Ese pago ya está cobrado: su monto no se cambia. Si hay que devolver dinero, hazlo desde Stripe.'); return; }
        if (!confirm('Ese pago ya está cobrado. Solo se cambiará el texto del concepto. ¿Seguir?')) return;
        datos.confirmar = true;
      } else if (monto && !confirm('¿Cambiar ' + x.concepto + ' de ' + x.monto + ' a $' + monto + '? Si el cliente tenía la página de pago abierta, tendrá que recargarla.')) return;
      try { await api('/api/admin/pagos/' + x.id, { metodo: 'POST', datos }); cargarProyectos(p.id); } catch (e) { error(e.message); }
    });
    const fNuevo = el('form', { class: 'form stack' }, [
      el('p', { class: 'etiqueta', text: 'Agregar un pago' }),
      el('div', { class: 'form-row' }, [
        el('div', { class: 'field' }, [el('label', { text: 'Concepto' }), el('input', { name: 'concepto', maxlength: '80', required: '' })]),
        el('div', { class: 'field' }, [el('label', { text: 'Monto en pesos' }), el('input', { name: 'monto', inputmode: 'decimal', required: '' })])
      ]),
      el('button', { class: 'btn btn--ghost btn--sm', type: 'submit', text: 'Agregar y crear liga' })
    ]);
    fNuevo.addEventListener('submit', async (ev) => {
      ev.preventDefault(); error('');
      try { await api('/api/admin/proyectos/' + p.id + '/pagos', { metodo: 'POST', datos: { concepto: fNuevo.elements.concepto.value, monto: fNuevo.elements.monto.value } }); cargarProyectos(p.id); }
      catch (e) { error(e.message); }
    });
    const cobrado = p.pagos.some(x => ['pagado', 'esperando_oxxo'].includes(x.estado));
    const borrar = el('div', { class: 'stack' }, [
      el('p', { class: 'etiqueta', text: 'Borrar el proyecto' }),
      el('p', { class: 'help', text: cobrado && !p.es_prueba ? 'Tiene pagos cobrados: no se puede borrar para no perder el registro. Cámbialo a Cancelado.' : 'Se borran el proyecto y sus ligas (se cierran en Stripe). Queda una copia en el Historial.' }),
      el('div', {}, el('button', { class: 'btn btn--ghost btn--sm', type: 'button', text: 'Borrar proyecto', disabled: cobrado && !p.es_prueba ? '' : null, onclick: async () => {
        const c = prompt('Para borrar escribe el código del proyecto: ' + p.codigo);
        if (c == null) return;
        error('');
        try {
          const r = await api('/api/admin/proyectos/' + p.id + '/borrar', { metodo: 'POST', datos: { confirmar: c.trim() } });
          if (r.cobros_en_stripe) alert('Borrado. Tenía ' + r.cobros_en_stripe + ' cobro(s) en Stripe: siguen ahí; si era prueba con dinero real, reembólsalo desde Stripe.');
          cargarProyectos();
        } catch (e) { error(e.message); }
      } }))
    ]);
    const fMover = v3 && el('form', { class: 'form stack' }, [
      el('p', { class: 'etiqueta', text: 'Pasar a otro cliente' }),
      el('p', { class: 'help', text: 'Por si quedó en la cuenta equivocada, o si la misma persona tiene dos correos. Se va con todos sus pagos y deja de verse en el portal de ' + p.cliente_nombre + '.' }),
      el('div', { class: 'field' }, [el('label', { text: 'Correo del otro cliente (ya registrado)' }), el('input', { name: 'email', type: 'email', list: 'lista-clientes', required: '' })]),
      el('button', { class: 'btn btn--ghost btn--sm', type: 'submit', text: 'Pasar proyecto' })
    ]);
    if (fMover) fMover.addEventListener('submit', async (ev) => {
      ev.preventDefault(); error('');
      const email = fMover.elements.email.value.trim(), c = (await traerClientes()).find(x => x.email.toLowerCase() === email.toLowerCase());
      if (!confirm('¿Pasar ' + p.codigo + ' a ' + (c ? c.nombre + ' (' + c.email + ')' : email) + '? Esa persona lo verá en su portal.')) return;
      try { await api('/api/admin/proyectos/' + p.id + '/cliente', { metodo: 'POST', datos: { email } }); traerClientes(true); cargarProyectos(p.id); } catch (e) { error(e.message); }
    });
    return el('div', { class: 'stack' }, [p.pagos.length ? fPago : null, fNuevo, fMover, borrar]);
  }

  /* Lista con búsqueda. Tras guardar algo se vuelve a la misma tarjeta, no al principio de la página. */
  let proyectos = [], totalProyectos = 0, grupoProy = '';
  const buscador = $('[data-buscar]', raiz);
  const GRUPO_PROY = { curso: ['cotizado', 'activo', 'en_revision'], listos: ['entregado', 'cerrado'], cancelado: ['cancelado'] };
  const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function pintarProyectos() {
    const palabras = plano(buscador.value).split(/\s+/).filter(Boolean);
    const visibles = proyectos.filter(p => (!grupoProy || GRUPO_PROY[grupoProy].includes(p.estado))
      && palabras.every(w => plano([p.codigo, p.titulo, p.cliente_nombre, p.cliente_email, p.cliente_org, SERVICIO_TXT[p.servicio]].join(' ')).includes(w)));
    $$('[data-grupo]', raiz).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.grupo === grupoProy)));
    $('[data-cuenta-proy]', raiz).textContent = visibles.length === proyectos.length ? cuantos(proyectos.length) + (totalProyectos > proyectos.length ? ' más recientes de ' + totalProyectos : '') : visibles.length + ' de ' + cuantos(proyectos.length);
    $('[data-lista]', raiz).replaceChildren(...(visibles.length ? visibles.map(tarjeta) : [el('p', { class: 'muted', text: proyectos.length ? 'Ningún proyecto coincide con la búsqueda.' : 'Aún no hay proyectos.' })]));
  }
  async function cargarProyectos(foco) {
    const lista = $('[data-lista]', raiz);
    if (!foco) lista.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
    await capacidades();
    try {
      const r = await api('/api/admin/proyectos');
      proyectos = r.proyectos; totalProyectos = r.total || r.proyectos.length;
      pintarProyectos();
      const t = foco && $('[data-id="' + foco + '"]', lista);
      if (t) { t.scrollIntoView({ block: 'start' }); t.focus({ preventScroll: true }); t.classList.add('recien'); setTimeout(() => t.classList.remove('recien'), 1800); }
    } catch (e) { error(e.message); if (!foco) lista.replaceChildren(); }
  }
  function verDeCliente(email) { buscador.value = email; grupoProy = ''; tab('proyectos'); }
  buscador.addEventListener('input', pintarProyectos);
  $$('[data-grupo]', raiz).forEach(b => b.addEventListener('click', () => { grupoProy = b.dataset.grupo; pintarProyectos(); }));

  $('[data-form-enlace]', raiz).addEventListener('submit', async (ev) => {
    ev.preventDefault(); error('');
    const email = ev.currentTarget.elements.email.value.trim();
    try {
      const c = (await traerClientes()).find(x => x.email.toLowerCase() === email.toLowerCase());
      await pintarEnlace($('[data-enlace]', raiz), { email }, { nombre: c?.nombre, tel: c?.telefono });
    } catch (e) { error(e.message); }
  });

  /* ---------- Clientes ---------- */
  async function cargarClientes() {
    const caja = $('[data-clientes]', raiz);
    caja.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
    if (!await capacidades()) { caja.replaceChildren(avisoViejo()); return; }
    let r; try { r = await api('/api/admin/clientes'); } catch (e) { caja.replaceChildren(); error(e.message); return; }
    clientes = null; traerClientes();
    if (!r.clientes.length) { caja.replaceChildren(el('p', { class: 'muted', text: 'Aún no hay clientes.' })); return; }
    caja.replaceChildren(...r.clientes.map(c => {
      const cajaEnlace = el('div', { class: 'stack oculto' });
      const f = el('form', { class: 'form stack' }, [
        el('div', { class: 'form-row' }, [
          el('div', { class: 'field' }, [el('label', { text: 'Nombre' }), el('input', { name: 'nombre', value: c.nombre, maxlength: '120', required: '' })]),
          el('div', { class: 'field' }, [el('label', { text: 'Correo' }), el('input', { name: 'email', type: 'email', value: c.email, required: '' })])
        ]),
        el('div', { class: 'form-row' }, [
          el('div', { class: 'field' }, [el('label', { text: 'Organización' }), el('input', { name: 'organizacion', value: c.organizacion || '', maxlength: '160' })]),
          el('div', { class: 'field' }, [el('label', { text: 'WhatsApp' }), el('input', { name: 'telefono', value: c.telefono || '', inputmode: 'tel', maxlength: '30' })])
        ]),
        el('div', { class: 'flex wrap gap-s' }, [
          el('button', { class: 'btn btn--primary btn--sm', type: 'submit', text: 'Guardar' }),
          c.proyectos ? null : el('button', { class: 'btn btn--ghost btn--sm', type: 'button', text: 'Borrar cliente', onclick: async () => {
            const conf = prompt('Para borrar escribe su correo: ' + c.email);
            if (conf == null) return;
            error('');
            try { await api('/api/admin/clientes/' + c.id + '/borrar', { metodo: 'POST', datos: { confirmar: conf } }); cargarClientes(); } catch (e) { error(e.message); }
          } })
        ])
      ]);
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); error('');
        const v = (n) => f.elements[n].value.trim();
        if (v('email').toLowerCase() !== c.email.toLowerCase() && !confirm('Su correo cambia a ' + v('email') + '.' + (v3 ? ' Los enlaces que ya le mandaste siguen sirviendo.' : ' Tendrás que mandarle un enlace nuevo.') + ' ¿Seguir?')) return;
        try { await api('/api/admin/clientes/' + c.id, { metodo: 'POST', datos: { nombre: v('nombre'), email: v('email'), organizacion: v('organizacion'), telefono: v('telefono') } }); cargarClientes(); }
        catch (e) { error(e.message); }
      });
      return el('article', { class: 'panel stack' }, [
        el('div', {}, [
          el('p', { class: 'h3', text: c.nombre }),
          el('p', { class: 'muted', text: c.email + (c.organizacion ? ' · ' + c.organizacion : '') + ' · ' + c.proyectos + (c.proyectos === 1 ? ' proyecto' : ' proyectos') })
        ]),
        el('div', { class: 'flex wrap gap-s' }, [
          c.proyectos ? el('button', { class: 'copy-btn mono', type: 'button', text: 'Ver sus proyectos', onclick: () => verDeCliente(c.email) }) : null,
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Nueva cotización', onclick: () => { fNuevo.reset(); fNuevo.elements.email.value = c.email; mostrar($('[data-resultado]', raiz), false); tab('nuevo'); reconocerCliente(); fNuevo.elements.titulo.focus(); } }),
          el('button', { class: 'copy-btn mono', type: 'button', text: 'Enlace al portal', onclick: async () => { error(''); try { await pintarEnlace(cajaEnlace, { email: c.email }, { nombre: c.nombre, tel: c.telefono }); } catch (e) { error(e.message); } } }),
          v3 ? el('button', { class: 'copy-btn mono', type: 'button', text: 'Anular sus enlaces', onclick: async (ev) => {
            const b = ev.currentTarget;
            if (!confirm('¿Anular los enlaces y sesiones de ' + c.nombre + '? Todos dejan de servir al instante y tendrás que mandarle uno nuevo.')) return;
            error('');
            try { await api('/api/admin/clientes/' + c.id + '/cerrar-accesos', { metodo: 'POST', datos: {} }); mostrar(cajaEnlace, false); b.textContent = 'Anulados'; setTimeout(() => (b.textContent = 'Anular sus enlaces'), 2500); } catch (e) { error(e.message); }
          } }) : null
        ]),
        cajaEnlace,
        el('details', {}, [el('summary', { text: 'Editar datos' }), f])
      ]);
    }));
  }

  /* ---------- Historial ---------- */
  const ACCION_TXT = {
    entrada: 'Entrada al panel', entrada_fallida: 'Contraseña equivocada', bloqueo: 'Bloqueo automático', crear_proyecto: 'Proyecto creado',
    editar_proyecto: 'Proyecto editado', borrar_proyecto: 'Proyecto borrado', editar_cliente: 'Cliente editado', borrar_cliente: 'Cliente borrado',
    editar_pago: 'Pago editado', cancelar_pago: 'Liga cancelada', reactivar_pago: 'Liga reactivada', agregar_pago: 'Pago agregado',
    pago_manual: 'Pago marcado a mano', cobro_duplicado: 'COBRO DUPLICADO: reembolsa uno', pago_sin_registro: 'Cobro de una liga borrada',
    contrasena: 'Contraseña cambiada', cerrar_sesiones: 'Sesiones cerradas', cerrar_accesos: 'Enlaces de un cliente anulados', mover_proyecto: 'Proyecto pasado a otro cliente'
  };
  const GRUPOS = { entradas: ['entrada', 'entrada_fallida', 'bloqueo'], alertas: ['cobro_duplicado', 'pago_sin_registro', 'bloqueo'] };
  let filtroHist = '';
  const valorTxt = (k, v) => v == null || v === '' ? '—' : /centavos/.test(k) && typeof v === 'number' ? dinero(v) : typeof v === 'object' ? (Array.isArray(v) ? v.length + ' elemento(s)' : '…') : String(v);
  const CAMPO_TXT = { monto_centavos: 'monto', total_centavos: 'total', es_prueba: 'prueba', payment_intent_id: 'cobro Stripe' };
  function resumen(h) {
    const a = h.antes || {}, d = h.despues || {};
    const partes = Object.keys(d).length && Object.keys(a).length
      ? Object.keys(d).map(k => (CAMPO_TXT[k] || k) + ': ' + valorTxt(k, a[k]) + ' → ' + valorTxt(k, d[k]))
      : Object.entries(Object.keys(d).length ? d : a).filter(([k]) => k !== 'navegador').map(([k, v]) => (CAMPO_TXT[k] || k) + ': ' + valorTxt(k, v));
    if (a.codigo && !d.codigo) partes.unshift(a.codigo);
    return partes.join(' · ').slice(0, 300);
  }
  async function cargarHistorial(filtro) {
    filtroHist = filtro || '';
    $$('[data-hist]', raiz).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hist === filtroHist)));
    const caja = $('[data-historial]', raiz);
    caja.replaceChildren(el('p', { class: 'muted', text: 'Cargando…' }));
    if (!await capacidades()) { caja.replaceChildren(avisoViejo()); return; }
    let r; try { r = await api('/api/admin/historial?limite=300'); } catch (e) { caja.replaceChildren(); error(e.message); return; }
    const lista = r.historial.filter(h => !filtroHist ? true : filtroHist === 'cambios' ? !GRUPOS.entradas.includes(h.accion) : GRUPOS[filtroHist].includes(h.accion));
    if (!lista.length) { caja.replaceChildren(el('p', { class: 'muted panel', text: 'Nada que mostrar todavía.' })); return; }
    const malo = new Set(['cobro_duplicado', 'pago_sin_registro', 'bloqueo', 'entrada_fallida']);
    caja.replaceChildren(el('div', { class: 'panel tabla-scroll' }, el('table', { class: 'tabla tabla--fichas' }, [
      el('thead', {}, el('tr', {}, ['Cuándo', 'Qué', 'Detalle', 'Desde'].map(t => el('th', { text: t })))),
      el('tbody', {}, lista.map(h => el('tr', {}, [
        el('td', { 'data-t': 'Cuándo', text: new Date(h.cuando.replace(' ', 'T') + 'Z').toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) }),
        el('td', { 'data-t': 'Qué' }, malo.has(h.accion) ? pill([ACCION_TXT[h.accion] || h.accion, 'mal']) : document.createTextNode(ACCION_TXT[h.accion] || h.accion)),
        el('td', { 'data-t': 'Detalle', text: resumen(h) }),
        el('td', { 'data-t': 'Desde', class: 'mono', text: (h.ip || '—') + (h.despues?.pais ? ' · ' + h.despues.pais : '') })
      ])))
    ])));
  }
  $$('[data-hist]', raiz).forEach(b => b.addEventListener('click', () => cargarHistorial(b.dataset.hist)));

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

  // Mis datos: se guardan en este navegador para no capturarlos cada vez.
  try {
    const mios = JSON.parse(localStorage.getItem(MIS_DATOS) || '{}');
    for (const [k, v] of Object.entries(mios)) if (campoDoc(k)?.hasAttribute('data-mio') && v) ponerDoc(k, v);
  } catch (_) { /* nada */ }
  $$('[data-mio]', fDoc).forEach(i => i.addEventListener('change', () => {
    const mios = Object.fromEntries($$('[data-mio]', fDoc).map(x => [x.name, x.value.trim()]));
    try { localStorage.setItem(MIS_DATOS, JSON.stringify(mios)); } catch (_) { /* nada */ }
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
    let s; try { s = await api('/api/admin/estado'); leerVersion(s); } catch (e) { nota.textContent = ''; caja.replaceChildren(el('p', { class: 'aviso aviso--alerta', text: e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message })); return; }
    nota.textContent = s.contrasena.propia ? 'Ya tienes contraseña propia, guardada el ' + new Date(s.contrasena.desde.replace(' ', 'T') + 'Z').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Todavía entras con la llave inicial. Elige aquí tu contraseña.';
    const c = s.cobro, cta = c.cuenta, av = c.aviso, SI = ['Listo', 'ok'], OJO = ['Revisar', 'espera'], NO = ['Falta', 'mal'], OPC = ['Opcional', ''];
    const nombres = { card: 'tarjeta', oxxo: 'OXXO', link: 'Link' }, lista = (x) => x.map(m => nombres[m] || m).join(', ');
    const filas = [
      ['Base de datos', s.base.lista ? SI : NO, s.base.lista ? s.base.proyectos + (s.base.proyectos === 1 ? ' proyecto guardado.' : ' proyectos guardados.') : 'El servidor no pudo leer la base.'],
      ['Contraseña del panel', s.contrasena.propia ? SI : OJO, s.contrasena.propia ? 'Contraseña propia.' : 'Sigues usando la llave inicial.'],
      ['Llave de Stripe', !c.llave ? NO : c.modo === 'real' ? SI : OJO, !c.llave ? 'Sin ella no se puede cobrar.' : c.modo === 'real' ? 'Modo real: los cobros son de verdad.' : 'Modo de prueba: no se cobra dinero real.'],
      c.llave && ['Cuenta de Stripe', !cta ? OJO : cta.cobra && cta.deposita && !cta.pendientes ? SI : NO, !cta ? 'La llave no tiene permiso para revisarla.' : !cta.cobra ? 'Stripe todavía no te permite cobrar.' : cta.pendientes ? 'Stripe te pide ' + cta.pendientes + ' dato(s) más.' : 'Puede cobrar y depositar.' + (cta.deposito_manual ? ' Los depósitos a tu banco son manuales: tienes que pedirlos en Stripe.' : '')],
      ['Aviso de pagos (webhook)', !c.secreto_webhook ? NO : !av ? OJO : av.existe && av.activo && !av.faltan.length ? SI : NO, !c.secreto_webhook ? 'Falta el secreto de firma: los pagos no se marcarían solos.' : !av ? 'La llave no tiene permiso para revisarlo.' : !av.existe ? 'Stripe no tiene registrado este servidor.' : !av.activo ? 'Está apagado en Stripe.' : av.faltan.length ? 'Faltan eventos: ' + av.faltan.join(', ') : 'Stripe avisa a este servidor y los pagos se marcan solos.'],
      ['Métodos de pago', !c.encendidos ? OJO : c.encendidos.length === c.metodos.length ? SI : OJO, !c.encendidos ? 'Se piden: ' + lista(c.metodos) + '. No pude confirmar cuáles están encendidos en Stripe.' : c.encendidos.length === c.metodos.length ? 'Encendidos: ' + lista(c.encendidos) + '. La ficha OXXO dura ' + c.oxxo_dias + ' días.' : 'Enciende en Stripe: ' + lista(c.metodos.filter(m => !c.encendidos.includes(m))) + '.'],
      ['Correos automáticos', s.correos ? SI : OPC, s.correos ? 'Encendidos.' : 'Apagados: necesitan dominio propio. Mientras tanto, mandas las ligas por WhatsApp.'],
      ['Anti-spam del portal', s.antispam ? SI : OPC, s.antispam ? 'Turnstile encendido.' : 'Sin configurar. Hace falta cuando los clientes pidan su enlace por correo.'],
      ...(s.defensas ? [
        ['Bloqueo de intentos', SI, s.defensas.bloqueo.porIp + ' contraseñas equivocadas bloquean esa conexión ' + s.defensas.bloqueo.baseMin + ' min, y el bloqueo crece. ' + (s.defensas.fallos_24h ?? 0) + ' fallo(s) en las últimas 24 h (detalle en Historial).'],
        ['Anti-robots al entrar al panel', s.defensas.turnstile_panel ? SI : OPC, s.defensas.turnstile_panel ? 'Turnstile encendido en la entrada.' : 'Apagado. Se enciende con PANEL_TURNSTILE = "1" cuando tengas Turnstile configurado.'],
        ['Aviso de entradas por correo', s.defensas.aviso_entradas ? SI : OPC, s.defensas.aviso_entradas ? 'Te llega un correo cada vez que alguien entra al panel.' : 'Se activa solo cuando enciendas los correos. Mientras, las entradas se ven en Historial.']
      ] : [['Defensas del panel', OJO, AVISO_VIEJO]])
    ].filter(Boolean);
    caja.replaceChildren(el('ul', { class: 'revision' }, filas.map(([t, p, d]) => el('li', {}, [el('div', {}, [el('p', { class: 'revision__t', text: t }), el('p', { class: 'muted', text: d })]), pill(p)]))));
  }
  $('[data-revisar]', raiz).addEventListener('click', cargarEstado);
  $('[data-ir-ajustes]', raiz).addEventListener('click', () => { tab('ajustes'); $('#c-actual').focus(); });
  $('[data-cerrar-sesiones]', raiz).addEventListener('click', async () => {
    error(''); const o = $('[data-sesiones-ok]', raiz); mostrar(o, false);
    try { const r = await api('/api/admin/cerrar-sesiones', { metodo: 'POST', datos: {} }); guardarSesion(r.sesion); o.textContent = 'Listo. Solo sigue abierta esta sesión.'; mostrar(o); } catch (e) { error(e.message === 'Ruta no encontrada.' ? AVISO_VIEJO : e.message); }
  });

  /* Cambia la contraseña por una sesión. Si el servidor aún es el anterior (no conoce esta ruta),
     responde "No autorizado." y se usa la llave directa, como antes. */
  // Casilla anti-robots en la entrada: solo aparece si hay llave pública de Turnstile en main.js.
  const cajaTs = $('[data-turnstile-panel]', raiz), ts = { id: null, listo: null };
  function cargarTurnstile() {
    if (ts.listo) return ts.listo;
    if (!CFG.turnstileSiteKey || !cajaTs) return (ts.listo = Promise.resolve(null));
    ts.listo = new Promise((res) => {
      window.irpTurnstilePanel = () => { ts.id = window.turnstile.render(cajaTs, { sitekey: CFG.turnstileSiteKey, language: 'es', theme: 'dark' }); res(ts.id); };
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=irpTurnstilePanel';
      sc.async = true; sc.onerror = () => res(null);
      document.head.append(sc);
    });
    return ts.listo;
  }
  const tokenTurnstile = () => (ts.id != null && window.turnstile ? window.turnstile.getResponse(ts.id) : '') || undefined;
  const reiniciarTurnstile = () => { if (ts.id != null && window.turnstile) window.turnstile.reset(ts.id); };

  async function iniciar(contrasena) {
    await cargarTurnstile();
    const r = await fetch(API + '/api/admin/entrar', { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contrasena, turnstile: tokenTurnstile() }) });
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
  if (!token) cargarTurnstile();
  $('[data-form-token]', raiz).addEventListener('submit', async (ev) => {
    ev.preventDefault(); error('');
    const b = ev.currentTarget.querySelector('button[type=submit]'); b.setAttribute('aria-busy', 'true');
    try { entrar(await iniciar($('#a-token').value.trim())); $('#a-token').value = ''; }
    catch (e) { error(/fetch/i.test(e.message) ? SIN_RED : e.message); reiniciarTurnstile(); }
    b.removeAttribute('aria-busy');
  });
  $('[data-salir]', raiz).addEventListener('click', salir);
  $$('[data-tab]', raiz).forEach(b => b.addEventListener('click', () => tab(b.dataset.tab)));
  $$('[data-dias]', raiz).forEach(b => b.addEventListener('click', () => cargarMetricas(Number(b.dataset.dias))));
  if (token) entrar();
})();
