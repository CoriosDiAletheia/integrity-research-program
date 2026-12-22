// Pruebas de: una liga no se puede pagar dos veces, gestión de datos desde el panel con historial,
// y bloqueo progresivo del acceso al panel. Sin internet: SQLite en memoria y un Stripe falso
// que sí recuerda sus sesiones (abierta, completada, caducada).
// Ejecutar: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import Stripe from 'stripe';
import { manejar } from '../src/index.js';
import { registrarFallo, revisarBloqueo, BLOQUEO } from '../src/gestion.js';

function d1(sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')) {
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  const stmt = (q) => {
    let args = [];
    const o = {
      bind: (...a) => { args = a; return o; },
      first: async () => db.prepare(q).get(...args) ?? null,
      all: async () => ({ results: db.prepare(q).all(...args) }),
      run: async () => { const r = db.prepare(q).run(...args); return { meta: { changes: r.changes } }; }
    };
    return o;
  };
  return { prepare: stmt, batch: async (lista) => { for (const s of lista) await s.run(); }, _db: db };
}

const SECRETO_WH = 'whsec_prueba_123';
const entorno = (extra = {}) => ({
  DB: d1(),
  SITE_URL: 'https://ejemplo.test/irp',
  SITE_ORIGIN: 'https://ejemplo.test',
  ADMIN_EMAIL: 'admin@ejemplo.test',
  ADMIN_TOKEN: 'admin-token-de-prueba-muy-largo-1234567890',
  SESSION_SECRET: 'secreto-de-sesion-de-prueba-con-mas-de-32-caracteres',
  STRIPE_WEBHOOK_SECRET: SECRETO_WH,
  OXXO_DIAS: '3',
  ...extra
});

/** Stripe falso con memoria. Respeta la llave de idempotencia salvo que se pida lo contrario. */
function stripeFalso({ ignorarIdempotencia = false, falla = null, demora = 0 } = {}) {
  const real = new Stripe('sk_test_falso');
  const sesiones = new Map(), porLlave = new Map(), llamadas = [];
  let n = 0;
  const pausa = () => new Promise(r => setTimeout(r, demora));
  return {
    llamadas, sesiones,
    webhooks: real.webhooks,
    customers: { create: async () => ({ id: 'cus_123' }) },
    checkout: { sessions: {
      create: async (p, o = {}) => {
        llamadas.push(['create', p, o]);
        await pausa();
        if (!ignorarIdempotencia && porLlave.has(o.idempotencyKey)) return sesiones.get(porLlave.get(o.idempotencyKey));
        const id = `cs_test_${++n}`;
        const s = { id, status: 'open', amount_total: p.line_items[0].price_data.unit_amount, url: `https://checkout.stripe.com/c/pay/${id}`, metadata: p.metadata, client_reference_id: p.client_reference_id };
        sesiones.set(id, s); porLlave.set(o.idempotencyKey, id);
        return s;
      },
      retrieve: async (id) => {
        llamadas.push(['retrieve', id]);
        if (falla) throw falla;
        const s = sesiones.get(id);
        if (!s) { const e = new Error('No such checkout session'); e.code = 'resource_missing'; e.statusCode = 404; throw e; }
        return { ...s };
      },
      expire: async (id) => {
        llamadas.push(['expire', id]);
        const s = sesiones.get(id);
        if (!s || s.status !== 'open') throw new Error('Only open sessions can be expired');
        s.status = 'expired';
        return { ...s };
      }
    } },
    invoices: { retrieve: async () => ({}) },
    paymentIntents: { retrieve: async (id) => ({ id, payment_method_types: ['oxxo'], next_action: { oxxo_display_details: { hosted_voucher_url: 'https://payments.stripe.com/oxxo/voucher/' + id } }, latest_charge: { payment_method_details: { type: 'card' }, receipt_url: 'https://pay.stripe.com/receipts/x' } }) },
    /** Simula que el cliente terminó de pagar en la página de Stripe (sin que llegue el webhook todavía). */
    completar(id, { pagada = true, pi = 'pi_' + id } = {}) {
      const s = sesiones.get(id);
      Object.assign(s, { status: 'complete', payment_status: pagada ? 'paid' : 'unpaid', payment_intent: pi });
      return { ...s };
    }
  };
}

const req = (ruta, { metodo = 'GET', body, token, headers = {} } = {}) => new Request('https://api.ejemplo.test' + ruta, {
  method: metodo,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), origin: 'https://ejemplo.test', ...headers },
  body: body ? JSON.stringify(body) : undefined
});
const llamar = (env, stripe, ruta, opciones) => manejar(req(ruta, opciones), env, null, { stripe });
const admin = (env, stripe, ruta, body) => llamar(env, stripe, ruta, body === undefined ? { token: env.ADMIN_TOKEN } : { metodo: 'POST', token: env.ADMIN_TOKEN, body });
const pagar = (env, stripe, pagoId) => llamar(env, stripe, '/api/checkout', { metodo: 'POST', body: { pago_id: pagoId } });
const fila = (env, id) => env.DB._db.prepare('SELECT * FROM pagos WHERE id = ?').get(id);

async function crearProyecto(env, stripe, extra = {}) {
  const r = await admin(env, stripe, '/api/admin/proyectos', {
    cliente: { email: 'ana@ejemplo.test', nombre: 'Ana Pérez' }, servicio: 'mira', titulo: 'Zinc en suelo calcáreo', total: '10000', ...extra
  });
  assert.equal(r.status, 201);
  return r.json();
}

async function webhook(env, stripe, evento) {
  const cuerpo = JSON.stringify(evento);
  const firma = stripe.webhooks.generateTestHeaderString({ payload: cuerpo, secret: SECRETO_WH });
  return manejar(new Request('https://api.ejemplo.test/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': firma, 'content-type': 'application/json' }, body: cuerpo }), env, null, { stripe });
}

const historial = (env, accion) => env.DB._db.prepare('SELECT * FROM historial WHERE accion = ? ORDER BY id').all(accion);

// ======================= Una liga no se puede pagar dos veces =======================

test('cobro único: una liga ya pagada no abre otro cobro', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const r1 = await pagar(env, stripe, p.id);
  const { url } = await r1.json();
  const s = stripe.completar(url.split('/').pop());
  await webhook(env, stripe, { id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: s } });
  assert.equal(fila(env, p.id).estado, 'pagado');
  const r2 = await pagar(env, stripe, p.id);
  assert.equal(r2.status, 409);
  assert.equal(stripe.llamadas.filter(x => x[0] === 'create').length, 1, 'no se creó un segundo cobro');
});

test('cobro único: si alguien ya pagó y el aviso de Stripe no ha llegado, el segundo NO puede pagar', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const { url } = await (await pagar(env, stripe, p.id)).json();
  stripe.completar(url.split('/').pop()); // pagó, pero el webhook se retrasó (o no está configurado)
  const r2 = await pagar(env, stripe, p.id);
  assert.equal(r2.status, 409);
  assert.match((await r2.json()).error, /ya está registrado/);
  assert.equal(fila(env, p.id).estado, 'pagado', 'se marcó pagado al instante, sin esperar el aviso');
  assert.equal(stripe.llamadas.filter(x => x[0] === 'create').length, 1);
  // Cuando el aviso por fin llega, no se marca dos veces ni se reporta como duplicado.
  await webhook(env, stripe, { id: 'evt_tarde', object: 'event', type: 'checkout.session.completed', data: { object: stripe.sesiones.get(url.split('/').pop()) } });
  assert.equal(historial(env, 'cobro_duplicado').length, 0);
});

test('cobro único: una sesión abierta se reutiliza (doble clic, otra pestaña, otra persona)', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const a = await (await pagar(env, stripe, p.id)).json();
  const b = await (await pagar(env, stripe, p.id)).json();
  assert.equal(a.url, b.url);
  assert.equal(stripe.llamadas.filter(x => x[0] === 'create').length, 1);
});

test('cobro único: con ficha OXXO pendiente se devuelve la misma ficha, no un cobro nuevo', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const { url } = await (await pagar(env, stripe, p.id)).json();
  const s = stripe.completar(url.split('/').pop(), { pagada: false, pi: 'pi_oxxo' });
  await webhook(env, stripe, { id: 'evt_o', object: 'event', type: 'checkout.session.completed', data: { object: s } });
  assert.equal(fila(env, p.id).estado, 'esperando_oxxo');
  const r = await (await pagar(env, stripe, p.id)).json();
  assert.equal(r.oxxo, true);
  assert.match(r.url, /oxxo\/voucher\/pi_oxxo/);
  assert.equal(stripe.llamadas.filter(x => x[0] === 'create').length, 1);
  // Mientras la ficha esté vigente, tampoco se puede marcar a mano (se cobraría dos veces).
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${p.id}/manual`, {})).status, 409);
});

test('cobro único: ficha OXXO generada y aviso retrasado: el segundo recibe la misma ficha', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const { url } = await (await pagar(env, stripe, p.id)).json();
  stripe.completar(url.split('/').pop(), { pagada: false, pi: 'pi_oxxo2' });
  const r = await (await pagar(env, stripe, p.id)).json();
  assert.equal(r.oxxo, true);
  assert.equal(fila(env, p.id).estado, 'esperando_oxxo');
});

test('cobro único: dos personas abren la liga al mismo tiempo y reciben la MISMA sesión', async () => {
  const env = entorno(), stripe = stripeFalso({ demora: 5 });
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const [a, b] = await Promise.all([pagar(env, stripe, p.id), pagar(env, stripe, p.id)]);
  const [ua, ub] = [(await a.json()).url, (await b.json()).url];
  assert.equal(ua, ub);
  assert.equal([...stripe.sesiones.values()].filter(s => s.status === 'open').length, 1);
});

test('cobro único: aunque Stripe creara dos sesiones a la vez, solo una queda abierta', async () => {
  const env = entorno(), stripe = stripeFalso({ demora: 5, ignorarIdempotencia: true });
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const [a, b] = await Promise.all([pagar(env, stripe, p.id), pagar(env, stripe, p.id)]);
  const [ua, ub] = [(await a.json()).url, (await b.json()).url];
  assert.equal(ua, ub, 'los dos van a la sesión ganadora');
  const abiertas = [...stripe.sesiones.values()].filter(s => s.status === 'open');
  assert.equal(abiertas.length, 1, 'la sesión que sobró se cerró');
  assert.equal(fila(env, p.id).checkout_session_id, abiertas[0].id);
});

test('cobro único: si Stripe no responde, no se abre otra sesión a ciegas', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  await pagar(env, stripe, p.id);
  const caido = stripeFalso({ falla: Object.assign(new Error('timeout'), { type: 'StripeConnectionError' }) });
  caido.sesiones.set(...[...stripe.sesiones.entries()][0]);
  const r = await pagar(env, caido, p.id);
  assert.equal(r.status, 502);
  assert.equal(caido.llamadas.filter(x => x[0] === 'create').length, 0);
});

test('cobro único: si el monto cambia, la sesión vieja se cierra antes de abrir la nueva', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const vieja = (await (await pagar(env, stripe, p.id)).json()).url.split('/').pop();
  const r = await admin(env, stripe, `/api/admin/pagos/${p.id}`, { monto: '6000' });
  assert.equal(r.status, 200);
  assert.equal(stripe.sesiones.get(vieja).status, 'expired', 'la liga con el monto viejo ya no se puede pagar');
  const nueva = (await (await pagar(env, stripe, p.id)).json()).url.split('/').pop();
  assert.notEqual(nueva, vieja);
  assert.equal(stripe.sesiones.get(nueva).amount_total, 600_000);
  assert.equal(env.DB._db.prepare('SELECT total_centavos FROM proyectos').get().total_centavos, 1_100_000, 'el total del proyecto se recalcula');
});

test('cobro único: cancelar y reactivar en seguida no revive la liga cerrada', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const vieja = (await (await pagar(env, stripe, p.id)).json()).url.split('/').pop();
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${p.id}/cancelar`, {})).status, 200);
  assert.equal((await pagar(env, stripe, p.id)).status, 410);
  // Stripe avisa que la sesión cerrada caducó: el pago sigue cancelado.
  await webhook(env, stripe, { id: 'evt_exp', object: 'event', type: 'checkout.session.expired', data: { object: { ...stripe.sesiones.get(vieja) } } });
  assert.equal(fila(env, p.id).estado, 'cancelado');
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${p.id}/reactivar`, {})).status, 200);
  const r = await (await pagar(env, stripe, p.id)).json();
  const nueva = r.url.split('/').pop();
  assert.notEqual(nueva, vieja);
  assert.equal(stripe.sesiones.get(nueva).status, 'open');
});

test('cobro único: si aun así entra un segundo cobro, se registra y se avisa para reembolsar', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  await admin(env, stripe, `/api/admin/pagos/${p.id}/manual`, { metodo: 'transferencia' });
  // Un cobro de tarjeta que llega después de marcarlo pagado por transferencia.
  const s = { id: 'cs_test_x', object: 'checkout.session', status: 'complete', amount_total: 500_000, payment_status: 'paid', payment_intent: 'pi_extra', metadata: { pago_id: p.id } };
  await webhook(env, stripe, { id: 'evt_d', object: 'event', type: 'checkout.session.completed', data: { object: s } });
  const d = historial(env, 'cobro_duplicado');
  assert.equal(d.length, 1);
  assert.equal(JSON.parse(d[0].despues).payment_intent_id, 'pi_extra');
  assert.equal(fila(env, p.id).metodo, 'transferencia', 'el registro original no se toca');
});

test('cobro único: marcar a mano cierra la liga de tarjeta que estaba abierta', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos: [p] } = await crearProyecto(env, stripe);
  const id = (await (await pagar(env, stripe, p.id)).json()).url.split('/').pop();
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${p.id}/manual`, { metodo: 'transferencia' })).status, 200);
  assert.equal(stripe.sesiones.get(id).status, 'expired');
});

// ======================= Gestión desde el panel =======================

test('gestión: editar proyecto, cliente y pagos deja historial con antes y después', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { proyecto, pagos } = await crearProyecto(env, stripe);
  const prj = env.DB._db.prepare('SELECT id FROM proyectos').get().id;
  let r = await admin(env, stripe, `/api/admin/proyectos/${prj}`, { titulo: 'Zinc y boro', avance: 30 });
  assert.deepEqual((await r.json()).guardado.sort(), ['avance', 'titulo']);
  const h = historial(env, 'editar_proyecto')[0];
  assert.equal(JSON.parse(h.antes).titulo, 'Zinc en suelo calcáreo');
  assert.equal(JSON.parse(h.despues).titulo, 'Zinc y boro');

  const { clientes } = await (await admin(env, stripe, '/api/admin/clientes')).json();
  assert.equal(clientes[0].proyectos, 1);
  r = await admin(env, stripe, `/api/admin/clientes/${clientes[0].id}`, { telefono: '3121234567' });
  assert.equal(r.status, 200);
  assert.equal(historial(env, 'editar_cliente').length, 1);

  r = await admin(env, stripe, `/api/admin/pagos/${pagos[1].id}`, { concepto: 'Entrega final' });
  assert.equal(r.status, 200);
  r = await admin(env, stripe, `/api/admin/proyectos/${prj}/pagos`, { concepto: 'Visita extra', monto: '1500' });
  assert.equal(r.status, 201);
  assert.equal(env.DB._db.prepare('SELECT total_centavos FROM proyectos').get().total_centavos, 1_150_000);

  const lista = (await (await admin(env, stripe, '/api/admin/historial')).json()).historial;
  assert.ok(lista.length >= 4);
  assert.equal(lista[0].accion, 'agregar_pago', 'lo más nuevo primero');
  assert.ok(proyecto.codigo);
});

test('gestión: lo cobrado no se borra ni cambia de monto', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { proyecto, pagos } = await crearProyecto(env, stripe);
  const prj = env.DB._db.prepare('SELECT id FROM proyectos').get().id;
  await admin(env, stripe, `/api/admin/pagos/${pagos[0].id}/manual`, { metodo: 'transferencia' });
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${pagos[0].id}`, { monto: '1' })).status, 409);
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${pagos[0].id}/cancelar`, {})).status, 409);
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${pagos[0].id}`, { concepto: 'Anticipo' })).status, 428, 'pide confirmar');
  assert.equal((await admin(env, stripe, `/api/admin/pagos/${pagos[0].id}`, { concepto: 'Anticipo', confirmar: true })).status, 200);
  assert.equal((await admin(env, stripe, `/api/admin/proyectos/${prj}/borrar`, { confirmar: proyecto.codigo })).status, 409);
  assert.equal(env.DB._db.prepare('SELECT COUNT(*) AS n FROM proyectos').get().n, 1);
});

test('gestión: borrar pide escribir el código y cierra las ligas abiertas en Stripe', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { proyecto, pagos } = await crearProyecto(env, stripe);
  const prj = env.DB._db.prepare('SELECT id FROM proyectos').get().id;
  const sid = (await (await pagar(env, stripe, pagos[0].id)).json()).url.split('/').pop();
  assert.equal((await admin(env, stripe, `/api/admin/proyectos/${prj}/borrar`, { confirmar: 'otro' })).status, 400);
  assert.equal((await admin(env, stripe, `/api/admin/proyectos/${prj}/borrar`, { confirmar: proyecto.codigo })).status, 200);
  assert.equal(stripe.sesiones.get(sid).status, 'expired');
  assert.equal(env.DB._db.prepare('SELECT COUNT(*) AS n FROM pagos').get().n, 0);
  assert.equal(JSON.parse(historial(env, 'borrar_proyecto')[0].antes).codigo, proyecto.codigo, 'queda copia en el historial');
  // Si alguien alcanzó a pagar esa liga, el cobro no se pierde en silencio.
  await webhook(env, stripe, { id: 'evt_h', object: 'event', type: 'checkout.session.completed', data: { object: { id: sid, amount_total: 500_000, payment_status: 'paid', payment_intent: 'pi_h', metadata: { pago_id: pagos[0].id } } } });
  assert.equal(historial(env, 'pago_sin_registro').length, 1);
});

test('gestión: cancelar un proyecto cierra sus ligas abiertas', async () => {
  const env = entorno(), stripe = stripeFalso();
  const { pagos } = await crearProyecto(env, stripe);
  const prj = env.DB._db.prepare('SELECT id FROM proyectos').get().id;
  const sid = (await (await pagar(env, stripe, pagos[0].id)).json()).url.split('/').pop();
  assert.equal((await admin(env, stripe, `/api/admin/proyectos/${prj}`, { estado: 'cancelado' })).status, 200);
  assert.equal(stripe.sesiones.get(sid).status, 'expired');
  assert.equal(fila(env, pagos[0].id).estado, 'cancelado');
  assert.equal((await pagar(env, stripe, pagos[0].id)).status, 410);
});

test('gestión: los proyectos de prueba no cuentan en métricas y se pueden borrar aunque estén pagados', async () => {
  const env = entorno(), stripe = stripeFalso();
  const real = await crearProyecto(env, stripe);
  const prueba = await crearProyecto(env, stripe, { es_prueba: true, titulo: 'Prueba de cobro' });
  await admin(env, stripe, `/api/admin/pagos/${real.pagos[0].id}/manual`, { metodo: 'transferencia' });
  await admin(env, stripe, `/api/admin/pagos/${prueba.pagos[0].id}/manual`, { metodo: 'transferencia' });
  const m = await (await admin(env, stripe, '/api/admin/metricas?dias=30')).json();
  assert.equal(m.ingresos.cobrado_centavos, 500_000, 'solo cuenta el proyecto real');
  assert.equal(m.proyectos_de_prueba, 1);
  const prj = env.DB._db.prepare('SELECT id FROM proyectos WHERE es_prueba = 1').get().id;
  const r = await admin(env, stripe, `/api/admin/proyectos/${prj}/borrar`, { confirmar: prueba.proyecto.codigo });
  assert.equal(r.status, 200);
  assert.equal(env.DB._db.prepare('SELECT COUNT(*) AS n FROM proyectos').get().n, 1);
});

test('gestión: funciona con una base creada antes de estas columnas y tablas', async () => {
  const viejo = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')
    .replace(/\s*es_prueba INTEGER[^\n]*\n/, '\n').split('-- Historial de cambios')[0];
  const env = entorno({ DB: d1(viejo) });
  const stripe = stripeFalso();
  assert.equal(env.DB._db.prepare("SELECT COUNT(*) AS n FROM pragma_table_info('proyectos') WHERE name = 'es_prueba'").get().n, 0);
  await crearProyecto(env, stripe, { es_prueba: true });
  assert.equal((await admin(env, stripe, '/api/admin/metricas')).status, 200);
  assert.equal((await admin(env, stripe, '/api/admin/historial')).status, 200);
  const e = await (await admin(env, stripe, '/api/admin/estado')).json();
  assert.equal(e.version_api, 2);
});

test('gestión: no hay SQL libre ni rutas para tocar otras tablas', async () => {
  const env = entorno(), stripe = stripeFalso();
  for (const ruta of ['/api/admin/sql', '/api/admin/tablas/pagos', '/api/admin/ajustes']) {
    assert.equal((await admin(env, stripe, ruta, { consulta: 'DROP TABLE pagos' })).status, 404);
  }
  assert.equal((await llamar(env, stripe, '/api/admin/historial')).status, 401, 'sin sesión no se ve el historial');
});

// ======================= Defensas del acceso =======================

const entrarPanel = (env, contrasena, ip = '203.0.113.7') => manejar(new Request('https://api.ejemplo.test/api/admin/entrar', {
  method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://ejemplo.test', 'cf-connecting-ip': ip, 'user-agent': 'Prueba/1.0' },
  body: JSON.stringify({ contrasena })
}), env, null, {});

test('defensas: 5 contraseñas equivocadas bloquean esa IP, aunque después pongan la correcta', async () => {
  const env = entorno();
  for (let i = 0; i < BLOQUEO.porIp; i++) assert.equal((await entrarPanel(env, 'mala-' + i)).status, 401);
  const r = await entrarPanel(env, env.ADMIN_TOKEN);
  assert.equal(r.status, 429);
  assert.match((await r.json()).error, /Espera \d+ min/);
  assert.equal((await entrarPanel(env, env.ADMIN_TOKEN, '198.51.100.9')).status, 200, 'otra IP sí entra');
  assert.equal(historial(env, 'entrada_fallida').length, BLOQUEO.porIp, 'los intentos ya bloqueados no llenan el historial');
  assert.equal(historial(env, 'bloqueo').length, 1);
  assert.equal(historial(env, 'entrada').length, 1);
});

test('defensas: el bloqueo crece con cada fallo y se olvida tras una hora sin fallos', async () => {
  const env = entorno();
  await entrarPanel(env, 'x'); // crea las tablas
  let t = 1_000_000_000_000, ultimo;
  for (let i = 0; i < BLOQUEO.porIp + 2; i++) ultimo = await registrarFallo(env, 'ip-a', t);
  assert.equal(ultimo.bloqueo_ip_min, BLOQUEO.baseMin * 4);
  await assert.rejects(revisarBloqueo(env, 'ip-a', t + 60_000), /Espera/);
  t += (BLOQUEO.baseMin * 4 + BLOQUEO.olvidoMin + 1) * 60_000;
  await revisarBloqueo(env, 'ip-a', t);
  assert.equal((await registrarFallo(env, 'ip-a', t)).bloqueo_ip_min, undefined, 'empieza de cero');
});

test('defensas: un ataque desde muchas IP pausa la contraseña, pero la llave inicial sigue abriendo', async () => {
  const env = entorno();
  for (let i = 0; i < BLOQUEO.global; i++) await entrarPanel(env, 'mala', `10.0.${Math.floor(i / 4)}.${i}`);
  const r = await entrarPanel(env, 'cualquier-contrasena-propia', '192.0.2.50');
  assert.equal(r.status, 429);
  assert.match((await r.json()).error, /llave inicial/);
  assert.equal((await entrarPanel(env, env.ADMIN_TOKEN, '192.0.2.51')).status, 200);
});

test('defensas: Turnstile en la entrada solo si se enciende', async () => {
  const env = entorno({ PANEL_TURNSTILE: '1', TURNSTILE_SECRET: 'secreto' });
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /challenges\.cloudflare\.com/);
    return new Response(JSON.stringify({ success: false }));
  };
  try {
    const r = await entrarPanel(env, env.ADMIN_TOKEN);
    assert.equal(r.status, 400, 'sin la casilla anti-robots no entra ni con la llave');
  } finally { globalThis.fetch = original; }
  assert.equal((await entrarPanel(entorno(), entorno().ADMIN_TOKEN)).status, 200, 'apagado por defecto');
});
