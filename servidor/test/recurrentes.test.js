// Pruebas de clientes que repiten: varios proyectos en una cuenta, enlaces al portal, correos cambiados
// y el panel con muchos proyectos. Sin internet: SQLite en memoria y un Stripe falso.
// Ejecutar: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { manejar, mismoNombre } from '../src/index.js';
import { crearToken } from '../src/tokens.js';

let consultas = 0;
function d1(sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8')) {
  const db = new DatabaseSync(':memory:');
  db.exec(sql);
  const stmt = (q) => {
    let args = [];
    const o = {
      bind: (...a) => { args = a; return o; },
      first: async () => { consultas++; return db.prepare(q).get(...args) ?? null; },
      all: async () => { consultas++; return { results: db.prepare(q).all(...args) }; },
      run: async () => { consultas++; return { meta: { changes: db.prepare(q).run(...args).changes } }; }
    };
    return o;
  };
  return { prepare: stmt, batch: async (l) => { db.exec('BEGIN'); try { for (const s of l) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } }, _db: db };
}
const entorno = (sql) => ({
  DB: d1(sql), SITE_URL: 'https://ejemplo.test/irp', SITE_ORIGIN: 'https://ejemplo.test', ADMIN_EMAIL: 'admin@ejemplo.test',
  ADMIN_TOKEN: 'admin-token-de-prueba-muy-largo-1234567890', SESSION_SECRET: 'secreto-de-sesion-de-prueba-con-mas-de-32-caracteres', OXXO_DIAS: '3'
});
function stripeFalso() {
  const cerradas = [];
  return { cerradas, checkout: { sessions: { retrieve: async (id) => ({ id, status: 'open' }), expire: async (id) => { cerradas.push(id); return { id, status: 'expired' }; } } } };
}
const llamar = async (env, ruta, { token, body, stripe = stripeFalso() } = {}) => {
  const r = await manejar(new Request('https://api.ejemplo.test' + ruta, {
    method: body === undefined ? 'GET' : 'POST', body: body === undefined ? undefined : JSON.stringify(body),
    headers: { origin: 'https://ejemplo.test', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: 'Bearer ' + token } : {}) }
  }), env, null, { stripe });
  return { estado: r.status, ...(await r.json()) };
};
const admin = (env, ruta, body, stripe) => llamar(env, '/api/admin/' + ruta, { token: env.ADMIN_TOKEN, body, stripe });
const nuevo = (env, titulo, cliente = {}, extra = {}) => admin(env, 'proyectos', { cliente: { email: 'ana@ejemplo.test', nombre: 'Ana Pérez', ...cliente }, servicio: 'mira', titulo, total: '10000', ...extra });
const tokenDe = (e) => e.enlace.split('#t=')[1];
const abrir = (env, token) => llamar(env, '/api/portal/sesion', { body: { token } });
const yo = (env, sesion) => llamar(env, '/api/portal/yo', { token: sesion });

test('cliente que repite: una sola cuenta, el proyecto más reciente primero y los cancelados al final', async () => {
  const env = entorno();
  const a = await nuevo(env, 'Primer estudio'), b = await nuevo(env, 'Segundo estudio', { email: 'ANA@ejemplo.test', nombre: 'ana perez' }), c = await nuevo(env, 'Tercero');
  assert.equal(a.cliente.recurrente, false); assert.equal(b.cliente.recurrente, true); assert.equal(a.cliente.id, b.cliente.id);
  await admin(env, 'proyectos/' + c.proyecto.id, { estado: 'cancelado' });
  const e = await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test' });
  assert.equal(e.total, 3); assert.equal(e.primero.titulo, 'Segundo estudio');
  const s = await abrir(env, tokenDe(e)); assert.equal(s.proyecto, null);
  const d = await yo(env, s.sesion);
  assert.deepEqual(d.proyectos.map(p => p.titulo), ['Segundo estudio', 'Primer estudio', 'Tercero']);
  assert.ok(d.proyectos.every(p => p.pagos.length === 2), 'cada proyecto conserva sus propios pagos');
});

test('enlace para un proyecto: el portal sabe cuál mostrar primero, y no se puede pedir el de otro cliente', async () => {
  const env = entorno();
  const a = await nuevo(env, 'Primero'); await nuevo(env, 'Segundo');
  const x = await nuevo(env, 'De Luis', { email: 'luis@ejemplo.test', nombre: 'Luis' });
  const e = await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test', proyecto_id: a.proyecto.id });
  assert.equal((await abrir(env, tokenDe(e))).proyecto, a.proyecto.codigo);
  assert.equal((await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test', proyecto_id: x.proyecto.id })).estado, 409);
});

test('un correo que ya es de otra persona no recibe el proyecto sin confirmar', async () => {
  const env = entorno();
  await nuevo(env, 'Primero');
  const r = await nuevo(env, 'De otra persona', { nombre: 'Luis Gómez' });
  assert.equal(r.estado, 409); assert.equal(r.codigo, 'cliente_distinto'); assert.equal(r.cliente.nombre, 'Ana Pérez');
  assert.equal(env.DB._db.prepare('SELECT COUNT(*) AS n FROM proyectos').get().n, 1);
  assert.equal((await nuevo(env, 'De otra persona', { nombre: 'Luis Gómez' }, { confirmar_cliente: true })).estado, 201);
  assert.ok(mismoNombre('ANA PEREZ', 'Ana Pérez López')); assert.ok(!mismoNombre('Ana Ruiz', 'Ana Pérez')); assert.ok(!mismoNombre('', 'Ana'));
});

test('doble clic al crear: no duplica; repetir el estudio a propósito sí se puede', async () => {
  const env = entorno();
  const a = await nuevo(env, 'Igual'), b = await nuevo(env, 'Igual');
  assert.equal(b.estado, 409); assert.equal(b.codigo, 'posible_duplicado'); assert.equal(b.proyecto, a.proyecto.codigo);
  assert.equal((await nuevo(env, 'Igual', {}, { confirmar_duplicado: true })).estado, 201);
  env.DB._db.prepare("UPDATE proyectos SET creado = datetime('now', '-2 days')").run();
  assert.equal((await nuevo(env, 'Igual')).estado, 201, 'días después es un encargo nuevo');
});

test('datos del cliente: se completan los que faltaban y no se pisan los que ya había', async () => {
  const env = entorno();
  await nuevo(env, 'Uno'); await nuevo(env, 'Dos', { telefono: '3121111111' }); await nuevo(env, 'Tres', { telefono: '3129999999', organizacion: 'Agrícola' });
  const c = env.DB._db.prepare('SELECT * FROM clientes').get();
  assert.equal(c.telefono, '3121111111'); assert.equal(c.organizacion, 'Agrícola');
});

test('corregir el correo no rompe el enlace, y el correo viejo en manos de otro no abre su cuenta', async () => {
  const env = entorno();
  const a = await nuevo(env, 'De Ana');
  const e = await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test' });
  await admin(env, 'clientes/' + a.cliente.id, { email: 'ana.nueva@ejemplo.test' });
  await nuevo(env, 'De otra Ana', { nombre: 'Ana Ruiz' }); // usa el correo que quedó libre
  const d = await yo(env, (await abrir(env, tokenDe(e))).sesion);
  assert.equal(d.cliente.email, 'ana.nueva@ejemplo.test'); assert.deepEqual(d.proyectos.map(p => p.titulo), ['De Ana']);
});

test('enlaces de antes (solo con correo): sirven para su cuenta, no para una creada después', async () => {
  const env = entorno();
  await nuevo(env, 'Uno');
  const viejo = await crearToken(env.SESSION_SECRET, 'acceso', { email: 'ana@ejemplo.test', jti: 'x' }, 3600);
  assert.equal((await abrir(env, viejo)).estado, 200);
  env.DB._db.prepare("UPDATE clientes SET creado = datetime('now', '+1 hour')").run();
  assert.equal((await abrir(env, viejo)).estado, 401);
});

test('anular accesos: dejan de servir los enlaces y sesiones de ese cliente, no los de otros', async () => {
  const env = entorno();
  const a = await nuevo(env, 'Uno'); await nuevo(env, 'De Luis', { email: 'luis@ejemplo.test', nombre: 'Luis' });
  const ea = await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test' }), el = await admin(env, 'enlace-portal', { email: 'luis@ejemplo.test' });
  const s = await abrir(env, tokenDe(ea));
  assert.equal((await admin(env, `clientes/${a.cliente.id}/cerrar-accesos`, {})).estado, 200);
  assert.equal((await abrir(env, tokenDe(ea))).estado, 401); assert.equal((await yo(env, s.sesion)).estado, 401);
  assert.equal((await abrir(env, tokenDe(el))).estado, 200);
  assert.equal((await abrir(env, tokenDe(await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test' })))).estado, 200, 'uno nuevo sí sirve');
});

test('mover un proyecto a otra cuenta: cambia de portal, cierra la liga abierta y queda en el historial', async () => {
  const env = entorno(), stripe = stripeFalso();
  const a = await nuevo(env, 'Mal puesto'); await nuevo(env, 'De Luis', { email: 'luis@ejemplo.test', nombre: 'Luis' });
  env.DB._db.prepare("UPDATE pagos SET checkout_session_id = 'cs_test_abierta' WHERE id = ?").run(a.pagos[0].id);
  assert.equal((await admin(env, `proyectos/${a.proyecto.id}/cliente`, { email: 'nadie@ejemplo.test' }, stripe)).estado, 404);
  assert.equal((await admin(env, `proyectos/${a.proyecto.id}/cliente`, { email: 'luis@ejemplo.test' }, stripe)).estado, 200);
  assert.deepEqual(stripe.cerradas, ['cs_test_abierta']);
  const titulos = async (email) => (await yo(env, (await abrir(env, tokenDe(await admin(env, 'enlace-portal', { email })))).sesion)).proyectos.map(p => p.titulo).sort();
  assert.deepEqual(await titulos('ana@ejemplo.test'), []); assert.deepEqual(await titulos('luis@ejemplo.test'), ['De Luis', 'Mal puesto']);
  assert.equal((await admin(env, 'historial?accion=mover_proyecto')).historial.length, 1);
});

test('panel y portal con 120 proyectos: pocas consultas, sin importar cuántos haya', async () => {
  const env = entorno();
  for (let i = 0; i < 120; i++) assert.equal((await nuevo(env, 'Estudio ' + i)).estado, 201);
  consultas = 0; const l = await admin(env, 'proyectos');
  assert.equal(l.proyectos.length, 120); assert.equal(l.total, 120); assert.ok(l.proyectos.every(p => p.pagos.length === 2)); assert.ok(consultas < 20, 'panel: ' + consultas);
  const s = await abrir(env, tokenDe(await admin(env, 'enlace-portal', { email: 'ana@ejemplo.test' })));
  consultas = 0; const d = await yo(env, s.sesion);
  assert.equal(d.proyectos.length, 120); assert.equal(d.proyectos[0].titulo, 'Estudio 119'); assert.ok(consultas < 10, 'portal: ' + consultas);
});

test('plan de pagos incompleto: aviso claro y no deja un cliente a medias', async () => {
  const env = entorno();
  for (const pagos of [[{ concepto: 'Todo' }], [{ concepto: 'A', porcentaje: 100 }, { concepto: 'B', porcentaje: 0 }], [{ concepto: 'A', porcentaje: 150 }, { concepto: 'B', porcentaje: -50 }]]) {
    assert.equal((await nuevo(env, 'X', {}, { pagos })).estado, 400);
  }
  assert.equal(env.DB._db.prepare('SELECT COUNT(*) AS n FROM clientes').get().n, 0);
});

test('una liga no se reactiva en un proyecto cancelado', async () => {
  const env = entorno();
  const a = await nuevo(env, 'Uno');
  await admin(env, 'proyectos/' + a.proyecto.id, { estado: 'cancelado' });
  assert.equal((await admin(env, `pagos/${a.pagos[0].id}/reactivar`, {})).estado, 409);
  await admin(env, 'proyectos/' + a.proyecto.id, { estado: 'activo' });
  assert.equal((await admin(env, `pagos/${a.pagos[0].id}/reactivar`, {})).estado, 200);
});

test('base creada antes de estos cambios: se actualiza sola y conserva los datos', async () => {
  const sql = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8').replace(/\n\s*version_acceso[^\n]*/, '');
  assert.ok(!sql.includes('version_acceso')); const env = entorno(sql);
  env.DB._db.prepare("INSERT INTO clientes (id, email, nombre) VALUES ('cli_viejo', 'ana@ejemplo.test', 'Ana Pérez')").run();
  const viejo = await crearToken(env.SESSION_SECRET, 'sesion', { cid: 'cli_viejo' }, 3600);
  assert.equal((await yo(env, viejo)).estado, 200, 'el portal abre aunque nadie haya entrado al panel');
  assert.equal((await nuevo(env, 'Uno')).cliente.id, 'cli_viejo'); assert.equal((await yo(env, viejo)).proyectos.length, 1);
});
