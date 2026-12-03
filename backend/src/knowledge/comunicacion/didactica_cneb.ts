/**
 * Procesos Didácticos del Área de Comunicación — CNEB (MINEDU · Perú)
 * Enfoque Comunicativo Textual y Sociocultural
 */

export interface ProcesoDidacticoComunicacion {
  fase: 'LECTURA' | 'ESCRITURA' | 'ORALIDAD';
  pasos: Array<{
    nombre: string;
    rolDocente: string;
    rolEstudiante: string;
    estrategiasRecomendadas: string[];
  }>;
}

export const DIDACTICA_COMUNICACION_CNEB = {
  enfoque: 'Enfoque Comunicativo y Sociocultural — Prácticas Sociales del Lenguaje',
  fundamentacion: 'El lenguaje se aprende usándolo en situaciones comunicativas reales y auténticas, no mediante el análisis gramatical descontextualizado.',

  procesosLectura: [
    {
      momento: 'Antes de la lectura',
      rolDocente: 'Presenta el paratexto (título, portada, imágenes, silueta textual), orienta la formulación de hipótesis y establece el propósito lector.',
      rolEstudiante: 'Realiza anticipaciones y predicciones a partir de pistas textuales; activa conocimientos previos y define para qué leerá el texto.',
      preguntasClave: ['¿De qué tratará el texto a partir del título y la imagen?', '¿Qué tipo de texto es por su estructura?', '¿Para qué nos servirá leerlo?'],
    },
    {
      momento: 'Durante la lectura',
      rolDocente: 'Modela la lectura fluida, orienta el subrayado, sumillado y parafraseo; plantea preguntas en los tres niveles de comprensión.',
      rolEstudiante: 'Lectura individual y compartida, identificación de ideas principales por párrafos, deducción del significado de palabras por contexto y relectura selectiva.',
      preguntasClave: ['¿Cuál es la idea central de este párrafo?', '¿Qué infieres a partir de la expresión del autor?', '¿Qué conectores evidencian causa o consecuencia?'],
    },
    {
      momento: 'Después de la lectura',
      rolDocente: 'Promueve la contrastación de las hipótesis iniciales, la síntesis gráfica (organizadores visuales) y el juicio crítico valorativo.',
      rolEstudiante: 'Elabora esquemas o resúmenes, emite postura crítica fundamentada sobre la ideología o argumentos del autor y contrasta con su realidad local.',
      preguntasClave: ['¿Se cumplieron nuestras hipótesis?', '¿Estás de acuerdo con la postura del autor? ¿Por qué?', '¿Cómo se relaciona esta problemática con nuestra comunidad?'],
    },
  ],

  procesosEscritura: [
    {
      momento: 'Planificación',
      rolDocente: 'Guía la determinación del propósito, destinatario, registro y estructura del texto mediante un plan de escritura explícito.',
      rolEstudiante: 'Define situación comunicativa (¿Qué escribiré? ¿Para quién? ¿Con qué fin?), investiga fuentes y esquematiza ideas principales.',
    },
    {
      momento: 'Textualización',
      rolDocente: 'Acompaña la redacción del primer borrador, recordando el uso de conectores lógicos, referentes, puntuación y párrafos temáticos.',
      rolEstudiante: 'Redacta su borrador traduciendo sus ideas a oraciones y párrafos cohesionados, respetando el plan inicial.',
    },
    {
      momento: 'Revisión',
      rolDocente: 'Proporciona rúbricas formativas, listas de cotejo y preguntas de retroalimentación; fomenta la coevaluación y heteroevaluación.',
      rolEstudiante: 'Revisa su texto con apoyo de criterios claros, detecta contradicciones, digresiones o fallas ortográficas y edita la versión final para su publicación.',
    },
  ],
};

