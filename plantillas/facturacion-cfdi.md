# Facturación (CFDI 4.0) para Integrity

> **Verifica todo esto con un contador antes de facturar.** Aquí hay lo general; tu régimen fiscal y el de cada cliente cambian los detalles.

## Lo básico
- **CFDI** (Comprobante Fiscal Digital por Internet) es la factura electrónica oficial. Solo es válida si la **timbra** el SAT o un **PAC** (Proveedor Autorizado de Certificación).
- El **comprobante de Stripe** que recibe el cliente **no es CFDI**. El sistema lo dice en el pie del comprobante y en el portal.
- Para timbrar necesitas tu **e.firma** y tu **CSD** (Certificado de Sello Digital), que se tramita con la e.firma en el portal del SAT.

## Dos formas de timbrar
1. **Gratis, en el portal del SAT** (“Factura electrónica” → “Servicio de factura electrónica”). Manual, una por una. Suficiente al inicio.
2. **Con un PAC con API** (por ejemplo Facturapi o Facturama). Cuesta por factura o por plan, pero se puede conectar al servidor para que el CFDI salga solo después de cada pago. Si lo quieres, es un siguiente paso sobre este mismo sistema (el webhook de pago ya tiene el momento exacto y los datos fiscales que el cliente capturó en el portal).

## Datos que el cliente captura en el portal
RFC, nombre o razón social (tal como en su Constancia de Situación Fiscal), régimen fiscal, código postal fiscal y uso del CFDI. Se guardan en la tabla `datos_fiscales`; los ves en el panel con:
```
npx wrangler d1 execute integrity --remote --command "SELECT * FROM datos_fiscales"
```

## Campos que normalmente llevan tus facturas (confírmalos)
- **Clave de producto o servicio:** una del grupo 81 del catálogo del SAT (servicios de ingeniería, investigación y tecnología). Elígela con tu contador según el servicio.
- **Clave de unidad:** `E48` (Unidad de servicio).
- **IVA:** 16 % trasladado, salvo que tu contador indique otra cosa.
- **Retenciones:** si el cliente es **persona moral** y tú eres persona física, normalmente te retiene ISR (por ejemplo 1.25 % en RESICO, o 10 % en actividades profesionales) y dos terceras partes del IVA. A personas físicas sin actividad empresarial normalmente no se les retiene.

## Anticipo de 50 %
Con el esquema 50/50 hay dos caminos comunes. Escoge uno con tu contador y úsalo siempre igual:
- **Procedimiento de anticipos:** un CFDI por el anticipo y, al final, un CFDI por el total relacionado con el del anticipo, más el CFDI de egreso que lo aplica.
- **Pago en parcialidades:** un CFDI con método **PPD** por el total al inicio y un **complemento de pago (REP)** por cada pago recibido.

## Forma de pago en el CFDI
Para el SAT la forma de pago es la que usó el cliente: `04` tarjeta de crédito, `28` tarjeta de débito (Google Pay y Apple Pay cobran a una de las dos), `03` transferencia (SPEI, cuando lo enciendas). El panel interno muestra el método de cada pago.
