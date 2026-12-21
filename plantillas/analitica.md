# Analítica de Integrity

## Qué se mide y dónde
| Fuente | Qué ves | Dónde |
|---|---|---|
| Servidor propio (Cloudflare Worker) | Vistas por página, clics a WhatsApp y correo, clics en Pagar, pagos iniciados y confirmados, entradas al portal | `admin.html` → Métricas |
| Base de datos de clientes | Cobrado, por cobrar, cobrado por servicio, proyectos por estado | `admin.html` → Métricas |
| Stripe | Pagos, comisiones, depósitos, intentos fallidos | dashboard.stripe.com |
| Buffer / Meta | Alcance e interacción de cada publicación | Buffer → Analytics |

La medición del sitio es **anónima y sin cookies**: no guarda IP ni crea perfiles, y respeta “No rastrear” y Global Privacy Control. Por eso no necesita aviso de cookies.

## El embudo
```
Vistas del sitio → Contacto (WhatsApp/correo) → Diagnóstico gratuito → Cotización enviada → Anticipo pagado → Entrega → Liquidación → Recompra o referencia
```
Los tres primeros pasos salen del panel. Los demás, de los estados del proyecto (cotizado → activo → entregado → cerrado).

## Indicadores
| Indicador | Cómo se calcula | Revisar |
|---|---|---|
| Tasa de contacto | contactos ÷ vistas | Semanal |
| Cierre de cotizaciones | proyectos con anticipo ÷ cotizaciones creadas | Mensual |
| Ticket promedio | cobrado ÷ proyectos con anticipo | Mensual |
| Por cobrar | suma de pagos pendientes de proyectos activos | Semanal |
| Días hasta el anticipo | fecha de pago − fecha de cotización | Mensual |
| Servicio que más vende | cobrado por servicio | Mensual |

No pongo metas numéricas: todavía no hay datos propios para fijarlas con honestidad. Después del primer mes con el sistema encendido, usa ese mes como punto de partida.

## Revisión semanal (10 minutos, sábado)
1. Panel → Métricas → 7 días: ¿subieron o bajaron las vistas y los contactos?
2. ¿Qué publicación de la semana trajo más contactos? (compara días en la serie con el calendario).
3. Proyectos y pagos: ¿hay ligas pendientes de más de 7 días? Manda el recordatorio (`correos/mensajes.md`, mensaje 3).

## Consultas útiles (terminal)
```
npx wrangler d1 execute integrity --remote --command "SELECT dia, evento, SUM(conteo) FROM metricas GROUP BY dia, evento ORDER BY dia DESC LIMIT 50"
npx wrangler d1 execute integrity --remote --command "SELECT codigo, titulo, estado, avance FROM proyectos ORDER BY creado DESC"
```
