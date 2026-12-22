// Envío de correos con Resend (https://resend.com). Si no hay RESEND_API_KEY,
// no se envía nada y la función regresa { enviado: false } para que el panel
// muestre el enlace y Víctor lo mande por WhatsApp.

import { escHtml, pesos } from './util.js';

export async function enviarCorreo(env, { para, asunto, html, texto, responderA, adjuntos }) {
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
      reply_to: responderA || env.ADMIN_EMAIL,
      // adjuntos: [{ filename, content (base64) }]
      attachments: adjuntos && adjuntos.length ? adjuntos : undefined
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
// Diseño claro a propósito: Gmail y otros a veces quitan los colores de fondo. Por eso nada depende de
// un fondo oscuro: texto oscuro sobre blanco, ligas verdes subrayadas y botones con borde y letra verde
// (se leen igual con o sin fondo). Colores: tinta #101210, verde bosque #1f4b35, gris de apoyo #3d423b.

export const COLORES = { tinta: '#101210', verde: '#1f4b35', apoyo: '#3d423b', linea: '#c9c4b8' };

export function liga(url, textoLiga) {
  return `<a href="${escHtml(url)}" style="color:${COLORES.verde};font-weight:600;text-decoration:underline">${escHtml(textoLiga)}</a>`;
}

export function marco(titulo, cuerpoHtml, env) {
  const wa = `https://wa.me/${env.WHATSAPP || '523122007068'}`;
  const correo = env.ADMIN_EMAIL || 'integrity.innovate@gmail.com';
  const { tinta, verde, apoyo, linea } = COLORES;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${escHtml(titulo)}</title></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Inter,Segoe UI,Arial,sans-serif;color:${tinta}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="background:#ffffff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border:1px solid ${linea}">
<tr><td style="padding:22px 28px 16px;border-top:6px solid ${verde};border-bottom:1px solid ${linea}">
  <p style="margin:0;font-family:'Arial Narrow',Arial,sans-serif;font-size:22px;font-weight:700;letter-spacing:.05em;color:${verde};text-transform:uppercase">Integrity Research Program</p>
  <p style="margin:6px 0 0;font-family:Consolas,'Courier New',monospace;font-size:12px;letter-spacing:.08em;color:${apoyo}">INVESTIGACIÓN APLICADA · COLIMA, MÉXICO</p>
  <p style="margin:4px 0 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:14px;color:${apoyo}">Uniendo mentes, conectando saberes, expandiendo horizontes</p>
</td></tr>
<tr><td style="padding:26px 28px;font-size:16px;line-height:1.6;color:${tinta}">${cuerpoHtml}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid ${linea};font-size:13px;color:${apoyo};line-height:1.6">
  Integrity Research Program · Colima, México<br>
  WhatsApp ${liga(wa, '+52 312 200 7068')} · ${liga('mailto:' + correo, correo)}<br>
  Horario: martes a sábado, 9:00 a 18:00 (hora del centro de México).<br>
  ${liga(env.SITE_URL + '/aviso-de-privacidad.html', 'Aviso de privacidad')} · ${liga(env.SITE_URL + '/terminos.html', 'Términos')}
</td></tr></table></td></tr></table></body></html>`;
}

// Botón "a prueba de fondos": borde y letra verdes sobre blanco.
export function boton(url, etiqueta) {
  const v = COLORES.verde;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="border:2px solid ${v};border-radius:4px;background:#ffffff">
<a href="${escHtml(url)}" style="display:inline-block;padding:12px 22px;font-size:16px;font-weight:700;color:${v};text-decoration:none">${escHtml(etiqueta)} &rarr;</a></td></tr></table>`;
}

const P = 'style="margin:0 0 12px"';
const NOTA = `style="margin:0;color:${COLORES.apoyo};font-size:14px"`;

export function correoAcceso(env, { nombre, enlace }) {
  const html = marco('Tu acceso al portal', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Este es tu enlace para entrar al portal de clientes de Integrity. Funciona una sola vez y caduca en 15 minutos.</p>
    ${boton(enlace, 'Entrar al portal')}
    <p ${NOTA}>Si tú no lo pediste, ignora este correo: nadie puede entrar sin abrir este enlace.</p>`, env);
  const texto = `Hola ${nombre}:\n\nEntra al portal de clientes de Integrity con este enlace (un solo uso, caduca en 15 minutos):\n${enlace}\n\nSi tú no lo pediste, ignora este correo.`;
  return { asunto: 'Tu acceso al portal de Integrity', html, texto };
}

export function correoBienvenida(env, { nombre, proyecto, enlacePortal }) {
  const guia = `${env.SITE_URL}/guia-de-inicio.html`;
  const html = marco('Bienvenida a Integrity', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Gracias por confiar en Integrity Research Program. Recibimos tu anticipo y tu proyecto <strong>${escHtml(proyecto.titulo)}</strong> (código <span style="font-family:'IBM Plex Mono',Consolas,monospace">${escHtml(proyecto.codigo)}</span>) ya está en marcha.</p>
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
    <p style="margin:0 0 12px">La ${liga(guia, 'guía de inicio')} explica paso a paso cómo trabajamos, qué incluye cada etapa y cómo se paga.</p>
    <p style="margin:0">Cualquier duda, responde este correo o escríbenos por WhatsApp.</p>
    <p style="margin:18px 0 0">Víctor Quintero<br><span style="color:${COLORES.apoyo}">Fundador · Integrity Research Program</span></p>`, env);
  const texto = `Hola ${nombre}:\n\nGracias por confiar en Integrity Research Program. Recibimos tu anticipo y tu proyecto "${proyecto.titulo}" (código ${proyecto.codigo}) ya está en marcha.\n\nLo que sigue:\n1. En los próximos 2 días hábiles te escribimos para agendar la reunión de arranque.\n2. Ahí confirmamos la pregunta, los datos o muestras y el calendario.\n3. Cada avance aparece en tu portal.\n\nPortal: ${enlacePortal}\nGuía de inicio: ${guia}\n\nVíctor Quintero\nFundador · Integrity Research Program`;
  return { asunto: `Bienvenida a Integrity · ${proyecto.codigo}`, html, texto };
}

export function correoPagoRecibido(env, { nombre, proyecto, pago }) {
  const html = marco('Pago recibido', `
    <p style="margin:0 0 12px">Hola ${escHtml(nombre)}:</p>
    <p style="margin:0 0 12px">Recibimos tu pago de <strong>${escHtml(pesos(pago.monto_centavos))}</strong> por «${escHtml(pago.concepto)}» del proyecto ${escHtml(proyecto.codigo)}.</p>
    ${pago.factura_stripe_url ? boton(pago.factura_stripe_url, 'Ver comprobante') : ''}
    <p ${NOTA}>Este comprobante no es una factura fiscal (CFDI). Si necesitas CFDI, captura tus datos fiscales en el portal o respóndenos con tu Constancia de Situación Fiscal durante este mismo mes.</p>`, env);
  const texto = `Hola ${nombre}:\n\nRecibimos tu pago de ${pesos(pago.monto_centavos)} por "${pago.concepto}" del proyecto ${proyecto.codigo}.\n${pago.factura_stripe_url ? 'Comprobante: ' + pago.factura_stripe_url + '\n' : ''}\nEste comprobante no es una factura fiscal (CFDI). Si necesitas CFDI, captura tus datos fiscales en el portal durante este mismo mes.`;
  return { asunto: `Pago recibido · ${proyecto.codigo}`, html, texto };
}

// Pago que se completa fuera de la página de Stripe: transferencia SPEI (o una ficha OXXO de antes).
export function correoInstruccionesPago(env, { nombre, proyecto, pago, url, metodo, dias }) {
  const oxxo = metodo === 'oxxo';
  const html = marco(oxxo ? 'Tu ficha OXXO' : 'Datos para tu transferencia', `
    <p ${P}>Hola ${escHtml(nombre)}:</p>
    ${oxxo
      ? `<p ${P}>Generaste una ficha para pagar <strong>${escHtml(pesos(pago.monto_centavos))}</strong> en cualquier OXXO (${escHtml(pago.concepto)}, proyecto ${escHtml(proyecto.codigo)}). Vence en ${escHtml(dias)} días.</p>`
      : `<p ${P}>Elegiste pagar <strong>${escHtml(pesos(pago.monto_centavos))}</strong> por transferencia SPEI (${escHtml(pago.concepto)}, proyecto ${escHtml(proyecto.codigo)}). En el botón están la CLABE y el banco a los que debes transferir. Esa CLABE es solo para tus pagos a Integrity.</p>
         <p ${P}>Transfiere el monto exacto desde tu banca en línea. En cuanto llega, el pago se confirma solo y te mandamos el comprobante.</p>`}
    ${url ? boton(url, oxxo ? 'Ver mi ficha OXXO' : 'Ver los datos de la transferencia') : ''}
    <p ${NOTA}>Si tienes dudas, responde este correo o escríbenos por WhatsApp.</p>`, env);
  const texto = oxxo
    ? `Hola ${nombre}:\n\nTu ficha OXXO por ${pesos(pago.monto_centavos)} (${pago.concepto}, ${proyecto.codigo}) vence en ${dias} días.\n${url || ''}`
    : `Hola ${nombre}:\n\nElegiste pagar ${pesos(pago.monto_centavos)} por transferencia SPEI (${pago.concepto}, ${proyecto.codigo}). Los datos de la transferencia están aquí:\n${url || ''}\n\nEl pago se confirma solo en cuanto llega.`;
  return { asunto: `${oxxo ? 'Tu ficha OXXO' : 'Datos para tu transferencia'} · ${proyecto.codigo}`, html, texto };
}
export const correoFichaOxxo = (env, d) => correoInstruccionesPago(env, { ...d, url: d.fichaUrl, metodo: 'oxxo' });

// Entrega final: se manda solo cuando se paga la liquidación (o el último pago del plan).
export function correoEntrega(env, { nombre, proyecto, entregables, enlacePortal }) {
  const lista = (entregables || []).filter(e => e && /^https:\/\//.test(e.url));
  const html = marco('Entrega de resultados', `
    <p ${P}>Hola ${escHtml(nombre)}:</p>
    <p ${P}>Recibimos tu último pago. Tu proyecto <strong>${escHtml(proyecto.titulo)}</strong> (código <span style="font-family:Consolas,'Courier New',monospace">${escHtml(proyecto.codigo)}</span>) queda entregado y estos son tus archivos finales:</p>
    ${lista.length
      ? `<ul style="margin:0 0 12px;padding-left:20px">${lista.map(e => `<li style="margin:0 0 6px">${liga(e.url, e.nombre || 'Archivo')}</li>`).join('')}</ul>`
      : `<p ${P}>En las próximas horas te compartimos los archivos en tu portal.</p>`}
    ${enlacePortal ? boton(enlacePortal, 'Abrir mi portal de cliente') : ''}
    <p ${P}>Si quieres una sesión para revisar los resultados, responde este correo con dos horarios que te acomoden.</p>
    <p style="margin:18px 0 0">Víctor Quintero<br><span style="color:${COLORES.apoyo}">Fundador · Integrity Research Program</span></p>`, env);
  const texto = `Hola ${nombre}:\n\nRecibimos tu último pago. Tu proyecto "${proyecto.titulo}" (${proyecto.codigo}) queda entregado.\n\n${lista.map(e => `- ${e.nombre}: ${e.url}`).join('\n')}${enlacePortal ? `\n\nPortal: ${enlacePortal}` : ''}\n\nVíctor Quintero\nFundador · Integrity Research Program`;
  return { asunto: `Entrega de resultados · ${proyecto.codigo}`, html, texto };
}

export function correoAvisoInterno(env, { titulo, lineas }) {
  const html = marco(titulo, `<p style="margin:0 0 12px;font-weight:600">${escHtml(titulo)}</p><ul style="padding-left:20px;margin:0">${lineas.map(l => `<li>${escHtml(l)}</li>`).join('')}</ul>`, env);
  return { asunto: `[Integrity] ${titulo}`, html, texto: `${titulo}\n\n${lineas.map(l => '- ' + l).join('\n')}` };
}

// Documento PDF (cotización, contrato, nota de cobro...) que se manda como adjunto.
export function correoDocumento(env, { nombre, proyecto, documento, enlacePortal }) {
  const cuerpo = `
    <p ${P}>Hola ${escHtml(nombre)}:</p>
    <p ${P}>Te compartimos ${escHtml(documento)} del proyecto <strong>${escHtml(proyecto.titulo)}</strong> (${escHtml(proyecto.codigo)}). Va adjunto en PDF.</p>
    ${enlacePortal ? `<p ${P}>También lo encuentras siempre en tu portal:</p>${boton(enlacePortal, 'Abrir mi portal')}` : ''}
    <p ${NOTA}>Si algo no coincide con lo que acordamos, responde a este correo y lo corregimos.</p>`;
  return {
    asunto: `${documento.charAt(0).toUpperCase() + documento.slice(1)} · ${proyecto.codigo}`,
    html: marco(documento.charAt(0).toUpperCase() + documento.slice(1), cuerpo, env),
    texto: `Hola ${nombre}: te compartimos ${documento} del proyecto ${proyecto.titulo} (${proyecto.codigo}). Va adjunto en PDF.${enlacePortal ? `\nTu portal: ${enlacePortal}` : ''}`
  };
}
