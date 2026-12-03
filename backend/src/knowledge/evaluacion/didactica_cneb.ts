/**
 * Tipologías y Protocolos de Retroalimentación Formativa — RVM N° 094-2020-MINEDU
 * Escalera de Wilson y Mediación Pedagógica
 */

export const DIDACTICA_EVALUACION_FORMATIVA = {
  tiposRetroalimentacion: [
    {
      tipo: 'Retroalimentación por descubrimiento o reflexiva (Máximo nivel deseable)',
      descripcion: 'El docente guía al estudiante mediante preguntas y repreguntas para que descubra por sí mismo el error o la brecha en su aprendizaje y formule la estrategia de mejora.',
      ejemplo: '¿Qué pasaría si comprobamos tu resultado reemplazando el valor en la ecuación inicial? ¿Qué notas en la igualdad?',
    },
    {
      tipo: 'Retroalimentación descriptiva',
      descripcion: 'El docente detalla los aciertos y dificultades observados en la evidencia y sugiere pasos concretos para superar la dificultad.',
      ejemplo: 'Has identificado bien los catetos, pero al despejar la raíz cuadrada olvidaste aplicar la operación a ambos miembros de la ecuación.',
    },
    {
      tipo: 'Retroalimentación elemental',
      descripcion: 'El docente solo indica si la respuesta es correcta o incorrecta sin brindar pistas ni explicaciones (Bajo valor pedagógico).',
    },
    {
      tipo: 'Retroalimentación incorrecta (Prohibida)',
      descripcion: 'El docente proporciona información errónea o genera confusión en el estudiante.',
    },
  ],

  escaleraDeWilson: {
    autor: 'David Perkins / Daniel Wilson (Proyecto Zero - Harvard)',
    pasos: [
      {
        paso: 1,
        nombre: 'Clarificar',
        pauta: 'Hacer preguntas para entender aspectos confusos o ideas no explicitadas en el producto del estudiante antes de emitir cualquier juicio.',
      },
      {
        paso: 2,
        nombre: 'Valorar',
        pauta: 'Reconocer explícitamente y con calidez los puntos fuertes, la originalidad y los avances tangibles en la evidencia.',
      },
      {
        paso: 3,
        nombre: 'Expresar inquietudes',
        pauta: 'Plantear dudas y preguntas no amenazantes sobre posibles dificultades, contradicciones o inconsistencias en el trabajo.',
      },
      {
        paso: 4,
        nombre: 'Hacer sugerencias',
        pauta: 'Ofrecer recomendaciones y alternativas concretas y viables para conectar el estado actual con el nivel de logro esperado.',
      },
    ],
  },
};

