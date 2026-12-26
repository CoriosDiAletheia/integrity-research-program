// Publica la versión del servidor que está en esta carpeta: corre las pruebas, pide confirmar,
// la sube a Cloudflare y comprueba que responda. No cambia llaves, clientes ni pagos.
import { spawnSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import path from 'node:path';
import readline from 'node:readline/promises';
import { preparar, servidor, wrangler } from './preparar.mjs';
preparar();
console.log('1/3  Probando el servidor...');
const p = spawnSync(process.execPath, ['--test', '--no-warnings', 'test/api.test.js', 'test/gestion.test.js', 'test/recurrentes.test.js'], { cwd: servidor, encoding: 'utf8' });
if (p.status !== 0) { console.error((p.stdout || '').slice(-1500) + '\nUna prueba falló, así que no publiqué nada.'); process.exit(1); }
console.log('     Todas las pruebas pasan.');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const si = (await rl.question('2/3  ¿Publicar esta versión en Cloudflare? Escribe SI y pulsa Enter: ')).trim().toUpperCase(); rl.close();
if (si !== 'SI' && si !== 'SÍ') { console.log('Cancelado. No cambié nada.'); process.exit(0); }
const d = spawnSync(process.execPath, [wrangler, 'deploy'], { cwd: servidor, encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (d.status !== 0) { console.error('Cloudflare no aceptó la publicación; sigue activa la versión anterior.\n' + ((d.stderr || '') + (d.stdout || '')).slice(-1200)); process.exit(1); }
console.log('3/3  Comprobando que responda...');
const api = (readFileSync(path.join(servidor, '../assets/js/main.js'), 'utf8').match(/apiBase: '([^']+)'/) || [])[1];
let bien = false;
for (let i = 0; api && i < 6 && !bien; i++) { try { bien = (await (await fetch(api + '/api/salud')).json()).ok === true; } catch { /* reintenta */ } if (!bien) await new Promise(r => setTimeout(r, 2000)); }
console.log(bien ? '\nListo. El servidor nuevo ya está funcionando. Entra al panel y abre la pestaña Ajustes.' : '\nSe publicó, pero no pude comprobar que responda. Abre el panel y revisa la pestaña Ajustes.');
