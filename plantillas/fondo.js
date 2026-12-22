// Fondo de epiciclos detrás de la hoja (solo en pantalla; no se imprime).
// Reutiliza assets/js/space.js. Al abrir el archivo desde el disco, sin servidor, el documento se ve igual pero sin animación.
(async function () {
  'use strict';
  try {
    const svg = await (await fetch('../assets/img/logo-mark.svg')).text();
    const [bot, top] = svg.match(/ d="([^"]+)"/)[1].split(/(?=M)/);
    window.IRP_LOGO = { LOGO: { top, bot } };
    const s = document.createElement('script');
    s.src = '../assets/js/space.js?v=17';
    document.body.append(s);
  } catch (_) { /* sin fondo animado */ }
})();
