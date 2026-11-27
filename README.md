# Integrity Research Program — Sitio web

Sitio estático, bilingüe (ES/EN), sin dependencias ni proceso de compilación. Todo lo necesario está dentro de esta carpeta, fotos incluidas; lo único externo son las tipografías de Google Fonts.

## Ver en local

```bash
node serve.mjs
```

Abre http://localhost:4173. También puedes subir la carpeta tal cual a cualquier hosting estático (Netlify, Vercel, GitHub Pages, Cloudflare Pages).

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Inicio: hero con topografía animada y trayectoria 0 → 100 km, servicios, proyectos, metodología, principios |
| `nosotros.html` | Origen, manifiesto, misión y visión, cuatro horizontes, identidad, compromiso social |
| `servicios.html` | 7 servicios con rangos de precio, entregables, ejemplos de alcance y proceso de contratación |
| `proyectos.html` | GloCo y Ad Astra con escala de altitud que sigue el desplazamiento |
| `blog.html` / `articulo.html?p=…` | Bitácora; los artículos viven en `assets/js/posts.js` |
| `contacto.html` | Formulario con validación (modo demostración) |
| `assets/css/styles.css` | Sistema de diseño (tokens, componentes, animaciones) |
| `assets/js/main.js` | Encabezado y pie compartidos, idioma, animaciones de entrada, menú |
| `assets/js/topo.js` | Curvas de nivel generativas en canvas + trayectoria del hero |

## Pendientes antes de publicar

- **Datos de contacto**: integrity.innovate@gmail.com y +52 624 191 6867, centralizados en `CONFIG` al inicio de `assets/js/main.js`. El número abre WhatsApp (wa.me) y el correo abre Gmail en la web, porque `mailto:` falla dentro de la vista publicada.
- **Formulario**: el sitio no tiene servidor, así que el formulario arma la solicitud y la abre ya escrita en WhatsApp o en Gmail, dirigida a Integrity; el visitante presiona "Enviar" ahí. Si algún día se aloja fuera de claude.ai, se puede añadir un servicio de formularios (p. ej. Formspree) en `assets/js/contact.js` para recibir correos sin ese paso.
- **Publicación**: https://claude.ai/artifact/EhnEzMjhgwvikw5o6En4i7 (para republicar, publicar de nuevo `sitio-web/index.html` con los mismos archivos).
- **Respaldo**: `respaldos/sitio-web_2026-11-09_2030.zip` (versión anterior a estos cambios).
- **Fotografías**: 21 fotos de Unsplash (licencia Unsplash) guardadas localmente en `assets/img/fotos/` como WebP (~4.3 MB en total; cada página carga solo las suyas, en diferido). La lista y su uso está en `assets/img/fotos/CREDITOS.md`. Para producción conviene reemplazarlas por fotografía propia de GloCo, Ad Astra y el laboratorio.
- **Ejemplos de alcance** en Servicios: están marcados como escenarios ilustrativos, no como casos reales.

## Idiomas

Cada texto existe dos veces, con `lang="es"` y `lang="en"`; el CSS muestra solo el idioma activo. El selector ES/EN guarda la preferencia en el navegador, y `?lang=en` en la URL fuerza inglés.

## Rendimiento y accesibilidad

- La topografía se dibuja a ~25 fps, se pausa fuera de pantalla o con la pestaña oculta, baja su resolución si el dispositivo es lento y queda como imagen estática con "reducir movimiento".
- Las animaciones solo usan `transform`, `opacity` y `clip-path`. Las imágenes son responsivas, con carga diferida y dimensiones reservadas.
- Incluye enlace para saltar al contenido, foco visible, navegación por teclado, menú móvil con Escape y transiciones entre páginas (View Transitions) donde el navegador las soporta.
