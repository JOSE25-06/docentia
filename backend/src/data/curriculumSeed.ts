export interface SeedClass {
  code: string;
  level: 'primaria' | 'secundaria';
  grade: string;
  area: string;
  unitTitle: string;
  sessionTitle: string;
  durationMinutes: number;
  competence: string;
  capacity: string;
  performance: string;
  evaluationCriteria: string;
  evidence: string;
  evaluationInstrument: string;
  crossCuttingApproach: string;
  moments: {
    inicio: {
      tiempo: number;
      motivacion: string;
      saberesPrevios: string;
      conflictoCognitivo: string;
      propositoYAcuerdos: string;
    };
    desarrollo: {
      tiempo: number;
      procesosDidacticos: string;
      gestionYAcompanamiento: string;
    };
    cierre: {
      tiempo: number;
      metacognicion: string;
      reflexionFormativa: string;
    };
  };
  studentWorksheet: string;
}

export const PREBUILT_CURRICULUM_CLASSES: SeedClass[] = [
  // ── SECUNDARIA ──
  {
    code: 'SEC-1-MAT-01',
    level: 'secundaria',
    grade: '1°',
    area: 'matematica',
    unitTitle: 'Unidad 1: Gestionamos nuestras finanzas familiares y el presupuesto del hogar',
    sessionTitle: 'Resolvemos situaciones cotidianas empleando operaciones con números enteros (Z)',
    durationMinutes: 90,
    competence: 'Resuelve problemas de cantidad',
    capacity: 'Traduce cantidades a expresiones numéricas y usa estrategias de cálculo.',
    performance: 'Establece relaciones entre datos y acciones de ganar, perder, deber o ahorrar y las transforma a expresiones numéricas con números enteros.',
    evaluationCriteria: 'Identifica y opera con números positivos y negativos en situaciones de balance económico familiar justificando la regla de signos.',
    evidence: 'Hoja de balance financiero familiar resuelta con operaciones combinadas de números enteros.',
    evaluationInstrument: 'Lista de Cotejo',
    crossCuttingApproach: 'Enfoque de Búsqueda de la Excelencia y Orientación al Bien Común',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'El docente presenta una situación de un comerciante del mercado local que registra sus compras y ventas anotando deudas y ganancias en una libreta.',
        saberesPrevios: '¿Qué representa cuando decimos "debo 20 soles"? ¿Cómo lo diferenciamos de tener 20 soles en el bolsillo? ¿Qué es la recta numérica?',
        conflictoCognitivo: 'Si una familia tiene un ingreso de S/ 1500 pero sus gastos y deudas suman S/ 1850, ¿cuál es su saldo real y cómo se representa matemáticamente?',
        propositoYAcuerdos: 'Hoy resolveremos situaciones de presupuesto familiar aplicando la adición y sustracción de números enteros. Acuerdos: Escuchar con respeto y trabajar en equipo.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Familiarización con el problema: Lectura del caso de la familia Quispe. 2. Búsqueda de estrategias: Uso de la recta numérica y fichas de colores (rojo = negativo, azul = positivo). 3. Socialización: Grupos exponen sus rectas numéricas en la pizarra. 4. Formalización: Ley de signos en adición y sustracción en Z. 5. Transferencia: Planteamiento de 3 casos de ahorro escolar.',
        gestionYAcompanamiento: 'El docente monitorea mesa por mesa, formula preguntas orientadoras a los estudiantes con dudas en la regla de signos y felicita las diferentes formas de solución.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Qué aprendimos hoy sobre los números enteros? ¿En qué momentos de nuestra vida diaria usamos números negativos? ¿Cómo me sentí al trabajar en equipo?',
        reflexionFormativa: 'Retroalimentación grupal destacando el uso de la recta numérica para evitar confusiones en deudas acumuladas.',
      },
    },
    studentWorksheet: 'FICHA DE APLICACIÓN: NÚMEROS ENTEROS EN EL PRESUPUESTO DEL HOGAR\n1. Representa con números enteros: a) Ganancia de S/ 120 (+120), b) Deuda de S/ 45 (-45).\n2. Calcula el saldo final: (+350) + (-180) + (-95).\n3. Problema: Una bodega abre con S/ 500. Paga proveedores (-S/ 320), vende mercadería (+S/ 480) y paga luz (-S/ 90). ¿Con cuánto dinero cierra el día?',
  },

  {
    code: 'SEC-1-COM-01',
    level: 'secundaria',
    grade: '1°',
    area: 'comunicacion',
    unitTitle: 'Unidad 1: Valoramos nuestra identidad cultural a través de las tradiciones orales',
    sessionTitle: 'Leemos e interpretamos mitos y leyendas peruanas deduciendo el tema y propósito del autor',
    durationMinutes: 90,
    competence: 'Lee diversos tipos de textos en su lengua materna',
    capacity: 'Obtiene información del texto escrito e infiere e interpreta información.',
    performance: 'Identifica información explícita, relevante y complementaria en textos narrativos (mitos y leyendas) distinguiendo lo fáctico de lo simbólico.',
    evaluationCriteria: 'Deduce el tema central, subtemas e ideas principales del mito "Los Hermanos Ayar" y emite un juicio crítico sobre su valor cultural.',
    evidence: 'Organizador visual (cuadro sinóptico) sobre la estructura del mito y respuesta a preguntas de nivel inferencial y crítico.',
    evaluationInstrument: 'Rúbrica Analítica',
    crossCuttingApproach: 'Enfoque Intercultural',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Proyección de imágenes del cerro Tamputocco y vestigios incaicos acompañadas de audio con quena tradicional.',
        saberesPrevios: '¿Alguna vez sus abuelos les contaron sobre el origen de su pueblo? ¿Qué relatos conocen sobre la fundación del Cusco?',
        conflictoCognitivo: '¿Por qué los pueblos antiguos creaban mitos en lugar de escribir crónicas científicas para explicar su origen?',
        propositoYAcuerdos: 'Hoy leeremos e interpretaremos el mito de los Hermanos Ayar para comprender la cosmovisión andina y valorar nuestra identidad.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: 'Antes de la lectura: Lectura del título, anticipaciones de trama. Durante la lectura: Lectura en cadena, subrayado de personajes clave y lugares sagrados. Después de la lectura: Discusión guiada, análisis de niveles de comprensión (literal, inferencial, crítico-valorativo).',
        gestionYAcompanamiento: 'El docente acompaña a los estudiantes formulando preguntas de nivel inferencial: "¿Por qué Ayar Cachi fue encerrado en la cueva por sus hermanos?".',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Qué pasos seguí para identificar la idea principal del texto? ¿Qué dificultades encontré en el vocabulario andino y cómo las superé?',
        reflexionFormativa: 'Autoevaluación con lista de verificación sobre la lectura atenta y el respeto al turno de palabra.',
      },
    },
    studentWorksheet: 'FICHA DE COMPRENSIÓN LECTORA: EL MITO DE LOS HERMANOS AYAR\n1. Nivel Literal: Menciona los nombres de los 4 hermanos y sus 4 esposas.\n2. Nivel Inferencial: ¿Qué representaba el bastón de oro que llevaba Ayar Manco?\n3. Nivel Crítico: ¿Consideras que los mitos fundacionales siguen siendo importantes para nuestra identidad nacional hoy en día? Fundamenta en 5 líneas.',
  },

  {
    code: 'SEC-2-CYT-01',
    level: 'secundaria',
    grade: '2°',
    area: 'ciencia_tecnologia',
    unitTitle: 'Unidad 1: Conocemos la estructura de la materia y el cuidado del medio ambiente',
    sessionTitle: 'Indagamos sobre los factores que aceleran la oxidación en metales comunes',
    durationMinutes: 90,
    competence: 'Indaga mediante métodos científicos para construir conocimientos',
    capacity: 'Problematiza situaciones y diseña estrategias para hacer indagación.',
    performance: 'Formula preguntas sobre el hecho de la corrosión de metales, delimita las variables independiente y dependiente, y plantea hipótesis.',
    evaluationCriteria: 'Formula una pregunta investigable y plantea una hipótesis coherente relacionando el tipo de líquido con la rapidez de oxidación del clavo.',
    evidence: 'Diseño de plan de indagación experimental con registro de variables e hipótesis en la ficha de laboratorio.',
    evaluationInstrument: 'Rúbrica de Indagación Científica',
    crossCuttingApproach: 'Enfoque Ambiental',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Muestra de dos clavos de hierro: uno brillante recién comprado y otro completamente oxidado recogido del patio del colegio.',
        saberesPrevios: '¿Por qué creen que el clavo cambió de color? ¿Qué elementos del ambiente provocaron este cambio? ¿Pasa lo mismo con el plástico?',
        conflictoCognitivo: 'Si sumergimos clavos en agua con sal, agua pura, vinagre y aceite, ¿cuál se oxidará más rápido y por qué?',
        propositoYAcuerdos: 'Hoy formularemos preguntas investigables e hipótesis para diseñar un experimento sobre la oxidación de los metales.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Planteamiento del problema: Identificación de variables. 2. Planteamiento de hipótesis: "Si el clavo está en agua salada, entonces...". 3. Elaboración del plan de acción: Montaje de los 4 vasos rotulados. 4. Registro de observaciones iniciales. 5. Estructuración del saber.',
        gestionYAcompanamiento: 'El docente guía a los equipos para que diferencien con exactitud la Variable Independiente (medio líquido) de la Variable Dependiente (nivel de oxidación) y Controlada (tiempo y tamaño del clavo).',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Cómo logramos identificar la variable independiente? ¿Qué precauciones tomamos para no alterar el experimento?',
        reflexionFormativa: 'Revisión compartida de la redacción de las hipótesis científicas.',
      },
    },
    studentWorksheet: 'GUÍA DE LABORATORIO: INDAGACIÓN SOBRE LA CORROSIÓN DEL HIERRO\n1. Pregunta de indagación: ¿Cómo influye el tipo de sustancia en el grado de oxidación del clavo de hierro?\n2. Variables:\n- Variable Independiente (Causa): _________________\n- Variable Dependiente (Efecto): _________________\n- Variables Intervinientes: _________________\n3. Hipótesis experimental: Si sumergimos el clavo en ________________, entonces ________________.',
  },

  {
    code: 'SEC-3-CCSS-01',
    level: 'secundaria',
    grade: '3°',
    area: 'ciencias_sociales',
    unitTitle: 'Unidad 2: Comprendemos las transformaciones del virreinato y las reformas borbónicas',
    sessionTitle: 'Analizamos el impacto de las Reformas Borbónicas en los sectores sociales del Perú colonial',
    durationMinutes: 90,
    competence: 'Construye interpretaciones históricas',
    capacity: 'Interpreta críticamente fuentes diversas y elabora explicaciones sobre procesos históricos.',
    performance: 'Contrasta diversas interpretaciones sobre las consecuencias económicas y sociales del incremento de alcabalas y el libre comercio en el siglo XVIII.',
    evaluationCriteria: 'Explica las causas y consecuencias de las reformas borbónicas reconociendo cómo afectaron a criollos, mestizos e indígenas.',
    evidence: 'Matriz comparativa de causas-consecuencias y texto argumentativo breve sobre los antecedentes de la rebelión de Túpac Amaru II.',
    evaluationInstrument: 'Lista de Cotejo',
    crossCuttingApproach: 'Enfoque de Derechos y Conciencia Histórica',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Presentación de una caricatura histórica sobre la recaudación de impuestos en el siglo XVIII.',
        saberesPrevios: '¿Qué es una reforma? ¿Por qué la corona española necesitaba más dinero en el siglo XVIII? ¿A quiénes cobraban impuestos?',
        conflictoCognitivo: '¿Las reformas borbónicas beneficiaron o perjudicaron a la población virreinal? ¿Fueron el detonante de la independencia?',
        propositoYAcuerdos: 'Hoy analizaremos fuentes primarias sobre las reformas borbónicas para comprender las tensiones que originaron las rebeliones indígenas.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Problematización histórica. 2. Búsqueda y contrastación de fuentes: Edicto de creación de aduanas internas vs. quejas de comerciantes criollos. 3. Análisis de causalidad múltiple. 4. Elaboración de conclusiones grupales.',
        gestionYAcompanamiento: 'El docente interviene para orientar el análisis de las fuentes escritas y fomentar la empatía histórica en los estudiantes.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Pude diferenciar las causas económicas de las políticas? ¿Qué fuente me resultó más reveladora?',
        reflexionFormativa: 'Síntesis colaborativa en la pizarra articulando el malestar social colonial con las posteriores gestas libertarias.',
      },
    },
    studentWorksheet: 'ACTIVIDAD DE ANÁLISIS HISTÓRICO: REFORMAS BORBÓNICAS\n1. Completa el cuadro de impacto:\n- Sector Criollo: Medida que los afectó / Reacción.\n- Sector Indígena y Arrieros: Medida que los afectó / Reacción.\n2. Pregunta de reflexión: ¿Qué similitudes y diferencias encuentras entre los tributos coloniales y los impuestos que pagamos hoy a la SUNAT?',
  },

  {
    code: 'SEC-4-EPT-01',
    level: 'secundaria',
    grade: '4°',
    area: 'ept',
    unitTitle: 'Unidad 1: Diseñamos proyectos de emprendimiento innovadores con Design Thinking',
    sessionTitle: 'Aplicamos la fase EMPATIZAR para descubrir las necesidades desatendidas en nuestra comunidad',
    durationMinutes: 90,
    competence: 'Gestiona proyectos de emprendimiento económico o social',
    capacity: 'Crea propuestas de valor y aplica habilidades técnicas.',
    performance: 'Recoge información de los usuarios de su localidad mediante entrevistas cualitativas estructuradas para identificar problemas o necesidades insatisfechas.',
    evaluationCriteria: 'Diseña una guía de entrevista cualitativa con preguntas abiertas y registra las respuestas y emociones de los usuarios entrevistados.',
    evidence: 'Guion de entrevista de 5 preguntas abiertas aplicado y registrado en un mapa de empatía inicial.',
    evaluationInstrument: 'Rúbrica de Emprendimiento',
    crossCuttingApproach: 'Enfoque Inclusivo y Emprendedor',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Presentación del caso de éxito de un joven peruano que creó una mochila con paneles solares para estudiantes de zonas rurales sin electricidad.',
        saberesPrevios: '¿Qué es emprender? ¿Basta con tener una idea bonita o hay que saber qué necesita la gente? ¿Qué significa ponerse en los zapatos del otro?',
        conflictoCognitivo: '¿Por qué fracasa el 80% de los pequeños negocios en el Perú durante su primer año? ¿Qué omitieron antes de lanzar su producto?',
        propositoYAcuerdos: 'Hoy aprenderemos a diseñar y aplicar entrevistas empáticas en la fase Empatizar del Design Thinking.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Presentación de la metodología Design Thinking. 2. Diferencia entre preguntas cerradas (¿Le gusta el pan?) y abiertas (¿Cuénteme cómo es su desayuno habitual?). 3. Trabajo en equipo: redacción de 5 preguntas para vecinos de la zona. 4. Simulación de roles (entrevistador y usuario).',
        gestionYAcompanamiento: 'El docente asesora a cada equipo corrigiendo preguntas sesgadas y reforzando la escucha activa sin interrumpir.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Por qué fue retador formular preguntas abiertas? ¿Cómo me ayuda la empatía a ser un mejor emprendedor?',
        reflexionFormativa: 'Puesta en común de las preguntas más potentes creadas por la clase.',
      },
    },
    studentWorksheet: 'GUÍA DE EMPATÍA - DESIGN THINKING\n1. Define tu usuario objetivo: (Ejemplo: Madres de familia, comerciantes locales, estudiantes de secundaria).\n2. Redacta 4 preguntas abiertas:\n- Pregunta 1: Cuénteme sobre su experiencia cuando...\n- Pregunta 2: ¿Qué es lo más difícil o frustrante al momento de...?\n- Pregunta 3: ¿Cómo soluciona actualmente este inconveniente?\n- Pregunta 4: ¿Qué le gustaría que existiera para facilitarle la vida?',
  },

  // ── PRIMARIA ──
  {
    code: 'PRI-1-INT-01',
    level: 'primaria',
    grade: '1°',
    area: 'primaria_integral',
    unitTitle: 'Unidad 1: Nos conocemos y organizamos nuestro espacio de convivencia en el aula',
    sessionTitle: 'Escribimos y leemos nuestros nombres propios con letras móviles para rotular nuestros útiles',
    durationMinutes: 90,
    competence: 'Escribe diversos tipos de textos en su lengua materna',
    capacity: 'Adecúa el texto a la situación comunicativa y utiliza convenciones del lenguaje escrito.',
    performance: 'Escribe su nombre propio por propia iniciativa y a su manera sobre el trazo de letras móviles, reconociendo el sonido inicial y final.',
    evaluationCriteria: 'Reconoce la letra inicial de su nombre, ordena las letras móviles correctamente y escribe su nombre en su tarjeta personal.',
    evidence: 'Cartel de asistencia personal y tarjetas con su nombre escrito para rotular sus pertenencias.',
    evaluationInstrument: 'Lista de Cotejo',
    crossCuttingApproach: 'Enfoque de Derechos y Convivencia Democrática',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Dinámica lúdica "La pelota preguntona": El docente pasa una pelota cantando una ronda y el niño que la recibe dice su nombre con entusiasmo.',
        saberesPrevios: '¿Todos tenemos un nombre? ¿Quién eligió tu nombre? ¿Con qué letra empieza?',
        conflictoCognitivo: 'Si todos dejamos nuestros cuadernos sobre la mesa, ¿cómo sabremos cuál es el mío y cuál es el de mi compañero?',
        propositoYAcuerdos: 'Hoy aprenderemos a armar y escribir nuestro nombre con letras móviles para marcar nuestros útiles y cartel de asistencia.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Vivencia y manipulación: Entrega de caja con letras móviles. 2. Búsqueda de la letra inicial guiándose de su tarjeta modelo. 3. Comparación con nombres similares (ej: María y Mateo). 4. Escritura en su cartel personal con plumones de colores.',
        gestionYAcompanamiento: 'La docente atiende de manera individualizada a los estudiantes que aún se encuentran en el nivel presilábico, reforzando la asociación fonema-grafema con palmas.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Qué aprendimos hoy? ¿Fue fácil o difícil armar nuestro nombre? ¿A quién le mostraremos nuestra tarjeta al llegar a casa?',
        reflexionFormativa: 'Exposición comunitaria de los nombres en el mural del aula.',
      },
    },
    studentWorksheet: 'FICHA DE TRABAJO: ¡ESTE ES MI NOMBRE!\n1. Dibuja tu rostro en el recuadro.\n2. Pega las letras móviles de tu nombre en orden.\n3. Encierra en un círculo de color rojo la primera letra de tu nombre.\n4. Escribe tu nombre con tu lápiz favorito en la línea triple renglón.',
  },

  {
    code: 'PRI-3-MAT-01',
    level: 'primaria',
    grade: '3°',
    area: 'matematica',
    unitTitle: 'Unidad 2: Empleamos la multiplicación en actividades de la vida diaria y ferias escolares',
    sessionTitle: 'Descubrimos la multiplicación como suma repetida usando material Base Diez y cajas mágicas',
    durationMinutes: 90,
    competence: 'Resuelve problemas de cantidad',
    capacity: 'Traduce cantidades a expresiones numéricas y comunica su comprensión sobre los números y las operaciones.',
    performance: 'Expresa su comprensión de la multiplicación como la repetición de una misma cantidad empleando agrupaciones y material concreto.',
    evaluationCriteria: 'Representa la multiplicación de cantidades mediante sumas iteradas y arreglos rectangulares con el material Base Diez.',
    evidence: 'Ficha de resolución de problemas con representaciones gráficas (filas y columnas) y simbólicas de la multiplicación.',
    evaluationInstrument: 'Lista de Cotejo',
    crossCuttingApproach: 'Enfoque de Búsqueda de la Excelencia',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'La docente presenta 4 platos con 3 manzanas de plástico en cada uno para la ensalada de frutas de la clase.',
        saberesPrevios: '¿Cuántos platos hay? ¿Cuántas manzanas hay en cada plato? ¿Cómo podemos saber el total sin contar de uno en uno?',
        conflictoCognitivo: 'Si sumamos 3 + 3 + 3 + 3, ¿habrá una forma matemática más corta y rápida de escribirlo?',
        propositoYAcuerdos: 'Hoy representaremos la multiplicación como suma repetida usando tapitas y bloques Base Diez para resolver problemas rápidos.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: '1. Familiarización con el problema. 2. Manipulación vivencial con chapitas formando grupos iguales. 3. Representación pictórica en papelote. 4. Formalización: "4 veces 3 es igual a 4 x 3 = 12". 5. Transferencia a situaciones de compras en el kiosco escolar.',
        gestionYAcompanamiento: 'Acompañamiento cercano verificando que los niños comprendan el significado de "veces" antes de memorizar la tabla.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Qué significa el signo "x"? ¿En qué me ayuda la multiplicación cuando voy a comprar?',
        reflexionFormativa: 'Reflexión sobre la utilidad del cálculo rápido en situaciones de feria.',
      },
    },
    studentWorksheet: 'FICHA MATEMÁTICA: ¡DESCUBRIENDO LA MULTIPLICACIÓN!\n1. Observa y completa:\n- Hay ___ bolsas con ___ galletas cada una.\n- En suma: ___ + ___ + ___ = ___\n- En multiplicación: ___ veces ___ es ___ x ___ = ___\n2. Resuelve el problema: Si don Juan vende paquetes de 5 figuritas y compras 4 paquetes, ¿cuántas figuritas tienes en total?',
  },

  {
    code: 'PRI-5-COM-01',
    level: 'primaria',
    grade: '5°',
    area: 'comunicacion',
    unitTitle: 'Unidad 2: Cuidamos la biodiversidad peruana a través de textos informativos',
    sessionTitle: 'Leemos una infografía sobre especies en peligro de extinción en el Perú e identificamos su estructura',
    durationMinutes: 90,
    competence: 'Lee diversos tipos de textos en su lengua materna',
    capacity: 'Obtiene información del texto e infiere e interpreta información.',
    performance: 'Identifica información explícita y complementaria ubicada en distintas partes de una infografía con varios elementos gráficos y textuales.',
    evaluationCriteria: 'Explica el propósito de las imágenes, gráficos e íconos en la infografía del oso de anteojos y opina sobre las acciones de conservación.',
    evidence: 'Ficha de análisis de infografía con identificación del titular, cuerpo, fuentes y mensaje ecológico principal.',
    evaluationInstrument: 'Rúbrica de Comprensión Lectora',
    crossCuttingApproach: 'Enfoque Ambiental e Intercultural',
    moments: {
      inicio: {
        tiempo: 15,
        motivacion: 'Proyección de una infografía a gran color del Oso de Anteojos (Ucumarí) con datos de hábitat, peso y amenazas.',
        saberesPrevios: '¿Qué tipo de texto es este? ¿Se lee igual que un cuento? ¿Para qué sirven los dibujos y porcentajes?',
        conflictoCognitivo: '¿Por qué la infografía es más fácil y rápida de entender para el público que un texto de 10 páginas?',
        propositoYAcuerdos: 'Hoy analizaremos una infografía ambiental reconociendo sus partes y mensaje principal para promover la conservación de nuestra fauna.',
      },
      desarrollo: {
        tiempo: 60,
        procesosDidacticos: 'Antes de la lectura: Identificación del título central y distribución visual. Durante la lectura: Lectura guiada relacionando el texto con las flechas e íconos. Después de la lectura: Cuadro comparativo entre texto continuo y discontinuo.',
        gestionYAcompanamiento: 'El docente orienta la interpretación de los símbolos gráficos y datos estadísticos para que no queden como meras decoraciones.',
      },
      cierre: {
        tiempo: 15,
        metacognicion: '¿Qué aprendí hoy sobre las infografías? ¿Qué parte me costó más comprender?',
        reflexionFormativa: 'Compromiso ecológico grupal sobre la protección de especies amenazadas.',
      },
    },
    studentWorksheet: 'FICHA DE LECTURA DISCONTINUA: LA INFOGRAFÍA DEL OSO ANDINO\n1. ¿Cuál es el titular principal de la infografía?\n2. Señala 2 amenazas directas para el oso de anteojos según los íconos del texto.\n3. ¿Qué función cumplen los mapas pequeños incluidos en el gráfico?\n4. Redacta tu opinión: ¿Qué medidas propondrías a tu municipalidad o colegio para cuidar la fauna silvestre de tu región?',
  },
];
