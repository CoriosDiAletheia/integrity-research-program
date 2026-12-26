/* =========================================================================
   Integrity Research Program — Formulario de contacto
   El sitio es estático: no hay servidor que reciba el formulario. Para que
   la solicitud llegue de verdad, el formulario arma el mensaje y lo abre ya
   escrito en WhatsApp (wa.me) o en Gmail, dirigido a Integrity. El visitante
   solo presiona "Enviar" ahí. Son enlaces https normales, así que funcionan
   también dentro de vistas incrustadas donde mailto:/fetch están bloqueados.
   ========================================================================= */
(function () {
  'use strict';
  const C = window.IRP_CONFIG || {};
  const WA_NUMBER = C.whatsappNumber || '523122007068';
  const EMAIL = C.email || 'integrity.innovate@gmail.com';

  const form = document.getElementById('contact-form');
  if (!form) return;
  const waLink = form.querySelector('[data-send="whatsapp"]');
  const mailLink = form.querySelector('[data-send="email"]');
  const status = form.querySelector('[data-form-status]');
  const statusTitle = status.querySelector('[data-status-title]');
  const statusBody = status.querySelector('[data-status-body]');
  const copyText = status.querySelector('[data-copy-text]');
  const copyMsgBtn = status.querySelector('[data-copy-message]');
  const lang = () => (window.IRP_LANG ? window.IRP_LANG() : 'es');

  // Preselecciona el tipo desde el enlace (contacto.html#alianza o ?tipo=alianza)
  const tipo = (location.hash || '').slice(1) || new URLSearchParams(location.search).get('tipo');
  if (tipo) { const r = form.querySelector(`input[name="service"][value="${CSS.escape(tipo)}"]`); if (r) r.checked = true; }

  // El correo solo es obligatorio si la solicitud sale por correo; por WhatsApp puede ir vacío
  let canal = 'whatsapp';
  const rules = {
    name: v => v.trim().length >= 2,
    email: v => (canal === 'whatsapp' && !v.trim()) || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    message: v => v.trim().length >= 20
  };

  function check(input) {
    const ok = rules[input.name](input.value);
    input.closest('.field').classList.toggle('has-error', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    return ok;
  }
  Object.keys(rules).forEach(n => {
    const input = form.elements[n];
    input.addEventListener('blur', () => { if (input.value) check(input); });
    input.addEventListener('input', () => { if (input.closest('.field').classList.contains('has-error')) check(input); });
  });

  function serviceLabel() {
    const r = form.querySelector('input[name="service"]:checked');
    if (!r) return '';
    const span = r.nextElementSibling;
    const l = span.querySelector(`[lang="${lang()}"]`);
    return (l || span).textContent.trim();
  }

  function compose() {
    const v = n => (form.elements[n].value || '').trim();
    const en = lang() === 'en';
    const lines = [
      en ? 'Hello, Integrity Research Program. New request from the website:' : 'Hola, Integrity Research Program. Nueva solicitud desde el sitio web:',
      '',
      `${en ? 'Name' : 'Nombre'}: ${v('name')}`
    ];
    if (v('email')) lines.push(`${en ? 'Email' : 'Correo'}: ${v('email')}`);
    if (v('organization')) lines.push(`${en ? 'Organization' : 'Organización'}: ${v('organization')}`);
    if (v('phone')) lines.push(`${en ? 'Phone' : 'Teléfono'}: ${v('phone')}`);
    const s = serviceLabel();
    if (s) lines.push(`${en ? 'Service' : 'Servicio'}: ${s}`);
    lines.push('', `${en ? 'Message' : 'Mensaje'}:`, v('message'));
    const text = lines.join('\n');
    const subject = `${en ? 'Website request' : 'Solicitud web'} — ${v('name')}${s ? ' · ' + s : ''}`;
    return { text, subject };
  }

  // Mantiene los enlaces siempre actualizados para que el clic abra el mensaje correcto
  function updateLinks() {
    const { text, subject } = compose();
    waLink.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
    mailLink.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  }
  form.addEventListener('input', updateLinks);
  form.addEventListener('change', updateLinks);
  document.addEventListener('irp:lang', updateLinks);
  updateLinks();

  function validateAll() {
    const invalid = Object.keys(rules).map(n => form.elements[n]).filter(i => !check(i));
    if (invalid.length) { invalid[0].focus(); return false; }
    return true;
  }

  function showStatus(channel) {
    const en = lang() === 'en';
    if (channel === 'whatsapp') {
      statusTitle.textContent = en ? 'WhatsApp opened with your message.' : 'Abrimos WhatsApp con tu mensaje.';
      statusBody.textContent = en
        ? 'Press Send in WhatsApp so it reaches us. If it did not open, copy the message and send it to +52 312 200 7068.'
        : 'Presiona Enviar en WhatsApp para que nos llegue. Si no se abrió, copia el mensaje y mándalo al +52 312 200 7068.';
      copyText.textContent = '+52 312 200 7068';
    } else {
      statusTitle.textContent = en ? 'Gmail opened with your message.' : 'Abrimos Gmail con tu mensaje.';
      statusBody.textContent = en
        ? `Press Send in Gmail so it reaches us. If you don't use Gmail, copy the message and email it to ${EMAIL}.`
        : `Presiona Enviar en Gmail para que nos llegue. Si no usas Gmail, copia el mensaje y envíalo a ${EMAIL}.`;
      copyText.textContent = EMAIL;
    }
    status.classList.add('is-visible');
  }

  [waLink, mailLink].forEach(link => {
    link.addEventListener('click', e => {
      canal = link.dataset.send;
      updateLinks();
      if (!validateAll()) { e.preventDefault(); return; }
      // Deja que el enlace abra WhatsApp/Gmail en otra pestaña y muestra la guía
      setTimeout(() => showStatus(link.dataset.send), 150);
    });
  });

  // Enter dentro del formulario: valida y dirige al botón de WhatsApp
  form.addEventListener('submit', e => {
    e.preventDefault();
    canal = 'whatsapp'; if (validateAll()) { updateLinks(); waLink.focus(); }
  });

  /* ---------- Copiar (mensaje, correo, número) ---------- */
  async function copy(text, btn) {
    const done = () => {
      const old = btn.dataset.label || btn.innerHTML;
      btn.dataset.label = old;
      btn.textContent = lang() === 'en' ? 'Copied' : 'Copiado';
      setTimeout(() => { btn.innerHTML = btn.dataset.label; }, 1800);
    };
    try { await navigator.clipboard.writeText(text); done(); }
    catch (err) {
      // Respaldo: selecciona el texto para copiarlo a mano
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;left:0;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e2) { /* el visitante puede copiar a mano */ }
      ta.remove();
    }
  }
  copyMsgBtn.addEventListener('click', () => copy(compose().text, copyMsgBtn));
  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy, b)));
})();
