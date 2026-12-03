/**
 * Banco y Guía de Entrenamiento en Vectores y Geometría — Prof. Mateo (SKULL 2026)
 * Estándares CNEB Ciclos VI y VII (Secundaria)
 */

export const BANCO_VECTORES_MATEMATICA = {
  tema: 'Vectores y Geometría Analítica en el Plano',
  competencia: 'Resuelve problemas de forma, movimiento y localización',
  capacidades: [
    'Modela objetos con formas geométricas y sus transformaciones',
    'Comunica su comprensión sobre las formas y relaciones geométricas',
    'Usa estrategias y procedimientos para medir y orientarse en el espacio',
    'Argumenta afirmaciones sobre relaciones geométricas',
  ],

  // Formato Canónico Preuniversitario y Colegios de Excelencia (Tipo Foto 5)
  estructuraPracticaDirigida: {
    formato: 'Doble columna con opciones múltiples obligatorias a) b) c) d) e)',
    niveles: [
      {
        nivel: 'NIVEL BÁSICO (Problemas 1 al 4)',
        descripcion: 'Operaciones vectoriales directas: suma horizontal/vertical, módulo por Pitágoras, vectores colineales y opuestos.',
        ejemplo: {
          enunciado: 'Se tienen dos vectores perpendiculares de módulos 3u y 4u. Calcula el módulo del vector resultante:',
          grafico: '[FIGURA: Vector A horizontal de 4u, Vector B vertical de 3u forming ángulo recto de 90°]',
          alternativas: ['a) 1u', 'b) 5u', 'c) 7u', 'd) 12u', 'e) 25u'],
          respuestaCorrecta: 'b) 5u',
        },
      },
      {
        nivel: 'NIVEL INTERMEDIO (Problemas 5 al 8)',
        descripcion: 'Descomposición rectangular en plano cartesiano con ángulos notables (30°, 37°, 45°, 53°, 60°), resultante por ley de cosenos y polígonos cerrados.',
        ejemplo: {
          enunciado: 'Dado el vector A de módulo 10 cm que forma un ángulo de 30° con el eje horizontal positivo X. Halla la componente rectangular en dicho eje:',
          grafico: '[FIGURA: Ejes cartesianos X-Y con Vector A de 10cm a 30° respecto a +X]',
          alternativas: ['a) 5 cm', 'b) 5√3 cm', 'c) 8 cm', 'd) 10√3 cm', 'e) 15 cm'],
          respuestaCorrecta: 'b) 5√3 cm',
        },
      },
      {
        nivel: 'NIVEL AVANZADO / RETO (Problemas 9 y 10)',
        descripcion: 'Vectores en el espacio, producto escalar nulo por perpendicularidad, o aplicaciones cinemáticas (velocidad resultante de un bote cruzando un río con corriente).',
        ejemplo: {
          enunciado: 'Un bote cruza perpendicularmente un río con una velocidad de motor de 8 m/s, mientras que la corriente del río fluye a 6 m/s. Determina la velocidad real del bote respecto a la orilla:',
          alternativas: ['a) 14 m/s', 'b) 10 m/s', 'c) 2 m/s', 'd) 48 m/s', 'e) 7 m/s'],
          respuestaCorrecta: 'b) 10 m/s',
        },
      },
    ],
  },
};

