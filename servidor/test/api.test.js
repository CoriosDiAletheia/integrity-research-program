// Pruebas de la API sin internet: SQLite en memoria imita D1 y un Stripe falso
// registra lo que se le pide. La firma del webhook sí se verifica con la librería real.
// Ejecutar: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import Stripe from 'stripe';
import { manejar } from '../src/index.js';
import { crearToken, verificarToken } from '../src/tokens.js';

function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const stmt = (sql) => {
    let args = [];
    const o = {
      bind: (...a) => { args = a; return o; },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: r.changes } }; }
    };
    return o;
  };
  return { prepare: stmt, batch: async (lista) => { for (const s of lista) await s.run(); }, _db: db };
}

const SECRETO_WH = 'whsec_prueba_123';
function entorno() {
  return {
    DB: d1(),
    SITE_URL: 'https://ejemplo.test/irp',
    SITE_ORIGIN: 'https://ejemplo.test',
    ADMIN_EMAIL: 'admin@ejemplo.test',
    ADMIN_TOKEN: 'admin-token-de-prueba-muy-largo-1234567890',
    SESSION_SECRET: 'secreto-de-sesion-de-prueba-con-mas-de-32-caracteres',
    STRIPE_WEBHOOK_SECRET: SECRETO_WH,
    WHATSAPP: '523122007068',
    OXXO_DIAS: '3'
  };
}

function stripeFalso() {
  const real = new Stripe('sk_test_falso');
  const llamadas = [];
  return {
    llamadas,
    webhooks: real.webhooks,
    customers: { create: async (p) => { llamadas.push(['customers.create', p]); return { id: 'cus_123' }; } },
    checkout: { sessions: {
      create: async (p) => { llamadas.push(['checkout.create', p]); return { id: 'cs_test_abc', url: 'https://checkout.stripe.com/c/pay/cs_test_abc' }; },
      retrieve: async () => ({ status: 'expired' })
    } },
    invoices: { retrieve: async () => ({ hosted_invoice_url: 'https://invoice.stripe.com/i/x' }) },
    paymentIntents: { retrieve: async (id) => ({ id, payment_method_types: ['customer_balance'], next_action: { display_bank_transfer_instructions: { hosted_instructions_url: 'https://payments.stripe.com/transfer/instructions/x' } }, latest_charge: { payment_method_details: { type: 'card' }, receipt_url: 'https://pay.stripe.com/receipts/x' } }) },
    billingPortal: { sessions: { create: async () => ({ url: 'https://billing.stripe.com/p/session/x' }) } }
  };
}

const req = (ruta, { metodo = 'GET', body, token, headers = {} } = {}) => new Request('https://api.ejemplo.test' + ruta, {
  method: metodo,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), origin: 'https://ejemplo.test', ...headers },
  body: body ? JSON.stringify(body) : undefined
});

async function crearProyecto(env, stripe) {
  const r = await manejar(req('/api/admin/proyectos', { metodo: 'POST', token: env.ADMIN_TOKEN, body: {
    cliente: { email: 'Cliente@Ejemplo.test', nombre: 'Ana Pérez', organizacion: 'Agrícola Tecomán' },
    servicio: 'mira', titulo: 'Zinc en suelo calcáreo', total: '15000'
  } }), env, null, { stripe });
  assert.equal(r.status, 201);
  return r.json();
}

test('tokens: firma, tipo y caducidad', async () => {
  const s = 'x'.repeat(40);
  const t = await crearToken(s, 'acceso', { email: 'a@b.c', jti: '1' }, 60);
  assert.equal((await verificarToken(s, 'acceso', t)).email, 'a@b.c');
  assert.equal(await verificarToken(s, 'sesion', t), null, 'un token de acceso no sirve como sesión');
  assert.equal(await verificarToken('y'.repeat(40), 'acceso', t), null, 'otra llave no lo valida');
  assert.equal(await verificarToken(s, 'acceso', t.slice(0, -2) + 'AA'), null, 'firma alterada');
  const viejo = await crearToken(s, 'acceso', { jti: '2' }, -1);
  assert.equal(await verificarToken(s, 'acceso', viejo), null, 'caducado');
});

test('admin: sin token no entra; con token crea proyecto 50/50 que suma exacto', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const r0 = await manejar(req('/api/admin/proyectos', { token: 'malo' }), env, null, { stripe });
  assert.equal(r0.status, 401);
  const d = await crearProyecto(env, stripe);
  assert.match(d.proyecto.codigo, /^IRP-\d{4}-[A-Z2-9]{4}$/);
  assert.equal(d.pagos.length, 2);
  const filas = env.DB._db.prepare('SELECT monto_centavos FROM pagos').all();
  assert.equal(filas.reduce((a, x) => a + x.monto_centavos, 0), 1_500_000);
  assert.ok(d.pagos[0].liga.startsWith('https://ejemplo.test/irp/pagar.html?p=pay_'));
});

test('checkout: el monto sale de la base, solo tarjeta (con Google Pay y Apple Pay) por defecto; CORS solo para el sitio', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  const info = await (await manejar(req('/api/pagos/' + pagoId), env, null, { stripe })).json();
  assert.equal(info.cliente.nombre, 'Ana', 'solo nombre de pila');
  assert.equal(info.pago.monto_centavos, 750_000);
  const r = await manejar(req('/api/checkout', { metodo: 'POST', body: { pago_id: pagoId, monto: 1 } }), env, null, { stripe });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://ejemplo.test');
  const [, p] = stripe.llamadas.find(x => x[0] === 'checkout.create');
  assert.equal(p.line_items[0].price_data.unit_amount, 750_000, 'ignora el monto que manda el navegador');
  assert.equal(p.line_items[0].price_data.currency, 'mxn');
  assert.deepEqual(p.allowed_payment_method_types, ['card'], 'tarjeta; Stripe agrega Google Pay y Apple Pay');
  assert.equal(p.payment_method_options, undefined, 'sin OXXO ni SPEI mientras no se enciendan');
  assert.deepEqual(info.metodos, ['card'], 'la página solo anuncia lo que está encendido');
  assert.equal(p.payment_method_types, undefined, 'Stripe ya no acepta payment_method_types');
  assert.equal(p.payment_intent_data.receipt_email, 'cliente@ejemplo.test', 'Stripe manda su recibo');
  assert.equal(p.invoice_creation, undefined, 'facturas de Stripe apagadas por defecto');
  assert.equal(p.metadata.pago_id, pagoId);
  const ajeno = await manejar(req('/api/pagos/' + pagoId, { headers: { origin: 'https://malo.test' } }), env, null, { stripe });
  assert.equal(ajeno.headers.get('access-control-allow-origin'), null);
});

async function enviarWebhook(env, stripe, evento) {
  const cuerpo = JSON.stringify(evento);
  const firma = stripe.webhooks.generateTestHeaderString({ payload: cuerpo, secret: SECRETO_WH });
  return manejar(new Request('https://api.ejemplo.test/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': firma, 'content-type': 'application/json' }, body: cuerpo }), env, null, { stripe });
}

test('webhook: rechaza firma falsa; una transferencia SPEI queda en espera y luego se paga; activa el proyecto una vez', async () => {
  const env = { ...entorno(), METODOS_PAGO: 'card,spei' };
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  await manejar(req('/api/checkout', { metodo: 'POST', body: { pago_id: pagoId } }), env, null, { stripe });
  const [, params] = stripe.llamadas.find(x => x[0] === 'checkout.create');
  assert.deepEqual(params.allowed_payment_method_types, ['card', 'customer_balance'], 'SPEI se enciende con un solo cambio');
  assert.equal(params.payment_method_options.customer_balance.bank_transfer.type, 'mx_bank_transfer');

  const falso = await manejar(new Request('https://api.ejemplo.test/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': 't=1,v1=abc' }, body: '{}' }), env, null, { stripe });
  assert.equal(falso.status, 400);

  const sesion = { id: 'cs_test_abc', object: 'checkout.session', amount_total: 750_000, payment_status: 'unpaid', payment_intent: 'pi_1', invoice: 'in_1', metadata: { pago_id: pagoId }, client_reference_id: pagoId };
  let r = await enviarWebhook(env, stripe, { id: 'evt_1', object: 'event', type: 'checkout.session.completed', data: { object: sesion } });
  assert.equal(r.status, 200);
  let fila = env.DB._db.prepare('SELECT * FROM pagos WHERE id = ?').get(pagoId);
  assert.equal(fila.estado, 'esperando_pago');
  assert.equal(fila.metodo, 'customer_balance');
  assert.equal(fila.ficha_oxxo_url, 'https://payments.stripe.com/transfer/instructions/x', 'guarda las instrucciones de la transferencia');

  r = await enviarWebhook(env, stripe, { id: 'evt_2', object: 'event', type: 'checkout.session.async_payment_succeeded', data: { object: { ...sesion, payment_status: 'paid' } } });
  fila = env.DB._db.prepare('SELECT * FROM pagos WHERE id = ?').get(pagoId);
  assert.equal(fila.estado, 'pagado');
  assert.equal(fila.factura_stripe_url, 'https://invoice.stripe.com/i/x');
  assert.equal(fila.metodo, 'card');
  assert.equal(env.DB._db.prepare('SELECT estado FROM proyectos').get().estado, 'activo');

  // El mismo evento repetido no se procesa dos veces.
  r = await enviarWebhook(env, stripe, { id: 'evt_2', object: 'event', type: 'checkout.session.async_payment_succeeded', data: { object: sesion } });
  assert.equal((await r.json()).repetido, true);
});

test('webhook: un monto distinto no marca el pago', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  await enviarWebhook(env, stripe, { id: 'evt_x', object: 'event', type: 'checkout.session.completed', data: { object: { id: 'cs_test_z', amount_total: 100, payment_status: 'paid', metadata: { pago_id: pagoId } } } });
  assert.equal(env.DB._db.prepare('SELECT estado FROM pagos WHERE id = ?').get(pagoId).estado, 'pendiente');
});

test('portal: enlace de un solo uso, sesión, datos del cliente y datos fiscales', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  await crearProyecto(env, stripe);
  const e = await (await manejar(req('/api/admin/enlace-portal', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { email: 'cliente@ejemplo.test' } }), env, null, { stripe })).json();
  const token = e.enlace.split('#t=')[1];
  const s1 = await manejar(req('/api/portal/sesion', { metodo: 'POST', body: { token } }), env, null, { stripe });
  assert.equal(s1.status, 200);
  const { sesion } = await s1.json();
  const s2 = await manejar(req('/api/portal/sesion', { metodo: 'POST', body: { token } }), env, null, { stripe });
  assert.equal(s2.status, 401, 'el enlace no se puede usar dos veces');

  const yo = await (await manejar(req('/api/portal/yo', { token: sesion }), env, null, { stripe })).json();
  assert.equal(yo.proyectos.length, 1);
  assert.equal(yo.proyectos[0].pagos.length, 2);
  assert.ok(yo.proyectos[0].pagos[0].liga);

  const mal = await manejar(req('/api/portal/datos-fiscales', { metodo: 'POST', token: sesion, body: { rfc: 'XXX' } }), env, null, { stripe });
  assert.equal(mal.status, 400);
  const bien = await manejar(req('/api/portal/datos-fiscales', { metodo: 'POST', token: sesion, body: { rfc: 'PEPA800101AB1', razon_social: 'Ana Pérez', regimen_fiscal: '612', codigo_postal: '28000', uso_cfdi: 'G03' } }), env, null, { stripe });
  assert.equal(bien.status, 200);
  const lista = await (await manejar(req('/api/admin/proyectos', { token: env.ADMIN_TOKEN }), env, null, { stripe })).json();
  assert.equal(lista.proyectos[0].fiscal_rfc, 'PEPA800101AB1', 'el panel recibe el RFC para los documentos');
  assert.equal(lista.proyectos[0].fiscal_razon, 'ANA PÉREZ');

  const acceso = await (await manejar(req('/api/portal/acceso', { metodo: 'POST', body: { email: 'nadie@ejemplo.test' } }), env, null, { stripe })).json();
  assert.equal(acceso.ok, true, 'misma respuesta aunque el correo no exista');
});

test('medición: solo eventos conocidos, sin datos personales', async () => {
  const env = entorno();
  const mk = (b) => new Request('https://api.ejemplo.test/api/e', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(b) });
  await manejar(mk({ e: 'vista', p: '/servicios.html?utm=x' }), env, null, {});
  await manejar(mk({ e: 'vista', p: '/servicios.html' }), env, null, {});
  await manejar(mk({ e: 'inventado', p: '/' }), env, null, {});
  const filas = env.DB._db.prepare('SELECT * FROM metricas').all();
  assert.equal(filas.length, 1);
  assert.equal(filas[0].conteo, 2);
  assert.equal(filas[0].pagina, '/servicios.html');
  const m = await (await manejar(req('/api/admin/metricas', { token: env.ADMIN_TOKEN }), env, null, {})).json();
  assert.equal(m.eventos[0].total, 2);
});

test('webhook: avisos en desorden no regresan un pago ya pagado a "esperando OXXO"', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  const sesion = { id: 'cs_test_abc', amount_total: 750_000, payment_intent: 'pi_1', metadata: { pago_id: pagoId } };
  await enviarWebhook(env, stripe, { id: 'evt_a', object: 'event', type: 'checkout.session.async_payment_succeeded', data: { object: { ...sesion, payment_status: 'paid' } } });
  await enviarWebhook(env, stripe, { id: 'evt_b', object: 'event', type: 'checkout.session.completed', data: { object: { ...sesion, payment_status: 'unpaid' } } });
  await enviarWebhook(env, stripe, { id: 'evt_c', object: 'event', type: 'checkout.session.expired', data: { object: sesion } });
  assert.equal(env.DB._db.prepare('SELECT estado FROM pagos WHERE id = ?').get(pagoId).estado, 'pagado');
});

test('webhook: una sesión vieja que caduca no borra la sesión nueva', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  await manejar(req('/api/checkout', { metodo: 'POST', body: { pago_id: pagoId } }), env, null, { stripe });
  await enviarWebhook(env, stripe, { id: 'evt_v', object: 'event', type: 'checkout.session.expired', data: { object: { id: 'cs_test_viejo', metadata: { pago_id: pagoId } } } });
  assert.equal(env.DB._db.prepare('SELECT checkout_session_id FROM pagos WHERE id = ?').get(pagoId).checkout_session_id, 'cs_test_abc');
});

test('admin: marcar un pago a mano dos veces no duplica avisos', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  const pagoId = d.pagos[0].id;
  const r1 = await manejar(req(`/api/admin/pagos/${pagoId}/manual`, { metodo: 'POST', token: env.ADMIN_TOKEN, body: { metodo: 'transferencia' } }), env, null, { stripe });
  assert.equal(r1.status, 200);
  const r2 = await manejar(req(`/api/admin/pagos/${pagoId}/manual`, { metodo: 'POST', token: env.ADMIN_TOKEN, body: {} }), env, null, { stripe });
  assert.equal(r2.status, 409);
  assert.equal(env.DB._db.prepare('SELECT estado FROM proyectos').get().estado, 'activo');
});

test('portal: el botón de facturación de Stripe solo aparece si está activado', async () => {
  const env = entorno();
  const stripe = stripeFalso();
  await crearProyecto(env, stripe);
  env.DB._db.prepare("UPDATE clientes SET stripe_customer_id = 'cus_123'").run();
  const e = await (await manejar(req('/api/admin/enlace-portal', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { email: 'cliente@ejemplo.test' } }), env, null, { stripe })).json();
  const { sesion } = await (await manejar(req('/api/portal/sesion', { metodo: 'POST', body: { token: e.enlace.split('#t=')[1] } }), env, null, { stripe })).json();
  let yo = await (await manejar(req('/api/portal/yo', { token: sesion }), env, null, { stripe })).json();
  assert.equal(yo.puede_facturacion_stripe, false);
  env.FACTURAS_STRIPE = '1';
  yo = await (await manejar(req('/api/portal/yo', { token: sesion }), env, null, { stripe })).json();
  assert.equal(yo.puede_facturacion_stripe, true);
});

const entrarPanel = (env, contrasena) => manejar(req('/api/admin/entrar', { metodo: 'POST', body: { contrasena } }), env, null, {});
const cambiar = (env, token, actual, nueva) => manejar(req('/api/admin/contrasena', { metodo: 'POST', token, body: { actual, nueva } }), env, null, {});
const listar = async (env, token) => (await manejar(req('/api/admin/proyectos', { token }), env, null, {})).status;

test('panel: la contraseña se elige desde el panel, no se guarda legible y cierra las sesiones anteriores', async () => {
  const env = entorno();
  assert.equal((await entrarPanel(env, 'otra-cosa')).status, 401);
  assert.equal((await entrarPanel(env, '')).status, 401);
  const inicial = await (await entrarPanel(env, env.ADMIN_TOKEN)).json();
  assert.equal(inicial.con_llave_inicial, true);
  assert.equal(inicial.tiene_contrasena, false);
  assert.equal(await listar(env, inicial.sesion), 200);

  assert.equal((await cambiar(env, inicial.sesion, 'no-es-la-actual', 'volcan lima cometa papel')).status, 403);
  assert.equal((await cambiar(env, inicial.sesion, env.ADMIN_TOKEN, 'corta')).status, 400);
  assert.equal((await cambiar(env, inicial.sesion, env.ADMIN_TOKEN, 'contraseña123')).status, 400);
  assert.equal((await cambiar(env, 'sin-sesion', env.ADMIN_TOKEN, 'volcan lima cometa papel')).status, 401);
  const r = await cambiar(env, inicial.sesion, env.ADMIN_TOKEN, 'volcán lima cometa papel');
  assert.equal(r.status, 200);
  const nueva = (await r.json()).sesion;

  assert.equal(await listar(env, inicial.sesion), 401, 'la sesión anterior deja de servir');
  assert.equal(await listar(env, nueva), 200, 'quien la cambió sigue dentro');
  const fila = env.DB._db.prepare("SELECT valor FROM ajustes WHERE clave = 'panel_contrasena'").get().valor;
  assert.ok(!fila.includes('volc'), 'en la base solo queda la huella');
  assert.equal((await entrarPanel(env, 'volcán lima cometa papel')).status, 200);
  assert.equal((await entrarPanel(env, 'volcan lima cometa papel')).status, 401);
  assert.equal((await entrarPanel(env, env.ADMIN_TOKEN)).status, 200, 'la llave de Cloudflare sirve para recuperar el acceso');
  assert.equal(await listar(env, env.ADMIN_TOKEN), 200, 'un panel anterior sigue funcionando');
});

test('panel: funciona aunque la base se haya creado antes de que existiera la tabla de ajustes', async () => {
  const env = entorno();
  env.DB._db.exec('DROP TABLE ajustes');
  const s = (await (await entrarPanel(env, env.ADMIN_TOKEN)).json()).sesion;
  assert.equal(await listar(env, s), 200);
  assert.equal((await cambiar(env, s, env.ADMIN_TOKEN, 'cuatro palabras sin relacion')).status, 200);
  assert.equal((await entrarPanel(env, 'cuatro palabras sin relacion')).status, 200);
});

test('panel: una sesión del portal de clientes no abre el panel, y cerrar sesiones las invalida', async () => {
  const env = entorno();
  assert.equal(await listar(env, await crearToken(env.SESSION_SECRET, 'sesion', { cid: 'cli_x' }, 600)), 401);
  assert.equal(await listar(env, await crearToken('z'.repeat(40), 'panel', { v: 'inicial' }, 600)), 401, 'firmada con otra llave');
  assert.equal(await listar(env, await crearToken(env.SESSION_SECRET, 'panel', { v: 'inicial' }, -1)), 401, 'caducada');
  const s = (await (await entrarPanel(env, env.ADMIN_TOKEN)).json()).sesion;
  const r = await (await manejar(req('/api/admin/cerrar-sesiones', { metodo: 'POST', token: s, body: {} }), env, null, {})).json();
  assert.equal(await listar(env, s), 401);
  assert.equal(await listar(env, r.sesion), 200);
});

test('panel: el estado revisa Stripe sin devolver ninguna llave y detecta lo que falta', async () => {
  const env = { ...entorno(), STRIPE_SECRET_KEY: 'sk_live_no-debe-salir', METODOS_PAGO: 'card,oxxo' };
  const on = { available: true, display_preference: { value: 'on' } }, off = { available: true, display_preference: { value: 'off' } };
  const stripe = {
    accounts: { retrieveCurrent: async () => ({ charges_enabled: true, payouts_enabled: true, requirements: { currently_due: [] }, settings: { payouts: { schedule: { interval: 'manual' } } } }) },
    webhookEndpoints: { list: async () => ({ data: [{ url: 'https://api.ejemplo.test/api/stripe/webhook', status: 'enabled', enabled_events: ['checkout.session.completed', 'checkout.session.expired'] }] }) },
    paymentMethodConfigurations: { list: async () => ({ data: [{ is_default: true, active: true, card: on, oxxo: off }] }) }
  };
  const texto = await (await manejar(req('/api/admin/estado', { token: env.ADMIN_TOKEN }), env, null, { stripe })).text();
  for (const secreto of [env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET, env.ADMIN_TOKEN, env.SESSION_SECRET]) assert.ok(!texto.includes(secreto), 'ninguna llave sale del servidor');
  const e = JSON.parse(texto);
  assert.equal(e.cobro.modo, 'real');
  assert.deepEqual(e.cobro.encendidos, ['card']);
  assert.deepEqual(e.cobro.aviso.faltan, ['checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed']);
  assert.equal((await manejar(req('/api/admin/estado', { token: 'malo' }), env, null, { stripe })).status, 401);
  const roto = { accounts: { retrieveCurrent: async () => { throw new Error('sin permiso'); } }, webhookEndpoints: { list: async () => { throw new Error('sin permiso'); } }, paymentMethodConfigurations: { list: async () => { throw new Error('sin permiso'); } } };
  const e2 = await (await manejar(req('/api/admin/estado', { token: env.ADMIN_TOKEN }), env, null, { stripe: roto })).json();
  assert.equal(e2.ok, true); assert.equal(e2.cobro.cuenta, null);
});

// ---------- Avisos, liquidación, Mis datos y documentos en PDF ----------

function capturarFetch(env) {
  const llamadas = [];
  env.__fetch = async (url, op) => { llamadas.push({ url: String(url), op, cuerpo: op?.body ? JSON.parse(op.body) : null }); return new Response(null, { status: url.includes('api.github.com') ? 204 : 200 }); };
  return llamadas;
}

test('liquidación: el último pago pasa el proyecto solo a Entregado y avisa al celular', async () => {
  const env = { ...entorno(), NTFY_TOPIC: 'tema-de-prueba-largo' };
  const llamadas = capturarFetch(env);
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  assert.ok(llamadas.some(l => l.cuerpo?.title === `Proyecto creado: ${d.proyecto.codigo}`), 'aviso al crear');
  for (const [i, pg] of d.pagos.entries()) {
    const r = await manejar(req(`/api/admin/pagos/${pg.id}/manual`, { metodo: 'POST', token: env.ADMIN_TOKEN, body: { metodo: 'transferencia' } }), env, null, { stripe });
    assert.equal(r.status, 200);
    const p = env.DB._db.prepare('SELECT estado, avance FROM proyectos').get();
    assert.equal(p.estado, i === 0 ? 'activo' : 'entregado');
    if (i === 1) assert.equal(p.avance, 100);
  }
  const avisos = llamadas.filter(l => l.url.startsWith('https://ntfy.sh'));
  assert.ok(avisos.some(a => a.cuerpo.title.startsWith('Pago recibido') && a.cuerpo.message.includes('Entregado')));
  assert.ok(avisos.some(a => a.cuerpo.title.startsWith('Falta subir archivos')), 'avisa si no hay entregables');
  assert.ok(avisos.every(a => !JSON.stringify(a.cuerpo).includes('cliente@ejemplo.test')), 'los avisos no llevan el correo del cliente');
  const prueba = await (await manejar(req('/api/admin/aviso-prueba', { metodo: 'POST', token: env.ADMIN_TOKEN }), env, null, { stripe })).json();
  assert.equal(prueba.celular.enviado, true);
});

test('mis datos: se guardan en el servidor y se validan', async () => {
  const env = entorno();
  const mal = await manejar(req('/api/admin/mis-datos', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { clabe: '123' } }), env, null, {});
  assert.equal(mal.status, 400);
  const r = await manejar(req('/api/admin/mis-datos', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { prestador_nombre: 'Víctor Quintero', prestador_rfc: 'quvi 040101 ab1', clabe: '012345678901234567', otra: 'x' } }), env, null, {});
  assert.equal(r.status, 200);
  const g = await (await manejar(req('/api/admin/mis-datos', { token: env.ADMIN_TOKEN }), env, null, {})).json();
  assert.deepEqual(g.datos, { prestador_nombre: 'Víctor Quintero', prestador_rfc: 'QUVI040101AB1', clabe: '012345678901234567' });
  const sin = await manejar(req('/api/admin/mis-datos'), env, null, {});
  assert.equal(sin.status, 401);
});

test('documentos: se piden a GitHub en cada paso, vuelven como PDF y solo los ve su cliente', async () => {
  const env = { ...entorno(), GH_TOKEN: 'ghp_prueba', GH_REPO: 'dueno/repo', DOCS_SECRET: 'd'.repeat(40) };
  const llamadas = capturarFetch(env);
  const stripe = stripeFalso();
  const d = await crearProyecto(env, stripe);
  assert.deepEqual(d.documentos.map(x => x.estado), ['pendiente', 'pendiente', 'pendiente']);
  const pedidos = llamadas.filter(l => l.url.includes('/actions/workflows/documentos.yml/dispatches'));
  assert.equal(pedidos.length, 3);
  assert.equal(pedidos[0].cuerpo.ref, 'main');
  assert.equal(pedidos[0].cuerpo.inputs.api, 'https://api.ejemplo.test', 'la dirección sale de la petición, no está fija');
  assert.ok(!JSON.stringify(pedidos).includes('Ana Pérez'), 'a GitHub no van datos del cliente');

  const id = pedidos[0].cuerpo.inputs.documento;
  const sec = { authorization: 'Bearer ' + env.DOCS_SECRET };
  assert.equal((await manejar(req(`/api/docs/${id}/datos`), env, null, {})).status, 401);
  const datos = await (await manejar(req(`/api/docs/${id}/datos`, { headers: sec }), env, null, {})).json();
  assert.equal(datos.tipo, 'cotizacion');
  assert.equal(datos.datos.cliente.nombre, 'Ana Pérez');
  assert.equal(datos.datos.metodos, 'tarjeta, Google Pay o Apple Pay');
  assert.equal(datos.datos.pagos.length, 2);

  const noPdf = await manejar(new Request(`https://api.ejemplo.test/api/docs/${id}/pdf`, { method: 'PUT', headers: sec, body: 'hola'.repeat(40) }), env, null, {});
  assert.equal(noPdf.status, 400);
  const pdf = new TextEncoder().encode('%PDF-1.7\n' + 'x'.repeat(500));
  const sube = await manejar(new Request(`https://api.ejemplo.test/api/docs/${id}/pdf`, { method: 'PUT', headers: sec, body: pdf }), env, null, {});
  assert.equal(sube.status, 200);

  const lista = await (await manejar(req('/api/admin/documentos?proyecto=' + d.proyecto.id, { token: env.ADMIN_TOKEN }), env, null, {})).json();
  assert.equal(lista.documentos.length, 3);
  assert.equal(lista.documentos.find(x => x.id === id).estado, 'listo');
  const bajada = await manejar(req(`/api/admin/documentos/${id}/pdf`, { token: env.ADMIN_TOKEN }), env, null, {});
  assert.equal(bajada.headers.get('content-type'), 'application/pdf');
  assert.equal((await bajada.arrayBuffer()).byteLength, pdf.length);

  // Portal: el cliente ve su PDF; otro cliente no.
  const e = await (await manejar(req('/api/admin/enlace-portal', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { email: 'cliente@ejemplo.test' } }), env, null, {})).json();
  const { sesion } = await (await manejar(req('/api/portal/sesion', { metodo: 'POST', body: { token: e.enlace.split('#t=')[1] } }), env, null, {})).json();
  const yo = await (await manejar(req('/api/portal/yo', { token: sesion }), env, null, {})).json();
  assert.deepEqual(yo.documentos.map(x => x.id), [id]);
  assert.equal((await manejar(req(`/api/portal/documentos/${id}`, { token: sesion }), env, null, {})).status, 200);
  await manejar(req('/api/admin/proyectos', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { cliente: { email: 'otro@ejemplo.test', nombre: 'Otro' }, servicio: 'mira', titulo: 'Otro', total: '100' } }), env, null, {});
  const e2 = await (await manejar(req('/api/admin/enlace-portal', { metodo: 'POST', token: env.ADMIN_TOKEN, body: { email: 'otro@ejemplo.test' } }), env, null, {})).json();
  const s2 = (await (await manejar(req('/api/portal/sesion', { metodo: 'POST', body: { token: e2.enlace.split('#t=')[1] } }), env, null, {})).json()).sesion;
  assert.equal((await manejar(req(`/api/portal/documentos/${id}`, { token: s2 }), env, null, {})).status, 404);

  // Pagar el anticipo pide bienvenida y nota de cobro; la liquidación, nota de cobro y entrega.
  const antes = llamadas.length;
  for (const pg of d.pagos) await manejar(req(`/api/admin/pagos/${pg.id}/manual`, { metodo: 'POST', token: env.ADMIN_TOKEN, body: {} }), env, null, {});
  const tipos = env.DB._db.prepare("SELECT tipo FROM documentos WHERE proyecto_id = ? ORDER BY rowid").all(d.proyecto.id).map(x => x.tipo);
  assert.deepEqual(tipos, ['cotizacion', 'contrato', 'anexo-b', 'bienvenida', 'nota-de-cobro', 'nota-de-cobro', 'entrega']);
  assert.ok(llamadas.length > antes);
  const nota = env.DB._db.prepare("SELECT datos FROM documentos WHERE tipo='nota-de-cobro' ORDER BY rowid DESC").get();
  assert.equal(JSON.parse(nota.datos).pago.folio, `${d.proyecto.codigo}-02`);
});

test('documentos: sin GitHub configurado no se rompe nada y queda marcado', async () => {
  const env = entorno();
  const d = await crearProyecto(env, stripeFalso());
  assert.deepEqual(d.documentos.map(x => x.estado), ['sin_compilador', 'sin_compilador', 'sin_compilador']);
  const est = await (await manejar(req('/api/admin/estado', { token: env.ADMIN_TOKEN }), env, null, {})).json();
  assert.deepEqual(est.documentos.falta, ['GH_REPO', 'GH_TOKEN', 'DOCS_SECRET']);
  assert.deepEqual(est.notificaciones, { celular: false, correo: false });
});
