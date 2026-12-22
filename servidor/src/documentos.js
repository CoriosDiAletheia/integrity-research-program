// Documentos en PDF hechos con LaTeX (cotización, contrato, anexo B, bienvenida, nota de cobro, entrega).
//
// Cómo funciona, sin depender del dominio ni del hospedaje del sitio:
//   1. En cada paso del flujo (proyecto creado, anticipo pagado, liquidación pagada) el Worker guarda en la
//      base una "foto" de los datos del documento y le pide a GitHub Actions que lo compile
//      (workflow documentos.yml del repo GH_REPO). Le pasa solo el id del documento y la dirección
//      de esta API, que el Worker toma de la petición que está atendiendo: si cambia el dominio, cambia solo.
//   2. El flujo de GitHub descarga los datos con DOCS_SECRET, compila con LaTeX (plantillas de documentos/
//      en el repo) y sube el PDF de vuelta a esta API. Los datos del cliente nunca van en los registros
//      públicos de GitHub ni se guardan ahí.
//   3. El Worker guarda el PDF, se lo manda al cliente adjunto (si hay correo configurado), queda en su
//      portal y te llega el aviso al celular.
// Secretos (con `npx wrangler secret put`): GH_TOKEN (token de GitHub con permiso "Actions: escritura" solo en
// el repo) y DOCS_SECRET (cadena aleatoria larga; la misma va como secreto del repo en GitHub).
// Variables (wrangler.toml): GH_REPO ("dueño/repo"), opcionales GH_WORKFLOW, GH_REF y API_URL.

import { ErrorHttp, json, idAleatorio, igualesSeguro, texto, pesos, SERVICIOS, emailValido } from './util.js';
import { enviarCorreo, correoDocumento } from './correo.js';
import { avisar } from './avisos.js';

export const TIPOS = {
  cotizacion: { nombre: 'la cotización', titulo: 'Cotización', cliente: true },
  contrato: { nombre: 'el contrato', titulo: 'Contrato', cliente: true },
  'anexo-b': { nombre: 'el anexo B (estrategia)', titulo: 'Anexo B', cliente: true },
  bienvenida: { nombre: 'la carta de bienvenida', titulo: 'Bienvenida', cliente: true },
  'nota-de-cobro': { nombre: 'la nota de cobro', titulo: 'Nota de cobro', cliente: true },
  entrega: { nombre: 'el acta de entrega', titulo: 'Entrega', cliente: true }
};
export const LEMA = 'Uniendo mentes, conectando saberes, expandiendo horizontes';
const MAX_PDF = 1_900_000; // una fila de D1 admite hasta 2 MB
const CAMPOS_PRESTADOR = ['prestador_nombre', 'prestador_rfc', 'prestador_regimen', 'prestador_domicilio', 'prestador_correo', 'prestador_tel', 'banco', 'clabe', 'beneficiario'];

const tablasListas = new WeakSet();
async function asegurarTabla(env) {
  if (tablasListas.has(env.DB)) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS documentos (
    id TEXT PRIMARY KEY, proyecto_id TEXT NOT NULL, pago_id TEXT, tipo TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente', datos TEXT NOT NULL, pdf BLOB, bytes INTEGER,
    enviar INTEGER NOT NULL DEFAULT 0, enviado INTEGER NOT NULL DEFAULT 0, error TEXT,
    creado TEXT NOT NULL DEFAULT (datetime('now')), actualizado TEXT NOT NULL DEFAULT (datetime('now')))`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS documentos_proyecto ON documentos(proyecto_id)').run();
  tablasListas.add(env.DB);
}

export function estadoDocumentos(env) {
  return {
    compilador: Boolean(env.GH_TOKEN && env.GH_REPO && env.DOCS_SECRET),
    repo: env.GH_REPO || null,
    falta: [!env.GH_REPO && 'GH_REPO', !env.GH_TOKEN && 'GH_TOKEN', !env.DOCS_SECRET && 'DOCS_SECRET'].filter(Boolean)
  };
}

// ---------- "Mis datos" del prestador (antes vivían solo en el navegador) ----------

async function leerAjuste(env, clave) {
  try { return (await env.DB.prepare('SELECT valor FROM ajustes WHERE clave = ?').bind(clave).first())?.valor || null; }
  catch (e) { if (/no such table/i.test(e.message)) return null; throw e; }
}
async function guardarAjuste(env, clave, valor) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL, actualizado TEXT NOT NULL DEFAULT (datetime('now')))").run();
  await env.DB.prepare("INSERT INTO ajustes (clave, valor, actualizado) VALUES (?, ?, datetime('now')) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado = excluded.actualizado").bind(clave, valor).run();
}

export async function misDatos(env) {
  try { return JSON.parse(await leerAjuste(env, 'prestador') || '{}'); } catch { return {}; }
}

export async function adminMisDatos(env, request) {
  if (request.method === 'GET') return json({ ok: true, datos: await misDatos(env) });
  const d = await request.json().catch(() => null);
  if (!d || typeof d !== 'object') throw new ErrorHttp(400, 'Datos no válidos.');
  const limpio = {};
  for (const c of CAMPOS_PRESTADOR) if (d[c] != null && String(d[c]).trim()) limpio[c] = texto(d[c], 300);
  if (limpio.prestador_rfc) limpio.prestador_rfc = limpio.prestador_rfc.toUpperCase().replace(/\s+/g, '');
  if (limpio.prestador_correo && !emailValido(limpio.prestador_correo)) throw new ErrorHttp(400, 'El correo de Mis datos no es válido.');
  if (limpio.clabe && !/^\d{18}$/.test(limpio.clabe.replace(/\s+/g, ''))) throw new ErrorHttp(400, 'La CLABE debe tener 18 dígitos.');
  await guardarAjuste(env, 'prestador', JSON.stringify(limpio));
  return json({ ok: true, datos: limpio });
}

// ---------- Datos de cada documento ----------

const fecha = (iso) => {
  const d = iso ? new Date(String(iso).replace(' ', 'T') + (String(iso).includes('Z') || String(iso).includes('+') ? '' : 'Z')) : new Date();
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' });
};
const METODO_TXT = { card: 'Tarjeta, Google Pay o Apple Pay', customer_balance: 'Transferencia SPEI', oxxo: 'Efectivo en OXXO', link: 'Link de Stripe', transferencia: 'Transferencia' };
const ESTADO_PAGO = { pagado: 'Pagado', pendiente: 'Pendiente', esperando_pago: 'En espera', esperando_oxxo: 'En espera', fallido: 'No se completó', cancelado: 'Cancelado' };
const PUBLICACION = { coautoria: 'Coautoría', anonimizado: 'Anonimizado', no_publicar: 'No publicar', pendiente: 'Por elegir' };

export function textoMetodos(metodos) {
  const n = [];
  if (metodos.includes('card')) n.push('tarjeta', 'Google Pay', 'Apple Pay');
  if (metodos.includes('customer_balance')) n.push('transferencia SPEI');
  if (metodos.includes('oxxo')) n.push('efectivo en OXXO');
  if (!n.length) return 'tarjeta';
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} o ${n.at(-1)}`;
}
const telefono = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? `+${d.length === 10 ? '52' + d : d}`.replace(/^\+(\d{2})(\d{3})(\d{3})(\d{4})$/, '+$1 $2 $3 $4') : String(t || ''); };

/** Arma la "foto" de datos con la que se compila un documento. */
export async function datosDocumento(env, { proyectoId, tipo, pagoId, metodos }) {
  const p = await env.DB.prepare('SELECT * FROM proyectos WHERE id = ?').bind(proyectoId).first();
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  const c = await env.DB.prepare('SELECT * FROM clientes WHERE id = ?').bind(p.cliente_id).first();
  const f = await env.DB.prepare('SELECT * FROM datos_fiscales WHERE cliente_id = ?').bind(c.id).first();
  const { results: pagos } = await env.DB.prepare('SELECT * FROM pagos WHERE proyecto_id = ? ORDER BY orden, creado').bind(p.id).all();
  const yo = await misDatos(env);
  let entregables = [];
  try { entregables = JSON.parse(p.entregables || '[]'); } catch { entregables = []; }
  const pago = pagoId ? pagos.find(x => x.id === pagoId) : null;
  const pagado = pagos.filter(x => x.estado === 'pagado').reduce((s, x) => s + x.monto_centavos, 0);
  const correo = yo.prestador_correo || env.ADMIN_EMAIL || 'integrity.innovate@gmail.com';
  return {
    tipo, fecha: fecha(), lema: LEMA, correo, whatsapp: telefono(env.WHATSAPP),
    sitio: env.SITE_URL || '', portal: env.SITE_URL ? `${env.SITE_URL}/portal.html` : '',
    proyecto: {
      codigo: p.codigo, titulo: p.titulo, servicio: SERVICIOS[p.servicio] || p.servicio, descripcion: p.descripcion || '',
      total: pesos(p.total_centavos, p.moneda), pagado: pesos(pagado, p.moneda), saldo: pesos(Math.max(0, p.total_centavos - pagado), p.moneda),
      etapa: p.etapa || '', publicacion: PUBLICACION[p.publicacion] || p.publicacion, creado: fecha(p.creado)
    },
    cliente: {
      nombre: c.nombre, organizacion: c.organizacion || '', email: c.email, telefono: c.telefono ? telefono(c.telefono) : '',
      rfc: f?.rfc || '', razon_social: f?.razon_social || '', regimen: f?.regimen_fiscal || '', cp: f?.codigo_postal || '', uso_cfdi: f?.uso_cfdi || ''
    },
    prestador: {
      nombre: yo.prestador_nombre || 'Víctor Quintero', rfc: yo.prestador_rfc || '', regimen: yo.prestador_regimen || '',
      domicilio: yo.prestador_domicilio || 'Colima, México', telefono: yo.prestador_tel ? telefono(yo.prestador_tel) : telefono(env.WHATSAPP),
      banco: yo.banco || '', clabe: yo.clabe || '', beneficiario: yo.beneficiario || ''
    },
    metodos: textoMetodos(metodos || ['card']),
    pagos: pagos.map((x, i) => ({
      n: String(i + 1), concepto: x.concepto, monto: pesos(x.monto_centavos, p.moneda), estado: ESTADO_PAGO[x.estado] || x.estado,
      fecha: x.pagado_en ? fecha(x.pagado_en) : '', metodo: x.metodo ? (METODO_TXT[x.metodo] || x.metodo) : ''
    })),
    pago: pago ? {
      folio: `${p.codigo}-${String(pagos.indexOf(pago) + 1).padStart(2, '0')}`, concepto: pago.concepto,
      monto: pesos(pago.monto_centavos, p.moneda), fecha: pago.pagado_en ? fecha(pago.pagado_en) : fecha(),
      metodo: METODO_TXT[pago.metodo] || pago.metodo || 'Stripe', referencia: (pago.payment_intent_id || pago.checkout_session_id || '').slice(-10)
    } : null,
    entregables: entregables.filter(e => e && e.nombre).map(e => ({ nombre: texto(e.nombre, 160), url: /^https:\/\//.test(e.url || '') ? e.url : '' }))
  };
}

// ---------- Pedir, recibir y servir PDFs ----------

const origenApi = (env, origen) => String(env.API_URL || origen || '').replace(/\/+$/, '');

async function despachar(env, id, origen) {
  const r = await (env.__fetch || fetch)(`https://api.github.com/repos/${env.GH_REPO}/actions/workflows/${env.GH_WORKFLOW || 'documentos.yml'}/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'integrity-api', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: env.GH_REF || 'main', inputs: { documento: id, api: origenApi(env, origen) } })
  });
  if (r.status !== 204) throw new Error(`GitHub respondió ${r.status}: ${(await r.text()).slice(0, 160)}`);
}

/**
 * Guarda la foto de datos y pide el PDF. Nunca lanza: un documento que falla no debe romper un cobro.
 * @returns {Promise<{id?: string, estado: string}>}
 */
export async function pedirDocumento(env, { proyectoId, tipo, pagoId = null, origen, enviar = true, metodos }) {
  try {
    if (!TIPOS[tipo]) throw new Error('Tipo de documento desconocido: ' + tipo);
    await asegurarTabla(env);
    const datos = await datosDocumento(env, { proyectoId, tipo, pagoId, metodos });
    const id = idAleatorio('doc_', 18);
    const listo = estadoDocumentos(env).compilador && origenApi(env, origen);
    await env.DB.prepare('INSERT INTO documentos (id, proyecto_id, pago_id, tipo, estado, datos, enviar) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id, proyectoId, pagoId, tipo, listo ? 'pendiente' : 'sin_compilador', JSON.stringify(datos), enviar ? 1 : 0).run();
    if (!listo) return { id, estado: 'sin_compilador' };
    try { await despachar(env, id, origen); }
    catch (e) {
      await env.DB.prepare("UPDATE documentos SET estado='error', error=?, actualizado=datetime('now') WHERE id=?").bind(texto(e.message, 300), id).run();
      await avisar(env, `No se pudo pedir ${TIPOS[tipo].nombre}`, [datos.proyecto.codigo, texto(e.message, 200), 'Puedes volver a pedirlo desde el panel.'], { prioridad: 'alta', etiqueta: 'warning' });
      return { id, estado: 'error' };
    }
    return { id, estado: 'pendiente' };
  } catch (e) {
    console.error('Documento', tipo, e?.stack || e);
    return { estado: 'error' };
  }
}

function exigirSecreto(env, request) {
  const t = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.DOCS_SECRET || String(env.DOCS_SECRET).length < 32 || !igualesSeguro(t, env.DOCS_SECRET)) throw new ErrorHttp(401, 'No autorizado.');
}

async function documento(env, id) {
  if (!/^doc_[A-Za-z0-9_-]{16,40}$/.test(id)) throw new ErrorHttp(404, 'Documento no encontrado.');
  await asegurarTabla(env);
  const d = await env.DB.prepare('SELECT id, proyecto_id, pago_id, tipo, estado, datos, enviar, enviado, bytes, error, creado, actualizado FROM documentos WHERE id = ?').bind(id).first();
  if (!d) throw new ErrorHttp(404, 'Documento no encontrado.');
  return d;
}

/** GET /api/docs/:id/datos — lo llama GitHub Actions con DOCS_SECRET. */
export async function docsDatos(env, request, id) {
  exigirSecreto(env, request);
  const d = await documento(env, id);
  return json({ ok: true, tipo: d.tipo, datos: JSON.parse(d.datos) });
}

/** POST /api/docs/:id/error — GitHub Actions avisa que no pudo compilar (el detalle no queda en GitHub). */
export async function docsError(env, request, id) {
  exigirSecreto(env, request);
  const d = await documento(env, id);
  const cuerpo = await request.json().catch(() => ({}));
  await env.DB.prepare("UPDATE documentos SET estado='error', error=?, actualizado=datetime('now') WHERE id=?").bind(texto(cuerpo.error || 'Error al compilar', 2000), id).run();
  const datos = JSON.parse(d.datos);
  await avisar(env, `Falló ${TIPOS[d.tipo]?.nombre || d.tipo}`, [datos.proyecto.codigo, texto(cuerpo.error || '', 200)], { prioridad: 'alta', etiqueta: 'warning' });
  return json({ ok: true });
}

const base64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export const nombreArchivo = (tipo, codigo) => `${TIPOS[tipo]?.titulo.replace(/\s+/g, '-') || tipo}-${codigo}.pdf`.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** PUT /api/docs/:id/pdf — GitHub Actions sube el PDF compilado. */
export async function docsPdf(env, request, id) {
  exigirSecreto(env, request);
  const d = await documento(env, id);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length < 100 || bytes.length > MAX_PDF) throw new ErrorHttp(413, 'El PDF está vacío o pesa más de 1.9 MB.');
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') throw new ErrorHttp(400, 'Eso no es un PDF.');
  await env.DB.prepare("UPDATE documentos SET estado='listo', pdf=?, bytes=?, error=NULL, actualizado=datetime('now') WHERE id=?").bind(bytes, bytes.length, id).run();
  const datos = JSON.parse(d.datos);
  const t = TIPOS[d.tipo];
  let enviado = false;
  if (d.enviar && !d.enviado && t?.cliente && env.RESEND_API_KEY) {
    const r = await enviarCorreo(env, {
      para: datos.cliente.email,
      ...correoDocumento(env, { nombre: datos.cliente.nombre.split(' ')[0], proyecto: datos.proyecto, documento: t.nombre, enlacePortal: datos.portal }),
      adjuntos: [{ filename: nombreArchivo(d.tipo, datos.proyecto.codigo), content: base64(bytes) }]
    });
    enviado = r.enviado;
    if (enviado) await env.DB.prepare('UPDATE documentos SET enviado=1 WHERE id=?').bind(id).run();
  }
  await avisar(env, `PDF listo: ${t?.titulo || d.tipo} ${datos.proyecto.codigo}`, [
    datos.proyecto.titulo,
    enviado ? `Se le mandó al cliente (${datos.cliente.nombre}).` : 'Está en el panel, pestaña Documentos, y en el portal del cliente. No se mandó por correo (falta configurar Resend).'
  ], { prioridad: 'baja', etiqueta: 'page_facing_up' });
  return json({ ok: true, enviado });
}

// ---------- Panel y portal ----------

export async function adminDocumentos(env, url) {
  await asegurarTabla(env);
  const pid = url.searchParams.get('proyecto');
  const q = pid
    ? env.DB.prepare('SELECT d.id, d.tipo, d.estado, d.bytes, d.enviado, d.error, d.creado, d.actualizado, p.codigo FROM documentos d JOIN proyectos p ON p.id = d.proyecto_id WHERE d.proyecto_id = ? ORDER BY d.creado DESC').bind(pid)
    : env.DB.prepare('SELECT d.id, d.tipo, d.estado, d.bytes, d.enviado, d.error, d.creado, d.actualizado, p.codigo FROM documentos d JOIN proyectos p ON p.id = d.proyecto_id ORDER BY d.creado DESC LIMIT 100');
  const { results } = await q.all();
  return json({ ok: true, documentos: results.map(r => ({ ...r, titulo: TIPOS[r.tipo]?.titulo || r.tipo })), compilador: estadoDocumentos(env) });
}

export async function adminPedir(env, request, url, metodos) {
  const b = await request.json().catch(() => ({}));
  if (!TIPOS[b.tipo]) throw new ErrorHttp(400, 'Tipo de documento no válido.');
  const p = await env.DB.prepare('SELECT id FROM proyectos WHERE id = ?').bind(String(b.proyecto_id || '')).first();
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  let pagoId = null;
  if (b.pago_id) {
    const pg = await env.DB.prepare('SELECT id FROM pagos WHERE id = ? AND proyecto_id = ?').bind(String(b.pago_id), p.id).first();
    if (!pg) throw new ErrorHttp(404, 'Pago no encontrado.');
    pagoId = pg.id;
  }
  const r = await pedirDocumento(env, { proyectoId: p.id, tipo: b.tipo, pagoId, origen: url.origin, enviar: b.enviar === true, metodos });
  return json({ ok: r.estado !== 'error', ...r }, r.estado === 'error' ? 502 : 200);
}

async function pdfDe(env, id, filtroClienteId) {
  const d = await documento(env, id);
  if (d.estado !== 'listo') throw new ErrorHttp(409, 'Ese PDF todavía no está listo.');
  if (filtroClienteId) {
    const p = await env.DB.prepare('SELECT cliente_id FROM proyectos WHERE id = ?').bind(d.proyecto_id).first();
    if (!p || p.cliente_id !== filtroClienteId) throw new ErrorHttp(404, 'Documento no encontrado.');
  }
  const fila = await env.DB.prepare('SELECT pdf FROM documentos WHERE id = ?').bind(id).first();
  const datos = JSON.parse(d.datos);
  return new Response(fila.pdf, { headers: {
    'content-type': 'application/pdf', 'cache-control': 'private, no-store',
    'content-disposition': `inline; filename="${nombreArchivo(d.tipo, datos.proyecto.codigo)}"`
  } });
}
export const adminPdf = (env, id) => pdfDe(env, id, null);
export const portalPdf = (env, id, clienteId) => pdfDe(env, id, clienteId);

export async function documentosDeCliente(env, clienteId) {
  try {
    await asegurarTabla(env);
    const { results } = await env.DB.prepare(`SELECT d.id, d.tipo, d.creado, p.codigo FROM documentos d JOIN proyectos p ON p.id = d.proyecto_id
      WHERE p.cliente_id = ? AND d.estado = 'listo' ORDER BY d.creado DESC LIMIT 60`).bind(clienteId).all();
    return results.map(r => ({ id: r.id, codigo: r.codigo, titulo: TIPOS[r.tipo]?.titulo || r.tipo, creado: r.creado }));
  } catch (e) { console.error('Documentos del cliente', e.message); return []; }
}
