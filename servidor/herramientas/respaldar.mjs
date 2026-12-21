// Descarga una copia de la base de datos de clientes (Cloudflare D1 "integrity") a tu computadora.
// Solo lee: no cambia nada en el servidor. Los respaldos quedan FUERA del proyecto para que nunca se suban a GitHub.
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const servidor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.resolve(servidor, '../../integrity-respaldos');
const wrangler = path.join(servidor, 'node_modules/wrangler/bin/wrangler.js');
try { statSync(wrangler); } catch { console.error('Falta instalar las herramientas: abre una terminal en la carpeta "servidor" y corre  npm install'); process.exit(1); }
mkdirSync(destino, { recursive: true });
const hoy = new Date().toISOString().slice(0, 10);
const archivo = path.join(destino, `integrity-${hoy}.sql`);
console.log('Descargando la base de datos...');
const r = spawnSync(process.execPath, [wrangler, 'd1', 'export', 'integrity', '--remote', '--output', archivo], { cwd: servidor, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (r.status !== 0) { console.error('No se pudo descargar. Si dice que no has iniciado sesion, corre  npx wrangler login  en la carpeta "servidor".\n' + (r.stderr || '').slice(-600)); process.exit(1); }
console.log(`Listo: ${archivo} (${Math.round(statSync(archivo).size / 1024)} KB)`);
// Conserva los 12 respaldos más recientes.
const viejos = readdirSync(destino).filter(f => /^integrity-\d{4}-\d{2}-\d{2}\.sql$/.test(f)).sort().slice(0, -12);
for (const f of viejos) rmSync(path.join(destino, f));
if (viejos.length) console.log(`Borré ${viejos.length} respaldo(s) viejo(s); quedan los 12 más recientes.`);
console.log('Ese archivo tiene datos personales de tus clientes: guárdalo en un lugar privado (no lo compartas).');
