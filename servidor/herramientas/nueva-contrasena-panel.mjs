// Crea una LLAVE INICIAL nueva (ADMIN_TOKEN) para el panel y la copia al portapapeles.
// Sirve para recuperar el acceso si olvidaste tu contraseña. Tu contraseña propia (la que elegiste
// en Ajustes) no cambia con esto: cámbiala en el panel. No toca pagos, clientes ni llaves de Stripe.
import { spawnSync } from 'node:child_process'; import { randomBytes } from 'node:crypto';
import readline from 'node:readline/promises';
import { preparar, servidor, wrangler } from './preparar.mjs';
preparar();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const si = (await rl.question('Esto reemplaza la llave inicial del panel; la llave anterior dejará de servir. Escribe SI y pulsa Enter para seguir: ')).trim().toUpperCase();
rl.close();
if (si !== 'SI' && si !== 'SÍ') { console.log('Cancelado. No cambié nada.'); process.exit(0); }
const clave = randomBytes(30).toString('base64url');
const r = spawnSync(process.execPath, [wrangler, 'secret', 'bulk'], { cwd: servidor, input: JSON.stringify({ ADMIN_TOKEN: clave }), encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (r.status !== 0) { console.error('Cloudflare no aceptó el cambio; la llave anterior sigue igual.\n' + (r.stderr || '').slice(-600)); process.exit(1); }
spawnSync('powershell.exe', ['-NoProfile', '-Command', '$input | Set-Clipboard'], { input: clave });
console.log('\nListo. La llave nueva ya está copiada: pégala en el panel con Ctrl+V.');
console.log('Al entrar, abre Ajustes y elige tu propia contraseña. No mandes la llave por chat ni por correo.');
