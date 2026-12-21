// Copia las librerías web instaladas con npm a assets/vendor/ (el sitio no usa CDN: la CSP solo permite scripts propios).
// Uso: npm ci --ignore-scripts && npm run vendor
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const destino = new URL('../assets/vendor/', import.meta.url);
const modulos = new URL('../node_modules/', import.meta.url);
const ARCHIVOS = [
  'gsap/dist/gsap.min.js',
  'gsap/dist/ScrollTrigger.min.js',
  'gsap/dist/SplitText.min.js',
  'gsap/dist/DrawSVGPlugin.min.js',
  'lenis/dist/lenis.min.js'
];

mkdirSync(destino, { recursive: true });
for (const a of ARCHIVOS) copyFileSync(new URL(a, modulos), new URL(a.split('/').pop(), destino));

const version = (n) => JSON.parse(readFileSync(new URL(`${n}/package.json`, modulos), 'utf8')).version;
writeFileSync(new URL('LEEME.md', destino), `# Librerías de terceros

Copiadas de npm con \`npm run vendor\`; no editar a mano.

| Librería | Versión | Para qué | Licencia |
|---|---|---|---|
| [GSAP](https://gsap.com) + ScrollTrigger, SplitText, DrawSVG | ${version('gsap')} | Animaciones de pago, portal y panel | [Estándar, sin costo](https://gsap.com/standard-license) |
| [Lenis](https://github.com/darkroomengineering/lenis) | ${version('lenis')} | Desplazamiento suave | MIT |
`);
console.log('assets/vendor/ actualizado');
