// Utilidades compartidas: respuestas, CORS, validación e identificadores.

const enc = new TextEncoder();

/** Identificador aleatorio difícil de adivinar (base64url, `bytes` bytes de entropía). */
export function idAleatorio(prefijo = '', bytes = 18) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return prefijo + b64url(b);
}

/** Código corto legible para proyectos: IRP-AAMM-XXXX (sin letras confusas). */
export function codigoProyecto(fecha = new Date()) {
  const alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(4));
  const sufijo = Array.from(b, x => alfabeto[x % alfabeto.length]).join('');
  const aa = String(fecha.getUTCFullYear()).slice(2);
  const mm = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  return `IRP-${aa}${mm}-${sufijo}`;
}

export function b64url(bytes) {
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function desdeB64url(texto) {
  const s = texto.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}

/** Comparación en tiempo constante para secretos. */
export function igualesSeguro(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const CABECERAS_SEGURIDAD = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()'
};

export function cors(env, request) {
  const origen = request.headers.get('origin');
  const permitidos = String(env.SITE_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const h = { vary: 'Origin' };
  if (origen && permitidos.includes(origen)) {
    h['access-control-allow-origin'] = origen;
    h['access-control-allow-methods'] = 'GET, POST, OPTIONS';
    h['access-control-allow-headers'] = 'content-type, authorization';
    h['access-control-max-age'] = '600';
  }
  return h;
}

export function json(datos, estado = 200, extra = {}) {
  return new Response(JSON.stringify(datos), { status: estado, headers: { ...CABECERAS_SEGURIDAD, ...extra } });
}

export function error(estado, mensaje, extra = {}) {
  return json({ ok: false, error: mensaje }, estado, extra);
}

export class ErrorHttp extends Error {
  /** `datos` viaja junto al mensaje para que el panel sepa qué preguntar (p. ej. { codigo: 'cliente_distinto' }). */
  constructor(estado, mensaje, datos = null) { super(mensaje); this.estado = estado; this.datos = datos; }
}

/** Lee JSON con límite de tamaño (evita cuerpos gigantes). */
export async function leerJson(request, maxBytes = 16_384) {
  const tipo = request.headers.get('content-type') || '';
  if (!tipo.includes('application/json')) throw new ErrorHttp(415, 'Se esperaba JSON.');
  const texto = await request.text();
  if (texto.length > maxBytes) throw new ErrorHttp(413, 'La petición es demasiado grande.');
  try { return JSON.parse(texto || '{}'); } catch { throw new ErrorHttp(400, 'JSON inválido.'); }
}

export function emailValido(v) {
  return typeof v === 'string' && v.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(v.trim());
}

export function texto(v, max = 200) {
  if (v == null) return '';
  return String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

/** Convierte "7,500.50" o 7500.5 a centavos enteros. */
export function aCentavos(v) {
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[,\s$]/g, ''));
  if (!Number.isFinite(n) || n <= 0 || n > 5_000_000) throw new ErrorHttp(400, 'Monto inválido.');
  return Math.round(n * 100);
}

export function pesos(centavos, moneda = 'mxn') {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda.toUpperCase() }).format(centavos / 100);
}

export const SERVICIOS = {
  mira: 'Microensayos MIRA',
  ibe: 'Investigación bajo encargo',
  prototipado: 'Diseño y prototipado',
  datos: 'Análisis de datos avanzado',
  web: 'Desarrollo web',
  campo: 'Exploración técnica de campo',
  consultoria: 'Consultoría científica'
};

export function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
