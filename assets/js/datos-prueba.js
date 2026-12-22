/* =========================================================================
   Integrity Research Program — datos de prueba para los documentos del panel.
   Todo es inventado. Solo se carga al abrir «Datos de prueba» en admin.html,
   no se guarda en ningún lado y los documentos salen con la marca PRUEBA.
   Para agregar opciones, suma renglones a las listas.
   ========================================================================= */
(function () {
  'use strict';

  const NOMBRES = ['Ana Lucía Robledo Vera', 'Bruno Castañeda Ríos', 'Carmen Itzel Olvera Paz', 'Diego Armando Solís Luna', 'Elena Sofía Barragán Díaz', 'Fernando Iturbide Mora', 'Gabriela Montes de Oca Reyes', 'Héctor Manuel Zúñiga Peña', 'Irene Valdovinos Cruz', 'Joaquín Arreola Santos', 'Karla Denisse Méndez Gil', 'Luis Ángel Verduzco Nava', 'Mariana Quiroz Alcaraz', 'Nicolás Tejeda Bravo', 'Olivia Renata Campos Lara', 'Pablo Emilio Ochoa Tello', 'Quirino Nájera Ibarra', 'Rosa María Cisneros Vega', 'Santiago Lomelí Fuentes', 'Teresa Guadalupe Pineda Sosa', 'Ulises Benavides Correa', 'Valeria Zepeda Aguirre', 'Wendy Patricia Rosales León', 'Ximena Alatorre Prado', 'Yahir Covarrubias Mena', 'Zaira Fernanda Trejo Silva', 'Abel Contreras Magaña', 'Beatriz Eugenia Larios Ponce', 'César Octavio Murguía Rangel', 'Daniela Villaseñor Cano', 'Esteban Preciado Huerta', 'Fabiola Anguiano Salas', 'Gerardo Topete Maldonado', 'Hilda Berenice Rentería Lugo', 'Iván Alejandro Cárdenas Rico', 'Julieta Moctezuma Farías', 'Kevin Rodrigo Escamilla Toro', 'Lorena Isabel Figueroa Ruelas', 'Mauricio Galindo Ceballos', 'Norma Angélica Partida Coss', 'Óscar Eduardo Villalobos Meza', 'Paulina Echeverría Montaño', 'Ricardo Sahagún Limón', 'Sara Noemí Bautista Orozco', 'Tomás Ignacio Verdugo Pérez', 'Úrsula Medina Carrillo', 'Víctor Hugo Sandoval Neri', 'Yolanda Esquivel Tapia', 'Zenón Rafael Cervantes Olmos', 'María del Refugio Hernández-Santillán y Gutiérrez de la Torre'];

  const EMPRESAS = ['Cítricos Volcán Dormido, S.P.R. de R.L.', 'Laboratorio Agua Clara Ficticia, S.C.', 'Agrícola Tres Limoneros, S.A. de C.V.', 'Sensores del Pacífico Imaginario, S.A.P.I. de C.V.', 'Cafetalera Neblina Alta, S.P.R. de R.L.', 'Construcciones Piedra Pómez, S.A. de C.V.', 'Energía Solar Costa Brillante, S.A. de C.V.', 'Clínica Horizonte Sereno, S.C.', 'Cooperativa Salinas de Papel, S.C. de R.L.', 'Transportes Ruta Inventada, S.A. de C.V.', 'Instituto Educativo Marea Nueva, A.C.', 'Alimentos Semilla Azul, S.A. de C.V.', 'Textiles Hilo de Luna, S. de R.L. de C.V.', 'Acuacultura Estero Tranquilo, S.P.R. de R.L.', 'Robótica Colibrí, S.A.P.I. de C.V.', 'Maderas del Cerro Ficticio, S.A. de C.V.', 'Hotel Bahía de Ejemplo, S.A. de C.V.', 'Reciclados Segunda Vuelta, S. de R.L. de C.V.', 'Fundación Cielo Abierto de Prueba, A.C.', 'Lácteos Rancho Dibujado, S.P.R. de R.L.', 'Óptica Luz Prestada, S.A. de C.V.', 'Consultores Puente de Papel, S.C.', 'Drones Alas de Cobre, S.A. de C.V.', 'Viveros Sombra Verde, S.P.R. de R.L.', 'Metalúrgica Yunque Sur, S.A. de C.V.', 'Panificadora Horno de Barro, S.A. de C.V.', 'Museo Interactivo La Chispa, A.C.', 'Pesquera Ola Ficticia, S.C. de R.L.', 'Farmacias Trébol Blanco, S.A. de C.V.', 'Estudio Arquitectura Línea Base, S.C.', 'Biofertilizantes Raíz Honda, S.A. de C.V.', 'Mielera Colmena Dorada, S.P.R. de R.L.', 'Software Nube de Tinta, S.A.P.I. de C.V.', 'Cerámica Tierra Quemada, S. de R.L. de C.V.', 'Purificadora Gota Exacta, S.A. de C.V.', 'Logística Faro Norte de Prueba, S.A. de C.V.', 'Centro Cultural Patio Abierto, A.C.', 'Mezcales Barranca Imaginada, S.P.R. de R.L.', 'Climatización Brisa Fría, S.A. de C.V.', 'Veterinaria Huella Mansa, S.C.', 'Impresiones Capa por Capa, S.A. de C.V.', 'Ganadera Potrero Pintado, S.P.R. de R.L.', 'Seguridad Privada Farol, S.A. de C.V.', 'Turismo Sendero de Ceniza, S. de R.L. de C.V.', 'Editorial Página Diez, S.A. de C.V.', 'Plásticos Molde Claro, S.A. de C.V.', 'Hidroponía Raíz al Aire, S.P.R. de R.L.', 'Ingeniería Tornillo Suelto, S.A. de C.V.', 'Copra y Palma El Ejemplo, S.P.R. de R.L.', 'Asociación de Productores Limoneros, Cafetaleros y Similares de la Región Imaginaria del Pacífico Centro, A.C.'];

  const DOMICILIOS = ['Av. de las Pruebas 101', 'Calle Volcán Ficticio 22', 'Privada del Ejemplo 7, int. 3', 'Blvd. Costa Imaginaria 1480', 'Calle Tamarindo Dibujado 55', 'Av. Constitución de Papel 908', 'Calle Lluvia Fina 31', 'Camino al Cerro Inventado km 4.5', 'Calle Parota Vieja 212', 'Av. Niños del Mañana 640', 'Calle Obsidiana 18-B', 'Privada Las Garzas 9', 'Calle Primavera Larga 77', 'Av. del Faro Apagado 350', 'Calle Zapote Blanco 14', 'Andador Los Almendros 26', 'Calle Marea Baja 503', 'Av. Tercer Anillo Ficticio 2100', 'Calle Guayabo 68', 'Calle Piedra Lisa 119', 'Av. Palma Sola 845', 'Calle Colibrí 42', 'Privada Brisas 5', 'Calle Molino de Agua 73', 'Av. Ingenieros Civiles 1212', 'Calle Rosa Morada 87', 'Calle Hacienda Perdida 160', 'Av. Los Cocoteros 990', 'Calle Mirador del Valle 28', 'Calle Tercera Llamada 3', 'Calle Capulín 246', 'Av. Estación Vieja 715', 'Calle Neblina 90', 'Calle Río Seco 134', 'Privada Jacarandas 11, depto. 402', 'Calle Lima Agria 57', 'Av. Observatorio 1600', 'Calle Panal 36', 'Calle Arena Negra 205', 'Av. Salitre 480', 'Calle Cometa 12', 'Calle Bugambilia Alta 99', 'Calle Horno Viejo 63', 'Av. Libramiento de Muestra 3300', 'Calle Pitahaya 21', 'Calle Eclipse 8', 'Calle Telar 170', 'Av. Punta de Lanza 526', 'Calle Cantera Rosa 41', 'Av. General de División Don Prudencio Extenso de la Vega y Montoya 10458, torre B, piso 14, oficina 1403'];
  const COLONIAS = ['Centro', 'Jardines del Ejemplo', 'Lomas de Prueba', 'Residencial Boceto', 'El Porvenir Ficticio', 'Las Palmas', 'Valle Imaginado', 'Magisterial', 'San Borrador', 'Villas del Mapa'];
  const CIUDADES = ['28000 Colima, Colima', '28970 Villa de Álvarez, Colima', '28200 Manzanillo, Colima', '28100 Tecomán, Colima', '28400 Coquimatlán, Colima', '28450 Comala, Colima', '44100 Guadalajara, Jalisco', '49000 Ciudad Guzmán, Jalisco', '58000 Morelia, Michoacán', '06000 Ciudad de México'];

  // [servicio, título, entregable propio, concepto adicional]
  const PROYECTOS = [
    ['mira', 'Zinc disponible en suelo calcáreo para limón', 'Tabla de zinc por parcela con recomendación de dosis', 'Análisis de suelo en laboratorio externo'],
    ['mira', 'Desgaste de rodamientos con lubricantes comerciales', 'Curvas de desgaste comparadas', 'Banco de pruebas'],
    ['mira', 'Calidad del aire dentro de un taller de soldadura', 'Mapa de concentración por zona', 'Renta de sensores'],
    ['mira', 'Resistencia de mezclas de concreto con fibra de coco', 'Reporte de resistencia a 7 y 28 días', 'Fabricación de probetas'],
    ['mira', 'Consumo eléctrico de refrigeradores comerciales', 'Perfil de consumo por equipo', 'Medidores de corriente'],
    ['mira', 'Vida útil de empaques biodegradables para fruta', 'Bitácora fotográfica de 21 días', 'Material de empaque'],
    ['mira', 'Filtración casera de agua con carbón activado', 'Comparativo antes y después', 'Pruebas de laboratorio de agua'],
    ['mira', 'Aislamiento térmico de techos con pintura reflectante', 'Serie de temperaturas de 30 días', 'Registradores de temperatura'],
    ['mira', 'Germinación de chile habanero con luz roja y azul', 'Curva de germinación por tratamiento', 'Lámparas y semilla'],
    ['mira', 'Ruido en salones de clase junto a una avenida', 'Mapa de ruido por horario', 'Sonómetro calibrado'],
    ['ibe', 'Modelo de dispersión de ceniza volcánica en zonas de cultivo', 'Código del modelo y mapas de riesgo', 'Horas de cómputo'],
    ['ibe', 'Microclima y plagas en huertos de limón de Tecomán', 'Base de datos de 12 meses', 'Estaciones meteorológicas'],
    ['ibe', 'Corrosión acelerada por brisa marina en estructuras metálicas', 'Artículo técnico listo para enviar', 'Cámara de niebla salina'],
    ['ibe', 'Aprovechamiento de bagazo de agave para tableros', 'Fichas técnicas de tres formulaciones', 'Prensado de tableros'],
    ['ibe', 'Detección temprana de deslaves con sensores de bajo costo', 'Prototipo de red de alerta', 'Instalación en campo'],
    ['ibe', 'Composición mineral de aguas termales del estado', 'Atlas de composición por manantial', 'Espectrometría externa'],
    ['ibe', 'Eficiencia de celdas solares con polvo volcánico', 'Factor de corrección por limpieza', 'Celdas de referencia'],
    ['ibe', 'Biopelículas en tuberías de riego por goteo', 'Protocolo de limpieza validado', 'Microscopía externa'],
    ['ibe', 'Percepción de riesgo sísmico en comunidades costeras', 'Informe con encuestas anonimizadas', 'Levantamiento de encuestas'],
    ['ibe', 'Trayectorias de globos estratosféricos con vientos de temporada', 'Simulador de trayectorias', 'Datos de radiosondeo'],
    ['prototipado', 'Carcasa impermeable para estación meteorológica', 'Archivos CAD y pieza impresa', 'Impresión en PETG'],
    ['prototipado', 'Brazo de muestreo para dron agrícola', 'Planos y ensamble funcional', 'Corte CNC de aluminio'],
    ['prototipado', 'Dispensador automático de alimento para peces', 'Prototipo con electrónica', 'Motor y controlador'],
    ['prototipado', 'Soporte ajustable para telescopio de 10 pulgadas', 'Modelo paramétrico', 'Maquinado de piezas'],
    ['prototipado', 'Molde para bloques de concreto permeable', 'Molde final y guía de uso', 'Resina de alta resistencia'],
    ['prototipado', 'Caja de control para invernadero pequeño', 'Diagrama eléctrico y gabinete', 'Componentes eléctricos'],
    ['prototipado', 'Prótesis didáctica de mano para talleres', 'Kit armable y manual', 'Impresión de 10 juegos'],
    ['prototipado', 'Medidor portátil de humedad de grano', 'Dispositivo calibrado', 'Sensores capacitivos'],
    ['prototipado', 'Exhibidor modular para museo interactivo', 'Planos de fabricación', 'Prototipo a escala'],
    ['prototipado', 'Adaptador de paracaídas para carga de 2 kg', 'Pieza validada y reporte de carga', 'Pruebas de tracción'],
    ['datos', 'Pronóstico de ventas de una cadena de panaderías', 'Tablero interactivo', 'Limpieza de históricos'],
    ['datos', 'Patrones de consumo de agua por colonia', 'Mapa interactivo y código', 'Integración de fuentes'],
    ['datos', 'Clasificación de fruta por color con imágenes', 'Modelo entrenado y métricas', 'Etiquetado de imágenes'],
    ['datos', 'Causas de retraso en entregas de última milla', 'Reporte con hallazgos priorizados', 'Extracción de datos'],
    ['datos', 'Encuesta de satisfacción de pacientes', 'Análisis estadístico y figuras', 'Captura de cuestionarios'],
    ['datos', 'Producción lechera y temperatura ambiente', 'Modelo de regresión documentado', 'Datos climáticos'],
    ['datos', 'Fallas repetidas en equipo de refrigeración', 'Lista de causas probables', 'Revisión de bitácoras'],
    ['datos', 'Ocupación hotelera por temporada', 'Pronóstico a 12 meses', 'Consolidación de reportes'],
    ['datos', 'Rutas óptimas para recolección de reciclables', 'Mapa de rutas propuesto', 'Geocodificación'],
    ['datos', 'Deserción escolar en primer año', 'Modelo de alerta temprana', 'Anonimización de expedientes'],
    ['web', 'Sitio institucional para clínica de especialidades', 'Sitio publicado y manual', 'Redacción de contenidos'],
    ['web', 'Tienda en línea de miel artesanal', 'Tienda con catálogo cargado', 'Fotografía de producto'],
    ['web', 'Portafolio para estudio de arquitectura', 'Sitio bilingüe', 'Traducción al inglés'],
    ['web', 'Página de reservaciones para hotel pequeño', 'Sistema de reservas funcionando', 'Integración de calendario'],
    ['web', 'Micrositio para campaña de reciclaje', 'Página de campaña y métricas', 'Ilustraciones'],
    ['web', 'Catálogo técnico de refacciones', 'Buscador de piezas', 'Carga de 500 productos'],
    ['web', 'Sitio para festival cultural', 'Sitio con programa editable', 'Mapa interactivo'],
    ['web', 'Rediseño de sitio para escuela primaria', 'Sitio accesible y rápido', 'Migración de contenidos'],
    ['web', 'Registro en línea para congreso académico', 'Formulario con confirmaciones', 'Diseño de gafetes'],
    ['ibe', 'Evaluación comparativa del comportamiento mecánico, térmico y acústico de paneles compuestos fabricados con residuos agroindustriales de la región occidente de México', 'Informe técnico extenso con anexos de datos crudos', 'Ensayos mecánicos en laboratorio acreditado']
  ];
  const COMUNES = ['Reporte técnico en PDF con métodos, resultados y recomendaciones', 'Datos y figuras del análisis', 'Presentación ejecutiva', 'Bitácora del proyecto', 'Código documentado', 'Sesión grabada de explicación'];
  const RANGOS = { mira: [15, 35], ibe: [80, 250], prototipado: [8, 50], datos: [12, 90], web: [9, 60] }; // miles de pesos
  const PLAZOS = { mira: ['2 semanas', '3 semanas', '4 semanas'], ibe: ['2 meses', '4 meses', '6 meses'], prototipado: ['3 semanas', '6 semanas', '8 semanas'], datos: ['2 semanas', '5 semanas'], web: ['3 semanas', '6 semanas'] };
  const PLANES = [[['Anticipo 50 %', 50], ['Liquidación 50 %', 50]], [['Anticipo 50 %', 50], ['Liquidación 50 %', 50]], [['Anticipo 40 %', 40], ['Avance 30 %', 30], ['Liquidación 30 %', 30]], [['Pago único', 100]], [['Anticipo 25 %', 25], ['Segundo pago 25 %', 25], ['Tercer pago 25 %', 25], ['Liquidación 25 %', 25]]];

  const azar = (n) => { const x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] % n; };
  const uno = (l) => l[azar(l.length)];
  const dos = (n) => String(n).padStart(2, '0');
  const letras = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, '');
  const fecha = (a, b) => dos((a + azar(b - a)) % 100) + dos(1 + azar(12)) + dos(1 + azar(28));

  /** Devuelve un juego completo de campos para el formulario de documentos. */
  function generar() {
    const persona = uno(NOMBRES), moral = azar(5) < 3, empresa = uno(EMPRESAS), [clave, titulo, propio, extra] = uno(PROYECTOS);
    const p = letras(persona).split(' ').filter(x => x.length > 2), e = letras(empresa).replace(/ /g, '');
    // Homoclave 000: tiene forma de RFC, pero no corresponde a nadie
    const rfc = moral ? e.slice(0, 3) + fecha(5, 25) + '000' : (p[p.length - 2].slice(0, 2) + p[p.length - 1][0] + p[0][0]) + fecha(60, 100) + '000';
    const [min, max] = RANGOS[clave], total = (min + azar(max - min + 1)) * 1000 + azar(10) * 50;
    const conceptos = [], partes = 1 + azar(3); let resta = total;
    if (partes > 1) { const c = Math.round(total * (.08 + azar(10) / 100) / 50) * 50; conceptos.push([extra, 1, c]); resta -= c; }
    if (partes > 2) { const u = Math.round(total * .04 / 50) * 50, n = 2 + azar(3); conceptos.push(['Sesión de trabajo con el equipo del cliente', n, u]); resta -= n * u; }
    const plan = uno(PLANES); let pagado = 0;
    const pagos = plan.map(([c, x], i) => { const m = i === plan.length - 1 ? total - pagado : Math.round(total * x / 100); pagado += m; return [c, m]; });
    const usuario = letras(persona).toLowerCase().split(' ').filter(x => x.length > 2);
    return {
      clave, pagos, conceptos: [[titulo, 1, resta], ...conceptos],
      campos: {
        codigo: 'PRUEBA-' + dos(azar(100)) + dos(azar(100)), cliente_nombre: moral ? empresa : persona, cliente_tipo: moral ? 'moral' : 'fisica', cliente_representante: moral ? persona : '',
        cliente_rfc: rfc, cliente_domicilio: uno(DOMICILIOS) + ', col. ' + uno(COLONIAS) + ', C.P. ' + uno(CIUDADES),
        cliente_correo: usuario[0] + '.' + usuario[usuario.length - 1] + '@example.com', cliente_tel: '312 000 ' + dos(azar(100)) + dos(azar(100)),
        titulo, total: String(total), iva: azar(3) ? 'incluido' : 'no', entregables: [...new Set([COMUNES[0], propio, ...Array.from({ length: 1 + azar(3) }, () => uno(COMUNES))])].join('\n'),
        plazo: uno(PLAZOS[clave]), publicacion: uno(['', 'A', 'B', 'C']), dias_inicio: String(3 + azar(8)), dias_revision: String(3 + azar(8)), anios_conf: String(2 + azar(4)),
        monto_c: azar(3) ? '' : String(Math.round(total * 1.2)), retenciones: moral && !azar(3) ? String(Math.round(total / 1.16 * .1)) : ''
      },
      // Solo se usan en el documento si no has capturado tus propios datos
      prestador: { prestador_rfc: 'XXXX000000000', prestador_regimen: 'Simplificado de Confianza (ejemplo)' }
    };
  }

  window.IRP_PRUEBA = { generar, cuantos: { nombres: NOMBRES.length, empresas: EMPRESAS.length, domicilios: DOMICILIOS.length, proyectos: PROYECTOS.length } };
})();
