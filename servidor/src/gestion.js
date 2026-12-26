// Gestión de datos desde el panel, historial de cambios y defensas del acceso al panel.
//
// - Nada de SQL libre: cada cambio pasa por una ruta con campos validados.
// - Todo cambio queda en la tabla historial (cuándo, desde qué IP, qué cambió: antes y después).
// - Lo que ya cobró Stripe nunca se toca desde aquí: un pago pagado no se borra ni cambia de monto,
//   y antes de borrar o cambiar un pago pendiente se cierra su sesión de Stripe para que la liga vieja
//   no se pueda pagar.
// - Las tablas y columnas nuevas se crean solas la primera vez (no hace falta correr nada a mano).

import { json, ErrorHttp, leerJson, texto, emailValido, aCentavos, pesos, idAleatorio, SERVICIOS } from './util.js';

// ---------- Tablas nuevas, creadas solas ----------

const listas = new WeakMap();

/** Crea historial, intentos_panel y las columnas nuevas (es_prueba, brief, version_acceso) si faltan. Una vez por base y por proceso. */
export function asegurarTablas(env) {
  if (!env.DB) return Promise.resolve();
  let p = listas.get(env.DB);
  if (!p) {
    p = (async () => {
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS historial (
        id INTEGER PRIMARY KEY AUTOINCREMENT, cuando TEXT NOT NULL DEFAULT (datetime('now')), ip TEXT,
        accion TEXT NOT NULL, entidad TEXT, entidad_id TEXT, antes TEXT, despues TEXT)`).run();
      await env.DB.prepare('CREATE INDEX IF NOT EXISTS historial_cuando ON historial(cuando)').run();
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS intentos_panel (
        clave TEXT PRIMARY KEY, fallos INTEGER NOT NULL DEFAULT 0, desde INTEGER NOT NULL, bloqueado_hasta INTEGER NOT NULL DEFAULT 0)`).run();
      for (const col of ['proyectos ADD COLUMN es_prueba INTEGER NOT NULL DEFAULT 0', 'proyectos ADD COLUMN brief TEXT', 'clientes ADD COLUMN version_acceso INTEGER NOT NULL DEFAULT 0']) {
        try { await env.DB.prepare('ALTER TABLE ' + col).run(); }
        catch (e) { if (!/duplicate column/i.test(e.message)) throw e; }
      }
    })();
    listas.set(env.DB, p);
    p.catch(() => listas.delete(env.DB)); // si falló, se reintenta en la siguiente petición
  }
  return p;
}

export async function anotar(env, { ip = null, accion, entidad = null, id = null, antes = null, despues = null }) {
  try {
    await env.DB.prepare('INSERT INTO historial (ip, accion, entidad, entidad_id, antes, despues) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(ip, accion, entidad, id, antes == null ? null : JSON.stringify(antes), despues == null ? null : JSON.stringify(despues)).run();
  } catch (e) { console.error('No se pudo anotar en el historial', e.message); }
}

// ---------- Bloqueo progresivo del acceso al panel ----------
//
// Por IP: 5 contraseñas equivocadas seguidas bloquean esa IP 5 minutos; cada fallo extra duplica
// el bloqueo (10, 20, 40 min…) hasta 24 horas. Una hora sin fallos borra la cuenta.
// Global: 30 fallos en 15 minutos, sumando todas las IP, bloquean el acceso con contraseña 15 minutos.
// Durante el bloqueo global la llave inicial (ADMIN_TOKEN, 24+ caracteres al azar) sigue abriendo,
// para que un ataque no te deje fuera de tu propio panel.

export const BLOQUEO = { porIp: 5, baseMin: 5, maxMin: 24 * 60, olvidoMin: 60, global: 30, ventanaGlobalMin: 15, globalMin: 15 };
const MIN = 60_000;

async function fila(env, clave) {
  return env.DB.prepare('SELECT * FROM intentos_panel WHERE clave = ?').bind(clave).first();
}

const minutos = (ms) => Math.max(1, Math.ceil(ms / MIN));

/** Lanza 429 si esta IP está bloqueada. Devuelve si el bloqueo global está activo. */
export async function revisarBloqueo(env, ip, ahora = Date.now()) {
  const f = await fila(env, `ip:${ip}`);
  if (f && f.bloqueado_hasta > ahora) {
    throw new ErrorHttp(429, `Demasiadas contraseñas equivocadas desde esta conexión. Espera ${minutos(f.bloqueado_hasta - ahora)} min.`);
  }
  const g = await fila(env, 'global');
  return Boolean(g && g.bloqueado_hasta > ahora);
}

/** Suma un fallo. Devuelve { bloqueo_ip_min, bloqueo_global } cuando se acaba de activar un bloqueo. */
export async function registrarFallo(env, ip, ahora = Date.now()) {
  const salida = {};
  const f = await fila(env, `ip:${ip}`);
  const fallos = f && ahora - f.desde < BLOQUEO.olvidoMin * MIN ? f.fallos + 1 : 1;
  let hasta = 0;
  if (fallos >= BLOQUEO.porIp) {
    const min = Math.min(BLOQUEO.maxMin, BLOQUEO.baseMin * 2 ** (fallos - BLOQUEO.porIp));
    hasta = ahora + min * MIN;
    salida.bloqueo_ip_min = min;
  }
  // "desde" se mueve con cada fallo: la cuenta se olvida tras una hora SIN fallos.
  await env.DB.prepare(`INSERT INTO intentos_panel (clave, fallos, desde, bloqueado_hasta) VALUES (?, ?, ?, ?)
    ON CONFLICT(clave) DO UPDATE SET fallos = excluded.fallos, desde = excluded.desde, bloqueado_hasta = excluded.bloqueado_hasta`)
    .bind(`ip:${ip}`, fallos, ahora, hasta).run();

  const g = await fila(env, 'global');
  const enVentana = g && ahora - g.desde < BLOQUEO.ventanaGlobalMin * MIN;
  const gf = enVentana ? g.fallos + 1 : 1;
  const gDesde = enVentana ? g.desde : ahora;
  let gHasta = g?.bloqueado_hasta > ahora ? g.bloqueado_hasta : 0;
  if (gf >= BLOQUEO.global && !gHasta) { gHasta = ahora + BLOQUEO.globalMin * MIN; salida.bloqueo_global = true; }
  await env.DB.prepare(`INSERT INTO intentos_panel (clave, fallos, desde, bloqueado_hasta) VALUES ('global', ?, ?, ?)
    ON CONFLICT(clave) DO UPDATE SET fallos = excluded.fallos, desde = excluded.desde, bloqueado_hasta = excluded.bloqueado_hasta`)
    .bind(gf, gDesde, gHasta).run();
  return salida;
}

export async function limpiarFallos(env, ip) {
  await env.DB.prepare('DELETE FROM intentos_panel WHERE clave = ?').bind(`ip:${ip}`).run();
}

/** Borra registros de entradas de más de 90 días para que el historial no crezca sin límite. */
export async function podarEntradas(env) {
  try { await env.DB.prepare("DELETE FROM historial WHERE accion LIKE 'entrada%' AND cuando < datetime('now', '-90 days')").run(); }
  catch (e) { console.warn('No se pudo podar el historial', e.message); }
}

// ---------- Sesiones de Stripe ----------

/**
 * Cierra la sesión de Checkout ligada a un pago para que esa liga vieja ya no se pueda pagar.
 * Devuelve 'cerrada' | 'ya_no_abierta' | 'sin_sesion'. Lanza 409 si la sesión ya se completó
 * (alguien pagó o generó ficha OXXO y el aviso de Stripe aún no llega).
 */
export async function cerrarSesionStripe(stripe, sessionId) {
  if (!sessionId) return 'sin_sesion';
  let s;
  try { s = await stripe().checkout.sessions.retrieve(sessionId); }
  catch (e) {
    if (e?.code === 'resource_missing' || e?.statusCode === 404) return 'ya_no_abierta';
    throw e;
  }
  if (s.status === 'complete') throw new ErrorHttp(409, 'Esta liga ya se usó para pagar o para generar una ficha OXXO. Espera unos minutos a que Stripe confirme y revisa de nuevo.');
  if (s.status !== 'open') return 'ya_no_abierta';
  await stripe().checkout.sessions.expire(sessionId);
  return 'cerrada';
}

// ---------- Rutas de gestión ----------

const sinNulos = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const COBRADOS = ['pagado', 'esperando_oxxo'];

export async function listarClientes(env) {
  const { results } = await env.DB.prepare(`
    SELECT c.id, c.email, c.nombre, c.organizacion, c.telefono, c.creado,
      (SELECT COUNT(*) FROM proyectos p WHERE p.cliente_id = c.id) AS proyectos
    FROM clientes c ORDER BY c.creado DESC LIMIT 500`).all();
  return json({ ok: true, clientes: results });
}

export async function editarCliente(env, request, id, ip) {
  const b = await leerJson(request);
  const c = await env.DB.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first();
  if (!c) throw new ErrorHttp(404, 'Cliente no encontrado.');
  const nuevo = {
    email: b.email != null ? texto(b.email, 254).toLowerCase() : c.email,
    nombre: b.nombre != null ? texto(b.nombre, 120) : c.nombre,
    organizacion: b.organizacion != null ? (texto(b.organizacion, 160) || null) : c.organizacion,
    telefono: b.telefono != null ? (texto(b.telefono, 30) || null) : c.telefono
  };
  if (!emailValido(nuevo.email)) throw new ErrorHttp(400, 'Correo inválido.');
  if (!nuevo.nombre) throw new ErrorHttp(400, 'Falta el nombre.');
  if (nuevo.email !== c.email.toLowerCase()) {
    const otro = await env.DB.prepare('SELECT id FROM clientes WHERE email = ? AND id != ?').bind(nuevo.email, id).first();
    if (otro) throw new ErrorHttp(409, 'Ya hay otro cliente con ese correo.');
  }
  await env.DB.prepare('UPDATE clientes SET email = ?, nombre = ?, organizacion = ?, telefono = ? WHERE id = ?')
    .bind(nuevo.email, nuevo.nombre, nuevo.organizacion, nuevo.telefono, id).run();
  const antes = { email: c.email, nombre: c.nombre, organizacion: c.organizacion, telefono: c.telefono };
  await anotar(env, { ip, accion: 'editar_cliente', entidad: 'cliente', id, antes, despues: nuevo });
  // Sus enlaces al portal siguen sirviendo: apuntan a su cuenta, no a su correo.
  // Nota: el cliente de Stripe (si existe) conserva el correo anterior; Stripe usa el de cada pago nuevo.
  return json({ ok: true });
}

/** Anula todos los enlaces y sesiones del portal de un cliente (enlace mandado a otra persona, celular perdido). */
export async function cerrarAccesos(env, id, ip) {
  const r = await env.DB.prepare('UPDATE clientes SET version_acceso = version_acceso + 1 WHERE id = ?').bind(id).run();
  if (!r.meta?.changes) throw new ErrorHttp(404, 'Cliente no encontrado.');
  const c = await env.DB.prepare('SELECT email FROM clientes WHERE id = ?').bind(id).first();
  await anotar(env, { ip, accion: 'cerrar_accesos', entidad: 'cliente', id, despues: { cliente: c.email } });
  return json({ ok: true });
}

/** Pasa un proyecto, con sus pagos, a la cuenta de otro cliente que ya existe (correo equivocado o cliente con dos correos). */
export async function moverProyecto(env, stripe, request, id, ip) {
  const b = await leerJson(request);
  const p = await env.DB.prepare('SELECT p.id, p.codigo, p.cliente_id, c.email FROM proyectos p JOIN clientes c ON c.id = p.cliente_id WHERE p.id = ?').bind(id).first();
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  const destino = await env.DB.prepare('SELECT id, email, nombre FROM clientes WHERE email = ?').bind(texto(b.email, 254).toLowerCase()).first();
  if (!destino) throw new ErrorHttp(404, 'No hay cliente con ese correo. Primero corrige o crea al cliente.');
  if (destino.id === p.cliente_id) throw new ErrorHttp(409, 'El proyecto ya es de ese cliente.');
  // Las sesiones de pago abiertas llevan el correo del cliente anterior: se cierran y la misma liga abre una nueva.
  const { results } = await env.DB.prepare("SELECT checkout_session_id FROM pagos WHERE proyecto_id = ? AND estado IN ('pendiente','fallido') AND checkout_session_id IS NOT NULL").bind(id).all();
  for (const x of results) await cerrarSesionStripe(stripe, x.checkout_session_id);
  await env.DB.prepare("UPDATE proyectos SET cliente_id = ?, actualizado = datetime('now') WHERE id = ?").bind(destino.id, id).run();
  await anotar(env, { ip, accion: 'mover_proyecto', entidad: 'proyecto', id, antes: { codigo: p.codigo, cliente: p.email }, despues: { cliente: destino.email } });
  return json({ ok: true, cliente: { nombre: destino.nombre, email: destino.email } });
}

export async function borrarCliente(env, request, id, ip) {
  const b = await leerJson(request);
  const c = await env.DB.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first();
  if (!c) throw new ErrorHttp(404, 'Cliente no encontrado.');
  if (String(b.confirmar || '').trim().toLowerCase() !== c.email.toLowerCase()) throw new ErrorHttp(400, 'Para borrar, escribe el correo del cliente tal cual.');
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM proyectos WHERE cliente_id = ?').bind(id).first()).n;
  if (n) throw new ErrorHttp(409, 'Este cliente todavía tiene proyectos. Bórralos o cancélalos primero.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM datos_fiscales WHERE cliente_id = ?').bind(id),
    env.DB.prepare('DELETE FROM clientes WHERE id = ?').bind(id)
  ]);
  await anotar(env, { ip, accion: 'borrar_cliente', entidad: 'cliente', id, antes: { email: c.email, nombre: c.nombre, organizacion: c.organizacion } });
  return json({ ok: true });
}

/** Cambios de datos del proyecto que no toca adminActualizar: título, descripción, servicio y marca de prueba. */
export function camposProyecto(b, p) {
  const c = {};
  if (b.titulo != null) { c.titulo = texto(b.titulo, 160); if (!c.titulo) throw new ErrorHttp(400, 'El título no puede quedar vacío.'); }
  if (b.descripcion != null) c.descripcion = texto(b.descripcion, 2000) || null;
  if (b.brief != null) c.brief = String(b.brief).replace(/\r\n?/g, '\n').trim().slice(0, 6000) || null;
  if (b.servicio != null) { if (!SERVICIOS[b.servicio]) throw new ErrorHttp(400, 'Servicio inválido.'); c.servicio = b.servicio; }
  if (b.es_prueba != null) c.es_prueba = b.es_prueba === true || b.es_prueba === 1 || b.es_prueba === '1' ? 1 : 0;
  for (const k of Object.keys(c)) if (c[k] === (p[k] ?? null)) delete c[k];
  return c;
}

export async function borrarProyecto(env, stripe, request, id, ip) {
  const b = await leerJson(request);
  const p = await env.DB.prepare('SELECT * FROM proyectos WHERE id = ?').bind(id).first();
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  if (String(b.confirmar || '').trim().toUpperCase() !== p.codigo) throw new ErrorHttp(400, `Para borrar, escribe el código del proyecto (${p.codigo}).`);
  const { results: pagos } = await env.DB.prepare('SELECT * FROM pagos WHERE proyecto_id = ?').bind(id).all();
  const cobrados = pagos.filter(x => COBRADOS.includes(x.estado));
  if (cobrados.length && !p.es_prueba) {
    throw new ErrorHttp(409, 'Este proyecto tiene pagos cobrados o fichas OXXO vigentes: no se borra para no perder el registro. Cámbialo a "Cancelado" o márcalo como prueba si lo era.');
  }
  if (pagos.some(x => x.estado === 'esperando_oxxo')) throw new ErrorHttp(409, 'Hay una ficha OXXO vigente. Espera a que se pague o venza antes de borrar.');
  // Que ninguna liga de este proyecto siga abierta en Stripe.
  for (const x of pagos) if (x.estado !== 'pagado') await cerrarSesionStripe(stripe, x.checkout_session_id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM pagos WHERE proyecto_id = ?').bind(id),
    env.DB.prepare('DELETE FROM proyectos WHERE id = ?').bind(id)
  ]);
  await anotar(env, { ip, accion: 'borrar_proyecto', entidad: 'proyecto', id, antes: {
    codigo: p.codigo, titulo: p.titulo, es_prueba: Boolean(p.es_prueba), total_centavos: p.total_centavos,
    pagos: pagos.map(x => ({ id: x.id, concepto: x.concepto, monto_centavos: x.monto_centavos, estado: x.estado, payment_intent_id: x.payment_intent_id }))
  } });
  return json({ ok: true, cobros_en_stripe: cobrados.filter(x => x.payment_intent_id).length });
}

export async function editarPago(env, stripe, request, id, ip) {
  const b = await leerJson(request);
  const pago = await env.DB.prepare('SELECT * FROM pagos WHERE id = ?').bind(id).first();
  if (!pago) throw new ErrorHttp(404, 'Pago no encontrado.');
  const cambios = {};
  if (b.concepto != null) {
    cambios.concepto = texto(b.concepto, 80);
    if (!cambios.concepto) throw new ErrorHttp(400, 'El concepto no puede quedar vacío.');
    if (cambios.concepto === pago.concepto) delete cambios.concepto;
  }
  if (b.monto != null) {
    const m = aCentavos(b.monto);
    if (m !== pago.monto_centavos) {
      if (!['pendiente', 'fallido'].includes(pago.estado)) throw new ErrorHttp(409, 'Solo se cambia el monto de un pago pendiente. Lo cobrado en Stripe no se modifica desde aquí.');
      cambios.monto_centavos = m;
    }
  }
  if (!Object.keys(cambios).length) return json({ ok: true, sin_cambios: true });
  if (pago.estado === 'pagado' && b.confirmar !== true) throw new ErrorHttp(428, 'Este pago ya está cobrado. Confirma que solo quieres cambiar el texto del concepto.');
  // Un monto nuevo necesita sesión nueva: la vieja (con el monto anterior) se cierra.
  if (cambios.monto_centavos != null) await cerrarSesionStripe(stripe, pago.checkout_session_id);
  // La sesión cerrada se queda anotada: así la siguiente liga usa otra llave de idempotencia en Stripe.
  const sets = Object.keys(cambios).map(k => `${k} = ?`);
  const r = await env.DB.prepare(`UPDATE pagos SET ${sets.join(', ')} WHERE id = ?${cambios.monto_centavos != null ? " AND estado IN ('pendiente','fallido')" : ''}`)
    .bind(...Object.values(cambios), id).run();
  if (!r.meta?.changes) throw new ErrorHttp(409, 'El pago cambió mientras lo editabas. Recarga y revisa.');
  if (cambios.monto_centavos != null) await recalcularTotal(env, pago.proyecto_id);
  await anotar(env, { ip, accion: 'editar_pago', entidad: 'pago', id, antes: sinNulos({ concepto: cambios.concepto && pago.concepto, monto_centavos: cambios.monto_centavos != null ? pago.monto_centavos : undefined }), despues: cambios });
  return json({ ok: true });
}

async function recalcularTotal(env, proyectoId) {
  await env.DB.prepare("UPDATE proyectos SET total_centavos = (SELECT COALESCE(SUM(monto_centavos), 0) FROM pagos WHERE proyecto_id = ? AND estado != 'cancelado'), actualizado = datetime('now') WHERE id = ? AND (SELECT COALESCE(SUM(monto_centavos), 0) FROM pagos WHERE proyecto_id = ? AND estado != 'cancelado') > 0")
    .bind(proyectoId, proyectoId, proyectoId).run();
}

export async function cancelarPago(env, stripe, request, id, ip) {
  await leerJson(request).catch(() => ({}));
  const pago = await env.DB.prepare('SELECT * FROM pagos WHERE id = ?').bind(id).first();
  if (!pago) throw new ErrorHttp(404, 'Pago no encontrado.');
  if (pago.estado === 'pagado') throw new ErrorHttp(409, 'Ya está pagado. Si hay que devolver el dinero, hazlo desde Stripe (Pagos > Reembolsar).');
  if (pago.estado === 'esperando_oxxo') throw new ErrorHttp(409, 'Hay una ficha OXXO vigente: el cliente todavía puede pagarla en tienda. Espera a que venza.');
  if (pago.estado === 'cancelado') return json({ ok: true, sin_cambios: true });
  await cerrarSesionStripe(stripe, pago.checkout_session_id);
  const r = await env.DB.prepare("UPDATE pagos SET estado = 'cancelado' WHERE id = ? AND estado IN ('pendiente','fallido')").bind(id).run();
  if (!r.meta?.changes) throw new ErrorHttp(409, 'El pago cambió mientras lo cancelabas. Recarga y revisa.');
  await recalcularTotal(env, pago.proyecto_id);
  await anotar(env, { ip, accion: 'cancelar_pago', entidad: 'pago', id, antes: { estado: pago.estado }, despues: { estado: 'cancelado' } });
  return json({ ok: true });
}

export async function reactivarPago(env, request, id, ip) {
  await leerJson(request).catch(() => ({}));
  const de = await env.DB.prepare('SELECT p.estado FROM pagos pg JOIN proyectos p ON p.id = pg.proyecto_id WHERE pg.id = ?').bind(id).first();
  if (de?.estado === 'cancelado') throw new ErrorHttp(409, 'El proyecto está cancelado. Cambia primero su estado y luego reactiva la liga.');
  const r = await env.DB.prepare("UPDATE pagos SET estado = 'pendiente' WHERE id = ? AND estado = 'cancelado'").bind(id).run();
  if (!r.meta?.changes) throw new ErrorHttp(409, 'Solo se reactiva un pago cancelado.');
  const pago = await env.DB.prepare('SELECT proyecto_id FROM pagos WHERE id = ?').bind(id).first();
  await recalcularTotal(env, pago.proyecto_id);
  await anotar(env, { ip, accion: 'reactivar_pago', entidad: 'pago', id, antes: { estado: 'cancelado' }, despues: { estado: 'pendiente' } });
  return json({ ok: true });
}

export async function agregarPago(env, request, proyectoId, ip, ligaPago) {
  const b = await leerJson(request);
  const p = await env.DB.prepare('SELECT * FROM proyectos WHERE id = ?').bind(proyectoId).first();
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  if (p.estado === 'cancelado') throw new ErrorHttp(409, 'El proyecto está cancelado.');
  const concepto = texto(b.concepto, 80);
  if (!concepto) throw new ErrorHttp(400, 'Escribe el concepto del pago.');
  const monto = aCentavos(b.monto);
  const { n, orden } = await env.DB.prepare('SELECT COUNT(*) AS n, COALESCE(MAX(orden), 0) AS orden FROM pagos WHERE proyecto_id = ?').bind(proyectoId).first();
  if (n >= 12) throw new ErrorHttp(400, 'Máximo 12 pagos por proyecto.');
  const id = idAleatorio('pay_', 18);
  await env.DB.prepare('INSERT INTO pagos (id, proyecto_id, concepto, monto_centavos, orden) VALUES (?, ?, ?, ?, ?)').bind(id, proyectoId, concepto, monto, orden + 1).run();
  await recalcularTotal(env, proyectoId);
  await anotar(env, { ip, accion: 'agregar_pago', entidad: 'pago', id, despues: { proyecto: p.codigo, concepto, monto_centavos: monto } });
  return json({ ok: true, pago: { id, concepto, monto: pesos(monto, p.moneda), liga: ligaPago(env, id) } }, 201);
}

const ACCIONES = new Set(['entrada', 'entrada_fallida', 'bloqueo', 'crear_proyecto', 'editar_proyecto', 'borrar_proyecto', 'editar_cliente', 'borrar_cliente',
  'editar_pago', 'cancelar_pago', 'reactivar_pago', 'agregar_pago', 'pago_manual', 'cobro_duplicado', 'pago_sin_registro', 'contrasena', 'cerrar_sesiones', 'cerrar_accesos', 'mover_proyecto']);

export async function verHistorial(env, url) {
  const limite = Math.min(500, Math.max(1, Number(url.searchParams.get('limite')) || 100));
  const accion = url.searchParams.get('accion');
  const filtro = accion && ACCIONES.has(accion) ? accion : null;
  const q = filtro
    ? env.DB.prepare('SELECT * FROM historial WHERE accion = ? ORDER BY id DESC LIMIT ?').bind(filtro, limite)
    : env.DB.prepare('SELECT * FROM historial ORDER BY id DESC LIMIT ?').bind(limite);
  const { results } = await q.all();
  const leer = (t) => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
  return json({ ok: true, historial: results.map(h => ({ ...h, antes: leer(h.antes), despues: leer(h.despues) })) });
}
