// API de Integrity Research Program (Cloudflare Worker).
//
// Rutas públicas (las llama el sitio):
//   GET  /api/salud
//   GET  /api/pagos/:id                 datos de una liga de pago (sin datos personales)
//   POST /api/checkout                  crea la sesión de Stripe Checkout de un pago
//   GET  /api/checkout/estado?session_id=...
//   POST /api/stripe/webhook            avisos de Stripe (firma verificada)
//   POST /api/portal/acceso             manda enlace de acceso al correo (anti-spam Turnstile)
//   POST /api/portal/sesion             cambia el enlace por una sesión de 7 días
//   GET  /api/portal/yo                 proyectos, pagos y entregables del cliente
//   POST /api/portal/facturacion        abre el portal de facturación de Stripe
//   POST /api/portal/datos-fiscales     guarda datos para CFDI
//   POST /api/e                         medición anónima (conteos)
//   POST /api/admin/entrar              cambia la contraseña del panel por una sesión de 12 horas
// Rutas de administración (cabecera Authorization: Bearer <sesión del panel o ADMIN_TOKEN>):
//   GET  /api/admin/proyectos           POST /api/admin/proyectos
//   POST /api/admin/proyectos/:id       POST /api/admin/pagos/:id/manual
//   POST /api/admin/enlace-portal       GET  /api/admin/metricas
//   GET  /api/admin/estado              POST /api/admin/contrasena
//   POST /api/admin/cerrar-sesiones

import Stripe from 'stripe';
import {
  json, error, cors, leerJson, ErrorHttp, idAleatorio, codigoProyecto, emailValido,
  texto, aCentavos, SERVICIOS, pesos
} from './util.js';
import { crearToken, verificarToken } from './tokens.js';
import { entrar, sesionAdmin, cambiarContrasena, cerrarSesiones, estadoContrasena } from './panel.js';
import {
  enviarCorreo, correoAcceso, correoBienvenida, correoPagoRecibido, correoFichaOxxo, correoAvisoInterno
} from './correo.js';

const VERSION_API_STRIPE = undefined; // usa la versión fijada en la librería stripe@23

export function stripeDesdeEnv(env) {
  if (!env.STRIPE_SECRET_KEY) throw new ErrorHttp(503, 'Los pagos aún no están configurados.');
  return new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: VERSION_API_STRIPE,
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    appInfo: { name: 'integrity-servidor', version: '1.0.0' }
  });
}

// ---------- Acceso a datos ----------

const bd = {
  pago: (env, id) => env.DB.prepare('SELECT * FROM pagos WHERE id = ?').bind(id).first(),
  pagoPorSesion: (env, sid) => env.DB.prepare('SELECT * FROM pagos WHERE checkout_session_id = ?').bind(sid).first(),
  proyecto: (env, id) => env.DB.prepare('SELECT * FROM proyectos WHERE id = ?').bind(id).first(),
  cliente: (env, id) => env.DB.prepare('SELECT * FROM clientes WHERE id = ?').bind(id).first(),
  clientePorEmail: (env, email) => env.DB.prepare('SELECT * FROM clientes WHERE email = ?').bind(email.trim().toLowerCase()).first()
};

async function limitar(env, clave) {
  if (!env.LIMITE) return;
  const { success } = await env.LIMITE.limit({ key: clave });
  if (!success) throw new ErrorHttp(429, 'Demasiados intentos. Espera un minuto.');
}

function ipDe(request) {
  return request.headers.get('cf-connecting-ip') || 'local';
}

async function verificarTurnstile(env, tokenTurnstile, ip) {
  if (!env.TURNSTILE_SECRET) { console.warn('TURNSTILE_SECRET no configurado: se omite la verificación anti-spam.'); return; }
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', String(tokenTurnstile || ''));
  if (ip && ip !== 'local') form.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const d = await r.json().catch(() => ({}));
  if (!d.success) throw new ErrorHttp(400, 'No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo.');
}

const METODOS_VALIDOS = new Set(['card', 'oxxo', 'link']);
export function metodosPago(env) {
  const lista = String(env.METODOS_PAGO || 'card,oxxo').split(',').map(x => x.trim()).filter(x => METODOS_VALIDOS.has(x));
  return lista.length ? lista : ['card'];
}

function ligaPago(env, pagoId) {
  return `${env.SITE_URL}/pagar.html?p=${encodeURIComponent(pagoId)}`;
}

async function enlacePortal(env, email, segundos = 15 * 60) {
  const t = await crearToken(env.SESSION_SECRET, 'acceso', { email: email.toLowerCase(), jti: idAleatorio('', 12) }, segundos);
  // El token va después de "#": el navegador no lo manda a ningún servidor ni queda en registros.
  return `${env.SITE_URL}/portal.html#t=${t}`;
}

// ---------- Pagos públicos ----------

async function infoPago(env, id) {
  if (!/^pay_[A-Za-z0-9_-]{16,40}$/.test(id)) throw new ErrorHttp(404, 'Liga de pago no encontrada.');
  const pago = await bd.pago(env, id);
  if (!pago) throw new ErrorHttp(404, 'Liga de pago no encontrada.');
  const proyecto = await bd.proyecto(env, pago.proyecto_id);
  const cliente = await bd.cliente(env, proyecto.cliente_id);
  return json({
    ok: true,
    pago: {
      id: pago.id, concepto: pago.concepto, monto_centavos: pago.monto_centavos, moneda: proyecto.moneda,
      monto: pesos(pago.monto_centavos, proyecto.moneda), estado: pago.estado,
      ficha_oxxo_url: pago.estado === 'esperando_oxxo' ? pago.ficha_oxxo_url : null
    },
    proyecto: { codigo: proyecto.codigo, titulo: proyecto.titulo, servicio: SERVICIOS[proyecto.servicio] || proyecto.servicio },
    // Solo el nombre de pila, para que el cliente confirme que es su liga sin exponer datos.
    cliente: { nombre: String(cliente.nombre).split(' ')[0] }
  });
}

async function clienteStripe(env, stripe, cliente) {
  if (cliente.stripe_customer_id) return cliente.stripe_customer_id;
  const c = await stripe.customers.create({
    email: cliente.email,
    name: cliente.organizacion ? `${cliente.nombre} (${cliente.organizacion})` : cliente.nombre,
    phone: cliente.telefono || undefined,
    preferred_locales: ['es-419'],
    metadata: { cliente_id: cliente.id }
  }, { idempotencyKey: `cliente-${cliente.id}` });
  await env.DB.prepare('UPDATE clientes SET stripe_customer_id = ? WHERE id = ?').bind(c.id, cliente.id).run();
  return c.id;
}

export async function crearCheckout(env, stripe, request) {
  await limitar(env, `checkout:${ipDe(request)}`);
  const body = await leerJson(request);
  const pagoId = texto(body.pago_id, 60);
  if (!/^pay_[A-Za-z0-9_-]{16,40}$/.test(pagoId)) throw new ErrorHttp(404, 'Liga de pago no encontrada.');
  const pago = await bd.pago(env, pagoId);
  if (!pago) throw new ErrorHttp(404, 'Liga de pago no encontrada.');
  if (pago.estado === 'pagado') throw new ErrorHttp(409, 'Este pago ya está registrado. ¡Gracias!');
  if (pago.estado === 'cancelado') throw new ErrorHttp(410, 'Esta liga de pago ya no está activa. Escríbenos para darte una nueva.');
  if (pago.estado === 'esperando_oxxo' && pago.ficha_oxxo_url) {
    return json({ ok: true, url: pago.ficha_oxxo_url, oxxo: true });
  }
  const proyecto = await bd.proyecto(env, pago.proyecto_id);
  const cliente = await bd.cliente(env, proyecto.cliente_id);

  // Si ya hay una sesión abierta por el mismo monto, se reutiliza (evita cobros dobles por doble clic).
  if (pago.checkout_session_id) {
    try {
      const prev = await stripe.checkout.sessions.retrieve(pago.checkout_session_id);
      if (prev.status === 'open' && prev.amount_total === pago.monto_centavos) return json({ ok: true, url: prev.url });
    } catch (e) { console.warn('No se pudo leer la sesión previa', e.message); }
  }

  const customer = await clienteStripe(env, stripe, cliente);
  const metadata = { pago_id: pago.id, proyecto_id: proyecto.id, codigo: proyecto.codigo };
  const dias = Math.min(7, Math.max(1, Number(env.OXXO_DIAS) || 3));
  const params = {
    mode: 'payment',
    customer,
    client_reference_id: pago.id,
    locale: 'es-419',
    line_items: [{
      quantity: 1,
      price_data: {
        currency: proyecto.moneda,
        unit_amount: pago.monto_centavos, // el monto SIEMPRE sale de la base de datos, nunca del navegador
        product_data: {
          name: `${pago.concepto} · ${proyecto.titulo}`.slice(0, 250),
          description: `Proyecto ${proyecto.codigo} · ${SERVICIOS[proyecto.servicio] || proyecto.servicio}`
        }
      }
    }],
    metadata,
    // receipt_email: Stripe manda su recibo al cliente aunque nuestro correo aún no esté configurado.
    payment_intent_data: { metadata, description: `${proyecto.codigo} · ${pago.concepto}`, receipt_email: cliente.email },
    // Filtro sobre los métodos activos en Stripe (Configuración > Métodos de pago): OXXO debe estar encendido ahí.
    allowed_payment_method_types: metodosPago(env),
    success_url: `${env.SITE_URL}/pago-recibido.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${ligaPago(env, pago.id)}&cancelado=1`
  };
  if (params.allowed_payment_method_types.includes('oxxo')) params.payment_method_options = { oxxo: { expires_after_days: dias } };
  // Comprobante tipo factura de Stripe (no es CFDI). Apagado por defecto: Stripe puede cobrar
  // una comisión extra por cada una. El cliente igual recibe el recibo normal de Stripe.
  if (env.FACTURAS_STRIPE === '1') {
    params.invoice_creation = {
      enabled: true,
      invoice_data: {
        description: `Integrity Research Program · ${proyecto.codigo}`,
        metadata,
        footer: 'Comprobante de pago. No es una factura fiscal (CFDI). Para CFDI captura tus datos fiscales en el portal de clientes.'
      }
    };
  }
  if (env.EXIGIR_TERMINOS === '1') params.consent_collection = { terms_of_service: 'required' };

  const sesion = await stripe.checkout.sessions.create(params, {
    idempotencyKey: `checkout-${pago.id}-${Math.floor(Date.now() / 300000)}`
  });
  await env.DB.prepare('UPDATE pagos SET checkout_session_id = ? WHERE id = ?').bind(sesion.id, pago.id).run();
  return json({ ok: true, url: sesion.url });
}

async function estadoCheckout(env, url) {
  const sid = texto(url.searchParams.get('session_id'), 120);
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) throw new ErrorHttp(400, 'Sesión inválida.');
  const pago = await bd.pagoPorSesion(env, sid);
  if (!pago) return json({ ok: true, estado: 'procesando' });
  const proyecto = await bd.proyecto(env, pago.proyecto_id);
  return json({
    ok: true, estado: pago.estado, concepto: pago.concepto, monto: pesos(pago.monto_centavos, proyecto.moneda),
    codigo: proyecto.codigo, ficha_oxxo_url: pago.estado === 'esperando_oxxo' ? pago.ficha_oxxo_url : null,
    factura_stripe_url: pago.factura_stripe_url
  });
}

// ---------- Webhook de Stripe ----------

export async function webhook(env, stripe, request, ctx) {
  const firma = request.headers.get('stripe-signature');
  if (!firma || !env.STRIPE_WEBHOOK_SECRET) return error(400, 'Falta la firma.');
  const cuerpo = await request.text(); // cuerpo crudo: obligatorio para verificar la firma
  let evento;
  try {
    evento = await stripe.webhooks.constructEventAsync(cuerpo, firma, env.STRIPE_WEBHOOK_SECRET, undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) {
    console.warn('Firma de webhook inválida', e.message);
    return error(400, 'Firma inválida.');
  }
  const ya = await env.DB.prepare('SELECT id FROM eventos_stripe WHERE id = ?').bind(evento.id).first();
  if (ya) return json({ ok: true, repetido: true });

  const tareas = []; // correos: se mandan después de responder a Stripe
  const s = evento.data.object;
  switch (evento.type) {
    case 'checkout.session.completed': {
      const pago = await pagoDeSesion(env, s);
      if (!pago) break;
      if (s.amount_total !== pago.monto_centavos) {
        console.error('Monto distinto al esperado', s.id, s.amount_total, pago.monto_centavos);
        tareas.push(avisoInterno(env, 'Revisar pago: monto distinto', [`Pago ${pago.id}`, `Esperado ${pago.monto_centavos}`, `Stripe ${s.amount_total}`]));
        break;
      }
      if (s.payment_status === 'paid' || s.payment_status === 'no_payment_required') {
        tareas.push(...await marcarPagado(env, stripe, pago, s));
      } else {
        // Pago diferido (OXXO): se generó la ficha, falta que el cliente pague en tienda.
        let fichaUrl = null;
        let metodo = 'oxxo';
        if (s.payment_intent) {
          const pi = await stripe.paymentIntents.retrieve(String(s.payment_intent));
          fichaUrl = pi.next_action?.oxxo_display_details?.hosted_voucher_url || null;
          metodo = pi.payment_method_types?.[0] || metodo;
        }
        // "estado != 'pagado'": si el aviso de pago llegó antes que este, no se regresa a "esperando".
        const r = await env.DB.prepare("UPDATE pagos SET estado = ?, metodo = ?, ficha_oxxo_url = ?, payment_intent_id = ? WHERE id = ? AND estado != 'pagado'")
          .bind('esperando_oxxo', metodo, fichaUrl, s.payment_intent ? String(s.payment_intent) : null, pago.id).run();
        if (!r.meta?.changes) break;
        const proyecto = await bd.proyecto(env, pago.proyecto_id);
        const cliente = await bd.cliente(env, proyecto.cliente_id);
        const c = correoFichaOxxo(env, { nombre: cliente.nombre, proyecto, pago, fichaUrl, dias: Number(env.OXXO_DIAS) || 3 });
        tareas.push(enviarCorreo(env, { para: cliente.email, ...c }));
      }
      break;
    }
    case 'checkout.session.async_payment_succeeded': {
      const pago = await pagoDeSesion(env, s);
      if (pago) tareas.push(...await marcarPagado(env, stripe, pago, s));
      break;
    }
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const pago = await pagoDeSesion(env, s);
      if (pago && pago.estado !== 'pagado') {
        // Solo si sigue ligado a ESTA sesión: una sesión vieja que caduca no debe borrar una nueva.
        await env.DB.prepare("UPDATE pagos SET estado = 'pendiente', checkout_session_id = NULL, ficha_oxxo_url = NULL WHERE id = ? AND estado != 'pagado' AND (checkout_session_id IS NULL OR checkout_session_id = ?)").bind(pago.id, s.id).run();
        if (evento.type === 'checkout.session.async_payment_failed') {
          tareas.push(avisoInterno(env, 'Ficha OXXO vencida sin pagar', [`Pago ${pago.id}`, pago.concepto]));
        }
      }
      break;
    }
    default:
      break; // eventos que no usamos
  }
  await env.DB.prepare('INSERT OR IGNORE INTO eventos_stripe (id, tipo) VALUES (?, ?)').bind(evento.id, evento.type).run();
  const todo = Promise.allSettled(tareas);
  if (ctx?.waitUntil) ctx.waitUntil(todo); else await todo;
  return json({ ok: true });
}

async function pagoDeSesion(env, s) {
  const id = s.metadata?.pago_id || s.client_reference_id;
  if (!id) return null;
  const pago = await bd.pago(env, id);
  if (!pago) console.warn('Sesión sin pago en la base', s.id);
  return pago;
}

async function marcarPagado(env, stripe, pago, sesion) {
  if (pago.estado === 'pagado') return [];
  let facturaUrl = null;
  let metodo = pago.metodo;
  try {
    if (sesion.invoice) {
      const inv = await stripe.invoices.retrieve(String(sesion.invoice));
      facturaUrl = inv.hosted_invoice_url || inv.invoice_pdf || null;
    }
    if (sesion.payment_intent) {
      const pi = await stripe.paymentIntents.retrieve(String(sesion.payment_intent), { expand: ['latest_charge'] });
      metodo = pi.latest_charge?.payment_method_details?.type || pi.payment_method_types?.[0] || metodo;
      facturaUrl = facturaUrl || pi.latest_charge?.receipt_url || null;
    }
  } catch (e) { console.warn('No se pudo leer comprobante', e.message); }

  const r = await env.DB.prepare(
    "UPDATE pagos SET estado = 'pagado', pagado_en = datetime('now'), metodo = ?, factura_stripe_url = ?, payment_intent_id = COALESCE(?, payment_intent_id) WHERE id = ? AND estado != 'pagado'"
  ).bind(metodo || 'card', facturaUrl, sesion.payment_intent ? String(sesion.payment_intent) : null, pago.id).run();
  if (!r.meta?.changes) return [];
  return trasPago(env, { ...pago, factura_stripe_url: facturaUrl, metodo });
}

/** Acciones después de un pago (Stripe o manual): activar proyecto y avisar. */
async function trasPago(env, pago) {
  const tareas = [];
  const proyecto = await bd.proyecto(env, pago.proyecto_id);
  const cliente = await bd.cliente(env, proyecto.cliente_id);
  if (proyecto.estado === 'cotizado') {
    await env.DB.prepare("UPDATE proyectos SET estado = 'activo', etapa = COALESCE(etapa, 'Arranque'), actualizado = datetime('now') WHERE id = ?").bind(proyecto.id).run();
    const enlace = await enlacePortal(env, cliente.email, 72 * 3600);
    const c = correoBienvenida(env, { nombre: cliente.nombre, proyecto, enlacePortal: enlace });
    tareas.push(enviarCorreo(env, { para: cliente.email, ...c }));
  } else {
    const c = correoPagoRecibido(env, { nombre: cliente.nombre, proyecto, pago });
    tareas.push(enviarCorreo(env, { para: cliente.email, ...c }));
  }
  tareas.push(avisoInterno(env, `Pago recibido ${pesos(pago.monto_centavos, proyecto.moneda)}`, [
    `${proyecto.codigo} · ${proyecto.titulo}`, `${pago.concepto}`, `Cliente: ${cliente.nombre} <${cliente.email}>`, `Método: ${pago.metodo || '—'}`
  ]));
  return tareas;
}

function avisoInterno(env, titulo, lineas) {
  if (!env.ADMIN_EMAIL) return Promise.resolve();
  return enviarCorreo(env, { para: env.ADMIN_EMAIL, ...correoAvisoInterno(env, { titulo, lineas }) });
}

// ---------- Portal de clientes ----------

async function pedirAcceso(env, request) {
  const ip = ipDe(request);
  await limitar(env, `acceso:${ip}`);
  const body = await leerJson(request);
  await verificarTurnstile(env, body.turnstile, ip);
  const email = texto(body.email, 254).toLowerCase();
  if (!emailValido(email)) throw new ErrorHttp(400, 'Escribe un correo válido.');
  const cliente = await bd.clientePorEmail(env, email);
  if (cliente) {
    const enlace = await enlacePortal(env, email);
    await enviarCorreo(env, { para: email, ...correoAcceso(env, { nombre: cliente.nombre, enlace }) });
  }
  // Misma respuesta exista o no el correo: así nadie puede averiguar quién es cliente.
  return json({ ok: true, mensaje: 'Si tu correo está registrado, te llegará un enlace en unos minutos. Revisa también spam.' });
}

async function crearSesion(env, request) {
  await limitar(env, `sesion:${ipDe(request)}`);
  const body = await leerJson(request);
  const carga = await verificarToken(env.SESSION_SECRET, 'acceso', texto(body.token, 2048));
  if (!carga) throw new ErrorHttp(401, 'El enlace no es válido o ya caducó. Pide uno nuevo.');
  const r = await env.DB.prepare('INSERT OR IGNORE INTO accesos_usados (jti) VALUES (?)').bind(carga.jti).run();
  if (!r.meta?.changes) throw new ErrorHttp(401, 'Este enlace ya se usó. Pide uno nuevo.');
  const cliente = await bd.clientePorEmail(env, carga.email);
  if (!cliente) throw new ErrorHttp(401, 'No encontramos tu cuenta.');
  const sesion = await crearToken(env.SESSION_SECRET, 'sesion', { cid: cliente.id }, 7 * 24 * 3600);
  return json({ ok: true, sesion });
}

async function clienteDeSesion(env, request) {
  const h = request.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const carga = await verificarToken(env.SESSION_SECRET, 'sesion', token);
  if (!carga) throw new ErrorHttp(401, 'Tu sesión terminó. Vuelve a entrar.');
  const cliente = await bd.cliente(env, carga.cid);
  if (!cliente) throw new ErrorHttp(401, 'Tu sesión terminó. Vuelve a entrar.');
  return cliente;
}

async function yo(env, request) {
  const cliente = await clienteDeSesion(env, request);
  const { results: proyectos } = await env.DB.prepare('SELECT * FROM proyectos WHERE cliente_id = ? ORDER BY creado DESC').bind(cliente.id).all();
  const salida = [];
  for (const p of proyectos) {
    const { results: pagos } = await env.DB.prepare('SELECT * FROM pagos WHERE proyecto_id = ? ORDER BY orden, creado').bind(p.id).all();
    let entregables = [];
    try { entregables = JSON.parse(p.entregables || '[]'); } catch { entregables = []; }
    salida.push({
      codigo: p.codigo, titulo: p.titulo, servicio: SERVICIOS[p.servicio] || p.servicio, descripcion: p.descripcion,
      estado: p.estado, etapa: p.etapa, avance: p.avance, publicacion: p.publicacion,
      total: pesos(p.total_centavos, p.moneda), actualizado: p.actualizado,
      entregables: entregables.filter(e => e && /^https:\/\//.test(e.url)).map(e => ({ nombre: texto(e.nombre, 120), url: e.url })),
      pagos: pagos.map(x => ({
        concepto: x.concepto, monto: pesos(x.monto_centavos, p.moneda), estado: x.estado, pagado_en: x.pagado_en,
        comprobante: x.factura_stripe_url, ficha_oxxo: x.estado === 'esperando_oxxo' ? x.ficha_oxxo_url : null,
        liga: ['pendiente', 'fallido'].includes(x.estado) ? ligaPago(env, x.id) : null
      }))
    });
  }
  const fiscales = await env.DB.prepare('SELECT rfc, razon_social, regimen_fiscal, codigo_postal, uso_cfdi, correo_factura FROM datos_fiscales WHERE cliente_id = ?').bind(cliente.id).first();
  return json({
    ok: true,
    cliente: { nombre: cliente.nombre, email: cliente.email, organizacion: cliente.organizacion },
    proyectos: salida,
    datos_fiscales: fiscales || null,
    puede_facturacion_stripe: env.FACTURAS_STRIPE === '1' && Boolean(cliente.stripe_customer_id)
  });
}

async function portalFacturacion(env, stripe, request) {
  const cliente = await clienteDeSesion(env, request);
  if (env.FACTURAS_STRIPE !== '1' || !cliente.stripe_customer_id) throw new ErrorHttp(400, 'Aún no tienes comprobantes disponibles aquí. Pídelos por WhatsApp.');
  const params = { customer: cliente.stripe_customer_id, return_url: `${env.SITE_URL}/portal.html`, locale: 'es-419' };
  if (env.STRIPE_PORTAL_CONFIG) params.configuration = env.STRIPE_PORTAL_CONFIG;
  const s = await stripe.billingPortal.sessions.create(params);
  return json({ ok: true, url: s.url });
}

const RE_RFC = /^([A-ZÑ&]{3,4})(\d{6})([A-Z\d]{3})$/;

async function guardarFiscales(env, request) {
  const cliente = await clienteDeSesion(env, request);
  const b = await leerJson(request);
  const rfc = texto(b.rfc, 13).toUpperCase().replace(/\s/g, '');
  const d = {
    rfc,
    razon_social: texto(b.razon_social, 254).toUpperCase(),
    regimen_fiscal: texto(b.regimen_fiscal, 3),
    codigo_postal: texto(b.codigo_postal, 5),
    uso_cfdi: texto(b.uso_cfdi, 4).toUpperCase(),
    correo_factura: texto(b.correo_factura, 254).toLowerCase() || null
  };
  if (!RE_RFC.test(rfc)) throw new ErrorHttp(400, 'El RFC no tiene un formato válido (12 o 13 caracteres).');
  if (!d.razon_social) throw new ErrorHttp(400, 'Escribe tu nombre o razón social tal como aparece en tu constancia.');
  if (!/^\d{3}$/.test(d.regimen_fiscal)) throw new ErrorHttp(400, 'Elige tu régimen fiscal.');
  if (!/^\d{5}$/.test(d.codigo_postal)) throw new ErrorHttp(400, 'El código postal debe tener 5 dígitos.');
  if (!/^[A-Z]\d{2}$/.test(d.uso_cfdi)) throw new ErrorHttp(400, 'Elige el uso del CFDI.');
  if (d.correo_factura && !emailValido(d.correo_factura)) throw new ErrorHttp(400, 'El correo para la factura no es válido.');
  await env.DB.prepare(`INSERT INTO datos_fiscales (cliente_id, rfc, razon_social, regimen_fiscal, codigo_postal, uso_cfdi, correo_factura, actualizado)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(cliente_id) DO UPDATE SET rfc=excluded.rfc, razon_social=excluded.razon_social, regimen_fiscal=excluded.regimen_fiscal,
      codigo_postal=excluded.codigo_postal, uso_cfdi=excluded.uso_cfdi, correo_factura=excluded.correo_factura, actualizado=datetime('now')`)
    .bind(cliente.id, d.rfc, d.razon_social, d.regimen_fiscal, d.codigo_postal, d.uso_cfdi, d.correo_factura).run();
  return json({ ok: true });
}

// ---------- Medición anónima ----------

const EVENTOS = new Set(['vista', 'clic_whatsapp', 'clic_correo', 'clic_pagar', 'checkout_iniciado', 'pago_exitoso', 'portal_acceso', 'clic_servicio', 'clic_diagnostico']);

async function medir(env, request) {
  // Límite suave: si alguien manda miles de avisos, se ignoran en silencio.
  try { await limitar(env, `e:${ipDe(request)}`); } catch { return new Response(null, { status: 204 }); }
  // sendBeacon manda text/plain para evitar la verificación previa de CORS.
  const t = (await request.text()).slice(0, 400);
  let d; try { d = JSON.parse(t); } catch { return new Response(null, { status: 204 }); }
  const evento = texto(d.e, 40);
  const pagina = texto(d.p, 80).replace(/[?#].*$/, '') || '/';
  if (!EVENTOS.has(evento)) return new Response(null, { status: 204 });
  const dia = new Date().toISOString().slice(0, 10);
  await env.DB.prepare(`INSERT INTO metricas (dia, evento, pagina, conteo) VALUES (?, ?, ?, 1)
    ON CONFLICT(dia, evento, pagina) DO UPDATE SET conteo = conteo + 1`).bind(dia, evento, pagina).run();
  return new Response(null, { status: 204 });
}

// ---------- Administración ----------

async function exigirAdmin(env, request) {
  const h = request.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (await sesionAdmin(env, token)) return;
  await limitar(env, `admin:${ipDe(request)}`);
  throw new ErrorHttp(401, 'No autorizado.');
}

const EVENTOS_WEBHOOK = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired'];

/** Revisión de la configuración para la pestaña Ajustes. Solo lee; nunca devuelve llaves. */
async function adminEstado(env, url, stripe) {
  const intenta = async (f) => { try { return await f(); } catch (e) { console.warn('Estado:', e.message); return null; } };
  const base = await intenta(async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM proyectos').first()).n);
  const llave = String(env.STRIPE_SECRET_KEY || '');
  const cobro = { llave: Boolean(llave), modo: /_live_/.test(llave) ? 'real' : llave ? 'prueba' : null, secreto_webhook: Boolean(env.STRIPE_WEBHOOK_SECRET), metodos: metodosPago(env), oxxo_dias: Math.min(7, Math.max(1, Number(env.OXXO_DIAS) || 3)) };
  if (llave) {
    const st = await intenta(async () => stripe());
    if (st) {
      const [cuenta, avisos, config] = await Promise.all([
        intenta(() => st.accounts.retrieveCurrent()), intenta(() => st.webhookEndpoints.list({ limit: 100 })), intenta(() => st.paymentMethodConfigurations.list({ limit: 20 }))
      ]);
      cobro.cuenta = cuenta && { cobra: Boolean(cuenta.charges_enabled), deposita: Boolean(cuenta.payouts_enabled), pendientes: cuenta.requirements?.currently_due?.length || 0, deposito_manual: cuenta.settings?.payouts?.schedule?.interval === 'manual' };
      const destino = avisos && (avisos.data || []).find(w => w.url === `${url.origin}/api/stripe/webhook`);
      cobro.aviso = avisos && { existe: Boolean(destino), activo: destino?.status === 'enabled', faltan: destino && !destino.enabled_events.includes('*') ? EVENTOS_WEBHOOK.filter(e => !destino.enabled_events.includes(e)) : destino ? [] : EVENTOS_WEBHOOK };
      const def = config && ((config.data || []).find(c => c.is_default && c.active) || (config.data || [])[0]);
      cobro.encendidos = def ? cobro.metodos.filter(m => def[m]?.available && def[m]?.display_preference?.value === 'on') : null;
    }
  }
  return json({
    ok: true, base: { lista: base !== null, proyectos: base }, contrasena: await estadoContrasena(env), cobro,
    correos: Boolean(env.RESEND_API_KEY), antispam: Boolean(env.TURNSTILE_SECRET), sitio: env.SITE_URL || null, aviso_interno: Boolean(env.ADMIN_EMAIL)
  });
}

async function adminListar(env) {
  const { results } = await env.DB.prepare(`
    SELECT p.*, c.nombre AS cliente_nombre, c.email AS cliente_email, c.organizacion AS cliente_org, c.telefono AS cliente_tel,
      df.rfc AS fiscal_rfc, df.razon_social AS fiscal_razon, df.regimen_fiscal AS fiscal_regimen, df.codigo_postal AS fiscal_cp
    FROM proyectos p JOIN clientes c ON c.id = p.cliente_id LEFT JOIN datos_fiscales df ON df.cliente_id = c.id
    ORDER BY p.creado DESC LIMIT 200`).all();
  const salida = [];
  for (const p of results) {
    const { results: pagos } = await env.DB.prepare('SELECT * FROM pagos WHERE proyecto_id = ? ORDER BY orden').bind(p.id).all();
    salida.push({ ...p, pagos: pagos.map(x => ({ ...x, liga: ligaPago(env, x.id), monto: pesos(x.monto_centavos, p.moneda) })) });
  }
  return json({ ok: true, proyectos: salida });
}

async function adminCrear(env, request) {
  const b = await leerJson(request, 32_768);
  const c = b.cliente || {};
  const email = texto(c.email, 254).toLowerCase();
  if (!emailValido(email)) throw new ErrorHttp(400, 'Correo del cliente inválido.');
  const nombre = texto(c.nombre, 120);
  if (!nombre) throw new ErrorHttp(400, 'Falta el nombre del cliente.');
  const servicio = texto(b.servicio, 20);
  if (!SERVICIOS[servicio]) throw new ErrorHttp(400, 'Servicio inválido.');
  const titulo = texto(b.titulo, 160);
  if (!titulo) throw new ErrorHttp(400, 'Falta el título del proyecto.');
  const total = aCentavos(b.total);
  const plan = Array.isArray(b.pagos) && b.pagos.length ? b.pagos : [{ concepto: 'Anticipo 50 %', porcentaje: 50 }, { concepto: 'Liquidación 50 %', porcentaje: 50 }];
  const suma = plan.reduce((a, x) => a + Number(x.porcentaje || 0), 0);
  if (Math.abs(suma - 100) > 0.01 || plan.length > 6) throw new ErrorHttp(400, 'Los porcentajes de pago deben sumar 100 (máximo 6 pagos).');

  let cliente = await bd.clientePorEmail(env, email);
  if (!cliente) {
    cliente = { id: idAleatorio('cli_', 12), email, nombre, organizacion: texto(c.organizacion, 160) || null, telefono: texto(c.telefono, 30) || null };
    await env.DB.prepare('INSERT INTO clientes (id, email, nombre, organizacion, telefono) VALUES (?, ?, ?, ?, ?)')
      .bind(cliente.id, cliente.email, cliente.nombre, cliente.organizacion, cliente.telefono).run();
  }
  const proyecto = { id: idAleatorio('prj_', 12), codigo: codigoProyecto(), moneda: 'mxn' };
  const publicacion = ['coautoria', 'anonimizado', 'no_publicar', 'pendiente'].includes(b.publicacion) ? b.publicacion : 'pendiente';
  const lote = [env.DB.prepare('INSERT INTO proyectos (id, codigo, cliente_id, servicio, titulo, descripcion, total_centavos, publicacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(proyecto.id, proyecto.codigo, cliente.id, servicio, titulo, texto(b.descripcion, 2000) || null, total, publicacion)];
  // Reparte el total; el último pago absorbe el redondeo para que la suma sea exacta.
  let acumulado = 0;
  const pagos = plan.map((x, i) => {
    const monto = i === plan.length - 1 ? total - acumulado : Math.round(total * Number(x.porcentaje) / 100);
    acumulado += monto;
    return { id: idAleatorio('pay_', 18), concepto: texto(x.concepto, 80) || `Pago ${i + 1}`, monto, orden: i + 1 };
  });
  for (const p of pagos) {
    lote.push(env.DB.prepare('INSERT INTO pagos (id, proyecto_id, concepto, monto_centavos, orden) VALUES (?, ?, ?, ?, ?)')
      .bind(p.id, proyecto.id, p.concepto, p.monto, p.orden));
  }
  await env.DB.batch(lote);
  return json({
    ok: true,
    proyecto: { ...proyecto, titulo },
    pagos: pagos.map(p => ({ id: p.id, concepto: p.concepto, monto: pesos(p.monto), liga: ligaPago(env, p.id) }))
  }, 201);
}

async function adminActualizar(env, request, id) {
  const b = await leerJson(request, 32_768);
  const p = await bd.proyecto(env, id);
  if (!p) throw new ErrorHttp(404, 'Proyecto no encontrado.');
  const estados = ['cotizado', 'activo', 'en_revision', 'entregado', 'cerrado', 'cancelado'];
  const estado = b.estado && estados.includes(b.estado) ? b.estado : p.estado;
  const etapa = b.etapa != null ? texto(b.etapa, 120) : p.etapa;
  const avance = b.avance != null ? Math.max(0, Math.min(100, Math.round(Number(b.avance) || 0))) : p.avance;
  const publicacion = ['coautoria', 'anonimizado', 'no_publicar', 'pendiente'].includes(b.publicacion) ? b.publicacion : p.publicacion;
  let entregables = p.entregables;
  if (Array.isArray(b.entregables)) {
    const lista = b.entregables.slice(0, 50).map(e => ({ nombre: texto(e.nombre, 120), url: texto(e.url, 600) }));
    if (lista.some(e => !/^https:\/\//.test(e.url))) throw new ErrorHttp(400, 'Cada entregable necesita una liga https://');
    entregables = JSON.stringify(lista);
  }
  await env.DB.prepare("UPDATE proyectos SET estado=?, etapa=?, avance=?, publicacion=?, entregables=?, actualizado=datetime('now') WHERE id=?")
    .bind(estado, etapa, avance, publicacion, entregables, id).run();
  if (estado === 'cancelado') await env.DB.prepare("UPDATE pagos SET estado='cancelado' WHERE proyecto_id=? AND estado IN ('pendiente','fallido')").bind(id).run();
  return json({ ok: true });
}

async function adminPagoManual(env, request, id, ctx) {
  const b = await leerJson(request);
  const pago = await bd.pago(env, id);
  if (!pago) throw new ErrorHttp(404, 'Pago no encontrado.');
  if (pago.estado === 'pagado') throw new ErrorHttp(409, 'Ya estaba pagado.');
  const metodo = ['transferencia', 'efectivo', 'otro'].includes(b.metodo) ? b.metodo : 'transferencia';
  const r = await env.DB.prepare("UPDATE pagos SET estado='pagado', metodo=?, pagado_en=datetime('now') WHERE id=? AND estado != 'pagado'").bind(metodo, id).run();
  if (!r.meta?.changes) throw new ErrorHttp(409, 'Ya estaba pagado.');
  const tareas = await trasPago(env, { ...pago, metodo });
  const todo = Promise.allSettled(tareas);
  if (ctx?.waitUntil) ctx.waitUntil(todo); else await todo;
  return json({ ok: true });
}

async function adminEnlace(env, request) {
  const b = await leerJson(request);
  const email = texto(b.email, 254).toLowerCase();
  const cliente = await bd.clientePorEmail(env, email);
  if (!cliente) throw new ErrorHttp(404, 'No hay cliente con ese correo.');
  // 72 h, un solo uso: para mandarlo por WhatsApp cuando el correo no está configurado.
  return json({ ok: true, enlace: await enlacePortal(env, email, 72 * 3600) });
}

async function adminMetricas(env, url) {
  const dias = Math.min(365, Math.max(1, Number(url.searchParams.get('dias')) || 30));
  const desde = new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10);
  const { results: porEvento } = await env.DB.prepare('SELECT evento, SUM(conteo) AS total FROM metricas WHERE dia >= ? GROUP BY evento ORDER BY total DESC').bind(desde).all();
  const { results: porPagina } = await env.DB.prepare("SELECT pagina, SUM(conteo) AS total FROM metricas WHERE dia >= ? AND evento = 'vista' GROUP BY pagina ORDER BY total DESC LIMIT 20").bind(desde).all();
  const { results: porDia } = await env.DB.prepare("SELECT dia, SUM(CASE WHEN evento='vista' THEN conteo ELSE 0 END) AS vistas, SUM(CASE WHEN evento IN ('clic_whatsapp','clic_correo','clic_diagnostico') THEN conteo ELSE 0 END) AS contactos FROM metricas WHERE dia >= ? GROUP BY dia ORDER BY dia").bind(desde).all();
  const ingresos = await env.DB.prepare("SELECT COALESCE(SUM(monto_centavos),0) AS cobrado, COUNT(*) AS pagos FROM pagos WHERE estado='pagado' AND pagado_en >= ?").bind(desde).first();
  const porCobrar = await env.DB.prepare("SELECT COALESCE(SUM(pg.monto_centavos),0) AS monto FROM pagos pg JOIN proyectos p ON p.id = pg.proyecto_id WHERE pg.estado IN ('pendiente','esperando_oxxo','fallido') AND p.estado NOT IN ('cancelado','cerrado')").first();
  const { results: porServicio } = await env.DB.prepare("SELECT p.servicio, COALESCE(SUM(pg.monto_centavos),0) AS cobrado FROM pagos pg JOIN proyectos p ON p.id = pg.proyecto_id WHERE pg.estado='pagado' AND pg.pagado_en >= ? GROUP BY p.servicio").bind(desde).all();
  const { results: embudo } = await env.DB.prepare('SELECT estado, COUNT(*) AS n FROM proyectos GROUP BY estado').all();
  return json({
    ok: true, dias,
    eventos: porEvento, paginas: porPagina, serie: porDia,
    ingresos: { cobrado: pesos(ingresos.cobrado), cobrado_centavos: ingresos.cobrado, pagos: ingresos.pagos, por_cobrar: pesos(porCobrar.monto) },
    por_servicio: porServicio.map(x => ({ servicio: SERVICIOS[x.servicio] || x.servicio, cobrado: pesos(x.cobrado), centavos: x.cobrado })),
    proyectos_por_estado: embudo
  });
}

// ---------- Enrutador ----------

export async function manejar(request, env, ctx, deps = {}) {
  const url = new URL(request.url);
  const ruta = url.pathname.replace(/\/+$/, '') || '/';
  const h = cors(env, request);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  const stripe = () => deps.stripe || stripeDesdeEnv(env);
  try {
    let r;
    const m = request.method;
    if (m === 'GET' && ruta === '/api/salud') r = json({ ok: true, servicio: 'integrity-api' });
    else if (m === 'GET' && ruta.startsWith('/api/pagos/')) r = await infoPago(env, decodeURIComponent(ruta.slice('/api/pagos/'.length)));
    else if (m === 'POST' && ruta === '/api/checkout') r = await crearCheckout(env, stripe(), request);
    else if (m === 'GET' && ruta === '/api/checkout/estado') r = await estadoCheckout(env, url);
    else if (m === 'POST' && ruta === '/api/stripe/webhook') return await webhook(env, stripe(), request, ctx); // sin CORS
    else if (m === 'POST' && ruta === '/api/portal/acceso') r = await pedirAcceso(env, request);
    else if (m === 'POST' && ruta === '/api/portal/sesion') r = await crearSesion(env, request);
    else if (m === 'GET' && ruta === '/api/portal/yo') r = await yo(env, request);
    else if (m === 'POST' && ruta === '/api/portal/facturacion') r = await portalFacturacion(env, stripe(), request);
    else if (m === 'POST' && ruta === '/api/portal/datos-fiscales') r = await guardarFiscales(env, request);
    else if (m === 'POST' && ruta === '/api/e') r = await medir(env, request);
    else if (m === 'POST' && ruta === '/api/admin/entrar') { await limitar(env, `entrar:${ipDe(request)}`); r = json(await entrar(env, await leerJson(request))); }
    else if (ruta.startsWith('/api/admin/')) {
      await exigirAdmin(env, request);
      const sub = ruta.slice('/api/admin/'.length);
      let mm;
      if (m === 'GET' && sub === 'proyectos') r = await adminListar(env);
      else if (m === 'POST' && sub === 'proyectos') r = await adminCrear(env, request);
      else if (m === 'POST' && (mm = sub.match(/^proyectos\/(prj_[A-Za-z0-9_-]+)$/))) r = await adminActualizar(env, request, mm[1]);
      else if (m === 'POST' && (mm = sub.match(/^pagos\/(pay_[A-Za-z0-9_-]+)\/manual$/))) r = await adminPagoManual(env, request, mm[1], ctx);
      else if (m === 'POST' && sub === 'enlace-portal') r = await adminEnlace(env, request);
      else if (m === 'GET' && sub === 'metricas') r = await adminMetricas(env, url);
      else if (m === 'GET' && sub === 'estado') r = await adminEstado(env, url, stripe);
      else if (m === 'POST' && sub === 'contrasena') { await limitar(env, `contrasena:${ipDe(request)}`); r = json(await cambiarContrasena(env, await leerJson(request))); }
      else if (m === 'POST' && sub === 'cerrar-sesiones') r = json(await cerrarSesiones(env));
      else r = error(404, 'Ruta no encontrada.');
    } else r = error(404, 'Ruta no encontrada.');
    for (const [k, v] of Object.entries(h)) r.headers.set(k, v);
    return r;
  } catch (e) {
    if (e instanceof ErrorHttp) return error(e.estado, e.message, h);
    if (e?.type?.startsWith?.('Stripe')) {
      console.error('Stripe', e.type, e.code, e.message);
      return error(502, 'Stripe no respondió como esperábamos. Inténtalo de nuevo en unos minutos o escríbenos por WhatsApp.', h);
    }
    console.error('Error inesperado', e?.stack || e);
    return error(500, 'Algo salió mal de nuestro lado. Escríbenos por WhatsApp y lo resolvemos.', h);
  }
}

export default {
  fetch: (request, env, ctx) => manejar(request, env, ctx)
};
