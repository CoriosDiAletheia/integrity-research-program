// Envío de correos con Resend (https://resend.com). Si no hay RESEND_API_KEY,
// no se envía nada y la función regresa { enviado: false } para que el panel
// muestre el enlace y Víctor lo mande por WhatsApp.

import { escHtml, pesos } from './util.js';

export async function enviarCorreo(env, { para, asunto, html, texto, responderA }) {
  if (!env.RESEND_API_KEY) return { enviado: false, motivo: 'sin_llave' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [para],
      subject: asunto,
      html,
      text: texto,
      reply_to: responderA || env.ADMIN_EMAIL
    })
  });
  if (!r.ok) {
    console.error('Resend', r.status, (await r.text()).slice(0, 300));
    return { enviado: false, motivo: 'error_proveedor' };
  }
  return { enviado: true };
}

// ---------- Plantillas ----------
// Estilos en línea porque los clientes de correo ignoran las hojas de estilo.
// Colores del sitio: papel #f5f3ee, tinta #101210, verde bosque #1f4b35.

function marco(titulo, cuerpoHtml, env) {
  const wa = `https://wa.me/${env.WHATSAPP || '523122007068'}`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(titulo)}</title></head>
<body style="margin:0;background:#f5f3ee;font-family:Inter,Segoe UI,Arial,sans-serif;color:#101210">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3ee"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fbfaf7;border:1px solid #dcd8ce">
<tr><td style="background:#0f1210;padding:22px 28px">
  <p style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:22px;letter-spacing:.06em;color:#e9e7e0;text-transform:uppercase">Integrity Research Program</p>
  <p style="margin:4px 0 0;font-family:'IBM Plex Mono',Consolas,monospace;font-size:11px;letter-spacing:.12em;color:#a3a99f">INVESTIGACIÓN APLICADA · COLIMA, MÉXICO</p>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">${cuerpoHtml}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #dcd8ce;font-size:12px;color:#5b6058;line-height:1.5">
  Integrity Research Program · Colima, México · <a href="${wa}" style="color:#1f4b35">WhatsApp +52 312 200 7068</a> · <a href="mailto:${escHtml(env.ADMIN_EMAIL)}" style="color:#1f4b35">${escHtml(env.ADMIN_EMAIL)}</a><br>
  Horario: martes a sábado, 9:00–18:00 (hora del centro de México).<br>
  <a href="${env.SITE_URL}/aviso-de-privacidad.html" style="color:#5b6058">Aviso de privacidad</a> · <a href="${env.SITE_URL}/terminos.html" style="color:#5b6058">Términos</a>
</td></tr></table></td></tr></table></body></html>`;
}

function boton(url, etiqueta) {
  return `<p style="margin:24px 0"><a href="${escHtml(url)}" style="display:inline-block;background:#1f4b35;color:#ffffff;text-decoration:none;padding:13px 22px;font-weight:600;font-size:15px">${escHtml(etiqueta)}</a></p>`;
}

export function correoAcceso(env, { nombre, enlace }) {
  const html = marco('Tu acceso al portal', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Este es tu enlace para entrar al portal de clientes de Integrity. Caduca en 15 minutos.</p>
    ${boton(enlace, 'Entrar al portal')}
    <p style="margin:0;color:#5b6058;font-size:13px">Si tú no lo pediste, ignora este correo: nadie puede entrar sin abrir este enlace.</p>`, env);
  const texto = `Hola ${nombre}:\n\nEntra al portal de clientes de Integrity con este enlace (caduca en 15 minutos):\n${enlace}\n\nSi tú no lo pediste, ignora este correo.`;
  return { asunto: 'Tu acceso al portal de Integrity', html, texto };
}

export function correoBienvenida(env, { nombre, proyecto, enlacePortal, recurrente = false }) {
  const gracias = recurrente ? 'Gracias por volver a confiar en Integrity Research Program.' : 'Gracias por confiar en Integrity Research Program.';
  const guia = `${env.SITE_URL}/guia-de-inicio.html`;
  const html = marco('Bienvenida a Integrity', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">${gracias} Recibimos tu anticipo y tu proyecto <strong>${escHtml(proyecto.titulo)}</strong> (código <span style="font-family:'IBM Plex Mono',Consolas,monospace">${escHtml(proyecto.codigo)}</span>) ya está en marcha.</p>
    <p style="margin:18px 0 6px;font-weight:600">Lo que sigue</p>
    <ol style="margin:0 0 12px;padding-left:20px">
      <li>En los próximos 2 días hábiles te escribimos para agendar la reunión de arranque (30–45 min, por videollamada).</li>
      <li>En esa reunión confirmamos la pregunta de investigación, los datos o muestras que hacen falta y el calendario de entregas.</li>
      <li>Cada avance aparece en tu portal, con su etapa, su porcentaje y los archivos entregados.</li>
    </ol>
    <p style="margin:18px 0 6px;font-weight:600">Para ganar tiempo, ten a la mano</p>
    <ul style="margin:0 0 12px;padding-left:20px">
      <li>Los datos, documentos o muestras que ya tengas sobre el tema.</li>
      <li>El nombre de la persona que revisará los entregables y su correo.</li>
      <li>Tus datos fiscales si necesitas factura (CFDI): puedes capturarlos en el portal, en «Datos de facturación».</li>
    </ul>
    ${boton(enlacePortal, 'Abrir mi portal de cliente')}
    <p style="margin:0 0 12px">La <a href="${guia}" style="color:#1f4b35">guía de inicio</a> explica paso a paso cómo trabajamos, qué incluye cada etapa y cómo se paga.</p>
    <p style="margin:0">Cualquier duda, responde este correo o escríbenos por WhatsApp.</p>
    <p style="margin:18px 0 0">Víctor Quintero<br><span style="color:#5b6058">Fundador · Integrity Research Program</span></p>`, env);
  const texto = `Hola ${nombre}:\n\n${gracias} Recibimos tu anticipo y tu proyecto "${proyecto.titulo}" (código ${proyecto.codigo}) ya está en marcha.\n\nLo que sigue:\n1. En los próximos 2 días hábiles te escribimos para agendar la reunión de arranque.\n2. Ahí confirmamos la pregunta, los datos o muestras y el calendario.\n3. Cada avance aparece en tu portal.\n\nPortal: ${enlacePortal}\nGuía de inicio: ${guia}\n\nVíctor Quintero\nFundador · Integrity Research Program`;
  return { asunto: `${recurrente ? 'Tu nuevo proyecto con Integrity' : 'Bienvenida a Integrity'} · ${proyecto.codigo}`, html, texto };
}

export function correoPagoRecibido(env, { nombre, proyecto, pago }) {
  const html = marco('Pago recibido', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Recibimos tu pago de <strong>${escHtml(pesos(pago.monto_centavos))}</strong> por «${escHtml(pago.concepto)}» del proyecto ${escHtml(proyecto.codigo)}.</p>
    ${pago.factura_stripe_url ? boton(pago.factura_stripe_url, 'Ver comprobante') : ''}
    <p style="margin:0;color:#5b6058;font-size:13px">Este comprobante no es una factura fiscal (CFDI). Si necesitas CFDI, captura tus datos fiscales en el portal o respóndenos con tu Constancia de Situación Fiscal durante este mismo mes.</p>`, env);
  const texto = `Hola ${nombre}:\n\nRecibimos tu pago de ${pesos(pago.monto_centavos)} por "${pago.concepto}" del proyecto ${proyecto.codigo}.\n${pago.factura_stripe_url ? 'Comprobante: ' + pago.factura_stripe_url + '\n' : ''}\nEste comprobante no es una factura fiscal (CFDI). Si necesitas CFDI, captura tus datos fiscales en el portal durante este mismo mes.`;
  return { asunto: `Pago recibido · ${proyecto.codigo}`, html, texto };
}

export function correoFichaOxxo(env, { nombre, proyecto, pago, fichaUrl, dias }) {
  const html = marco('Tu ficha OXXO', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Generaste una ficha para pagar <strong>${escHtml(pesos(pago.monto_centavos))}</strong> en cualquier OXXO (${escHtml(pago.concepto)}, proyecto ${escHtml(proyecto.codigo)}). Vence en ${escHtml(dias)} días, a las 23:59 hora del centro de México.</p>
    ${fichaUrl ? boton(fichaUrl, 'Ver mi ficha OXXO') : ''}
    <p style="margin:0;color:#5b6058;font-size:13px">El pago se confirma el siguiente día hábil y te avisamos por correo. Los pagos en OXXO no se pueden reembolsar a la misma ficha; si hubiera un reembolso, se hace por transferencia.</p>`, env);
  const texto = `Hola ${nombre}:\n\nTu ficha OXXO por ${pesos(pago.monto_centavos)} (${pago.concepto}, ${proyecto.codigo}) vence en ${dias} días.\n${fichaUrl || ''}\n\nEl pago se confirma el siguiente día hábil.`;
  return { asunto: `Tu ficha OXXO · ${proyecto.codigo}`, html, texto };
}

export function correoAvisoInterno(env, { titulo, lineas }) {
  const html = marco(titulo, `<p style="margin:0 0 12px;font-weight:600">${escHtml(titulo)}</p><ul style="padding-left:20px;margin:0">${lineas.map(l => `<li>${escHtml(l)}</li>`).join('')}</ul>`, env);
  return { asunto: `[Integrity] ${titulo}`, html, texto: `${titulo}\n\n${lineas.map(l => '- ' + l).join('\n')}` };
}
