/* Llena el contrato o la nota con los datos que manda el panel (admin.html, pestaña Documentos).
   El panel deja los datos en localStorage con un id de un solo uso; aquí se pasan a sessionStorage
   (sobreviven a recargar, se borran al cerrar la pestaña) y se quitan de localStorage.
   Todo se pinta con textContent. Sin ?doc=… la plantilla queda en blanco para llenarla a mano. */
(function () {
  'use strict';
  const id = new URLSearchParams(location.search).get('doc') || '';
  if (!/^[a-z0-9]{8,40}$/.test(id)) return;

  let d = null;
  try {
    const k = 'irp-doc:' + id;
    const crudo = localStorage.getItem(k) || sessionStorage.getItem(k);
    if (crudo) { sessionStorage.setItem(k, crudo); localStorage.removeItem(k); d = JSON.parse(crudo); }
  } catch (_) { d = null; }

  const vacio = (v) => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);

  function barra(texto, conBoton) {
    const aviso = document.querySelector('.aviso-borrador');
    if (!aviso) return;
    aviso.classList.add('barra-doc');
    const p = document.createElement('p');
    p.textContent = texto;
    aviso.replaceChildren(p);
    if (conBoton) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Imprimir o guardar PDF';
      b.addEventListener('click', () => window.print());
      aviso.append(b);
    }
  }

  function llenar() {
    if (!d || typeof d !== 'object') {
      return barra('Este documento ya no está disponible en esta pestaña. Vuelve a generarlo desde el panel.', false);
    }
    document.querySelectorAll('[data-si]').forEach(n => { if (vacio(d[n.dataset.si])) n.remove(); });
    document.querySelectorAll('[data-c]').forEach(n => {
      const v = d[n.dataset.c];
      if (vacio(v)) return;
      n.textContent = String(v);
      n.classList.remove('campo');
    });
    document.querySelectorAll('[data-lista]').forEach(ul => {
      const v = d[ul.dataset.lista];
      if (!Array.isArray(v) || !v.length) return;
      ul.replaceChildren(...v.map(t => { const li = document.createElement('li'); li.textContent = String(t); return li; }));
    });
    document.querySelectorAll('[data-filas]').forEach(tb => {
      const v = d[tb.dataset.filas];
      if (!Array.isArray(v) || !v.length) return;
      const clases = [...(tb.closest('table')?.querySelectorAll('thead th') || [])].map(th => th.className);
      tb.replaceChildren(...v.map(fila => {
        const tr = document.createElement('tr');
        [].concat(fila).forEach((celda, i) => {
          const td = document.createElement('td');
          td.textContent = String(celda);
          if (clases[i]) td.className = clases[i];
          tr.append(td);
        });
        return tr;
      }));
    });
    const marcas = Array.isArray(d.marcas) ? d.marcas : [];
    document.querySelectorAll('[data-marca]').forEach(n => n.classList.toggle('marcada', marcas.includes(n.dataset.marca)));
    if (d.titulo_doc) document.title = (d.prueba ? 'PRUEBA · ' : '') + String(d.titulo_doc);
    if (d.prueba) { // datos inventados desde el panel: la marca se repite en cada hoja impresa
      const m = document.createElement('div'); m.className = 'sello-prueba'; m.textContent = 'Prueba'; const p = document.createElement('p'); p.className = 'pie-prueba mono'; p.textContent = 'DOCUMENTO DE PRUEBA · DATOS INVENTADOS · SIN VALIDEZ';
      document.querySelector('main').append(m, p);
    }

    const faltan = document.querySelectorAll('main .campo').length;
    barra(faltan
      ? 'Documento generado desde el panel. Quedan ' + faltan + ' datos en verde por completar: llénalos en el panel y vuelve a generarlo, o escríbelos a mano después de imprimir.'
      : d.prueba ? 'Documento de prueba con datos inventados. Sirve para ver cómo queda la hoja; no lo mandes a nadie.' : 'Documento generado desde el panel. Revísalo y guárdalo como PDF.', true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', llenar); else llenar();
})();
