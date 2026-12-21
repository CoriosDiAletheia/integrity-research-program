# Seguridad del sistema de clientes

## Llaves y secretos
- **Ninguna llave está en el repositorio.** Las llaves viven como *secrets* de Cloudflare (`npx wrangler secret put …`). Para desarrollo local van en `servidor/.dev.vars`, que está en `.gitignore`.
- Nunca pegues una llave en un chat, correo o captura. Si una llave se filtra: Stripe → Desarrolladores → Llaves → **Revocar**, y vuelve a subir la nueva con `wrangler secret put`.
- `ADMIN_TOKEN` es la contraseña del panel interno: mínimo 24 caracteres aleatorios. El panel la guarda solo en la pestaña abierta (`sessionStorage`) y se borra al cerrarla.

## Pagos
- La tarjeta nunca toca el sitio ni el servidor (Stripe Checkout).
- El monto sale de la base de datos, no del navegador.
- El webhook solo acepta avisos con firma válida de Stripe y compara el monto pagado con el esperado.

## Portal de clientes
- Sin contraseñas: enlace mágico firmado (HMAC-SHA256) de **un solo uso**, que caduca en 15 minutos (72 horas si lo generas desde el panel).
- El enlace va después de `#`, así que no se manda a ningún servidor ni queda en registros; la página lo borra de la barra al entrar.
- La respuesta de “te mandamos el enlace” es igual exista o no el correo, para que nadie averigüe quién es cliente.
- Sesión de 7 días firmada. Si cambias `SESSION_SECRET`, se cierran todas las sesiones.
- Límite de 20 peticiones por minuto por IP en acceso, pagos e intentos fallidos de entrar al panel.
- **Turnstile** de Cloudflare (alternativa a captcha, gratis) protege el formulario de acceso contra robots.

## Navegador
- Las páginas nuevas llevan **Content-Security-Policy** (lista de orígenes permitidos para scripts, estilos y conexiones) en una etiqueta `<meta>`. El script de idioma en línea está permitido por su huella SHA-256; si lo cambias, recalcula la huella.
- Todo lo que viene del servidor se pinta como texto (`textContent`), nunca como HTML, para evitar inyección de código.
- Solo se siguen ligas a `stripe.com` por `https`.
- La API solo acepta llamadas del origen del sitio (CORS).
- GitHub Pages no permite cabeceras propias. El archivo `_headers` aplica cabeceras de seguridad completas (incluida la que impide meter el sitio en un iframe) si algún día pasas el sitio a Cloudflare Pages.

## Datos personales (LFPDPPP)
- Se guarda lo mínimo: nombre, correo, organización, teléfono opcional, datos fiscales si los capturan y el estado de pagos.
- La medición es anónima, sin cookies ni IP.
- `aviso-de-privacidad.html` y `terminos.html` son borradores: revisarlos con abogado y completar domicilio y RFC antes de publicar.

## Revisión periódica
- Cada 3 meses: actualizar dependencias (`npm outdated` en `servidor/`) y correr `npm test`.
- Revisar en Stripe → Desarrolladores → Webhooks que no haya entregas fallidas.
