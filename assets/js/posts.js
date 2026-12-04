/* =========================================================================
   Integrity Research Program — Bitácora (blog)
   Datos de artículos en ES/EN y render de listado y artículo individual.
   Se carga ANTES de main.js para que las animaciones de entrada apliquen.
   ========================================================================= */
(function () {
  'use strict';
  const img = (id, w, h) => `assets/img/fotos/${id}-${w}x${h}.webp`;
  const ARROW = '<svg class="arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg>';

  const POSTS = [
    {
      slug: 'boceto-al-prototipo',
      date: '2026-12-22', minutes: 3,
      cat: { es: 'Diseño y prototipado', en: 'Design & prototyping' },
      img: 'nasa-despegue',
      alt: { es: 'Despegue de un cohete visto desde el agua (imagen de archivo de la NASA, dominio público)', en: 'Rocket launch seen from the water (NASA archive image, public domain)' },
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
<p>¿Tienes un boceto guardado? Mándanos una foto por WhatsApp y platicamos.</p>`,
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
<p>Got a sketch tucked away? Send us a photo on WhatsApp and let's talk.</p>`
      }
    },
    {
      slug: 'microensayo',
      date: '2026-12-18', minutes: 4,
      cat: { es: 'Microensayos MIRA', en: 'MIRA micro-studies' },
      img: 'nasa-airglow2',
      alt: { es: 'La Tierra de noche vista desde la Estación Espacial Internacional (imagen de archivo de la NASA, dominio público)', en: 'Earth at night seen from the International Space Station (NASA archive image, public domain)' },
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
<p>Un reporte MIRA de 5 a 15 páginas, el dataset limpio con sus metadatos, de 3 a 8 visualizaciones, la bibliografía en formato APA y, si lo necesitas, el código en Python o R. La inversión va de $15,000 a $35,000 MXN según la complejidad, con pago 50% al inicio y 50% a la entrega. La propiedad intelectual es tuya y todos los proyectos incluyen NDA.</p>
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
<p>A 5–15 page MIRA report, the clean dataset with metadata, 3–8 visualizations, an APA bibliography and, if you need it, Python or R code. The investment ranges from $15,000 to $35,000 MXN depending on complexity, paid 50% at the start and 50% on delivery. The intellectual property is yours and every project includes an NDA.</p>
<blockquote>A well-built question asked in time costs less than a late answer.</blockquote>
<p>If you have a question like that, message us on WhatsApp. The first 30–45 minute video call is free.</p>`
      }
    },
    {
      slug: 'datos-con-respuestas',
      date: '2026-12-15', minutes: 3,
      cat: { es: 'Análisis de datos', en: 'Data analysis' },
      img: 'nasa-himalaya',
      alt: { es: 'Montañas y lagos vistos por satélite (imagen de archivo de la NASA, dominio público)', en: 'Mountains and lakes seen by satellite (NASA archive image, public domain)' },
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
<p>El análisis de datos se cotiza a la medida, según el volumen y el alcance. Si tienes datos guardados y una pregunta pendiente, escríbenos.</p>`,
        en: `
<p>Almost every business and project piles up data: operating records, surveys, sensor readings, spreadsheets that grow month after month. The problem is rarely a lack of data; it is that nobody has time to tidy it up and ask it something.</p>
<h2>First, clean</h2>
<p>A messy dataset leads to weak conclusions. So we start by <strong>cleaning, integrating and documenting</strong> the data: removing duplicates, unifying formats, spotting outliers and making clear what each column means.</p>
<h2>Then, analyze</h2>
<p>With the data in order we apply the analysis the question needs: inferential statistics, regression, ANOVA, models or simulations. We work in Python (NumPy, Pandas), R (tidyverse), MATLAB/Simulink and QGIS, with <strong>reproducible code</strong>, so the result can be checked.</p>
<h2>Finally, show</h2>
<p>A conclusion nobody understands is no use for deciding. We deliver visualizations ready for a presentation or a board.</p>
<blockquote>Clean data, defensible conclusions.</blockquote>
<p>Data analysis is quoted individually, based on volume and scope. If you have stored data and an open question, message us.</p>`
      }
    },
    {
      slug: 'sitio-propio',
      date: '2026-12-11', minutes: 3,
      cat: { es: 'Desarrollo web', en: 'Web development' },
      img: 'nasa-luces',
      alt: { es: 'Luces de ciudades vistas desde el espacio (imagen de archivo de la NASA, dominio público)', en: 'City lights seen from space (NASA archive image, public domain)' },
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
<p>Hacemos sitios institucionales, landing pages, portafolios y catálogos digitales. Cada proyecto se cotiza a la medida después de un diagnóstico inicial.</p>
<h2>Mira cómo podría verse</h2>
<p>Preparamos sitios de muestra para negocios ficticios —un restaurante, un tour, una inmobiliaria, una agencia de autos y un despacho— para que veas el tipo de trabajo antes de decidir. Son demostraciones, no clientes.</p>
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
<p>We build institutional sites, landing pages, portfolios and digital catalogs. Every project is quoted individually after an initial assessment.</p>
<h2>See how it could look</h2>
<p>We built sample sites for fictitious businesses — a restaurant, a tour operator, a real-estate agency, a car dealer and a law office — so you can see the kind of work before deciding. They are demos, not clients.</p>
<p>Want one for your business? Message us on WhatsApp and tell us what you do.</p>`
      }
    },
    {
      slug: 'comparte',
      date: '2024-12-12', minutes: 2,
      cat: { es: 'Conocimiento compartido', en: 'Shared knowledge' },
      img: 'photo-1766297246931-7b861269dab0',
      alt: { es: 'Foto de archivo: persona observando a través de un microscopio', en: 'Stock photo: person looking through a microscope' },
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
      slug: 'vision',
      date: '2024-12-10', minutes: 2,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'photo-1726853530018-47282527baaf',
      alt: { es: 'La Vía Láctea sobre una silueta de montaña', en: 'The Milky Way over a mountain silhouette' },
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
      slug: 'metodologia',
      date: '2024-12-08', minutes: 1,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'photo-1599420187429-774dbfc6ba5d',
      alt: { es: 'Hojas de cálculo impresas junto a una calculadora', en: 'Printed worksheets next to a calculator' },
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
      slug: 'origenes',
      date: '2024-12-06', minutes: 3,
      cat: { es: 'Sobre nosotros', en: 'About us' },
      img: 'photo-1709804889528-66d4e8f269f4',
      alt: { es: 'Cielo nocturno con la Vía Láctea en la distancia', en: 'Night sky with the Milky Way in the distance' },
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
  const AUTHOR = 'Victor Quintero Esquivel';

  function meta(p) {
    return `<span>${both(l => fmtDate(p.date, l))}</span><span>${both(l => p.cat[l])}</span><span>${p.minutes} min ${both(l => (l === 'en' ? 'read' : 'de lectura'))}</span>`;
  }

  /* ---------- Listado ---------- */
  const list = document.querySelector('[data-blog-list]');
  if (list) {
    list.innerHTML = POSTS.map((p, i) => `
      <a class="post-card ${i === 0 ? 'post-card--feature' : ''}" href="articulo.html#${p.slug}">
        <div class="post-card__media photo-wrap" data-reveal="media" style="--d:${i * 80}ms">
          <img class="photo" src="${img(p.img, i === 0 ? 1400 : 900, i === 0 ? 875 : 600)}" width="${i === 0 ? 1400 : 900}" height="${i === 0 ? 875 : 600}" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async" alt="${p.alt.es}" data-en-alt="${p.alt.en}">
        </div>
        <div class="stack" data-reveal style="--d:${i * 80 + 120}ms">
          <p class="post-card__meta">${meta(p)}</p>
          <h2 class="post-card__title">${both(l => p.title[l])}</h2>
          <p class="muted">${both(l => p.excerpt[l])}</p>
          <span class="link-arrow">${both(l => (l === 'en' ? 'Read article' : 'Leer artículo'))}<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 8h13M9 3l5 5-5 5"/></svg></span>
        </div>
      </a>`).join('');
  }

  /* ---------- Artículo ---------- */
  const art = document.querySelector('[data-article]');
  if (art) {
    // El artículo se elige con el hash (articulo.html#origenes); ?p= sigue funcionando
    const slug = (location.hash || '').slice(1) || new URLSearchParams(location.search).get('p');
    // "Siguiente artículo" solo cambia el hash: recarga para mostrar el nuevo
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); location.reload(); });
    const idx = Math.max(0, POSTS.findIndex(p => p.slug === slug));
    const p = POSTS[idx];
    const next = POSTS[(idx + 1) % POSTS.length];
    document.title = `${p.title.es} — Integrity Research Program`;
    document.body.dataset.titleEn = `${p.title.en} — Integrity Research Program`;
    art.innerHTML = `
      <header class="article__head">
        <a class="link-arrow" href="blog.html" style="justify-self:start"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" style="transform:rotate(180deg)"><path d="M1 8h13M9 3l5 5-5 5"/></svg>${both(l => (l === 'en' ? 'Journal' : 'Bitácora'))}</a>
        <p class="post-card__meta" data-reveal>${meta(p)}</p>
        <h1 class="h1" data-split>${both(l => p.title[l])}</h1>
        <p class="lead" data-reveal style="--d:300ms">${both(l => p.excerpt[l])}</p>
        <p class="mono muted" data-reveal style="--d:400ms">${both(l => (l === 'en' ? 'By' : 'Por'))} ${AUTHOR}</p>
      </header>
      <figure class="article__cover photo-wrap" data-reveal="media">
        <img class="photo" src="${img(p.img, 1600, 900)}" width="1600" height="900" decoding="async" alt="${p.alt.es}" data-en-alt="${p.alt.en}">
      </figure>
      <div class="article__body" lang="es">${p.body.es}</div>
      <div class="article__body" lang="en">${p.body.en}</div>
      <hr class="rule mt-xl">
      <a class="post-card mt-l" href="articulo.html#${next.slug}" style="gap:8px">
        <span class="mono muted">${both(l => (l === 'en' ? 'NEXT ARTICLE' : 'SIGUIENTE ARTÍCULO'))}</span>
        <span class="post-card__title">${both(l => next.title[l])}</span>
      </a>`;
  }
})();
