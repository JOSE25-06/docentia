/**
 * Memoria y Entrenamiento Pedagógico Especializado: MATEMÁTICA CNEB
 * Didáctica oficial, enfoque y procesos pedagógicos.
 */

export const DIDACTICA_MATEMATICA_CNEB = {
  area: 'Matemática',
  enfoque: 'Centrado en la Resolución de Problemas (George Pólya / Guy Brousseau)',
  fundamentacion: `
La matemática en el Currículo Nacional de la Educación Básica (CNEB) se concibe como una actividad humana y social.
Aprender matemática no es memorizar fórmulas ni resolver ejercicios mecánicos, sino "hacer matemática":
enfrentar situaciones problemáticas del contexto real, plantear conjeturas, buscar estrategias heurísticas,
representar ideas con diversos lenguajes y argumentar la validez de los resultados.
`.trim(),

  procesosDidacticos: [
    {
      orden: 1,
      nombre: 'Familiarización y comprensión del problema',
      rolDocente: 'Plantea preguntas reflexivas para que los estudiantes identifiquen los datos conocidos, la incógnita y las restricciones del problema.',
      rolEstudiante: 'Lee comprensivamente, parafrasea con sus propias palabras el problema, subraya datos e identifica qué le piden calcular.',
      preguntasMediadoras: [
        '¿De qué trata la situación planteada?',
        '¿Cuáles son los datos más importantes?',
        '¿Qué nos pide encontrar o demostrar el problema?',
        '¿Existe alguna condición o restricción que debamos respetar?',
      ],
    },
    {
      orden: 2,
      nombre: 'Búsqueda y ejecución de estrategias',
      rolDocente: 'Promueve la autonomía y la creatividad sin adelantar la solución. Sugiere ensayar diferentes caminos.',
      rolEstudiante: 'Explora estrategias heurísticas: ensayo y error organizado, descomposición del problema, búsqueda de patrones, modelización y diagramas.',
      preguntasMediadoras: [
        '¿Has resuelto un problema similar antes? ¿Cómo lo hiciste?',
        '¿Podrías simplificar las cantidades para entender mejor el proceso?',
        '¿Qué recursos o materiales concretos o digitales nos ayudarían?',
      ],
    },
    {
      orden: 3,
      nombre: 'Socialización de sus representaciones',
      rolDocente: 'Garantiza el tránsito metodológico en 3 fases: vivencial/concreta -> pictórica/gráfica -> simbólica/formal.',
      rolEstudiante: 'Manipula material (geoplanos, regletas, fichas), dibuja esquemas o gráficos, formula ecuaciones y expone su razonamiento ante sus pares.',
      fasesTransito: {
        concreto: 'Material concreto estructurado (Base Diez, regletas, geoplanos) y no estructurado (chapas, semillas, varillas).',
        grafico: 'Esquemas visuales, papel milimetrado, diagramas de flechas, rectas numéricas, planos cartesianos.',
        simbolico: 'Notación matemática formal, números, operaciones, igualdades, ecuaciones y algoritmos algebraicos.',
      },
    },
    {
      orden: 4,
      nombre: 'Formalización y reflexión',
      rolDocente: 'Institucionaliza los conceptos, definiciones, propiedades y teoremas matemáticos construidos por los estudiantes.',
      rolEstudiante: 'Sintetiza la regla o propiedad descubierta, reflexiona sobre el error constructivo y evalúa la eficiencia de su estrategia.',
      preguntasMediadoras: [
        '¿Qué propiedad matemática hemos descubierto hoy?',
        '¿Por qué este método nos condujo a la respuesta correcta?',
        '¿Qué error inicial cometimos y qué aprendimos al corregirlo?',
      ],
    },
    {
      orden: 5,
      nombre: 'Planteamiento de otros problemas (Transferencia)',
      rolDocente: 'Propone nuevos retos con variaciones de contexto y mayor demanda cognitiva.',
      rolEstudiante: 'Aplica el teorema, algoritmo o estrategia a situaciones inéditas de su vida diaria, comunidad o profesión futura.',
    },
  ],
};

