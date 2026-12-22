// Avisos internos para Víctor: le llega uno al instante por cada cosa que pasa
// (pagos, transferencias en espera, entradas al portal, cambios de estado, entregas).
//
// Dos vías, cada una se enciende sola si está configurada:
//   1. Notificación al celular con ntfy (https://ntfy.sh): gratis y sin dominio propio.
//      Se instala la app ntfy, se suscribe a un tema con nombre largo y aleatorio, y ese nombre
//      se sube como secreto: `npx wrangler secret put NTFY_TOPIC`. El nombre del tema funciona
//      como contraseña: quien lo conozca puede leer los avisos, así que no va en GitHub ni en el chat.
//      Opcional: NTFY_SERVER (otro servidor ntfy) y NTFY_TOKEN (si el tema está protegido).
//   2. Correo a ADMIN_EMAIL con Resend (necesita RESEND_API_KEY; ver correo.js).
//
// Los avisos no llevan correos ni teléfonos de clientes: solo código, nombre, montos y estado.

import { enviarCorreo, correoAvisoInterno } from './correo.js';

const PRIORIDAD = { alta: 4, normal: 3, baja: 2 };

export function avisosActivos(env) {
  return { celular: Boolean(env.NTFY_TOPIC), correo: Boolean(env.RESEND_API_KEY && env.ADMIN_EMAIL) };
}

async function alCelular(env, { titulo, lineas, prioridad, etiqueta, liga }) {
  if (!env.NTFY_TOPIC) return { enviado: false, motivo: 'sin_tema' };
  const servidor = String(env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
  const cuerpo = {
    topic: env.NTFY_TOPIC,
    title: String(titulo).slice(0, 120),
    message: lineas.join('\n').slice(0, 3500) || String(titulo),
    priority: PRIORIDAD[prioridad] || 3,
    tags: etiqueta ? [etiqueta] : undefined,
    click: liga || (env.SITE_URL ? `${env.SITE_URL}/admin.html` : undefined)
  };
  const headers = { 'content-type': 'application/json' };
  if (env.NTFY_TOKEN) headers.authorization = `Bearer ${env.NTFY_TOKEN}`;
  try {
    const r = await (env.__fetch || fetch)(servidor, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
    if (!r.ok) { console.error('ntfy', r.status); return { enviado: false, motivo: 'error_proveedor' }; }
    return { enviado: true };
  } catch (e) {
    console.error('ntfy', e.message);
    return { enviado: false, motivo: 'sin_conexion' };
  }
}

/**
 * Manda el aviso por todas las vías encendidas. Nunca lanza error: un aviso que falla
 * no debe romper un cobro.
 * @param {object} env
 * @param {string} titulo   p. ej. "Pago recibido $10.00"
 * @param {string[]} lineas detalles, una por línea
 * @param {{prioridad?: 'alta'|'normal'|'baja', etiqueta?: string, liga?: string}} [op]
 */
export async function avisar(env, titulo, lineas = [], op = {}) {
  const [celular, correo] = await Promise.all([
    alCelular(env, { titulo, lineas, ...op }),
    env.RESEND_API_KEY && env.ADMIN_EMAIL
      ? enviarCorreo(env, { para: env.ADMIN_EMAIL, ...correoAvisoInterno(env, { titulo, lineas }) }).catch(() => ({ enviado: false }))
      : Promise.resolve({ enviado: false, motivo: 'sin_llave' })
  ]);
  return { celular, correo };
}
