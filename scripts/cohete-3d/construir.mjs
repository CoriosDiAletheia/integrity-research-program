// Arma assets/js/cohete.js a partir de scripts/cohete-3d/src. Uso, en la raíz del proyecto:
//   npm install && npm run cohete
import { build } from 'esbuild'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), raiz = path.resolve(aqui, '../..');
await build({ entryPoints: [path.join(aqui, 'src/escena.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'none', nodePaths: [path.join(raiz, 'node_modules')], outfile: path.join(raiz, 'assets/js/cohete.js'), banner: { js: '/* Hero 3D de Integrity. Codigo fuente: scripts/cohete-3d/src. Incluye three.js (licencia MIT). */' } });
console.log('Listo: assets/js/cohete.js. Sube el numero de ?v= en assets/js/space.js para que los navegadores lo recarguen.');
