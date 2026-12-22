-- Base de datos D1 (SQLite) de Integrity Research Program.
-- Crear: npx wrangler d1 execute integrity --remote --file=./schema.sql
-- Los montos se guardan en centavos (7500 MXN = 750000).

CREATE TABLE IF NOT EXISTS clientes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nombre TEXT NOT NULL,
  organizacion TEXT,
  telefono TEXT,
  stripe_customer_id TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS proyectos (
  id TEXT PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,          -- p. ej. IRP-2701-K3QF, se muestra al cliente
  cliente_id TEXT NOT NULL REFERENCES clientes(id),
  servicio TEXT NOT NULL,               -- mira | ibe | prototipado | datos | web | campo | consultoria
  titulo TEXT NOT NULL,
  descripcion TEXT,
  total_centavos INTEGER NOT NULL CHECK (total_centavos > 0),
  moneda TEXT NOT NULL DEFAULT 'mxn',
  estado TEXT NOT NULL DEFAULT 'cotizado', -- cotizado | activo | en_revision | entregado | cerrado | cancelado
  etapa TEXT,                           -- texto libre que ve el cliente: "Etapa 2 · Simulación"
  avance INTEGER NOT NULL DEFAULT 0 CHECK (avance BETWEEN 0 AND 100),
  entregables TEXT NOT NULL DEFAULT '[]', -- JSON: [{"nombre":"Reporte final","url":"https://..."}]
  publicacion TEXT NOT NULL DEFAULT 'pendiente', -- coautoria | anonimizado | no_publicar | pendiente
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pagos (
  id TEXT PRIMARY KEY,                  -- id aleatorio largo; va en la liga de pago
  proyecto_id TEXT NOT NULL REFERENCES proyectos(id),
  concepto TEXT NOT NULL,               -- "Anticipo 50 %", "Liquidación 50 %"
  monto_centavos INTEGER NOT NULL CHECK (monto_centavos > 0),
  orden INTEGER NOT NULL DEFAULT 1,
  estado TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | esperando_oxxo | pagado | fallido | cancelado
  checkout_session_id TEXT,
  payment_intent_id TEXT,
  metodo TEXT,                          -- card | oxxo | link | transferencia
  ficha_oxxo_url TEXT,
  factura_stripe_url TEXT,              -- comprobante de Stripe (NO es CFDI)
  pagado_en TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS pagos_proyecto ON pagos(proyecto_id);
CREATE INDEX IF NOT EXISTS pagos_sesion ON pagos(checkout_session_id);

-- Datos fiscales para emitir CFDI (los captura el cliente en el portal).
CREATE TABLE IF NOT EXISTS datos_fiscales (
  cliente_id TEXT PRIMARY KEY REFERENCES clientes(id),
  rfc TEXT NOT NULL,
  razon_social TEXT NOT NULL,
  regimen_fiscal TEXT NOT NULL,         -- clave SAT, p. ej. 601, 612, 626
  codigo_postal TEXT NOT NULL,
  uso_cfdi TEXT NOT NULL,               -- p. ej. G03, S01
  correo_factura TEXT,
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Enlaces de acceso de un solo uso (solo se guarda el identificador, no el enlace).
CREATE TABLE IF NOT EXISTS accesos_usados (
  jti TEXT PRIMARY KEY,
  usado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Eventos de Stripe ya procesados (evita procesar dos veces el mismo aviso).
CREATE TABLE IF NOT EXISTS eventos_stripe (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  recibido TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Medición sin datos personales: solo conteos por día, evento y página. No se guarda IP.
CREATE TABLE IF NOT EXISTS metricas (
  dia TEXT NOT NULL,
  evento TEXT NOT NULL,
  pagina TEXT NOT NULL,
  conteo INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, evento, pagina)
);

-- Ajustes internos del panel (contraseña cifrada en un solo sentido y versión de sesiones).
-- El servidor crea esta tabla solo si falta: no hay que correr ningún comando para tenerla.
CREATE TABLE IF NOT EXISTS ajustes (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Documentos en PDF hechos con LaTeX (ver src/documentos.js). El Worker también crea la tabla solo si falta.
CREATE TABLE IF NOT EXISTS documentos (
  id TEXT PRIMARY KEY,                  -- doc_ + id aleatorio
  proyecto_id TEXT NOT NULL,
  pago_id TEXT,                         -- solo en notas de cobro
  tipo TEXT NOT NULL,                   -- cotizacion | contrato | anexo-b | bienvenida | nota-de-cobro | entrega
  estado TEXT NOT NULL DEFAULT 'pendiente', -- pendiente | listo | error | sin_compilador
  datos TEXT NOT NULL,                  -- JSON con la foto de datos con que se compila
  pdf BLOB, bytes INTEGER,
  enviar INTEGER NOT NULL DEFAULT 0, enviado INTEGER NOT NULL DEFAULT 0, error TEXT,
  creado TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS documentos_proyecto ON documentos(proyecto_id);
