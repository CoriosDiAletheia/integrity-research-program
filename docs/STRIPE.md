# Cómo funciona el cobro con Stripe

## Piezas
```
Cliente ──► pagar.html (GitHub Pages) ──► API /api/checkout (Cloudflare Worker) ──► Stripe Checkout
                                                                                       │
Cliente ◄── pago-recibido.html ◄─────────────── redirección ◄──────────────────────────┘
                                                                                       │
API /api/stripe/webhook ◄──────────── aviso firmado de Stripe (la única fuente de verdad)
   └─► base de datos D1: pago = pagado · proyecto = activo · correos de bienvenida y aviso interno
```
- **GitHub Pages** solo sirve páginas estáticas: no puede guardar llaves secretas. Por eso existe el **Worker** (un programa pequeño que corre en Cloudflare), que guarda la llave secreta de Stripe como *secret* y habla con Stripe.
- **Stripe Checkout** es la página de pago alojada por Stripe. La tarjeta nunca pasa por tu sitio ni por tu servidor, así que no necesitas certificación PCI más allá del cuestionario básico.
- El **monto siempre sale de la base de datos**: el navegador solo manda el identificador del pago (`pay_…`). Aunque alguien altere la página, no puede pagar otro monto.

## Flujo de un proyecto
1. En `admin.html` creas la cotización: cliente, servicio, total y plan (por defecto 50 % / 50 %). El sistema crea el proyecto `IRP-AAMM-XXXX` y una **liga de pago** por cada parte.
2. Mandas la primera liga por WhatsApp (el panel arma el mensaje).
3. El cliente abre `pagar.html?p=pay_…`, ve concepto y monto, acepta términos y pasa a Stripe.
4. Paga con tarjeta, Google Pay o Apple Pay (los métodos salen de `METODOS_PAGO`; `card` incluye las dos carteras si están encendidas en Stripe).
   - **Tarjeta:** Stripe confirma al instante → webhook `checkout.session.completed` con `payment_status = paid`.
   - **SPEI (apagado por ahora; se enciende con `METODOS_PAGO = "card,spei"`):** igual que OXXO antes: primero llega `checkout.session.completed` con `payment_status = unpaid` → el pago queda “esperando pago” y el cliente recibe sus instrucciones de transferencia. Cuando llega el dinero, llega `checkout.session.async_payment_succeeded`.
   - **OXXO (ya no se usa):** primero llega `checkout.session.completed` con `payment_status = unpaid` → el pago queda “esperando OXXO” y el cliente recibe su ficha. Cuando paga, llega `checkout.session.async_payment_succeeded` (el siguiente día hábil). Si la ficha vence, llega `checkout.session.async_payment_failed` y la liga vuelve a quedar disponible.
5. Con el primer pago, el proyecto pasa a **activo** y el cliente recibe la bienvenida con acceso al portal. Con los siguientes, un correo de “pago recibido”.
6. Stripe manda su **recibo** al correo del cliente (`receipt_email`) y el portal muestra la liga al recibo. No es CFDI. Si activas `FACTURAS_STRIPE = "1"`, además se genera un comprobante tipo factura de Stripe (puede tener comisión extra).

## Eventos del webhook que hay que activar
- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `checkout.session.expired`

El webhook verifica la firma de Stripe, ignora eventos repetidos (Stripe a veces reenvía) y revisa que el monto pagado sea el esperado antes de marcar nada.

## Protección contra cobros dobles
- Si el cliente da doble clic, se reutiliza la sesión de pago abierta.
- Las llamadas a Stripe llevan *idempotency keys* (Stripe ignora la segunda vez la misma petición).
- Un pago ya pagado no genera otra sesión.

## OXXO (apagado desde el 22 de diciembre de 2026)
Se quitó del cobro. El código sigue aceptándolo solo si se vuelve a poner `oxxo` en `METODOS_PAGO`.

## SPEI: cómo encenderlo
1. Stripe → Configuración → Métodos de pago → Transferencias bancarias (México). Stripe pide verificar identidad (INE y selfie).
2. En `servidor/wrangler.toml` cambia `METODOS_PAGO = "card"` por `METODOS_PAGO = "card,spei"` y publica el servidor. Nada más: la página de pago y el panel lo anuncian solos.

## OXXO: lo que había que saber
- Solo para clientes en México y en pesos. La ficha dura `OXXO_DIAS` días (configurado en 3; Stripe permite 1 a 7).
- **No tiene reembolsos ni contracargos en Stripe.** Si hay que devolver dinero de un pago OXXO, se hace por transferencia (así lo dicen los términos).
- No funciona con suscripciones, Invoicing ni el portal de facturación de Stripe; por eso este sistema usa Checkout de pago único.
- Puede haber un tope por pago en OXXO. No lo encontré confirmado en la documentación de Stripe; si un proyecto es grande y el cliente quiere OXXO, divide el plan en más pagos o usa transferencia.

## Tarjetas y datos de prueba (solo con llaves de prueba)
| Qué probar | Dato |
|---|---|
| Pago aprobado | `4242 4242 4242 4242`, cualquier fecha futura, cualquier CVC |
| Pide verificación 3D Secure | `4000 0025 0000 3155` |
| Rechazada por fondos | `4000 0000 0000 9995` |
| OXXO pagado al instante | correo del cliente `succeed_immediately@test.com` |
| OXXO pagado a los ~3 min | cualquier correo, p. ej. `prueba@test.com` |
| OXXO vencido | `expire_immediately@test.com` |

Para OXXO, crea la cotización de prueba con ese correo como correo del cliente.

## Portal de facturación de Stripe
Solo aparece con `FACTURAS_STRIPE = "1"`. El botón “Métodos de pago y recibos” abre el portal de Stripe, donde el cliente ve sus comprobantes. Antes hay que guardar la configuración en Stripe → Configuración → Billing → Portal del cliente (hoy no existe ninguna), o poner su id en `STRIPE_PORTAL_CONFIG`.

## Archivos
- `servidor/src/index.js` · rutas de la API, checkout, webhook, portal y panel.
- `servidor/src/tokens.js` · enlaces de acceso firmados.
- `servidor/src/correo.js` · correos.
- `servidor/schema.sql` · tablas.
- `servidor/test/api.test.js` · pruebas (`npm test`), incluida la verificación real de la firma del webhook.
