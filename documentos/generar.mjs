#!/usr/bin/env node
// Llena una plantilla LaTeX de documentos/plantillas con datos y la compila a PDF.
//
//   node documentos/generar.mjs --muestra todos          → compila los 6 documentos con datos inventados
//   node documentos/generar.mjs --muestra cotizacion     → solo uno
//   node documentos/generar.mjs --documento doc_X --api https://...   (lo usa GitHub Actions)
//        Descarga los datos de la API con DOCS_SECRET (variable de entorno), compila y sube el PDF.
//        Nunca imprime los datos: el registro de GitHub es público.
//
// Marcas en las plantillas:
//   <<campo.sub>>          texto con caracteres especiales de LaTeX ya escapados
//   <<#lista>> … <</lista>>    repite el bloque por cada elemento (dentro se usan sus campos)
//   <<?campo>> … <</?campo>>   el bloque solo aparece si el campo tiene algo
//   <<^campo>> … <</^campo>>   el bloque solo aparece si el campo está vacío
//   <<@campo>>             dirección web para \url{} (si trae caracteres raros, se omite)

import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
export const TIPOS = ['cotizacion', 'contrato', 'anexo-b', 'bienvenida', 'nota-de-cobro', 'entrega'];

export function escapar(v) {
  return String(v ?? '')
    .replace(/\\/g, '\u0000')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/\u0000/g, '\\textbackslash{}')
    .replace(/\r?\n\s*\r?\n/g, '\\par ')
    .replace(/\r?\n/g, ' ')
    .replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

const buscar = (ctx, ruta) => {
  for (const c of ctx) {
    const v = ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), c);
    if (v !== undefined) return v;
  }
  return undefined;
};
const tiene = (v) => Array.isArray(v) ? v.length > 0 : v != null && v !== false && String(v).trim() !== '';

export function rellenar(plantilla, datos) {
  const pasar = (texto, ctx) => {
    texto = texto.replace(/<<#([\w.-]+)>>([\s\S]*?)<<\/\1>>|<<([?^])([\w.-]+)>>([\s\S]*?)<<\/\3\4>>/g, (_, rl, cl, t, rc, cc) => {
      const tipo = rl ? '#' : t, ruta = rl || rc, cuerpo = rl ? cl : cc;
      const v = buscar(ctx, ruta);
      if (tipo === '#') return (Array.isArray(v) ? v : []).map(el => pasar(cuerpo, [el, ...ctx])).join('');
      if (tipo === '?') return tiene(v) ? pasar(cuerpo, ctx) : '';
      return tiene(v) ? '' : pasar(cuerpo, ctx);
    });
    return texto.replace(/<<(@?)([\w.-]+)>>/g, (_, url, ruta) => {
      const v = buscar(ctx, ruta);
      if (url) return /^https:\/\/[A-Za-z0-9._~:/?=&+\-]+$/.test(String(v || '')) ? String(v) : '';
      return escapar(v);
    });
  };
  const salida = pasar(plantilla, [datos]);
  const resto = salida.match(/<<[^>]*>>/);
  if (resto) throw new Error('Marca sin cerrar en la plantilla: ' + resto[0]);
  return salida;
}

function motor() {
  for (const m of ['tectonic', 'xelatex']) {
    try { execFileSync(m, ['--version'], { stdio: 'ignore' }); return m; } catch { /* sigue */ }
  }
  throw new Error('No hay tectonic ni xelatex instalados.');
}

/** Compila un tipo de documento con sus datos y devuelve los bytes del PDF. Silencioso salvo error. */
export function compilar(tipo, datos) {
  if (!TIPOS.includes(tipo)) throw new Error('Tipo desconocido: ' + tipo);
  const dir = mkdtempSync(join(tmpdir(), 'irp-doc-'));
  try {
    copyFileSync(join(AQUI, 'integrity.cls'), join(dir, 'integrity.cls'));
    copyFileSync(join(AQUI, 'logo.pdf'), join(dir, 'logo.pdf'));
    const tex = rellenar(readFileSync(join(AQUI, 'plantillas', `${tipo}.tex`), 'utf8'), datos);
    writeFileSync(join(dir, 'doc.tex'), tex);
    const m = motor();
    const correr = (prog, args) => execFileSync(prog, args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 });
    try {
      if (m === 'tectonic') correr('tectonic', ['--chatter', 'minimal', '--keep-logs', 'doc.tex']);
      else for (let i = 0; i < 2; i++) correr('xelatex', ['-interaction=nonstopmode', '-halt-on-error', 'doc.tex']);
    } catch (e) {
      const log = existsSync(join(dir, 'doc.log')) ? readFileSync(join(dir, 'doc.log'), 'utf8') : String(e.stderr || e.message);
      const err = new Error('LaTeX no pudo compilar ' + tipo);
      err.detalle = log.split('\n').filter(l => /^!|^l\.\d+|Error/.test(l)).slice(0, 12).join('\n') || log.slice(-1500);
      throw err;
    }
    return readFileSync(join(dir, 'doc.pdf'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function desdeApi(id, api) {
  const secreto = process.env.DOCS_SECRET;
  if (!secreto) throw new Error('Falta DOCS_SECRET.');
  if (!/^doc_[A-Za-z0-9_-]{16,40}$/.test(id) || !(/^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/.test(api) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(api))) throw new Error('Documento o API no válidos.');
  const base = api.replace(/\/+$/, '');
  const cab = { authorization: `Bearer ${secreto}` };
  const r = await fetch(`${base}/api/docs/${id}/datos`, { headers: cab });
  if (!r.ok) throw new Error(`La API respondió ${r.status} al pedir los datos.`);
  const { tipo, datos } = await r.json();
  let pdf;
  try { pdf = compilar(tipo, datos); }
  catch (e) {
    await fetch(`${base}/api/docs/${id}/error`, { method: 'POST', headers: { ...cab, 'content-type': 'application/json' }, body: JSON.stringify({ error: `${e.message}\n${e.detalle || ''}` }) }).catch(() => {});
    throw new Error(e.message); // sin el detalle: puede traer texto del cliente
  }
  const s = await fetch(`${base}/api/docs/${id}/pdf`, { method: 'PUT', headers: { ...cab, 'content-type': 'application/pdf' }, body: pdf });
  if (!s.ok) throw new Error(`La API respondió ${s.status} al subir el PDF.`);
  console.log(`PDF de ${tipo} entregado (${Math.round(pdf.length / 1024)} KB).`);
}

function muestras(cual, salida) {
  const datos = JSON.parse(readFileSync(join(AQUI, 'muestras', 'ejemplo.json'), 'utf8'));
  const tipos = cual === 'todos' ? TIPOS : [cual];
  for (const t of tipos) {
    const pdf = compilar(t, { ...datos, tipo: t });
    const destino = join(salida, `${t}.pdf`);
    writeFileSync(destino, pdf);
    console.log(`${destino} (${Math.round(pdf.length / 1024)} KB)`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const arg = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  try {
    if (arg('--muestra')) muestras(arg('--muestra'), arg('--salida') || process.cwd());
    else if (arg('--documento')) await desdeApi(arg('--documento'), arg('--api'));
    else { console.log('Uso: --muestra todos|TIPO [--salida DIR]  o  --documento ID --api URL'); process.exit(2); }
  } catch (e) {
    console.error(e.message);
    if (e.detalle && arg('--muestra')) console.error(e.detalle);
    process.exit(1);
  }
}
