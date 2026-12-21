// Deja listas las herramientas: instala lo necesario la primera vez y pide iniciar sesión en Cloudflare si hace falta.
import { spawnSync } from 'node:child_process'; import { statSync } from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const servidor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const wrangler = path.join(servidor, 'node_modules/wrangler/bin/wrangler.js');
const existe = (f) => { try { statSync(f); return true; } catch { return false; } };
export function preparar() {
  if (!existe(wrangler)) {
    console.log('Primera vez en esta carpeta: instalando lo necesario (1 a 3 minutos, necesita internet)...\n');
    const r = spawnSync('npm install --no-audit --no-fund', { cwd: servidor, stdio: 'inherit', shell: true });
    if (r.status !== 0 || !existe(wrangler)) { console.error('\nNo se pudo instalar. Revisa tu internet y que Node.js esté instalado (https://nodejs.org), y vuelve a intentarlo.'); process.exit(1); }
    console.log('\nInstalación lista.\n');
  }
  const yo = spawnSync(process.execPath, [wrangler, 'whoami'], { cwd: servidor, encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
  if (yo.status !== 0 || /not authenticated|no has iniciado/i.test(yo.stdout + yo.stderr)) {
    console.log('Hay que iniciar sesión en Cloudflare: se abrirá tu navegador; autoriza y vuelve a esta ventana.\n');
    const l = spawnSync(process.execPath, [wrangler, 'login'], { cwd: servidor, stdio: 'inherit' });
    if (l.status !== 0) { console.error('No se completó el inicio de sesión. Vuelve a intentarlo.'); process.exit(1); }
  }
}
