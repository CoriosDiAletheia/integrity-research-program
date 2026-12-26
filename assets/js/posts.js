/* =========================================================================
   Integrity Research Program — Bitácora (blog)
   Datos de artículos en ES/EN y render de listado y artículo individual.
   Se carga ANTES de main.js para que las animaciones de entrada apliquen.
   ========================================================================= */
(function () {
  'use strict';
  const img = (id, w, h) => `assets/img/fotos/${id}-${w}x${h}.webp`;
  const ARROW = '<svg class="arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg>';


  /* ---------- Investigación: gráficas de intervalo (punto = mediana, línea = intervalo) ---------- */
  const intervalChart = ({ rows, pos, ticks, band, zero, cls }) => `
<div class="iv ${cls || ''}">
${rows.map(r => `<div class="iv__row${r.hl ? ' is-key' : ''}"><span class="iv__label">${r.label}</span><span class="iv__track" aria-hidden="true">${band ? `<i class="iv__band" style="left:${pos(band[0])}%;width:${pos(band[1]) - pos(band[0])}%"></i>` : ''}${zero != null ? `<i class="iv__zero" style="left:${pos(zero)}%"></i>` : ''}<i class="iv__line" style="left:${pos(r.lo)}%;width:${pos(r.hi) - pos(r.lo)}%"></i><i class="iv__dot" style="left:${pos(r.med)}%"></i></span><span class="iv__value">${r.value}</span></div>`).join('\n')}
<div class="iv__row iv__axis" aria-hidden="true"><span></span><span class="iv__track">${ticks.map(t => `<i style="left:${pos(t[0])}%">${t[1]}</i>`).join('')}</span><span></span></div>
</div>`;

  // Tabla 4 del reporte MIRA-01-V2: zinc que llega al árbol por la raíz (g/ha al año), mediana e intervalo de 90 %
  const ZN_ROWS = [
    ['Nano, 20 nm', 'Nano, 20 nm', 2.2, 0.2, 8.2],
    ['Fina, 200 nm', 'Fine, 200 nm', 2.5, 0.2, 10.7],
    ['Micro, 2 µm', 'Micro, 2 µm', 1.7, 0.2, 6.8],
    ['Sulfato de zinc', 'Zinc sulfate', 1.8, 0.2, 8.0],
    ['Menos zinc, 0.25 %', 'Less zinc, 0.25%', 0.5, 0.03, 3.1],
    ['Más zinc, 2 %', 'More zinc, 2%', 5.7, 0.9, 23.6],
    ['Gránulo de 1.5 mm', '1.5 mm granule', 1.4, 0.1, 7.8],
    ['Gránulo de 5 mm', '5 mm granule', 2.0, 0.3, 8.8],
    ['Urea lenta', 'Slow-release urea', 2.4, 0.3, 7.6]
  ];
  const znChart = (l) => intervalChart({
    rows: ZN_ROWS.map(r => ({ label: r[l === 'en' ? 1 : 0], med: r[2], lo: r[3], hi: r[4], value: `<b>${r[2]} g</b> <small>${r[3]}–${r[4]}</small>` })),
    pos: v => +(Math.log10(v / 0.02) * 25).toFixed(2),
    ticks: [[0.1, '0.1'], [1, '1'], [10, '10'], [100, '100']], band: [45, 127]
  });

  // Tabla 5 del reporte: [es, en, fruta t/ha, cambio %, mín, máx, N perdido kg/ha, N tomado %, huertas que ganan > 5 %]
  const N_ROWS = [
    ['180 kg, 3 veces, a 5 cm', '180 kg, 3 times, 5 cm deep', 19.1, -3, -5, 0, 102, 38, 0],
    ['180 kg, 12 veces, al voleo', '180 kg, 12 times, broadcast', 23.3, 20, 3, 29, 72, 55, 84],
    ['180 kg, 12 veces, a 5 cm', '180 kg, 12 times, 5 cm deep', 22.9, 16, 3, 26, 71, 54, 83],
    ['180 kg lenta, 3 veces, al voleo', '180 kg slow, 3 times, broadcast', 23.8, 23, 3, 36, 58, 58, 84],
    ['180 kg lenta, 3 veces, a 5 cm', '180 kg slow, 3 times, 5 cm deep', 23.2, 18, 3, 30, 62, 55, 83],
    ['135 kg lenta, 3 veces, a 5 cm', '135 kg slow, 3 times, 5 cm deep', 22.8, 14, 3, 23, 34, 65, 81],
    ['110 kg lenta, 3 veces, a 5 cm', '110 kg slow, 3 times, 5 cm deep', 22.0, 9, 1, 17, 21, 72, 71],
    ['90 kg lenta, 3 veces, a 5 cm', '90 kg slow, 3 times, 5 cm deep', 20.8, 4, -5, 11, 14, 75, 43]
  ];
  const pc = (l) => (l === 'en' ? '%' : ' %');
  const sg = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  const nChart = (l) => intervalChart({
    cls: 'iv--wide', zero: 0,
    rows: N_ROWS.map(r => ({ label: r[l === 'en' ? 1 : 0], med: r[3], lo: r[4], hi: r[5], hl: r[0].startsWith('135'), value: `<b>${sg(r[3])}${pc(l)}</b> <small>${l === 'en' ? 'loses' : 'pierde'} ${r[6]} kg N/ha</small>` })),
    pos: v => +((v + 10) * 2).toFixed(2),
    ticks: [[-10, '−10' + pc(l)], [0, '0'], [10, '+10'], [20, '+20'], [30, '+30'], [40, '+40' + pc(l)]]
  });
  const nTable = (l) => {
    const H = l === 'en' ? ['Recipe (N per hectare)', 'Fruit (t/ha)', 'Change', 'N lost (kg/ha)', 'N taken up', 'Orchards gaining > 5%'] : ['Receta (N por hectárea)', 'Fruta (t/ha)', 'Cambio', 'N perdido (kg/ha)', 'N tomado', 'Huertas que ganan > 5 %'];
    const base = [l === 'en' ? 'Today: 180 kg, 3 times, broadcast' : 'Hoy: 180 kg, 3 veces, al voleo', '19.7', l === 'en' ? 'reference' : 'referencia', 100, '39' + pc(l), '–'];
    const rows = [base, ...N_ROWS.map(r => [r[l === 'en' ? 1 : 0], r[2].toFixed(1), `${sg(r[3])}${pc(l)} (${sg(r[4])} ${l === 'en' ? 'to' : 'a'} ${sg(r[5])})`, r[6], r[7] + pc(l), r[8] + pc(l)])];
    return `<details class="fig-data"><summary>${l === 'en' ? 'See the data table' : 'Ver la tabla de datos'}</summary><div class="table-scroll" tabindex="0"><table class="spec-table"><thead><tr>${H.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  };
  const INV = 'assets/investigacion/';
  const figImg = (file, w, h, alt, cap, zoom) => `<figure class="fig"><a class="fig__frame" href="${INV}${file}" target="_blank" rel="noopener" aria-label="${zoom}"><img src="${INV}${file}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${alt}"></a><figcaption>${cap}</figcaption></figure>`;
  const figVideo = (label, cap) => `<figure class="fig"><video class="fig__frame" controls playsinline preload="none" width="1280" height="720" poster="${INV}zinc-60-dias.webp" aria-label="${label}"><source src="${INV}zinc-60-dias.mp4" type="video/mp4"></video><figcaption>${cap}</figcaption></figure>`;
  const pdfLink = (t) => `<p><a class="btn btn--primary" href="${INV}zinc-urea-limon-reporte.pdf" target="_blank" rel="noopener">${t}</a></p>`;

  /* ---------- Récord de investigación ----------
     Una entrada por estudio TERMINADO. investigaciones.html y el resumen de cada año se arman solos con esta lista.
     Confidencial: solo área, tipo de método y año. Nunca cliente, lugar, clave ni resultados.
     portada: imagen de la portada, dentro de assets/investigacion/. La confidencial es genérica, con un relieve de muestra. */
  const CORTE = '2026-12-25'; // hasta qué día está al corriente la lista
  const INVESTIGACIONES = [
    {
      anio: 2026, estado: 'publicado', clave: 'MIRA-01-V2', url: 'nanoparticulas-de-zinc-para-el-limon.html',
      titulo: { es: 'Urea con nanopartículas de zinc para el limón de Tecomán', en: 'Urea with zinc nanoparticles for Tecomán lime trees' },
      area: { es: 'Agricultura y suelo', en: 'Agriculture and soil' },
      metodo: { es: 'Simulación por computadora con datos publicados', en: 'Computer simulation with published data' },
      hallazgo: { es: 'El zinc casi no llega al árbol; repartir mejor el nitrógeno sí ayudaría.', en: 'Hardly any zinc reaches the tree; spreading nitrogen out better would help.' },
      cifras: { simulaciones: 8800, fuentes: 25 },
      portada: 'reporte/pagina-01.webp',
      brief: { es: 'Se simuló el camino completo: cómo se disuelve el gránulo, qué alcanza a tomar la raíz y qué pasa con el nitrógeno durante un año en 200 huertas posibles.', en: 'The whole path was simulated: how the granule dissolves, what the root can take up and what happens to nitrogen over a year in 200 possible orchards.' }
    },
    {
      anio: 2026, estado: 'confidencial',
      titulo: { es: 'Estudio técnico remoto de terreno', en: 'Remote technical land study' },
      area: { es: 'Territorio y agua', en: 'Land and water' },
      metodo: { es: 'Imágenes satelitales, relieve y simulación', en: 'Satellite imagery, terrain and simulation' },
      portada: 'reporte/portada-confidencial.webp',
      brief: { es: 'A grandes rasgos: se estudió un terreno a distancia, con imágenes de satélite y modelos de relieve, y se simuló en computadora lo que no se ve desde arriba.', en: 'In broad terms: a piece of land was studied remotely, with satellite images and terrain models, and what cannot be seen from above was simulated on a computer.' }
    }
  ];
  const ESTADO_INV = { publicado: { es: 'Publicado', en: 'Published' }, confidencial: { es: 'Confidencial', en: 'Confidential' } };
  function numerosDe(anio) {
    const l = INVESTIGACIONES.filter(x => x.anio === anio), suma = (k) => l.reduce((a, x) => a + ((x.cifras || {})[k] || 0), 0);
    return {
      estudios: l.length, publicados: l.filter(x => x.estado === 'publicado').length, confidenciales: l.filter(x => x.estado === 'confidencial').length,
      simulaciones: suma('simulaciones'), fuentes: suma('fuentes'), articulos: POSTS.filter(p => p.date.startsWith(anio + '-')).length
    };
  }
  // Protagonistas: los estudios. Las simulaciones y fuentes van en la ficha de cada estudio.
  function cifrasDe(anio, l) {
    const n = numerosDe(anio), f = (v) => v.toLocaleString('en-US'), en = l === 'en', uno = (v, a, b) => (v === 1 ? a : b);
    return [
      [f(n.estudios), en ? uno(n.estudios, 'study completed', 'studies completed') : uno(n.estudios, 'estudio terminado', 'estudios terminados')],
      [f(n.publicados), en ? 'published in full, with its report' : uno(n.publicados, 'publicado completo, con su reporte', 'publicados completos, con su reporte')],
      [f(n.confidenciales), en ? 'confidential' : uno(n.confidenciales, 'confidencial', 'confidenciales')]
    ].filter(Boolean).map(([a, b]) => `<p><b>${a}</b><span>${b}</span></p>`).join('');
  }

  /* ---------- Terreno: mapa por capas, corte del valle, temporadas del río y lluvia ----------
     Desembocadura del río Armería, Colima. Relieve Copernicus GLO-30; Sentinel-2 L2A 2018–2026; JRC Global Surface Water 1984–2021; NASA POWER 2001–2025. */
  const TER = INV + 'terreno/';
  const CAPAS = [
    ['foto', 'Foto', 'Photo', 'Sentinel-2, 21 de enero de 2026. Cada píxel mide 10 metros.', 'Sentinel-2, January 21, 2026. Each pixel is 10 meters wide.', []],
    ['relieve', 'Relieve', 'Terrain', 'Altura sobre el mar, exagerada para que se note. Las líneas marcan cada 5 metros.', 'Height above sea level, exaggerated so it shows. Lines mark every 5 meters.', [['#1f4b35', '0 m', '0 m'], ['#a9bd8b', '15 m', '15 m'], ['#c9a36b', '30 m', '30 m']]],
    ['agua', 'Agua', 'Water', 'Dónde vio agua el satélite Landsat entre 1984 y 2021, y qué tan seguido.', 'Where the Landsat satellites saw water between 1984 and 2021, and how often.', [['#a9cfe0', 'Rara vez', 'Rarely'], ['#0f5a86', 'Seguido', 'Often']]],
    ['vegetacion', 'Verdor', 'Greenness', 'Once meses de 2026 (en septiembre las nubes no dejaron ver).', 'Eleven months of 2026 (clouds blocked the view in September).', [['#1f6b45', 'Verde todos los meses', 'Green every month'], ['#e3b45c', 'Verde a veces', 'Green at times'], ['#cdbf9f', 'Sin verdor claro', 'No clear greenness']]]
  ];
  const mapaCapas = (l) => { const e = l === 'en'; return `<figure class="fig capas"><fieldset><legend>${e ? 'Choose what to see' : 'Elige qué ver'}</legend>${CAPAS.map((c, i) => `<input type="radio" name="capa-${l}" id="capa-${l}-${c[0]}" class="capas__r capas__r--${i}"${i === 1 ? ' checked' : ''}><label for="capa-${l}-${c[0]}">${c[e ? 2 : 1]}</label>`).join('')}
<div class="capas__marco">${CAPAS.map((c, i) => `<img class="capas__img capas__img--${i}" src="${TER}${c[0]}.webp" width="1200" height="1190" loading="lazy" decoding="async" alt="${e ? c[2] + ' of the Armería river mouth. ' + c[4] : c[1] + ' de la desembocadura del río Armería. ' + c[3]}">`).join('')}
<span class="capas__lugar" style="left:67%;top:21%">${e ? 'Armería River' : 'Río Armería'}</span><span class="capas__lugar" style="left:45%;top:68%">Boca de Pascuales</span><span class="capas__lugar capas__lugar--mar" style="left:12%;top:82%">${e ? 'Pacific Ocean' : 'Océano Pacífico'}</span><span class="capas__escala" aria-hidden="true">1 km</span></div>
${CAPAS.map((c, i) => `<div class="capas__txt capas__txt--${i}">${c[5].length ? `<p class="fig__key">${c[5].map(k => `<span><i class="k-cuadro" style="background:${k[0]}"></i>${k[e ? 2 : 1]}</span>`).join('')}</p>` : ''}<p>${c[e ? 4 : 3]}</p></div>`).join('')}</fieldset></figure>`; };

  // Altura cada 50 m sobre una línea de oeste a este que cruza el río (5.7 km), en metros sobre el mar
  const CORTE_VALLE = [8.8, 8.7, 8.2, 7.9, 8.9, 10.9, 13.0, 15.7, 15.1, 12.0, 11.2, 11.7, 12.8, 12.4, 11.7, 11.5, 11.3, 10.6, 10.0, 10.1, 10.7, 12.1, 14.1, 11.9, 8.7, 7.8, 7.8, 8.0, 8.4, 9.0, 9.6, 11.0, 10.1, 9.2, 9.9, 9.2, 10.6, 12.9, 12.2, 11.5, 11.4, 10.8, 12.2, 11.3, 10.3, 8.6, 6.6, 6.7, 7.3, 8.0, 8.1, 6.8, 6.1, 8.1, 10.7, 10.3, 10.2, 10.1, 10.2, 10.5, 9.9, 11.4, 10.9, 9.9, 9.5, 10.6, 10.9, 10.5, 9.9, 10.4, 10.0, 11.2, 16.7, 18.7, 20.0, 19.9, 19.8, 19.9, 19.6, 20.0, 20.3, 20.6, 20.8, 21.2, 20.8, 20.9, 20.6, 21.1, 20.9, 20.3, 20.3, 21.3, 21.6, 20.7, 20.7, 21.7, 22.0, 21.7, 23.4, 22.8, 23.2, 23.0, 23.0, 22.4, 22.8, 23.1, 23.3, 24.5, 24.8, 25.1, 24.6, 24.1, 24.2, 25.1];
  const corteValle = (l) => { const e = l === 'en', n = CORTE_VALLE.length - 1, pts = CORTE_VALLE.map((h, i) => `${(i / n * 100).toFixed(2)},${(100 - h / 30 * 100).toFixed(2)}`).join(' ');
    return `<div class="corte" role="img" aria-label="${e ? 'Profile from west to east: the river lies at about 7 meters; one kilometer to the east the land climbs from 10 to 20 meters in a single step' : 'Corte de oeste a este: el río queda a unos 7 metros; un kilómetro al este el terreno sube de 10 a 20 metros en un solo escalón'}">
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,100 ${pts} 100,100"/><polyline points="${pts}"/></svg>
${[10, 20, 30].map(v => `<i class="corte__y" style="bottom:${v / 30 * 100}%">${v} m</i>`).join('')}
<b class="corte__n" style="left:42.5%;bottom:47%">${e ? 'River' : 'Río'}</b><b class="corte__n" style="left:62.5%;bottom:76%">${e ? 'Step' : 'Escalón'}</b></div>
<p class="corte__x"><span>${e ? 'West' : 'Oeste'}</span><span>5.7 km</span><span>${e ? 'East' : 'Este'}</span></p>`; };

  const RIO_HA = [[2018, 16.7], [2019, 9.3], [2020, 7.7], [2021, 16.4], [2022, 30.1], [2023, 16.6], [2024, 17.7], [2025, 6.1], [2026, 5.8]];
  const rioAnios = (l) => `<ol class="rios">${RIO_HA.map(([a, h]) => `<li><img src="${TER}rio-${a}.webp" width="600" height="700" loading="lazy" decoding="async" alt="${l === 'en' ? `Visible water in the ${a} dry season` : `Agua visible en la temporada seca de ${a}`}"><span><b>${a}</b> ${h} ha</span></li>`).join('')}</ol>`;

  const LLUVIA = [10, 16, 8, 1, 15, 130, 176, 194, 213, 111, 25, 7]; // mm al mes, promedio 2001–2025
  const MES = { es: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const lluviaMes = (l) => `<ol class="lluvia">${LLUVIA.map((v, i) => `<li><b>${v}</b><i style="height:${Math.round(v / 213 * 190)}px"></i><span>${MES[l][i]}</span></li>`).join('')}</ol>`;

  const POSTS = [
    {
      slug: 'terreno-sin-pisarlo', page: 'que-se-puede-saber-de-un-terreno-sin-pisarlo.html', // página propia
      date: '2026-12-25', minutes: 5,
      cat: { es: 'Métodos', en: 'Methods' },
      img: 'irp-terreno',
      alt: { es: 'La costa de Colima junto al río Armería: a la izquierda, la imagen de satélite; a la derecha, el relieve en colores', en: 'The Colima coast by the Armería River: satellite image on the left, colored terrain on the right' },
      title: { es: 'Qué se puede saber de un terreno sin pisarlo', en: 'What you can learn about land without setting foot on it' },
      excerpt: {
        es: 'Relieve, agua, vegetación y lluvia de un pedazo de Colima, vistos solo con datos públicos. Y lo que solo se sabe yendo.',
        en: 'Terrain, water, vegetation and rainfall for a piece of Colima, seen only through public data. And what you can only learn by going.'
      },
      body: {
        es: () => `
<div class="keyfacts">
<p><b>69 km²</b><span>de tierra revisados desde una computadora</span></p>
<p><b>42 años</b><span>de imágenes públicas consultadas, de 1984 a 2026</span></p>
<p><b>0 visitas</b><span>y por eso hay preguntas que quedan abiertas</span></p>
</div>
<p>Antes de comprar, sembrar o construir conviene caminar el terreno. Pero mucho se puede averiguar antes, gratis y desde lejos. Para mostrarlo elegimos un lugar que cualquiera puede ubicar en el mapa: la desembocadura del río Armería, en la costa de Colima. Es un ejemplo hecho para este artículo, no el estudio de un cliente.</p>
${mapaCapas('es')}
<aside class="pide">
<p class="fig__title">¿Quieres esto de tu terreno?</p>
<p class="pide__p">Desde $15,000 MXN, en 2 semanas</p>
<p>Hacemos el estudio a distancia: relieve, agua, suelo y riesgos, con mapas y un resumen para decidir. El completo cuesta $30,000 y toma de 3 a 4 semanas.</p>
<div class="flex wrap gap-s"><a class="btn btn--primary" href="contacto.html#terreno">Pedir un estudio</a><a class="btn btn--ghost" href="servicios.html#terreno">Ver qué incluye</a></div>
</aside>
<h2>1. Qué tan alto y plano es</h2>
<p>Un modelo de relieve gratuito cubre casi todo el planeta. Aquí muestra una planicie baja: 44 % de la tierra está a menos de 10 metros sobre el mar, y lo más alto no llega a 40.</p>
<p>También enseña algo que en la foto casi no se nota. Al este del río hay un escalón: el terreno sube unos 10 metros en cerca de 200 metros de distancia.</p>
<figure class="fig fig--chart"><p class="fig__title">Un corte del valle, de oeste a este</p><p class="fig__sub">Metros sobre el nivel del mar. La altura está muy exagerada respecto al ancho.</p>
${corteValle('es')}
<figcaption>El modelo mide lo primero que encuentra desde arriba, así que los bultos pequeños pueden ser árboles. Puede fallar varios metros, y sus datos son de 2011 a 2015.</figcaption></figure>
<p><strong>Para qué sirve:</strong> saber qué partes son bajas, hacia dónde escurre el agua y dónde conviene medir con más detalle.</p>
<h2>2. Por dónde anda el agua</h2>
<p>El río no ocupa siempre el mismo lugar. Comparamos nueve temporadas secas, de 2018 a 2026, en los últimos kilómetros antes del mar. El agua visible fue de 6 a 30 hectáreas según el año, y ningún punto tuvo agua en las nueve.</p>
<figure class="fig fig--chart"><p class="fig__title">El mismo tramo, nueve temporadas secas</p><p class="fig__sub">Agua visible entre febrero y abril, en hectáreas.</p>
<p class="fig__key"><span><i class="k-cuadro" style="background:#0f5a86"></i>Agua ese año</span><span><i class="k-cuadro" style="background:#cfdde0"></i>Agua en otro de los nueve años</span></p>
${rioAnios('es')}
<figcaption>Cada mapa junta cuatro fechas. Donde el cauce es más angosto que un píxel, el satélite puede no verlo aunque lleve agua.</figcaption></figure>
<p><strong>Para qué sirve:</strong> ver qué franja ha usado el río antes de poner algo junto a la orilla. No es un mapa de inundación: las crecidas suelen venir con nubes, y casi no quedan en estas imágenes.</p>
<h2>3. Qué está verde y cuándo</h2>
<p>Las plantas sanas reflejan mucha luz infrarroja, y el satélite la mide. Revisamos once meses de 2026: 61 % de la tierra se mantuvo verde en todos, incluso en plena temporada seca. Otro 36 % estuvo verde solo una parte del año.</p>
<p><strong>Para qué sirve:</strong> distinguir terrenos con riego o árboles de los que dependen de la lluvia, y encontrar manchas débiles dentro de una huerta. No dice qué cultivo es ni por qué está débil.</p>
<h2>4. Cuándo llueve</h2>
<p>En un año promedio caen unos 900 mm, y 91 % llega entre junio y octubre. El resto del año, una huerta vive del riego.</p>
<figure class="fig fig--chart"><p class="fig__title">Lluvia promedio por mes</p><p class="fig__sub">Milímetros, de 2001 a 2025.</p>
${lluviaMes('es')}
<figcaption>Estimación de la NASA para una zona de unos 50 km de lado. Sirve para conocer el ritmo del año, no la lluvia exacta de una parcela.</figcaption></figure>
<h2>Lo que solo se sabe yendo</h2>
<ul>
<li><span><strong>Cómo es el suelo:</strong> textura, sales, nutrientes y profundidad.</span></li>
<li><span><strong>Si aguanta una construcción:</strong> requiere un estudio de mecánica de suelos.</span></li>
<li><span><strong>Agua subterránea:</strong> si hay, a qué profundidad y de qué calidad.</span></li>
<li><span><strong>Los linderos:</strong> los dan las escrituras y un levantamiento, no una foto satelital.</span></li>
<li><span><strong>Alturas exactas:</strong> para nivelar o drenar hace falta topografía.</span></li>
<li><span><strong>Lo que sabe la gente:</strong> hasta dónde llegó el agua en la última crecida.</span></li>
</ul>
<blockquote>Lo remoto no reemplaza la visita: dice a dónde ir primero.</blockquote>
<h2>De dónde salen los datos</h2>
<ul>
<li><span><a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM" target="_blank" rel="noopener">Copernicus DEM GLO-30</a>, relieve con celdas de 30 metros.</span></li>
<li><span><a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/" target="_blank" rel="noopener">Sentinel-2</a>, imágenes de 2018 a 2026. Contiene datos modificados de Copernicus Sentinel.</span></li>
<li><span><a href="https://global-surface-water.appspot.com/" target="_blank" rel="noopener">Global Surface Water</a>, agua superficial de 1984 a 2021. Fuente: EC JRC/Google.</span></li>
<li><span><a href="https://power.larc.nasa.gov/" target="_blank" rel="noopener">NASA POWER</a>, lluvia mensual de 2001 a 2025.</span></li>
</ul>
<p>El agua se detectó con el índice MNDWI mayor que cero, y el verdor con un NDVI de 0.4 o más. Son umbrales comunes, no verificados en este sitio.</p>
<p>¿Tienes un terreno y no sabes por dónde empezar? <a href="contacto.html#terreno">Cuéntanos qué quieres hacer con él</a> o mira <a href="servicios.html#terreno">qué incluye el estudio y cuánto cuesta</a>.</p>`,
        en: () => `
<div class="keyfacts">
<p><b>69 km²</b><span>of land reviewed from a computer</span></p>
<p><b>42 years</b><span>of public imagery consulted, 1984 to 2026</span></p>
<p><b>0 visits</b><span>which is why some questions stay open</span></p>
</div>
<p>Before you buy, plant or build, it pays to walk the land. But a lot can be learned beforehand, for free and from afar. To show how, we picked a place anyone can find on a map: the mouth of the Armería River, on the coast of Colima, Mexico. It is an example made for this article, not a client's study.</p>
${mapaCapas('en')}
<aside class="pide">
<p class="fig__title">Want this for your land?</p>
<p class="pide__p">From $15,000 MXN, in 2 weeks</p>
<p>We do the study remotely: terrain, water, soil and risks, with maps and a summary to help you decide. The complete one costs $30,000 MXN and takes 3 to 4 weeks.</p>
<div class="flex wrap gap-s"><a class="btn btn--primary" href="contacto.html#terreno">Request a study</a><a class="btn btn--ghost" href="servicios.html#terreno">See what it includes</a></div>
</aside>
<h2>1. How high and flat it is</h2>
<p>A free terrain model covers almost the whole planet. Here it shows a low plain: 44% of the land is less than 10 meters above the sea, and the highest point is under 40.</p>
<p>It also reveals something the photo barely shows. East of the river there is a step: the land climbs about 10 meters over some 200 meters of distance.</p>
<figure class="fig fig--chart"><p class="fig__title">A slice through the valley, west to east</p><p class="fig__sub">Meters above sea level. Height is greatly exaggerated relative to width.</p>
${corteValle('en')}
<figcaption>The model measures the first thing it meets from above, so small bumps may be trees. It can be off by several meters, and its data dates from 2011 to 2015.</figcaption></figure>
<p><strong>What it is good for:</strong> knowing which parts are low, which way water drains and where to measure in more detail.</p>
<h2>2. Where the water goes</h2>
<p>The river does not always sit in the same place. We compared nine dry seasons, 2018 to 2026, over the last few kilometers before the sea. Visible water ranged from 6 to 30 hectares depending on the year, and no single point had water in all nine.</p>
<figure class="fig fig--chart"><p class="fig__title">The same stretch, nine dry seasons</p><p class="fig__sub">Visible water between February and April, in hectares.</p>
<p class="fig__key"><span><i class="k-cuadro" style="background:#0f5a86"></i>Water that year</span><span><i class="k-cuadro" style="background:#cfdde0"></i>Water in another of the nine years</span></p>
${rioAnios('en')}
<figcaption>Each map combines four dates. Where the channel is narrower than a pixel, the satellite may miss it even if it carries water.</figcaption></figure>
<p><strong>What it is good for:</strong> seeing which strip the river has used before putting anything near the bank. It is not a flood map: floods usually come with clouds and barely appear in these images.</p>
<h2>3. What is green, and when</h2>
<p>Healthy plants reflect a lot of infrared light, and the satellite measures it. We reviewed eleven months of 2026: 61% of the land stayed green in all of them, even at the height of the dry season. Another 36% was green for only part of the year.</p>
<p><strong>What it is good for:</strong> telling irrigated or tree-covered land from land that depends on rain, and finding weak patches inside an orchard. It does not say which crop it is or why it is weak.</p>
<h2>4. When it rains</h2>
<p>An average year brings about 900 mm, and 91% of it falls between June and October. The rest of the year, an orchard lives on irrigation.</p>
<figure class="fig fig--chart"><p class="fig__title">Average rainfall by month</p><p class="fig__sub">Millimeters, 2001 to 2025.</p>
${lluviaMes('en')}
<figcaption>NASA estimate for an area about 50 km across. It shows the rhythm of the year, not the exact rainfall on one plot.</figcaption></figure>
<h2>What you only learn by going</h2>
<ul>
<li><span><strong>What the soil is like:</strong> texture, salts, nutrients and depth.</span></li>
<li><span><strong>Whether it can hold a building:</strong> that takes a geotechnical study.</span></li>
<li><span><strong>Groundwater:</strong> whether there is any, how deep and how good.</span></li>
<li><span><strong>Boundaries:</strong> they come from deeds and a survey, not from a satellite photo.</span></li>
<li><span><strong>Exact heights:</strong> leveling or draining needs a topographic survey.</span></li>
<li><span><strong>What people know:</strong> how far the water came in the last flood.</span></li>
</ul>
<blockquote>Remote work does not replace the visit: it tells you where to go first.</blockquote>
<h2>Where the data comes from</h2>
<ul>
<li><span><a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM" target="_blank" rel="noopener">Copernicus DEM GLO-30</a>, terrain in 30-meter cells.</span></li>
<li><span><a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/" target="_blank" rel="noopener">Sentinel-2</a>, images from 2018 to 2026. Contains modified Copernicus Sentinel data.</span></li>
<li><span><a href="https://global-surface-water.appspot.com/" target="_blank" rel="noopener">Global Surface Water</a>, surface water from 1984 to 2021. Source: EC JRC/Google.</span></li>
<li><span><a href="https://power.larc.nasa.gov/" target="_blank" rel="noopener">NASA POWER</a>, monthly rainfall from 2001 to 2025.</span></li>
</ul>
<p>Water was detected with an MNDWI index above zero, and greenness with an NDVI of 0.4 or more. These are common thresholds, not verified at this site.</p>
<p>Do you have a piece of land and don't know where to start? <a href="contacto.html#terreno">Tell us what you want to do with it</a> or see <a href="servicios.html#terreno">what the study includes and what it costs</a>.</p>`
      }
    },
    {
      slug: 'anio-2026', page: 'integrity-en-2026.html', // página propia
      date: '2026-12-25', minutes: 3,
      cat: { es: 'Resumen del año', en: 'Year in review' },
      img: 'irp-anio-2026',
      alt: { es: 'El número 2026 sobre curvas de nivel del terreno de Colima', en: 'The number 2026 over contour lines of the Colima terrain' },
      title: { es: 'Integrity en 2026: el año en números', en: 'Integrity in 2026: the year in numbers' },
      excerpt: {
        es: 'Qué estudios terminamos, cuáles puedes leer completos, qué aprendimos y qué sigue abierto.',
        en: 'Which studies we completed, which you can read in full, what we learned and what remains open.'
      },
      // Función: usa los números de la lista de arriba, que se cuentan cuando ya existen todos los artículos
      body: {
        es: () => `
<div class="keyfacts">${cifrasDe(2026, 'es')}</div>
<p>Este es el primer resumen anual de Integrity. La idea es sencilla: contar qué se terminó, qué se puede leer completo y qué queda reservado, sin inflar nada.</p>
<h2>Lo que investigamos</h2>
<h3>Zinc para el limón de Tecomán</h3>
<p>Simulamos qué pasa con la urea recubierta de zinc desde el gránulo hasta la huerta. El zinc casi no llega al árbol. Lo que sí movería la cosecha es repartir mejor el nitrógeno. El artículo, las gráficas y el reporte están <a href="nanoparticulas-de-zinc-para-el-limon.html">publicados completos</a>.</p>
<h3>Un estudio técnico remoto de terreno</h3>
<p>Combinó imágenes satelitales, relieve y simulación para entender un terreno a distancia. Es confidencial: solo contamos que existe y con qué tipo de métodos se hizo.</p>
<h2>Lo que aprendimos</h2>
<ul>
<li><span><strong>Revisar lo propio vale la pena.</strong> Rehicimos nuestro estudio de zinc y encontramos que una explicación estaba equivocada. La corrección está en el reporte.</span></li>
<li><span><strong>Un resultado negativo también sirve.</strong> Saber que una idea no funcionaría ahorra un ensayo caro.</span></li>
<li><span><strong>Falta campo.</strong> El estudio de zinc es simulado y necesita mediciones en una huerta real.</span></li>
</ul>
<h2>Lo que construimos</h2>
<ul>
<li><span>Un sitio nuevo, en español e inglés.</span></li>
<li><span>Un portal donde cada cliente ve el avance, los documentos y los pagos de sus proyectos.</span></li>
<li><span>El <a href="investigaciones.html">récord de investigación</a>, una lista pública de los estudios terminados.</span></li>
</ul>
<h2>Lo que compartimos</h2>
<p>Este año salieron ${numerosDe(2026).articulos} artículos en la bitácora. El más completo, además del zinc, muestra <a href="que-se-puede-saber-de-un-terreno-sin-pisarlo.html">qué se puede saber de un terreno sin pisarlo</a>: un ejemplo abierto en la costa de Colima, hecho solo con datos públicos, con mapas de relieve, agua y vegetación.</p>
<h2>Lo que sigue abierto</h2>
<p>Buscamos una huerta en Colima para probar en campo lo que encontró la simulación. El telescopio Tenacity de 10 pulgadas está en diseño: le falta mucho y no tiene fecha. GloCo y Ad Astra siguen siendo propuestas, sin lanzamientos a la fecha.</p>
<blockquote>Contar lo que hicimos, y también lo que falta.</blockquote>
<p>Si tienes una pregunta que valga un estudio en 2027, <a href="contacto.html">escríbenos</a>.</p>
<p class="muted">Corte: 25 de diciembre de 2026.</p>`,
        en: () => `
<div class="keyfacts">${cifrasDe(2026, 'en')}</div>
<p>This is Integrity's first yearly recap. The idea is simple: say what was completed, what can be read in full and what stays private, without inflating anything.</p>
<h2>What we researched</h2>
<h3>Zinc for Tecomán lime trees</h3>
<p>We simulated what happens to zinc-coated urea from the granule to the orchard. Hardly any zinc reaches the tree. What would move the harvest is spreading nitrogen out better. The article, charts and report are <a href="nanoparticulas-de-zinc-para-el-limon.html">published in full</a>.</p>
<h3>A remote technical land study</h3>
<p>It combined satellite imagery, terrain and simulation to understand a piece of land from a distance. It is confidential: we only say that it exists and what kind of methods it used.</p>
<h2>What we learned</h2>
<ul>
<li><span><strong>Checking your own work pays off.</strong> We redid our zinc study and found that one explanation was wrong. The correction is in the report.</span></li>
<li><span><strong>A negative result is useful too.</strong> Knowing an idea would not work saves an expensive trial.</span></li>
<li><span><strong>Field work is missing.</strong> The zinc study is simulated and needs measurements in a real orchard.</span></li>
</ul>
<h2>What we built</h2>
<ul>
<li><span>A new site, in Spanish and English.</span></li>
<li><span>A portal where each client sees the progress, documents and payments of their projects.</span></li>
<li><span>The <a href="investigaciones.html">research record</a>, a public list of completed studies.</span></li>
</ul>
<h2>What we shared</h2>
<p>We published ${numerosDe(2026).articulos} journal articles this year. The most complete one, besides zinc, shows <a href="que-se-puede-saber-de-un-terreno-sin-pisarlo.html">what you can learn about land without setting foot on it</a>: an open example on the coast of Colima, made only with public data, with maps of terrain, water and vegetation.</p>
<h2>What remains open</h2>
<p>We are looking for an orchard in Colima to test in the field what the simulation found. The 10-inch Tenacity telescope is in design: it has a long way to go and no date. GloCo and Ad Astra are still proposals, with no launches to date.</p>
<blockquote>Telling what we did, and also what is missing.</blockquote>
<p>If you have a question worth a study in 2027, <a href="contacto.html">write to us</a>.</p>
<p class="muted">As of December 25, 2026.</p>`
      }
    },
    {
      slug: 'zinc-limon', page: 'nanoparticulas-de-zinc-para-el-limon.html', // página propia
      date: '2026-12-25', minutes: 6,
      cat: { es: 'Investigación', en: 'Research' },
      img: 'irp-zinc',
      alt: { es: 'Simulación de dos gránulos de urea con zinc en un cubo de suelo: primero se extiende el nitrógeno, después queda el zinc junto al gránulo', en: 'Simulation of two zinc-coated urea granules in a cube of soil: nitrogen spreads first, then zinc remains next to the granule' },
      title: { es: 'Nanopartículas de zinc para el limón: el nitrógeno viaja, el zinc se queda', en: 'Zinc nanoparticles for lime trees: nitrogen travels, zinc stays' },
      excerpt: {
        es: 'Simulamos urea recubierta con zinc en el suelo de Tecomán, del gránulo a la huerta. El zinc casi no llega al árbol; repartir mejor el nitrógeno sí ayudaría.',
        en: 'We simulated zinc-coated urea in the soil of Tecomán, from granule to orchard. Hardly any zinc reaches the tree; spreading nitrogen out better would help.'
      },
      body: {
        es: `
<div class="util">
<p class="util__t">Lo útil, en corto</p>
<p><strong>Reparte mejor el nitrógeno.</strong> En la simulación, la huerta dio 14 % más fruta con 135 kg de urea lenta por hectárea que con los 180 kg de siempre en tres aplicaciones, y la pérdida de nitrógeno bajó a un tercio.</p>
<p><strong>El zinc en la urea no alcanza para nutrir el árbol.</strong> Casi no llega a la raíz; la vía más directa es la hoja.</p>
<p><strong>Falta el costo.</strong> No lo calculamos, y la urea lenta cuesta más por kilo. Haz esa cuenta y prueba en una parte de la huerta antes de cambiar todo.</p>
<p><a href="#cosecha">Ir directo a lo que movería la cosecha</a></p>
</div>
<div class="keyfacts">
<p><b>+14 %</b><span>de fruta con menos nitrógeno, mejor repartido (de 3 a 23 %)</span></p>
<p><b>≈ 2 g</b><span>de zinc por hectárea al año llegarían al árbol desde el gránulo</span></p>
<p><b>≈ 80 g</b><span>por hectárea al año le faltan</span></p>
</div>
<p class="sim-note"><strong>Es un estudio simulado.</strong> Usa modelos por computadora y datos publicados. No se midió nada en Tecomán y no ha pasado por revisión de pares. Sirve para decidir qué probar en campo, no como receta de fertilización.</p>
<p>El limón mexicano de Tecomán crece en suelos calcáreos, donde es común que falte zinc. Una idea atractiva es recubrir la urea con óxido de zinc, incluso en nanopartículas, para dar nitrógeno y zinc en una sola aplicación. Quisimos saber si funcionaría antes de gastar en un ensayo.</p>
<h2>La pregunta</h2>
<p>Para que la idea sirva tienen que cumplirse tres cosas: que el zinc se disuelva, que una raíz lo encuentre antes de que el suelo lo atrape, y que lo que tome alcance para el árbol. Simulamos los tres pasos, del gránulo a la huerta: unas 8,800 simulaciones del gránulo y 520 recetas de nitrógeno en 200 huertas posibles.</p>
<h2>El nitrógeno viaja, el zinc se queda</h2>
<p>La urea se disuelve en horas y a los tres días ya llenó el centímetro vecino. El zinc también se disuelve, pero el suelo lo atrapa enseguida: el 90 % queda a cerca de un milímetro del gránulo.</p>
${figVideo('Video sin sonido: 60 días de simulación alrededor de dos gránulos de urea con zinc', 'Sesenta días en 16 segundos, sin sonido. En azul, el nitrógeno amoniacal; en naranja, el zinc disponible para la raíz.')}
${figImg('zinc-cubo-3d.webp', 1800, 1274, 'Seis momentos de un cubo de suelo de 24 milímetros: el nitrógeno llena el cubo hacia el día 3 y se va; el zinc forma una capa delgada junto a cada gránulo', 'Dos gránulos en un cubo de suelo de 24 mm, del día 0.5 al 60. Solo aprovecha el zinc la raíz que pasa pegada al gránulo, y cuatro de cada cinco gránulos no tienen ninguna en su zona.', 'Abrir la figura en grande')}
<h2>¿Nano o micro? Casi da igual</h2>
<p>La nanopartícula se disuelve primero, pero también queda fija primero. Probamos nueve gránulos distintos y ninguno se acercó a lo que el árbol necesita. El tipo de suelo pesó mucho más que el tamaño de la partícula.</p>
<figure class="fig fig--chart"><p class="fig__title">Zinc que llega al árbol por la raíz</p><p class="fig__sub">Gramos por hectárea al año. Cada marca del eje es 10 veces la anterior.</p>
<p class="fig__key"><span><i class="k-dot"></i>Mediana e intervalo de 90 %</span><span><i class="k-band"></i>Lo que falta: 45 a 127 g</span></p>
${znChart('es')}
<figcaption>Con 180 kg de nitrógeno por hectárea al año. Cada gránulo se simuló en los mismos 60 suelos.</figcaption></figure>
<p>La vía más directa es la hoja. En la simulación, el gránulo casi no mueve el zinc foliar, mientras que en cítricos la aspersión llega a multiplicarlo por cinco, según un estudio publicado (Du y otros, 2015).</p>
<h2 id="cosecha">Lo que sí movería la cosecha</h2>
<p>El resultado más útil no fue sobre el zinc. Con la práctica de referencia, 180 kg de nitrógeno por hectárea en tres aplicaciones al voleo, se pierden unos 100 kg. Repartir mejor esa dosis es lo que más ayuda.</p>
<figure class="fig fig--chart"><p class="fig__title">Cambio de cosecha contra la práctica actual</p><p class="fig__sub">Nitrógeno por hectárea al año. La práctica actual pierde 100 kg.</p>
<p class="fig__key"><span><i class="k-dot"></i>Mediana y 80 % de las huertas</span></p>
${nChart('es')}
<figcaption>200 huertas simuladas, promedio de tres años. «Lenta» es urea que se libera en unos 60 días. Resaltada, la receta que proponemos probar.</figcaption>
${nTable('es')}</figure>
<ul>
<li><span><strong>Repartir ayuda.</strong> Doce aplicaciones, o urea de liberación lenta, suben la cosecha simulada cerca de 20 %.</span></li>
<li><span><strong>Enterrar sin repartir no basta.</strong> Se escapa menos al aire, pero más se va con el agua.</span></li>
<li><span><strong>Se puede bajar la dosis.</strong> Con 135 kg de liberación lenta se cosecha más que hoy y la pérdida baja a un tercio.</span></li>
<li><span><strong>Hay un piso.</strong> Con 90 kg la ganancia casi desaparece.</span></li>
</ul>
<p>Si la huerta ya fertiliza por goteo cada semana, queda poco por ganar: el riego hace el mismo trabajo.</p>
${figImg('zinc-huerta-un-anio.webp', 1800, 1426, 'Comparación de un año de nitrógeno en la huerta: con la práctica actual entra en tres golpes y se lava; con liberación lenta hay poco nitrógeno, pero todo el año', 'Un año día por día: a la izquierda la práctica actual, a la derecha 135 kg de liberación lenta. Abajo, a dónde va el nitrógeno.', 'Abrir la figura en grande')}
<h2>Corregimos nuestro propio estudio</h2>
<p>Esta es la segunda versión. La primera llegó a conclusiones prácticas parecidas, pero con una explicación equivocada: decía que el amoníaco de la urea disolvía el zinc. Con el amoníaco que se mide en campo, ese efecto es mínimo. También usaba un indicador que cambiaba según la resolución del cálculo. El reporte muestra ambas versiones lado a lado.</p>
<h2>Lo que falta</h2>
<ul>
<li><span>No hay mediciones propias de campo: el suelo y la huerta vienen de publicaciones.</span></li>
<li><span>La toma de zinc por la raíz usa datos de maíz, porque no encontramos los de cítricos.</span></li>
<li><span>No se calculó el costo. La urea de liberación lenta cuesta más por kilo.</span></li>
<li><span>No se incluyeron micorrizas ni la acumulación de zinc durante varios años.</span></li>
</ul>
<p>El siguiente paso sería un ensayo con cuatro tratamientos y unos 50 árboles en cada uno. Si el zinc nano en el gránulo gana, nuestro modelo está mal, y también queremos saberlo.</p>
<blockquote>Un buen modelo también dice cómo demostrar que se equivoca.</blockquote>
<h2>Reporte completo</h2>
<p>Quince páginas con las ecuaciones, la verificación, las tablas de parámetros y las referencias. Clave MIRA-01-V2, en nuestro <a href="investigaciones.html">récord de investigación</a>.</p>
${pdfLink('Leer el reporte (PDF, 5.8 MB)')}
<p>¿Tienes una huerta en Colima y te interesa probarlo? <a href="contacto.html">Escríbenos</a>.</p>`,
        en: `
<div class="util">
<p class="util__t">The useful part, in short</p>
<p><strong>Spread nitrogen out better.</strong> In the simulation the orchard gave 14% more fruit with 135 kg of slow-release urea per hectare than with the usual 180 kg in three applications, and nitrogen losses fell to a third.</p>
<p><strong>Zinc in the urea is not enough to feed the tree.</strong> Hardly any reaches the root; the most direct route is the leaf.</p>
<p><strong>Cost is missing.</strong> We did not calculate it, and slow-release urea costs more per kilo. Do that math and test it on part of the orchard before changing everything.</p>
<p><a href="#harvest">Go straight to what would move the harvest</a></p>
</div>
<div class="keyfacts">
<p><b>+14%</b><span>more fruit with less nitrogen, better spread out (3 to 23%)</span></p>
<p><b>≈ 2 g</b><span>of zinc per hectare per year would reach the tree from the granule</span></p>
<p><b>≈ 80 g</b><span>per hectare per year is what it lacks</span></p>
</div>
<p class="sim-note"><strong>This is a simulated study.</strong> It uses computer models and published data. Nothing was measured in Tecomán and it has not been peer reviewed. It helps decide what to test in the field; it is not a fertilization recipe.</p>
<p>Mexican lime in Tecomán grows in calcareous soils, where zinc is often lacking. One appealing idea is to coat urea with zinc oxide, even as nanoparticles, to supply nitrogen and zinc in a single application. We wanted to know whether it would work before spending on a trial.</p>
<h2>The question</h2>
<p>Three things must happen for the idea to work: the zinc has to dissolve, a root has to find it before the soil traps it, and what the root takes up has to be enough for the tree. We simulated all three steps, from granule to orchard: about 8,800 granule simulations and 520 nitrogen recipes across 200 possible orchards.</p>
<h2>Nitrogen travels, zinc stays</h2>
<p>Urea dissolves within hours and fills the surrounding centimeter by day three. Zinc dissolves too, but the soil traps it right away: 90% stays within about a millimeter of the granule.</p>
${figVideo('Silent video: 60 simulated days around two zinc-coated urea granules', 'Sixty days in 16 seconds, silent, with labels in Spanish. Blue is ammoniacal nitrogen; orange is zinc available to roots.')}
${figImg('zinc-cubo-3d.webp', 1800, 1274, 'Six moments in a 24-millimeter cube of soil: nitrogen fills the cube around day 3 and leaves; zinc forms a thin layer around each granule', 'Two granules in a 24 mm cube of soil, from day 0.5 to day 60 (labels in Spanish). Only a root passing right next to a granule can use its zinc, and four out of five granules have none in their zone.', 'Open the full-size figure')}
<h2>Nano or micro? It hardly matters</h2>
<p>The nanoparticle dissolves first, but it also gets locked up first. We tried nine different granules and none came close to what the tree needs. Soil type mattered far more than particle size.</p>
<figure class="fig fig--chart"><p class="fig__title">Zinc reaching the tree through its roots</p><p class="fig__sub">Grams per hectare per year. Each axis mark is 10 times the previous one.</p>
<p class="fig__key"><span><i class="k-dot"></i>Median and 90% interval</span><span><i class="k-band"></i>What is lacking: 45 to 127 g</span></p>
${znChart('en')}
<figcaption>With 180 kg of nitrogen per hectare per year. Every granule was simulated in the same 60 soils.</figcaption></figure>
<p>The most direct route is the leaf. In the simulation the granule barely changes leaf zinc, while in citrus, foliar spraying can multiply it by up to five, according to a published study (Du et al., 2015).</p>
<h2 id="harvest">What would move the harvest</h2>
<p>The most useful result was not about zinc. Under the reference practice, 180 kg of nitrogen per hectare in three broadcast applications, about 100 kg is lost. Spreading that dose out better is what helps most.</p>
<figure class="fig fig--chart"><p class="fig__title">Change in harvest versus current practice</p><p class="fig__sub">Nitrogen per hectare per year. Current practice loses 100 kg.</p>
<p class="fig__key"><span><i class="k-dot"></i>Median and 80% of orchards</span></p>
${nChart('en')}
<figcaption>200 simulated orchards, three-year average. “Slow” is urea released over about 60 days. Highlighted: the recipe we propose testing.</figcaption>
${nTable('en')}</figure>
<ul>
<li><span><strong>Spreading it out helps.</strong> Twelve applications, or slow-release urea, raise the simulated harvest by about 20%.</span></li>
<li><span><strong>Burying without spreading is not enough.</strong> Less escapes to the air, but more leaves with the water.</span></li>
<li><span><strong>The dose can go down.</strong> With 135 kg of slow-release urea the harvest is higher than today and losses fall to a third.</span></li>
<li><span><strong>There is a floor.</strong> At 90 kg the gain almost disappears.</span></li>
</ul>
<p>If the orchard already fertilizes through weekly drip irrigation, there is little left to gain: the irrigation does the same job.</p>
${figImg('zinc-huerta-un-anio.webp', 1800, 1426, 'One year of nitrogen in the orchard: under current practice it arrives in three pulses and washes away; with slow release there is little nitrogen, but all year long', 'One year, day by day (labels in Spanish): current practice on the left, 135 kg of slow-release urea on the right. Bottom row: where the nitrogen goes.', 'Open the full-size figure')}
<h2>We corrected our own study</h2>
<p>This is the second version. The first reached similar practical conclusions with the wrong explanation: it said ammonia from the urea dissolved the zinc. At the ammonia levels measured in the field, that effect is minimal. It also relied on an indicator that changed with the resolution of the calculation. The report shows both versions side by side.</p>
<h2>What is missing</h2>
<ul>
<li><span>There are no field measurements of our own: soil and orchard data come from publications.</span></li>
<li><span>Root zinc uptake uses corn data, because we did not find an equivalent for citrus.</span></li>
<li><span>Cost was not calculated. Slow-release urea costs more per kilo.</span></li>
<li><span>Mycorrhizae and zinc build-up over several years were not included.</span></li>
</ul>
<p>The next step would be a trial with four treatments and about 50 trees in each. If nano zinc in the granule wins, our model is wrong, and we want to know that too.</p>
<blockquote>A good model also tells you how to prove it wrong.</blockquote>
<h2>Full report</h2>
<p>Fifteen pages, in Spanish, with the equations, verification, parameter tables and references. Code MIRA-01-V2, in our <a href="investigaciones.html">research record</a>.</p>
${pdfLink('Read the report (PDF in Spanish, 5.8 MB)')}
<p>Do you have an orchard in Colima and want to try it? <a href="contacto.html">Write to us</a>.</p>`
      }
    },
    {
      slug: 'boceto-al-prototipo', page: 'del-boceto-al-prototipo.html',
      date: '2026-12-22', minutes: 3,
      cat: { es: 'Diseño y prototipado', en: 'Design & prototyping' },
      img: 'pexels-31137405',
      alt: { es: 'Impresora 3D fabricando una pieza (foto de archivo)', en: '3D printer making a part (stock photo)' },
      title: { es: 'Del boceto al prototipo: cómo trabajamos con proveedores', en: 'From sketch to prototype: how we work with providers' },
      excerpt: {
        es: 'Una idea en papel puede convertirse en un objeto que se toca. Te contamos el camino, y qué parte hacemos con proveedores.',
        en: 'An idea on paper can become an object you can hold. Here is the path, and which part we do with outside providers.'
      },
      body: {
        es: `
<p>Muchas ideas se quedan en una libreta: una pieza, un soporte, una carcasa, un dispositivo. Llevarlas a un objeto real requiere diseño, fabricación y varias vueltas de ajuste.</p>
<h2>El camino</h2>
<ul>
<li><span><strong>Sesión de diseño (semana 1):</strong> entendemos qué debe hacer el objeto y en qué condiciones.</span></li>
<li><span><strong>Modelado CAD (semanas 2–4):</strong> diseño paramétrico en Fusion 360 o SolidWorks.</span></li>
<li><span><strong>Fabricación y acabado (semanas 5–7):</strong> el modelo se vuelve pieza.</span></li>
<li><span><strong>Entrega y documentación (semana 8):</strong> recibes el prototipo y los archivos CAD.</span></li>
</ul>
<p>El proyecto incluye dos revisiones. La duración va de 3 a 8 semanas y la inversión de $8,000 a $50,000 MXN, según el tamaño.</p>
<h2>Qué parte hacemos con proveedores</h2>
<p>La fabricación —impresión FDM, resina SLA o CNC— puede hacerse con proveedores externos. Cuando es así, lo indicamos en la propuesta: lo que no hacemos directamente se contrata con terceros y se nombra desde el inicio. El anticipo cubre materiales, software y proveedores, para que no haya sorpresas a medio camino.</p>
<h2>Qué tecnología conviene</h2>
<ul>
<li><span><strong>FDM</strong> para prototipos funcionales (PLA, ABS, PETG), con resolución de 0.1 a 0.4 mm.</span></li>
<li><span><strong>Resina SLA</strong> cuando se necesita alta precisión, de 0.025 a 0.1 mm.</span></li>
<li><span><strong>CNC</strong> para paneles y moldes de madera o acrílico, alrededor de 0.5 mm.</span></li>
</ul>
<blockquote>De la idea, al objeto.</blockquote>
<p>¿Tienes un boceto guardado? <a href="contacto.html#prototipado">Cuéntanos tu idea</a> o mándanos una foto por WhatsApp.</p>`,
        en: `
<p>Many ideas stay in a notebook: a part, a bracket, a case, a device. Turning them into a real object takes design, fabrication and a few rounds of adjustment.</p>
<h2>The path</h2>
<ul>
<li><span><strong>Design session (week 1):</strong> we understand what the object must do and under what conditions.</span></li>
<li><span><strong>CAD modeling (weeks 2–4):</strong> parametric design in Fusion 360 or SolidWorks.</span></li>
<li><span><strong>Fabrication and finishing (weeks 5–7):</strong> the model becomes a part.</span></li>
<li><span><strong>Delivery and documentation (week 8):</strong> you get the prototype and the CAD files.</span></li>
</ul>
<p>Two review rounds are included. It takes 3 to 8 weeks and the investment ranges from $8,000 to $50,000 MXN, depending on size.</p>
<h2>What we do with outside providers</h2>
<p>Fabrication — FDM printing, SLA resin or CNC — may be done by outside providers. When that happens, the proposal says so: work we do not do directly is subcontracted and named from the start. The advance covers materials, software and providers, so there are no surprises halfway.</p>
<h2>Which technology fits</h2>
<ul>
<li><span><strong>FDM</strong> for functional prototypes (PLA, ABS, PETG), 0.1–0.4 mm resolution.</span></li>
<li><span><strong>SLA resin</strong> when high precision is needed, 0.025–0.1 mm.</span></li>
<li><span><strong>CNC</strong> for wood or acrylic panels and molds, around 0.5 mm.</span></li>
</ul>
<blockquote>From the idea, to the object.</blockquote>
<p>Got a sketch tucked away? <a href="contacto.html#prototipado">Tell us your idea</a> or send us a photo on WhatsApp.</p>`
      }
    },
    {
      slug: 'microensayo', page: 'que-es-un-microensayo-y-cuando-conviene.html',
      date: '2026-12-18', minutes: 4,
      cat: { es: 'Microensayos MIRA', en: 'MIRA micro-studies' },
      img: 'pexels-4033019',
      alt: { es: 'Persona tomando notas junto a un microscopio (foto de archivo)', en: 'Person taking notes next to a microscope (stock photo)' },
      title: { es: 'Qué es un microensayo y cuándo conviene', en: 'What a micro-study is and when it pays off' },
      excerpt: {
        es: 'Antes de invertir en grande, conviene hacer una pregunta pequeña y bien hecha. Así funciona un microensayo MIRA.',
        en: 'Before investing big, it pays to ask a small, well-built question. This is how a MIRA micro-study works.'
      },
      body: {
        es: `
<p>Muchas decisiones de un negocio o de un proyecto se toman con una corazonada: comprar un equipo, cambiar un proceso, lanzar un producto. A veces sale bien. Otras, la duda se descubre cuando ya se invirtió. Un <strong>microensayo MIRA</strong> existe para el momento anterior: cuando todavía hay tiempo de preguntar.</p>
<h2>Una pregunta, una respuesta</h2>
<p>MIRA son las siglas de <em>Microensayos de Investigación Aplicada</em>: investigaciones breves y enfocadas que responden una pregunta específica o resuelven un problema técnico concreto en un plazo corto. No buscan abarcarlo todo; buscan contestar bien una sola cosa.</p>
<h2>Cuándo conviene</h2>
<ul>
<li><span>Cuando necesitas una <strong>prueba de concepto</strong> rápida antes de comprometer más recursos.</span></li>
<li><span>Cuando quieres <strong>validar una hipótesis</strong> preliminar.</span></li>
<li><span>Cuando hay que analizar la <strong>viabilidad técnica</strong> de una idea.</span></li>
<li><span>Cuando una metodología que ya usas merece una <strong>auditoría</strong>.</span></li>
<li><span>Cuando una investigación mayor necesita un <strong>estudio exploratorio</strong> previo.</span></li>
</ul>
<h2>Cómo se trabaja</h2>
<p>La metodología MIRA se organiza en quince días de trabajo: definición del problema (días 1–2), revisión bibliográfica rápida (3–5), diseño experimental simplificado (6–7), ejecución de pruebas (8–12) y análisis y reporte (13–15). El calendario total va de dos a cuatro semanas, según la complejidad.</p>
<h2>Qué recibes</h2>
<p>Un reporte MIRA de 5 a 15 páginas, el dataset limpio con sus metadatos, de 3 a 8 visualizaciones, la bibliografía en formato APA y, si lo necesitas, el código en Python o R. La inversión va de $15,000 a $35,000 MXN según la complejidad, con pago 50% al inicio y 50% a la entrega. Al liquidar, los entregables son tuyos, y todos los proyectos incluyen un acuerdo de confidencialidad (NDA).</p>
<blockquote>Una pregunta bien hecha a tiempo cuesta menos que una respuesta tardía.</blockquote>
<p>Si tienes una pregunta así, escríbenos por WhatsApp. La primera videollamada, de 30 a 45 minutos, no tiene costo.</p>`,
        en: `
<p>Many decisions in a business or project are made on a hunch: buying equipment, changing a process, launching a product. Sometimes it works. Other times the doubt shows up after the money is spent. A <strong>MIRA micro-study</strong> exists for the moment before: when there is still time to ask.</p>
<h2>One question, one answer</h2>
<p>MIRA stands for <em>Applied Research Micro-studies</em>: short, focused investigations that answer a specific question or solve a concrete technical problem on a tight timeline. They do not try to cover everything; they try to answer one thing well.</p>
<h2>When it pays off</h2>
<ul>
<li><span>When you need a quick <strong>proof of concept</strong> before committing more resources.</span></li>
<li><span>When you want to <strong>validate a preliminary hypothesis</strong>.</span></li>
<li><span>When an idea's <strong>technical feasibility</strong> needs analysis.</span></li>
<li><span>When a methodology you already use deserves an <strong>audit</strong>.</span></li>
<li><span>When a larger study needs an <strong>exploratory study</strong> first.</span></li>
</ul>
<h2>How it works</h2>
<p>The MIRA methodology spans fifteen working days: problem definition (days 1–2), rapid literature review (3–5), streamlined experimental design (6–7), test execution (8–12) and analysis and report (13–15). The full calendar runs two to four weeks, depending on complexity.</p>
<h2>What you get</h2>
<p>A 5–15 page MIRA report, the clean dataset with metadata, 3–8 visualizations, an APA bibliography and, if you need it, Python or R code. The investment ranges from $15,000 to $35,000 MXN depending on complexity, paid 50% at the start and 50% on delivery. Once paid in full, the deliverables are yours, and every project includes a non-disclosure agreement (NDA).</p>
<blockquote>A well-built question asked in time costs less than a late answer.</blockquote>
<p>If you have a question like that, message us on WhatsApp. The first 30–45 minute video call is free.</p>`
      }
    },
    {
      slug: 'datos-con-respuestas', page: 'tus-datos-ya-tienen-respuestas.html',
      date: '2026-12-15', minutes: 3,
      cat: { es: 'Análisis de datos', en: 'Data analysis' },
      img: 'pexels-577210',
      alt: { es: 'Gráficas de análisis en la pantalla de una computadora (foto de archivo)', en: 'Analytics charts on a computer screen (stock photo)' },
      title: { es: 'Tus datos ya tienen respuestas', en: 'Your data already has answers' },
      excerpt: {
        es: 'Ventas, encuestas, sensores, hojas de cálculo: casi todos guardamos datos que nunca analizamos. Ahí suele estar la respuesta.',
        en: 'Sales, surveys, sensors, spreadsheets: most of us keep data we never analyze. That is often where the answer is.'
      },
      body: {
        es: `
<p>Casi todos los negocios y proyectos acumulan datos: registros de operación, encuestas, mediciones de sensores, hojas de cálculo que crecen mes a mes. El problema rara vez es la falta de datos; es que nadie tiene tiempo de ordenarlos y preguntarles algo.</p>
<h2>Primero, limpiar</h2>
<p>Un dataset desordenado lleva a conclusiones débiles. Por eso empezamos con la <strong>limpieza, integración y documentación</strong> de los datos: quitar duplicados, unificar formatos, detectar valores atípicos y dejar claro qué significa cada columna.</p>
<h2>Después, analizar</h2>
<p>Con los datos en orden aplicamos el análisis que la pregunta necesita: estadística inferencial, regresión, ANOVA, modelos o simulaciones. Trabajamos con Python (NumPy, Pandas), R (tidyverse), MATLAB/Simulink y QGIS, con <strong>código reproducible</strong>, para que el resultado se pueda revisar.</p>
<h2>Al final, mostrar</h2>
<p>Una conclusión que nadie entiende no sirve para decidir. Entregamos visualizaciones listas para una presentación o para dirección.</p>
<blockquote>Datos limpios, conclusiones defendibles.</blockquote>
<p>El análisis cuesta desde $3,500 MXN; varias fuentes, desde $9,000, y modelos o tableros, desde $20,000. Se cobra por el trabajo que dan los datos, no por su tamaño. Si tienes datos guardados y una pregunta pendiente, <a href="contacto.html#datos">cuéntanos</a>.</p>`,
        en: `
<p>Almost every business and project piles up data: operating records, surveys, sensor readings, spreadsheets that grow month after month. The problem is rarely a lack of data; it is that nobody has time to tidy it up and ask it something.</p>
<h2>First, clean</h2>
<p>A messy dataset leads to weak conclusions. So we start by <strong>cleaning, integrating and documenting</strong> the data: removing duplicates, unifying formats, spotting outliers and making clear what each column means.</p>
<h2>Then, analyze</h2>
<p>With the data in order we apply the analysis the question needs: inferential statistics, regression, ANOVA, models or simulations. We work in Python (NumPy, Pandas), R (tidyverse), MATLAB/Simulink and QGIS, with <strong>reproducible code</strong>, so the result can be checked.</p>
<h2>Finally, show</h2>
<p>A conclusion nobody understands is no use for deciding. We deliver visualizations ready for a presentation or a board.</p>
<blockquote>Clean data, defensible conclusions.</blockquote>
<p>Analysis starts at $3,500 MXN; several sources, from $9,000, and models or dashboards, from $20,000. We charge for the work the data takes, not its size. If you have stored data and an open question, <a href="contacto.html#datos">tell us</a>.</p>`
      }
    },
    {
      slug: 'sitio-propio', page: 'tu-negocio-necesita-un-lugar-propio-en-internet.html',
      date: '2026-12-11', minutes: 3,
      cat: { es: 'Desarrollo web', en: 'Web development' },
      img: 'pexels-6424583',
      alt: { es: 'Pantalla con código de un programa (foto de archivo)', en: 'Screen showing source code (stock photo)' },
      title: { es: 'Tu negocio necesita un lugar propio en internet', en: 'Your business needs a place of its own online' },
      excerpt: {
        es: 'Las redes sociales sirven para que te encuentren. Un sitio propio sirve para que te entiendan, te elijan y te escriban.',
        en: 'Social media helps people find you. A site of your own helps them understand you, choose you and reach out.'
      },
      body: {
        es: `
<p>Muchos negocios viven solo en redes sociales. Funciona para aparecer, pero tiene límites: el espacio no es tuyo, el formato lo decide la plataforma y la información importante se pierde entre publicaciones.</p>
<h2>Lo que hace un sitio propio</h2>
<p>Un sitio web bien hecho debe <strong>explicar</strong> qué ofreces, <strong>diferenciarte</strong> de los demás y <strong>convertir</strong> visitas en mensajes, reservas o cotizaciones. Es el lugar al que mandas a un cliente cuando quiere saber más, y el que sigue ahí aunque cambie el algoritmo.</p>
<h2>Cómo lo trabajamos</h2>
<ul>
<li><span><strong>Diseño estratégico:</strong> partimos de lo que tu cliente necesita encontrar.</span></li>
<li><span><strong>Desarrollo funcional:</strong> sitios rápidos, accesibles y medibles.</span></li>
<li><span><strong>Publicación:</strong> lo dejamos en línea y funcionando.</span></li>
</ul>
<p>Hacemos sitios institucionales, landing pages, portafolios y catálogos digitales. Cuestan desde $7,500 MXN y el precio sube según lo que necesites.</p>
<h2>Mira los que ya están en línea</h2>
<p>En el <a href="portafolio.html">portafolio</a> puedes abrir sitios publicados. También preparamos sitios de muestra para negocios ficticios —un restaurante, un tour, una inmobiliaria, una agencia de autos y un despacho— para que veas el tipo de trabajo antes de decidir. Son demostraciones, no clientes.</p>
<p>¿Quieres uno para tu negocio? Escríbenos por WhatsApp y cuéntanos qué haces.</p>`,
        en: `
<p>Many businesses live only on social media. It works for being seen, but it has limits: the space is not yours, the platform decides the format and important information gets lost between posts.</p>
<h2>What a site of your own does</h2>
<p>A well-made website should <strong>explain</strong> what you offer, <strong>set you apart</strong> and <strong>convert</strong> visits into messages, bookings or quote requests. It is where you send a customer who wants to know more, and it stays there when the algorithm changes.</p>
<h2>How we work</h2>
<ul>
<li><span><strong>Strategic design:</strong> we start from what your customer needs to find.</span></li>
<li><span><strong>Functional development:</strong> fast, accessible, measurable sites.</span></li>
<li><span><strong>Launch:</strong> we put it online and working.</span></li>
</ul>
<p>We build institutional sites, landing pages, portfolios and digital catalogs. They start at $7,500 MXN and the price goes up with what you need.</p>
<h2>See the ones already live</h2>
<p>In the <a href="portafolio.html">portfolio</a> you can open published websites. We also built sample sites for fictitious businesses — a restaurant, a tour operator, a real-estate agency, a car dealer and a law office — so you can see the kind of work before deciding. They are demos, not clients.</p>
<p>Want one for your business? Message us on WhatsApp and tell us what you do.</p>`
      }
    },
    {
      slug: 'comparte', page: 'comparte-tu-investigacion.html',
      date: '2024-12-12', minutes: 2,
      cat: { es: 'Conocimiento compartido', en: 'Shared knowledge' },
      img: 'pexels-11730899',
      alt: { es: 'Foto de archivo: persona trabajando con un microscopio en un laboratorio', en: 'Stock photo: person working with a microscope in a laboratory' },
      title: { es: 'Comparte tu investigación: une mentes, conecta saberes', en: 'Share your research: unite minds, connect knowledge' },
      excerpt: {
        es: 'Cada investigación es un faro que ilumina nuevos horizontes. Si concluiste un proyecto con rigor, propósito y ética, nuestra plataforma está abierta para ti.',
        en: 'Every piece of research is a beacon lighting new horizons. If you completed a project with rigor, purpose and ethics, our platform is open to you.'
      },
      body: {
        es: `
<p>En <strong>Integrity Research Program</strong> creemos que cada investigación es un faro que ilumina nuevos horizontes, una pieza esencial en el infinito rompecabezas del conocimiento humano. Si has concluido un proyecto con rigor, propósito claro y un compromiso ético inquebrantable, nuestra plataforma está abierta para ti.</p>
<h2>¿Por qué publicar con nosotros?</h2>
<ul>
<li>Porque tus hallazgos merecen resonar más allá de los límites del papel o la pantalla, entre personas que valoran el saber como la herramienta más poderosa para transformar el mundo.</li>
<li>Porque reconocemos el esfuerzo, la pasión y el ingenio detrás de cada descubrimiento, y queremos conectarlos con mentes afines que comparten el anhelo por comprender lo desconocido.</li>
</ul>
<h2>Tu esfuerzo, nuestra misión</h2>
<p>Haz que tus resultados trasciendan el tiempo y el espacio. Únete para crear un mosaico colaborativo de ideas, donde cada aportación impulsa el progreso colectivo. Escríbenos y comparte un resumen de tu investigación; evaluaremos juntos cómo puede integrarse en este vasto tapiz del saber que queremos tejer.</p>
<blockquote>«El futuro no solo se imagina, se construye. Con cada hallazgo, encontramos las semillas de un mañana más humano, más conectado, más brillante.»<cite>— Victor Quintero Esquivel</cite></blockquote>`,
        en: `
<p>At <strong>Integrity Research Program</strong> we believe every piece of research is a beacon lighting new horizons — an essential piece in the endless puzzle of human knowledge. If you have completed a project with rigor, a clear purpose and an unwavering ethical commitment, our platform is open to you.</p>
<h2>Why publish with us?</h2>
<ul>
<li>Because your findings deserve to resonate beyond paper or screen, among people who value knowledge as the most powerful tool to transform the world.</li>
<li>Because we recognize the effort, passion and ingenuity behind every discovery, and we want to connect them with like-minded people who share the longing to understand the unknown.</li>
</ul>
<h2>Your effort, our mission</h2>
<p>Let your results transcend time and space. Join us in building a collaborative mosaic of ideas, where every contribution drives collective progress. Write to us with a summary of your research; together we'll explore how it can join the vast tapestry of knowledge we hope to weave.</p>
<blockquote>“The future isn't just imagined, it's built. In every finding we discover the seeds of a more human, more connected, brighter tomorrow.”<cite>— Victor Quintero Esquivel</cite></blockquote>`
      }
    },
    {
      slug: 'vision', page: 'nuestra-vision-sobre-el-futuro.html',
      date: '2024-12-10', minutes: 2,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'pexels-27489977',
      alt: { es: 'La Vía Láctea sobre una silueta de montañas', en: 'The Milky Way over a silhouette of mountains' },
      title: { es: 'Nuestra visión sobre el futuro', en: 'Our vision for the future' },
      excerpt: {
        es: 'El futuro es nuestra inspiración: innovación, humanidad y nuevos horizontes.',
        en: 'The future is our inspiration: innovation, humanity and new horizons.'
      },
      body: {
        es: `
<p>En el inmenso lienzo del porvenir se dibuja una narrativa audaz, donde el potencial humano brilla como una aurora infinita, desafiando lo establecido y abrazando lo desconocido. Como iniciativa independiente de investigación aplicada, contemplamos el futuro no solo como un destino, sino como un horizonte lleno de promesas: un espacio donde la imaginación y el conocimiento convergen para forjar realidades nuevas.</p>
<p>El avance no es solo una cuestión de tecnología, sino una expresión de nuestra esencia como exploradores. Así como las estrellas guían a los navegantes, el conocimiento ilumina nuestro camino hacia un mañana más brillante, más conectado, más humano.</p>
<p>Visualizamos un mundo donde nuestras creaciones no son solo herramientas, sino aliadas; donde toda ciencia se entrelaza para resolver los retos más complejos y donde cada avance redefine nuestra perspectiva sobre el lugar que ocupamos en el cosmos.</p>
<h2>El futuro nos llama</h2>
<p>No como un susurro lejano, sino como un grito vibrante que despierta nuestra sed de descubrimiento. Y en esa llamada encontramos nuestra misión: no solo entender el universo, sino comprendernos a nosotros mismos en el proceso. Juntos trazaremos rutas que aún no existen y crearemos un mundo donde la ciencia y el humanismo caminen de la mano.</p>
<blockquote>Soñar en grande, innovar sin fronteras y avanzar con el corazón de la humanidad como guía.</blockquote>
<p>Porque el futuro no es algo que simplemente esperamos: es algo que construimos, paso a paso, idea a idea.</p>
<blockquote>«Aquí, cada idea es una estrella que ilumina nuestro camino hacia algo cada vez más extraordinario.»<cite>— Victor Quintero Esquivel</cite></blockquote>`,
        en: `
<p>On the immense canvas of what's to come, a bold narrative takes shape — human potential shining like an endless aurora, challenging the established and embracing the unknown. As an independent applied research initiative, we see the future not merely as a destination but as a horizon full of promise: a space where imagination and knowledge converge to forge new realities.</p>
<p>Progress isn't only a matter of technology; it is an expression of our nature as explorers. Just as stars guide navigators, knowledge lights our way toward a brighter, more connected, more human tomorrow.</p>
<p>We envision a world where our creations are not just tools but allies; where every science intertwines to solve the most complex challenges, and where each advance reshapes our view of our place in the cosmos.</p>
<h2>The future is calling</h2>
<p>Not as a distant whisper but as a vibrant call that awakens our thirst for discovery. In that call we find our mission: not only to understand the universe, but to understand ourselves along the way. Together we will chart routes that don't yet exist and build a world where science and humanism walk hand in hand.</p>
<blockquote>Dream big, innovate without borders, and move forward with the heart of humanity as our guide.</blockquote>
<p>Because the future isn't something we simply wait for — it's something we build, step by step, idea by idea.</p>
<blockquote>“Here, every idea is a star lighting our path toward something ever more extraordinary.”<cite>— Victor Quintero Esquivel</cite></blockquote>`
      }
    },
    {
      slug: 'metodologia', page: 'nuestra-metodologia.html',
      date: '2024-12-08', minutes: 1,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'pexels-5583253',
      alt: { es: 'Planos, lápices y una regla sobre la mesa de trabajo', en: 'Plans, pencils and a ruler on a work table' },
      title: { es: 'Nuestra metodología', en: 'Our methodology' },
      excerpt: {
        es: 'Buscamos transformar preguntas complejas en soluciones prácticas a través de un enfoque científico riguroso, interdisciplinario y ético.',
        en: 'We aim to turn complex questions into practical solutions through a rigorous, interdisciplinary and ethical scientific approach.'
      },
      body: {
        es: `
<p>Nuestra metodología combina el rigor del método científico con un enfoque práctico y colaborativo. Buscamos generar conocimiento útil que pueda aplicarse a problemas reales, manteniendo altos estándares éticos y de transparencia.</p>
<h2>Etapas del proceso</h2>
<ol>
<li><span><strong>Identificación del problema o área de estudio.</strong> Impacto social, viabilidad técnica, problemas locales o globales, tendencias tecnológicas.</span></li>
<li><span><strong>Revisión bibliográfica y antecedentes.</strong> Identificación de vacíos en el conocimiento actual: artículos y bases de datos científicas.</span></li>
<li><span><strong>Formulación de hipótesis y objetivos.</strong> ¿Teóricos o prácticos?</span></li>
<li><span><strong>Diseño experimental o de proyecto.</strong> Definición de parámetros, variables y controles.</span></li>
<li><span><strong>Ejecución y recopilación de datos.</strong> Repeticiones, calibración de instrumentos, encuestas, mediciones y simulaciones.</span></li>
<li><span><strong>Análisis de resultados.</strong> Métodos estadísticos, gráficos y software (MATLAB, Python…).</span></li>
<li><span><strong>Divulgación y aplicación.</strong> Artículos, publicaciones y conferencias.</span></li>
</ol>
<h2>Ética y transparencia</h2>
<p>Nuestro compromiso es diseñar y ejecutar cada proyecto respetando los principios éticos de la investigación científica. Aspiramos a publicar resultados y datos de forma abierta, cuando el acuerdo con el cliente lo permita.</p>`,
        en: `
<p>Our methodology pairs the rigor of the scientific method with a practical, collaborative approach. We aim to produce useful knowledge that can be applied to real problems while upholding high standards of ethics and transparency.</p>
<h2>Process stages</h2>
<ol>
<li><span><strong>Problem or field identification.</strong> Social impact, technical feasibility, local or global problems, technology trends.</span></li>
<li><span><strong>Literature and background review.</strong> Identifying gaps in current knowledge across papers and scientific databases.</span></li>
<li><span><strong>Hypotheses and objectives.</strong> Theoretical or practical?</span></li>
<li><span><strong>Experimental or project design.</strong> Defining parameters, variables and controls.</span></li>
<li><span><strong>Execution and data collection.</strong> Repetitions, instrument calibration, surveys, measurements and simulations.</span></li>
<li><span><strong>Analysis.</strong> Statistical methods, charts and software (MATLAB, Python…).</span></li>
<li><span><strong>Dissemination and application.</strong> Papers, publications and talks.</span></li>
</ol>
<h2>Ethics and transparency</h2>
<p>Our commitment is to design and carry out each project following the ethical principles of scientific research. We aspire to publish results and data openly, when the agreement with the client allows it.</p>`
      }
    },
    {
      slug: 'origenes', page: 'conoce-nuestros-origenes.html',
      date: '2024-12-06', minutes: 3,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'pexels-17841907',
      alt: { es: 'Montaña rocosa bajo un cielo estrellado', en: 'Rocky mountain under a starry sky' },
      title: { es: 'Conoce nuestros orígenes', en: 'Our origins' },
      excerpt: {
        es: 'En los confines de la realidad y la imaginación, donde convergen el brillo de las estrellas y el susurro de la innovación, emerge Integrity.',
        en: 'At the edges of reality and imagination, where starlight and the whisper of innovation meet, Integrity emerges.'
      },
      body: {
        es: `
<p>En el vasto horizonte del universo, la mente humana se alza como una estrella inquieta, ansiosa por iluminar los rincones más oscuros del conocimiento. Es en la búsqueda constante de nuevos horizontes donde se revela nuestra verdadera esencia: la sed insaciable por el saber.</p>
<p>En los cielos nocturnos, donde los destellos de las estrellas susurran secretos ancestrales, el ingenio humano ha trazado su camino hacia lo desconocido. Con el corazón latiendo al ritmo de la curiosidad, hemos alzado los ojos hacia las alturas, desafiando la gravedad con audacia y determinación.</p>
<p>Pero más allá de la fría oscuridad del espacio, la verdadera aventura yace en el corazón del ser humano. En cada paso hacia lo desconocido descubrimos no solo los secretos del universo, sino también los misterios de nuestra propia existencia.</p>
<h2>Emerge Integrity</h2>
<p>En los confines de la realidad y la imaginación, donde convergen el brillo de las estrellas y el susurro de la innovación, emerge Integrity: una iniciativa independiente de investigación aplicada que aspira a trascender los límites del conocimiento humano. Somos el eco de la curiosidad y la voluntad, una sinfonía de ingenio y audacia.</p>
<p>En el corazón de nuestra misión yace la convicción de que el conocimiento es el faro que guía a la humanidad hacia nuevos horizontes. Como arquitectos del mañana, aspiramos a explorar las fronteras del espacio y la tecnología y a tejer un tapiz de posibilidades con cada avance.</p>
<p>Trascendemos las fronteras tradicionales del conocimiento, explorando la intersección entre la ciencia y el arte, entre la tecnología y nuestra humanidad. Cada descubrimiento es un peldaño en nuestra escalera hacia lo desconocido.</p>
<blockquote>Uniendo mentes, conectando saberes, expandiendo horizontes. Este es nuestro legado, nuestro destino, nuestra promesa.</blockquote>
<blockquote>«El universo espera. El futuro nos llama. Juntos, hacia las estrellas.»<cite>— Victor Quintero Esquivel</cite></blockquote>`,
        en: `
<p>Across the vast horizon of the universe, the human mind rises like a restless star, eager to light the darkest corners of knowledge. It is in the constant search for new horizons that our true essence is revealed: an unquenchable thirst for understanding.</p>
<p>In night skies, where starlight whispers ancient secrets, human ingenuity has traced its path into the unknown. With hearts beating to the rhythm of curiosity, we have raised our eyes to the heights, defying gravity with daring and determination.</p>
<p>Yet beyond the cold darkness of space, the real adventure lies in the human heart. With every step into the unknown we uncover not only the secrets of the universe, but the mysteries of our own existence.</p>
<h2>Integrity emerges</h2>
<p>At the edges of reality and imagination, where starlight and the whisper of innovation meet, Integrity emerges: an independent applied research initiative that aspires to push past the limits of human knowledge. We are the echo of curiosity and will, a symphony of ingenuity and daring.</p>
<p>At the heart of our mission lies the conviction that knowledge is the beacon guiding humanity toward new horizons. As architects of tomorrow, we aspire to explore the frontiers of space and technology and weave a tapestry of possibility with every advance.</p>
<p>We cross the traditional borders of knowledge, exploring where science meets art and technology meets our humanity. Every discovery is a rung on our ladder into the unknown.</p>
<blockquote>Uniting minds, connecting knowledge, expanding horizons. This is our legacy, our destiny, our promise.</blockquote>
<blockquote>“The universe awaits. The future calls. Together, toward the stars.”<cite>— Victor Quintero Esquivel</cite></blockquote>`
      }
    }
  ];
  window.IRP_POSTS = POSTS;

  const fmtDate = (iso, lang) => new Date(iso + 'T12:00:00').toLocaleDateString(lang === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  const both = (fn) => `<span lang="es">${fn('es')}</span><span lang="en">${fn('en')}</span>`;
  const url = (p) => p.page || `articulo.html#${p.slug}`;
  const AUTHOR = 'Victor Quintero Esquivel';

  function meta(p) {
    return `<span>${both(l => fmtDate(p.date, l))}</span><span>${both(l => p.cat[l])}</span><span>${p.minutes} min ${both(l => (l === 'en' ? 'read' : 'de lectura'))}</span>`;
  }

  /* ---------- Listado ---------- */
  const list = document.querySelector('[data-blog-list]');
  if (list) {
    list.innerHTML = POSTS.map((p, i) => `
      <a class="post-card ${i === 0 ? 'post-card--feature' : ''}" href="${url(p)}">
        <div class="post-card__media photo-wrap" data-reveal="media" style="--d:${(i % 2) * 80}ms">
          <img class="photo" src="${img(p.img, i === 0 ? 1400 : 900, i === 0 ? 875 : 600)}" width="${i === 0 ? 1400 : 900}" height="${i === 0 ? 875 : 600}" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async" alt="${p.alt.es}" data-en-alt="${p.alt.en}">
        </div>
        <div class="stack" data-reveal style="--d:${(i % 2) * 80 + 120}ms">
          <p class="post-card__meta">${meta(p)}</p>
          <h2 class="post-card__title">${both(l => p.title[l])}</h2>
          <p class="muted">${both(l => p.excerpt[l])}</p>
          <span class="link-arrow">${both(l => (l === 'en' ? 'Read article' : 'Leer artículo'))}<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg></span>
        </div>
      </a>`).join('');
  }

  /* ---------- Récord de investigación (investigaciones.html y franja de la bitácora) ---------- */
  const texto = (b) => (typeof b === 'function' ? b() : b);
  const FLECHA = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg>';
  const anios = [...new Set(INVESTIGACIONES.map(x => x.anio))].sort((a, b) => b - a);
  const record = document.querySelector('[data-investigaciones]');
  if (record) {
    record.innerHTML = anios.map(a => {
      const resumen = POSTS.find(p => p.slug === 'anio-' + a);
      return `
      <section class="anio" id="${a}" aria-labelledby="anio-${a}">
        <div class="anio__cab">
          <h2 class="anio__n" id="anio-${a}" data-reveal>${a}</h2>
          ${resumen ? `<a class="link-arrow" href="${url(resumen)}">${both(l => (l === 'en' ? 'Read the year in review' : 'Leer el resumen del año'))}${FLECHA}</a>` : ''}
        </div>
        <div data-reveal><div class="keyfacts" lang="es">${cifrasDe(a, 'es')}</div><div class="keyfacts" lang="en">${cifrasDe(a, 'en')}</div></div>
        <ul class="estudios">
          ${INVESTIGACIONES.filter(x => x.anio === a).map(x => `
          <li class="estudio" data-reveal>
            ${(() => { const im = `<div class="estudio__p photo-wrap"><img src="${INV}${x.portada}" width="620" height="802" loading="lazy" decoding="async" alt="${x.estado === 'confidencial' ? 'Portada genérica de un estudio confidencial' : 'Portada del reporte: ' + x.titulo.es}" data-en-alt="${x.estado === 'confidencial' ? 'Generic cover of a confidential study' : 'Report cover: ' + x.titulo.en}"></div>`; return x.url ? `<a class="estudio__liga" href="${x.url}" tabindex="-1" aria-hidden="true">${im}</a>` : im; })()}
            <div class="estudio__cuerpo">
              <p class="estudio__estado estudio__estado--${x.estado}">${both(l => ESTADO_INV[x.estado][l])}</p>
              <h3 class="estudio__t">${both(l => x.titulo[l])}</h3>
              ${x.hallazgo ? `<p>${both(l => x.hallazgo[l])}</p>` : ''}
              ${x.brief ? `<p class="muted">${both(l => x.brief[l])}</p>` : ''}
              ${x.estado === 'confidencial' ? `<p class="muted">${both(l => (l === 'en' ? 'Results, place and client are kept private.' : 'Los resultados, el lugar y el cliente se mantienen en reserva.'))}</p>` : ''}
              ${x.url ? `<a class="link-arrow" href="${x.url}">${both(l => (l === 'en' ? 'Read the study' : 'Leer el estudio'))}${FLECHA}</a>` : ''}
            </div>
            <dl class="estudio__datos">
              <div><dt>${both(l => (l === 'en' ? 'Field' : 'Área'))}</dt><dd>${both(l => x.area[l])}</dd></div>
              <div><dt>${both(l => (l === 'en' ? 'Method' : 'Método'))}</dt><dd>${both(l => x.metodo[l])}</dd></div>
              ${x.cifras ? `<div><dt>${both(l => (l === 'en' ? 'Work behind it' : 'Trabajo detrás'))}</dt><dd>${both(l => (l === 'en' ? `about ${x.cifras.simulaciones.toLocaleString('en-US')} simulations and ${x.cifras.fuentes} sources cited` : `unas ${x.cifras.simulaciones.toLocaleString('en-US')} simulaciones y ${x.cifras.fuentes} fuentes citadas`))}</dd></div>` : ''}
              ${x.clave ? `<div><dt>${both(l => (l === 'en' ? 'Code' : 'Clave'))}</dt><dd class="mono">${x.clave}</dd></div>` : ''}
            </dl>
          </li>`).join('')}
        </ul>
      </section>`;
    }).join('') + `<p class="muted mono anio__corte">${both(l => (l === 'en' ? 'Up to date as of ' : 'Al corriente hasta el ') + fmtDate(CORTE, l))}</p>`;
  }
  const franja = document.querySelector('[data-record]');
  if (franja) {
    const n = numerosDe(anios[0]);
    franja.innerHTML = `
      <p class="record__t">${both(l => (l === 'en' ? 'Research record' : 'Récord de investigación'))}</p>
      <p class="muted">${both(l => (l === 'en'
        ? `${anios[0]}: ${n.estudios} ${n.estudios === 1 ? 'study' : 'studies'} completed, ${n.publicados} published in full.`
        : `${anios[0]}: ${n.estudios} ${n.estudios === 1 ? 'estudio terminado' : 'estudios terminados'}, ${n.publicados} ${n.publicados === 1 ? 'publicado completo' : 'publicados completos'}.`))}</p>
      <a class="link-arrow" href="investigaciones.html">${both(l => (l === 'en' ? 'See the record' : 'Ver el récord'))}${FLECHA}</a>`;
  }

  /* ---------- Artículo ---------- */
  const art = document.querySelector('[data-article]');
  if (art) {
    // El artículo se elige con el hash (articulo.html#origenes); ?p= sigue funcionando
    const propia = document.body.dataset.post;
    const slug = propia || (location.hash || '').slice(1) || new URLSearchParams(location.search).get('p');
    // "Siguiente artículo" solo cambia el hash: recarga para mostrar el nuevo
    if (!propia) window.addEventListener('hashchange', () => { window.scrollTo(0, 0); location.reload(); });
    const idx = Math.max(0, POSTS.findIndex(p => p.slug === slug));
    const p = POSTS[idx];
    if (p.page && !propia) { location.replace(p.page + location.search); return; }
    const next = POSTS[(idx + 1) % POSTS.length];
    document.title = `${p.title.es} — Integrity Research Program`;
    document.body.dataset.titleEn = `${p.title.en} — Integrity Research Program`;
    art.innerHTML = `
      <header class="article__head">
        <a class="link-arrow" href="blog.html" style="justify-self:start"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" style="transform:rotate(180deg)"><path d="M1 8h13M9 3l5 5-5 5"/></svg>${both(l => (l === 'en' ? 'Journal' : 'Bitácora'))}</a>
        <p class="post-card__meta" data-reveal>${meta(p)}</p>
        <h1 class="h1" data-split>${both(l => p.title[l])}</h1>
        <p class="lead" data-reveal style="--d:300ms">${both(l => p.excerpt[l])}</p>
        <p class="mono muted" data-reveal style="--d:400ms">${both(l => (l === 'en' ? 'By' : 'Por'))} <a class="nombre" href="victor-quintero.html">${AUTHOR}</a></p>
      </header>
      <figure class="article__cover photo-wrap" data-reveal="media">
        <img class="photo" src="${img(p.img, 1600, 900)}" width="1600" height="900" decoding="async" alt="${p.alt.es}" data-en-alt="${p.alt.en}">
      </figure>
      <div class="article__body" lang="es">${texto(p.body.es)}</div>
      <div class="article__body" lang="en">${texto(p.body.en)}</div>
      <hr class="rule mt-xl">
      <a class="post-card mt-l" href="${url(next)}" style="gap:8px">
        <span class="mono muted">${both(l => (l === 'en' ? 'NEXT ARTICLE' : 'SIGUIENTE ARTÍCULO'))}</span>
        <span class="post-card__title">${both(l => next.title[l])}</span>
      </a>`;
  }
})();
