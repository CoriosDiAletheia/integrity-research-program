# Seguridad del sistema de clientes

## Llaves y secretos
- **Ninguna llave está en el repositorio.** Las llaves viven como *secrets* de Cloudflare (`npx wrangler secret put …`). Para desarrollo local van en `servidor/.dev.vars`, que está en `.gitignore`.
- Nunca pegues una llave en un chat, correo o captura. Si una llave se filtra: Stripe → Desarrolladores → Llaves → **Revocar**, y vuelve a subir la nueva con `wrangler secret put`.
- **Contraseña del panel:** se elige en `admin.html` → Ajustes (mínimo 12 caracteres). En la base solo queda su huella: PBKDF2-SHA256 con sal, calculada sobre un HMAC con `SESSION_SECRET`. Con una copia de la base no se puede ni probar contraseñas.
- Al entrar, el servidor da una sesión firmada de 12 horas que vive solo en la pestaña abierta (`sessionStorage`). Cambiar la contraseña o pulsar “Cerrar las demás sesiones” invalida todas las anteriores.
- `ADMIN_TOKEN` (24 caracteres o más) es la llave inicial y de recuperación: **siempre abre el panel**, así que cuídala igual que la contraseña. Para cambiarla: Cloudflare → `integrity-api` → Settings → Variables and Secrets.

## Panel
- Bloqueo progresivo por IP (5 fallos → 5 min, se duplica hasta 24 h) y bloqueo general (30 fallos en 15 min → solo entra `ADMIN_TOKEN` durante 15 min). Los intentos ya bloqueados no se cuentan ni llenan el historial.
- Turnstile opcional en la entrada (`PANEL_TURNSTILE`), aviso por correo de cada entrada y bloqueo (`AVISO_ENTRADAS`).
- Historial de cambios (quién, cuándo, antes y después) y de entradas, en la tabla `historial`; las entradas se borran solas a los 90 días.
- La web nunca manda SQL: cada cambio pasa por una ruta con campos fijos que el servidor valida. Borrar pide confirmación escrita y lo ya cobrado en Stripe no se toca.

## Pagos
- La tarjeta nunca toca el sitio ni el servidor (Stripe Checkout).
- El monto sale de la base de datos, no del navegador.
- El webhook solo acepta avisos con firma válida de Stripe y compara el monto pagado con el esperado.
- Una liga solo tiene una sesión de Stripe abierta a la vez; las sesiones viejas se cierran al cambiar el monto, cancelar o marcar pagado a mano. Un segundo cobro se detecta y genera alerta.

## Portal de clientes
- Sin contraseñas: enlace mágico firmado (HMAC-SHA256) que vale **por tiempo**: 30 días si lo generas desde el panel, 15 minutos si se pide por correo. Mientras esté vigente se puede abrir varias veces, así que quien lo tenga puede entrar: mándalo solo al cliente.
- El enlace apunta a la **cuenta** del cliente, no a su correo: si corriges el correo, sigue sirviendo, y nunca abre la cuenta de otra persona. Un cliente tiene un solo portal con todos sus proyectos; el enlace de un proyecto solo decide cuál se muestra primero.
- ¿Mandaste un enlace a quien no era? Panel → Clientes → **Anular sus enlaces**: dejan de servir todos sus enlaces y sesiones al instante.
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
- `aviso-de-privacidad.html` y `terminos.html` son la versión vigente, revisada y aprobada por Integrity el 21 de diciembre de 2026.

## Revisión periódica
- Cada 3 meses: actualizar dependencias (`npm outdated` en `servidor/`) y correr `npm test`.
- Revisar en Stripe → Desarrolladores → Webhooks que no haya entregas fallidas.
