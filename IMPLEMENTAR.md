# Cómo poner en marcha el sistema de clientes y cobros

Pasos en orden. Lo marcado con 🔑 solo lo puedes hacer tú. Tiempo aproximado: una tarde.
Explicación técnica en [`docs/STRIPE.md`](docs/STRIPE.md) y [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md); plantillas en [`plantillas/`](plantillas/README.md).

## Qué hay en esta rama
| Pieza | Archivo |
|---|---|
| Página de pago (tarjeta y OXXO) | `pagar.html` |
| Confirmación de pago | `pago-recibido.html` |
| Portal de clientes (avance, entregables, pagos, datos fiscales) | `portal.html` |
| Panel interno (cotizaciones con ligas de pago, proyectos, métricas) | `admin.html` |
| Guía de inicio para clientes | `guia-de-inicio.html` |
| Términos del servicio y Aviso de privacidad (versión vigente) | `terminos.html`, `aviso-de-privacidad.html` |
| Servidor (API, Stripe, webhook, correos, medición) | `servidor/` |
| Contrato, nota de cobro, correos, estrategia, calendario, analítica | `plantillas/` |
| Enlaces nuevos en el pie de página y medición anónima | `assets/js/main.js` |

## Dónde cambiar las cosas del sitio público (remaster, dic 2026)
| Qué | Dónde |
|---|---|
| Precios y plazos | Están escritos en `servicios.html`, `index.html` (tres entradas y lista de servicios), `portafolio.html`, `blog.html`, `investigaciones.html` y en los artículos dentro de `assets/js/posts.js`. Si cambia un precio, cámbialo en todos (busca, por ejemplo, `7,500`). |
| Confidencialidad y publicación | El mismo texto vive en `servicios.html#confidencialidad` y `guia-de-inicio.html#confidencialidad`. Debe decir lo mismo que `terminos.html`. |
| Un estudio nuevo | Se agrega a la lista `INVESTIGACIONES` de `assets/js/posts.js`; `investigaciones.html` y la bitácora se arman solas. Luego se añade su ficha en `proyectos.html`. De los confidenciales nunca va cliente, lugar, clave ni resultados. |
| Etapa de un proyecto | En `proyectos.html`, número `data-etapa` de cada ficha (0 pregunta, 1 diseño, 2 análisis o construcción, 3 resultado, 4 prueba en campo) y las clases `hecho` y `ahora` de su lista. |
| Un sitio nuevo en el portafolio | Captura de 1200x750 y 640x400 en `assets/img/sitios/` y una tarjeta en `portafolio.html`. Di «sitio en línea», no «cliente», si no tienes permiso. |
| Página de un reporte | Las imágenes de «Así se ve un reporte por dentro» están en `assets/investigacion/reporte/` y salen del PDF público del zinc. |
| Botón fijo de WhatsApp en celular | Función `waFijo` de `assets/js/main.js`. No sale en panel, portal, pagos ni páginas legales. |
| Película del cohete | Encabezado de `proyectos.html` (`data-cohete`); se reproduce sola. El mapa 3D de la portada (`data-mapa3d`) usa la misma escena. Las dos están en `assets/js/space.js`. |
| Demos de cada servicio | PDF e imágenes en `assets/investigacion/demos/`. Todos dicen DEMO; no quites esa marca. |
| Accesos de clientes | Lista `CLIENTES` de `assets/js/main.js` (encabezado y menú), y bloques `#clientes` en `index.html` y `contacto.html`. |
| Página del fundador | `victor-quintero.html`. Su nombre enlaza ahí desde el pie, Nosotros y los artículos. El retrato va dentro de `assets/js/retrato.js`, para que no exista como imagen descargable; ya viene recortado. |
| Portada de cada estudio | Campos `portada` y `brief` de la lista `INVESTIGACIONES` en `assets/js/posts.js`. |
| Efecto de las fotos | Bordes: `.photo-wrap` en `styles.css`. Inclinación y sombra: función `Fotos` de `space.js`. Se aplica solo a cualquier foto con `.photo-wrap`. |
| Videos de fondo | 1080p normal, `-m` en celular (720p) y `-g` en pantallas grandes (1440p) si la etiqueta lleva `data-alta`. |

Al cambiar un archivo de `assets/css` o `assets/js`, sube su número `?v=` en todas las páginas que lo usan.

Mientras `apiBase` esté vacío en `assets/js/main.js`, las páginas nuevas muestran “se está activando, escríbenos por WhatsApp” y no se mide nada. Así que fusionar esta rama sin configurar nada **no rompe el sitio**.

---

## 0. Antes de todo 🔑
1. **Stripe → identidad y depósitos:** ✅ ya verificada (revisado el 21 de diciembre): la cuenta puede cobrar y depositar a tu banco.
2. **Stripe → depósitos automáticos:** hoy están en **manual**, así que el dinero se queda en Stripe hasta que tú pidas el depósito. Si prefieres que llegue solo: Configuración → Depósitos → Diario o Semanal.
3. **Stripe → datos públicos:** logotipo, colores, teléfono y sitio ✅ ya están. Falta el **correo de soporte** (Configuración → Datos públicos). Aparece en los recibos que reciben tus clientes.
4. **Textos legales:** ✅ términos, aviso de privacidad y contrato revisados y aprobados (21 de diciembre de 2026). Tu RFC, régimen y domicilio se ponen una vez en el panel → Documentos → Mis datos.
5. **Contador:** confirma régimen, IVA, retenciones y cómo facturar el anticipo (`plantillas/facturacion-cfdi.md`).

## Actualizar un servidor que ya funciona
Doble clic en `servidor/herramientas/PUBLICAR SERVIDOR.cmd`: corre las pruebas, pide confirmar, publica y comprueba que responda. No cambia llaves, clientes ni pagos, y la tabla nueva de ajustes se crea sola.

El sitio y el servidor se pueden actualizar en cualquier orden: el panel nuevo funciona con el servidor anterior (las pestañas Clientes e Historial y los botones nuevos aparecen hasta que publiques el servidor) y al revés.

**Sin instalar nada en tu PC (opcional):** en Cloudflare → Workers & Pages → `integrity-api` → Settings → Builds puedes conectar este repositorio con `servidor` como carpeta raíz. Cada cambio en la rama que elijas publica el servidor solo.

## Gestión desde el panel y defensas (22 dic 2026)
Llega al servidor con `PUBLICAR SERVIDOR.cmd`. Las tablas nuevas (`historial`, `intentos_panel`) y la columna `es_prueba` se crean solas; no hay que correr nada en la base.

**Qué puedes cambiar desde `admin.html`** (siempre con formularios que el servidor revisa; no hay forma de escribir comandos de base de datos desde la web, a propósito):
- **Proyectos:** título, descripción, servicio, estado, avance, entregables. Botón “Borrar proyecto”, que pide escribir el código para confirmar.
- **Pagos:** cambiar concepto o monto de un pago pendiente, agregar pagos, cancelar o reactivar una liga. Al cambiar el monto o cancelar, la liga anterior de Stripe se cierra en ese momento.
- **Lo ya cobrado está protegido:** no se puede cambiar el monto de un pago pagado ni cancelar uno con ficha OXXO pendiente. Borrar un proyecto con pagos cobrados no toca nada en Stripe (los reembolsos se hacen en Stripe).
- **Clientes:** nombre, correo, organización y WhatsApp. Un cliente solo se puede borrar si ya no tiene proyectos.
- **Proyectos de prueba:** casilla “Proyecto de prueba” al crear. No cuentan en métricas y se pueden borrar aunque tengan pagos.
- **Historial:** cada cambio queda guardado con fecha, IP y qué cambió (antes y después), además de las entradas al panel, los intentos fallidos y las alertas.

**Defensas al entrar al panel:**
- 5 contraseñas equivocadas desde la misma IP la bloquean 5 minutos; cada bloqueo nuevo dura el doble (hasta 24 horas). Se olvida tras 1 hora sin fallos.
- Si llegan 30 fallos en 15 minutos desde cualquier lado, la contraseña queda en pausa 15 minutos y **solo entra la llave inicial** (`ADMIN_TOKEN`). Así nadie te deja fuera aunque ataque desde muchas IP.
- Anti-robots (Turnstile) en la entrada del panel, apagado por defecto. Para encenderlo: pon tu *site key* en `turnstileSiteKey` de `main.js`, sube `TURNSTILE_SECRET` y cambia `PANEL_TURNSTILE = "1"` en `wrangler.toml`.
- Aviso por correo en cada entrada al panel y en cada bloqueo (`AVISO_ENTRADAS = "1"`). Necesita los correos activos (sección 9, dominio propio); mientras tanto las entradas se ven en Historial.
- Doble factor (un código extra del celular al entrar) no está puesto: con el bloqueo, el aviso y una llave inicial larga no hace falta por ahora. Se puede agregar como opción.

## Ligas de pago: no se pueden pagar dos veces
- La liga del sitio (`pagar.html?p=…`) deja de cobrar en cuanto el pago queda registrado: muestra “ya registrado”. El servidor también le pregunta a Stripe por la sesión anterior, así que funciona aunque el aviso de Stripe (webhook) llegue tarde o no llegue.
- Si hay una ficha OXXO pendiente, la liga devuelve la misma ficha; no crea otra.
- Si dos personas la abren casi al mismo tiempo, las dos reciben la misma sesión de Stripe, y Stripe solo deja completarla una vez.
- Si aun así entrara un segundo cobro (por ejemplo, alguien paga con tarjeta un pago que ya marcaste como transferencia), queda en Historial como “Cobro duplicado” y te llega un aviso para reembolsarlo en Stripe.
- **Ojo:** los *Payment Links* que crees a mano en el panel de Stripe son otra cosa: se pueden pagar muchas veces, salvo que en Stripe actives “Limitar el número de pagos” o los desactives después de cobrar. Para cobrar a clientes usa las ligas que genera `admin.html`.

## Mudarte a un dominio propio
1. Doble clic en `servidor/herramientas/CAMBIAR DOMINIO.cmd` y escribe el dominio. Cambia la dirección en las páginas, el mapa para buscadores, los correos y el servidor, y conserva la anterior como válida durante la mudanza.
2. Sube el contenido de la carpeta al hosting (o conecta el dominio a GitHub Pages: Settings → Pages → Custom domain).
3. Cuando el sitio abra en su dominio, doble clic en `PUBLICAR SERVIDOR.cmd`.
4. En Stripe, cambia el sitio web en Configuración → Datos públicos. El webhook no cambia.

## Datos de prueba para documentos
En el panel → Documentos → **Datos de prueba** se llenan contratos, cotizaciones y notas con datos inventados. No guarda nada y cada hoja lleva la marca PRUEBA. Las listas están en `assets/js/datos-prueba.js`. Los documentos salen en hoja tamaño carta.

## Contraseña del panel
- Se elige en `admin.html` → **Ajustes** → Contraseña del panel. Ahí mismo se cierran las sesiones de otros equipos.
- `ADMIN_TOKEN` queda como llave inicial y de recuperación. Si olvidas tu contraseña: Cloudflare → Workers & Pages → `integrity-api` → Settings → Variables and Secrets → edita `ADMIN_TOKEN`, entra con ese valor y elige otra.
- Si cambias `SESSION_SECRET`, la contraseña propia deja de servir: entra con la llave inicial y elige otra.

## 1. Probar el código en tu PC (opcional, 5 min)
Necesitas Node.js 22 o más nuevo.
```bash
cd servidor
npm install
npm test        # 53 pruebas: firmas, webhook, cobro único, portal, clientes que repiten, medición, contraseña, gestión del panel y bloqueo de intentos
```

## 2. Cuenta de Cloudflare (gratis)
1. Crea la cuenta en dash.cloudflare.com.
2. En la terminal, dentro de `servidor/`:
```bash
npx wrangler login
```

## 3. Base de datos
```bash
npx wrangler d1 create integrity
```
Copia el `database_id` que imprime y pégalo en `servidor/wrangler.toml` (línea `database_id`). Luego:
```bash
npm run db:remoto
```

## 4. Llaves secretas 🔑
Empieza **en modo de prueba** de Stripe (interruptor “Modo de prueba” o un *sandbox*). Las llaves de prueba empiezan con `sk_test_`.

Genera dos claves aleatorias (córrelo dos veces):
```bash
node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"
```
Súbelas, cada comando te pide pegar el valor (no aparece en pantalla y no queda en ningún archivo):
```bash
npx wrangler secret put STRIPE_SECRET_KEY      # sk_test_… (Stripe → Desarrolladores → Llaves de API)
npx wrangler secret put SESSION_SECRET         # la primera clave aleatoria
npx wrangler secret put ADMIN_TOKEN            # la segunda: llave inicial de admin.html; después eliges tu contraseña en el panel
```
Nunca pegues estas llaves en un chat ni las subas a GitHub.

## 5. Publicar el servidor
```bash
npm run deploy
```
Te da una dirección como `https://integrity-api.TU-SUBDOMINIO.workers.dev`. Ábrela con `/api/salud` al final: debe decir `{"ok":true,…}`.

## 6. Webhook de Stripe 🔑
Stripe → Desarrolladores → Webhooks → **Añadir destino**:
- URL: `https://integrity-api.TU-SUBDOMINIO.workers.dev/api/stripe/webhook`
- Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`

Copia el **secreto de firma** (`whsec_…`) y:
```bash
npx wrangler secret put STRIPE_WEBHOOK_SECRET
```

## 7. Ajustes en Stripe
- **Métodos de pago:** el servidor limita el cobro a tarjeta y OXXO (`METODOS_PAGO` en `wrangler.toml`), pero Stripe solo ofrece los que estén encendidos. Enciende OXXO en Configuración → Métodos de pago, en modo real y en el entorno de prueba.
- **Recibos:** el servidor le pide a Stripe que mande su recibo al correo del cliente en cada pago, aunque nuestros correos (paso 9) todavía no funcionen. Para la ficha de OXXO, activa en Configuración → Correos “instrucciones de pago” (vouchers).
- **Comprobantes tipo factura de Stripe** (`FACTURAS_STRIPE`): apagados. Stripe puede cobrar una comisión extra por cada uno y no son CFDI. Actívalos solo si los quieres después de revisar tus tarifas en Stripe.
- **Portal del cliente** (Configuración → Billing → Portal del cliente): activa historial de facturas y guarda.
- **Términos en el pago (opcional):** pon la URL de `terminos.html` en Datos públicos y cambia `EXIGIR_TERMINOS = "1"` en `wrangler.toml`.

## 8. Conectar el sitio con el servidor
En `assets/js/main.js`, dentro de `CONFIG`:
```js
apiBase: 'https://integrity-api.TU-SUBDOMINIO.workers.dev',
```
Si usas una dirección que no sea `*.workers.dev` ni `api.integrity.com.mx`, agrégala también a `connect-src` en la etiqueta `Content-Security-Policy` de las 7 páginas nuevas.

### Anti-spam del portal (recomendado, gratis)
Cloudflare → Turnstile → Añadir widget, dominio `coriosdialetheia.github.io`. Pega la llave pública en `turnstileSiteKey` (en `main.js`) y la secreta con:
```bash
npx wrangler secret put TURNSTILE_SECRET
```

## 9. Correos automáticos
Usan Resend (gratis hasta 3,000 correos al mes y 100 al día) y **necesitan un dominio propio verificado**. Hasta que compres `integrity.com.mx`, el sistema funciona igual pero no manda correos: desde `admin.html` copias la liga de pago y el enlace al portal y los mandas por WhatsApp.

Cuando tengas dominio: crea la cuenta en resend.com, verifica el dominio (te da registros DNS), y:
```bash
npx wrangler secret put RESEND_API_KEY
```
En `portal.html`, quita `oculto` del formulario de acceso y de su nota; hoy el enlace se pide por WhatsApp. Revisa también los textos de `pago-recibido.html` y `guia-de-inicio.html`.
Revisa que `EMAIL_FROM` en `wrangler.toml` use ese dominio y vuelve a correr `npm run deploy`.

## 10. Prueba completa en modo de prueba
1. Abre `admin.html`, entra con tu contraseña (la primera vez, con la llave inicial `ADMIN_TOKEN`) y abre **Ajustes**: todo lo de Stripe debe decir “Listo”.
2. Crea una cotización con **tu** correo, servicio MIRA, total 1500.
3. Abre la liga del anticipo, acepta términos y paga con `4242 4242 4242 4242`.
4. Debes llegar a “Pago confirmado”. En el panel, el pago aparece pagado y el proyecto activo.
5. Repite con una cotización cuyo correo sea `succeed_immediately@test.com` y elige OXXO.
6. Genera el enlace al portal desde el panel y ábrelo: ve el proyecto, los pagos y guarda datos fiscales de prueba.
7. Panel → Métricas: deben aparecer vistas y pagos.

Si algo falla: `npx wrangler tail` muestra en vivo los errores del servidor. Stripe → Webhooks muestra cada entrega y su respuesta.

## 11. Pasar a cobros reales 🔑
1. Stripe en **modo real**: crea un nuevo webhook con la misma URL y los mismos 4 eventos.
2. Sube las llaves reales (reemplazan a las de prueba):
```bash
npx wrangler secret put STRIPE_SECRET_KEY       # sk_live_…
npx wrangler secret put STRIPE_WEBHOOK_SECRET   # whsec_… del webhook real
```
3. Las cotizaciones de prueba tienen clientes de Stripe de prueba. Antes del primer cliente real, vacía la base: `npx wrangler d1 execute integrity --remote --command "DELETE FROM pagos; DELETE FROM proyectos; DELETE FROM datos_fiscales; DELETE FROM clientes; DELETE FROM accesos_usados; DELETE FROM eventos_stripe; DELETE FROM metricas;"`
4. Si quieres, haz un pago real pequeño con tu tarjeta y reembólsalo desde Stripe (las comisiones de Stripe no se devuelven).

## 12. Publicar 🔑
Fusiona el pull request en `main`. GitHub Pages publica en uno o dos minutos. Las páginas de pago, portal y panel no aparecen en buscadores (`noindex`).

---

## Ojo: el repositorio es público
Todo lo que está en este repositorio se ve en GitHub (las plantillas, la guía y el código del servidor; ninguna llave). Además, al publicar, GitHub Pages también sirve esos archivos como páginas. No hay nada secreto, pero si prefieres que el contrato, el calendario y la analítica no sean públicos, muévelos a un repositorio privado antes de publicar.

## Decisiones pendientes tuyas
- **WhatsApp:** todo el sitio usa +52 312 200 7068 (el número anterior, 624 191 6867, se retiró el 21 dic 2026). Para cambiarlo, edita `phone`, `phoneHref`, `whatsappNumber` y `whatsapp` en `CONFIG` de `main.js`.
- **Plazos de la guía de inicio** (respuesta en 1–2 días hábiles, estrategia en 5 días hábiles, dos rondas de ajustes): ajústalos si no son los que quieres prometer.
- **Política de cancelación** de `terminos.html`: es una propuesta razonable, no algo que hayas decidido.
- **Dominio propio:** con `integrity.com.mx` puedes mover el servidor a `api.integrity.com.mx` (línea `routes` en `wrangler.toml`) y activar los correos.
- **Librerías de animación:** GSAP y Lenis están copiadas en `assets/vendor/` (sin CDN, por la CSP). Para actualizarlas: cambia la versión en `package.json`, `npm install --ignore-scripts` y `npm run vendor`. El movimiento de estas páginas vive en `assets/js/clientes-fx.js` y no toca la lógica de cobro.

## Récord de investigación y resumen del año
Todo sale de `assets/js/posts.js`:
1. **Estudio terminado:** agrega una entrada a `INVESTIGACIONES` y cambia la fecha de `CORTE`. `investigaciones.html` y las cifras se actualizan solas.
2. **Confidencial:** solo área, tipo de método y año. Nunca cliente, lugar, clave ni resultados.
3. **Resumen del año:** copia la entrada `anio-2026` de `POSTS` como `anio-2027` y la página `integrity-en-2026.html` como `integrity-en-2027.html` (cambia título, descripción, dirección, imagen y `data-post`). Agrega la página a `sitemap.xml`.

## Artículo nuevo en la bitácora
1. Agrega la entrada al principio de `POSTS`, en `assets/js/posts.js`, con `page: 'nombre-del-articulo.html'`.
2. Copia la página de otro artículo con ese nombre y cambia título, descripción, dirección, imagen (`assets/img/og/`) y `data-post`.
3. Agrega la página a `sitemap.xml`. `articulo.html` solo existe para que los enlaces viejos lleguen a la página nueva: no se borra.
