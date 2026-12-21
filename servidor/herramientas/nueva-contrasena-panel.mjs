// Crea una contraseña NUEVA para el panel (admin.html) y la copia al portapapeles.
// La anterior deja de servir. No toca pagos, clientes ni llaves de Stripe.
import { spawnSync } from 'node:child_process'; import { randomBytes } from 'node:crypto'; import { statSync } from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import readline from 'node:readline/promises';
const servidor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wrangler = path.join(servidor, 'node_modules/wrangler/bin/wrangler.js');
try { statSync(wrangler); } catch { console.error('Falta instalar las herramientas: abre una terminal en la carpeta "servidor" y corre  npm install'); process.exit(1); }
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const si = (await rl.question('Esto reemplaza la contraseña del panel; la anterior dejará de servir. Escribe SI y pulsa Enter para seguir: ')).trim().toUpperCase();
rl.close();
if (si !== 'SI' && si !== 'SÍ') { console.log('Cancelado. No cambié nada.'); process.exit(0); }
const clave = randomBytes(30).toString('base64url');
const r = spawnSync(process.execPath, [wrangler, 'secret', 'bulk'], { cwd: servidor, input: JSON.stringify({ ADMIN_TOKEN: clave }), encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (r.status !== 0) { console.error('Cloudflare no aceptó el cambio; la contraseña anterior sigue igual.\n' + (r.stderr || '').slice(-600)); process.exit(1); }
spawnSync('powershell.exe', ['-NoProfile', '-Command', '$input | Set-Clipboard'], { input: clave });
console.log('\nListo. La contraseña nueva ya está copiada: pégala en el panel con Ctrl+V.');
console.log('Guárdala en tu gestor de contraseñas. No la mandes por chat ni por correo.');
