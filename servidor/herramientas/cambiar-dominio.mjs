// Cambia la dirección del sitio en todos los archivos que la llevan escrita (vistas previas al compartir,
// buscadores, correos y servidor de cobros). No toca textos, diseño, llaves, clientes ni pagos.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process'; import readline from 'node:readline/promises';

const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.resolve(aqui, '../..'), toml = path.join(raiz, 'servidor/wrangler.toml');
const lee = (f) => readFileSync(f, 'utf8'), valor = (t, k) => (t.match(new RegExp(`^${k} = "([^"]*)"`, 'm')) || [])[1] || '';

/** "Integrity.com.mx/" → "https://integrity.com.mx". Devuelve null si no parece una dirección. */
export function normaliza(entrada) {
  let u; try { u = new URL(/^https?:\/\//i.test(entrada.trim()) ? entrada.trim() : 'https://' + entrada.trim()); } catch { return null; }
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(u.hostname) || u.username || u.port) return null;
  return 'https://' + u.hostname + u.pathname.replace(/\/+$/, '');
}

/** Reescribe los archivos y devuelve cuántos cambió. */
export function cambia(nueva, carpeta = raiz) {
  const cfg = path.join(carpeta, 'servidor/wrangler.toml'), t = lee(cfg), vieja = valor(t, 'SITE_URL'), hoy = new Date().toISOString().slice(0, 10);
  const u = new URL(nueva), base = u.hostname.replace(/^www\./, ''), corta = base.split('.').length === 2 || /^[^.]+\.(com|org|net|edu|gob)\.[a-z]{2}$/.test(base);
  // Se aceptan la dirección nueva, su versión con www y la anterior (para que nada se corte durante la mudanza)
  const origenes = [...new Set([u.origin, ...(corta ? ['https://' + base, 'https://www.' + base] : []), ...valor(t, 'SITE_ORIGIN').split(',').map(x => x.trim()).filter(Boolean)])];
  writeFileSync(cfg, t.replace(/^SITE_URL = "[^"]*"/m, `SITE_URL = "${nueva}"`).replace(/^SITE_ORIGIN = "[^"]*"/m, `SITE_ORIGIN = "${origenes.join(',')}"`).replace(/^(EMAIL_FROM = "[^"<]*<[^@"]+@)[^>"]+(>")/m, `$1${base}$2`));
  const lista = [...readdirSync(carpeta).filter(f => /\.html$|^sitemap\.xml$|^robots\.txt$/.test(f)), ...readdirSync(path.join(carpeta, 'plantillas/correos')).map(f => 'plantillas/correos/' + f)];
  let n = 1;
  for (const f of lista) {
    const p = path.join(carpeta, f), a = lee(p);
    let b = a.split(vieja + '/').join(nueva + '/');
    if (f === 'sitemap.xml') b = b.replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${hoy}</lastmod>`);
    if (b !== a) { writeFileSync(p, b); n++; }
  }
  return { vieja, n, origenes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('Dirección actual del sitio: ' + valor(lee(toml), 'SITE_URL') + '\n');
  const nueva = normaliza(await rl.question('Escribe la dirección nueva (ejemplo: midominio.com) y pulsa Enter: '));
  if (!nueva) { console.log('\nEso no parece una dirección válida. No cambié nada.'); process.exit(1); }
  const si = (await rl.question(`\nEl sitio quedará en ${nueva}\nEscribe SI y pulsa Enter para seguir: `)).trim().toUpperCase();
  if (si !== 'SI' && si !== 'SÍ') { console.log('Cancelado. No cambié nada.'); process.exit(0); }
  const r = cambia(nueva); console.log(`\nListo: actualicé ${r.n} archivos.`);
  const pub = (await rl.question('\n¿Publicar también el servidor de cobros con la dirección nueva? Hazlo cuando el sitio ya abra en su dominio.\nEscribe SI para publicarlo ahora, o Enter para dejarlo para después: ')).trim().toUpperCase(); rl.close();
  if (pub === 'SI' || pub === 'SÍ') spawnSync(process.execPath, [path.join(aqui, 'publicar.mjs')], { stdio: 'inherit' });
  else console.log('\nCuando el sitio abra en su dominio, haz doble clic en PUBLICAR SERVIDOR.cmd.');
  console.log('\nFalta subir el contenido de esta carpeta a tu hosting. En Stripe, cambia el sitio web en Configuración > Datos públicos.');
}
