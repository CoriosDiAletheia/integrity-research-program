// Contraseña y sesiones del panel interno.
//
// - ADMIN_TOKEN (secreto de Cloudflare) es la llave inicial y de recuperación: siempre abre el panel.
// - La contraseña que se elige en el panel se guarda en la base solo como huella: PBKDF2-SHA256 con sal
//   aleatoria sobre un HMAC hecho con SESSION_SECRET. Quien robe solo la base no puede ni intentar adivinarla.
//   (20,000 vueltas: el plan gratuito de Workers da 10 ms de CPU por petición.)
// - Al entrar se recibe una sesión firmada de 12 horas. Cambiar la contraseña o "cerrar sesiones"
//   cambia la versión y deja sin efecto todas las anteriores.

import { ErrorHttp, b64url, desdeB64url, idAleatorio, igualesSeguro } from './util.js';
import { crearToken, verificarToken } from './tokens.js';

const enc = new TextEncoder();
const VUELTAS = 20_000, HORAS = 12, MINIMO = 12, MAXIMO = 128;
const COMUNES = /^(.)\1+$|^(?:0?123456789|contrase(?:ñ|n)a|password|qwerty|integrity|administrador)[\d!.@#$%*_-]*$/i;

async function leer(env, clave) {
  try { return (await env.DB.prepare('SELECT valor, actualizado FROM ajustes WHERE clave = ?').bind(clave).first()) || null; }
  catch (e) { if (/no such table/i.test(e.message)) return null; throw e; }
}

async function guardar(env, clave, valor) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL, actualizado TEXT NOT NULL DEFAULT (datetime('now')))").run();
  await env.DB.prepare("INSERT INTO ajustes (clave, valor, actualizado) VALUES (?, ?, datetime('now')) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado = excluded.actualizado").bind(clave, valor).run();
}

async function huella(env, contrasena, sal, vueltas) {
  if (!env.SESSION_SECRET || String(env.SESSION_SECRET).length < 32) throw new Error('SESSION_SECRET falta o es demasiado corto (mínimo 32 caracteres).');
  const k = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const previa = await crypto.subtle.sign('HMAC', k, enc.encode('panel:' + contrasena.normalize('NFKC')));
  const m = await crypto.subtle.importKey('raw', previa, 'PBKDF2', false, ['deriveBits']);
  return b64url(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: vueltas }, m, 256)));
}

const inicialValida = (env, clave) => Boolean(env.ADMIN_TOKEN) && env.ADMIN_TOKEN.length >= 24 && igualesSeguro(clave, env.ADMIN_TOKEN);

async function propiaValida(env, clave) {
  const fila = await leer(env, 'panel_contrasena');
  if (!fila) return false;
  const [version, vueltas, sal, esperada] = fila.valor.split('$');
  if (version !== 'v1') return false;
  return igualesSeguro(await huella(env, clave, desdeB64url(sal), Number(vueltas)), esperada);
}

const version = async (env) => (await leer(env, 'panel_version'))?.valor || 'inicial';
const nuevaSesion = async (env) => crearToken(env.SESSION_SECRET, 'panel', { v: await version(env) }, HORAS * 3600);

/** ¿La cabecera trae una sesión vigente del panel o la llave ADMIN_TOKEN? */
export async function sesionAdmin(env, token) {
  if (!token) return false;
  if (inicialValida(env, token)) return true;
  let carga = null;
  try { carga = await verificarToken(env.SESSION_SECRET, 'panel', token); } catch (e) { console.error(e.message); }
  return Boolean(carga) && carga.v === await version(env);
}

export async function entrar(env, body, { soloLlave = false } = {}) {
  const clave = typeof body.contrasena === 'string' ? body.contrasena : '';
  if (!clave || clave.length > 256) throw new ErrorHttp(401, 'Contraseña incorrecta.');
  const inicial = inicialValida(env, clave);
  // Bloqueo global por ataque: solo la llave inicial (larga y al azar) abre; la contraseña ni se revisa.
  if (soloLlave && !inicial) throw new ErrorHttp(429, 'Por muchos intentos fallidos, el acceso con contraseña está en pausa unos minutos. Puedes entrar con la llave inicial (ADMIN_TOKEN) o esperar.');
  if (!inicial && !await propiaValida(env, clave)) throw new ErrorHttp(401, 'Contraseña incorrecta.');
  return { ok: true, sesion: await nuevaSesion(env), horas: HORAS, con_llave_inicial: inicial, tiene_contrasena: Boolean(await leer(env, 'panel_contrasena')) };
}

export async function cambiarContrasena(env, body) {
  const actual = typeof body.actual === 'string' ? body.actual : '', nueva = typeof body.nueva === 'string' ? body.nueva : '';
  if (!actual || actual.length > 256 || (!inicialValida(env, actual) && !await propiaValida(env, actual))) throw new ErrorHttp(403, 'La contraseña actual no es correcta.');
  if (nueva.length < MINIMO) throw new ErrorHttp(400, `La contraseña nueva necesita al menos ${MINIMO} caracteres.`);
  if (nueva.length > MAXIMO) throw new ErrorHttp(400, `La contraseña nueva puede tener hasta ${MAXIMO} caracteres.`);
  if (COMUNES.test(nueva) || new Set(nueva).size < 5) throw new ErrorHttp(400, 'Esa contraseña es muy fácil de adivinar. Prueba con cuatro palabras que no tengan relación.');
  if (igualesSeguro(nueva, actual)) throw new ErrorHttp(400, 'La contraseña nueva debe ser distinta de la actual.');
  const sal = crypto.getRandomValues(new Uint8Array(16));
  await guardar(env, 'panel_contrasena', ['v1', VUELTAS, b64url(sal), await huella(env, nueva, sal, VUELTAS)].join('$'));
  await guardar(env, 'panel_version', idAleatorio('', 9));
  return { ok: true, sesion: await nuevaSesion(env) };
}

export async function cerrarSesiones(env) {
  await guardar(env, 'panel_version', idAleatorio('', 9));
  return { ok: true, sesion: await nuevaSesion(env) };
}

export async function estadoContrasena(env) {
  const fila = await leer(env, 'panel_contrasena');
  return { propia: Boolean(fila), desde: fila?.actualizado || null };
}
