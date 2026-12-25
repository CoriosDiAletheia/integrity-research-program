// Tokens firmados con HMAC-SHA256 (formato propio, compacto, sin dependencias).
// Se usan para: enlace de acceso (30 días; 15 min si se pide por correo) y sesión del portal (7 días).
// Cuerpo = base64url(JSON) · firma = base64url(HMAC(secreto, cuerpo)).

import { b64url, desdeB64url, igualesSeguro } from './util.js';

const enc = new TextEncoder();
const dec = new TextDecoder();

async function llave(secreto) {
  if (!secreto || String(secreto).length < 32) throw new Error('SESSION_SECRET falta o es demasiado corto (mínimo 32 caracteres).');
  return crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

async function firmar(secreto, cuerpo) {
  const sig = await crypto.subtle.sign('HMAC', await llave(secreto), enc.encode(cuerpo));
  return b64url(new Uint8Array(sig));
}

/** Crea un token. `tipo` separa usos (un token de acceso no sirve como sesión). */
export async function crearToken(secreto, tipo, datos, segundos) {
  const ahora = Math.floor(Date.now() / 1000);
  const carga = { ...datos, typ: tipo, iat: ahora, exp: ahora + segundos };
  const cuerpo = b64url(enc.encode(JSON.stringify(carga)));
  return `${cuerpo}.${await firmar(secreto, cuerpo)}`;
}

/** Devuelve la carga si la firma, el tipo y la vigencia son válidos; si no, null. */
export async function verificarToken(secreto, tipo, token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [cuerpo, firma, ...resto] = token.split('.');
  if (!cuerpo || !firma || resto.length) return null;
  const esperada = await firmar(secreto, cuerpo);
  if (!igualesSeguro(firma, esperada)) return null;
  let carga;
  try { carga = JSON.parse(dec.decode(desdeB64url(cuerpo))); } catch { return null; }
  if (carga.typ !== tipo) return null;
  if (typeof carga.exp !== 'number' || carga.exp < Math.floor(Date.now() / 1000)) return null;
  return carga;
}
