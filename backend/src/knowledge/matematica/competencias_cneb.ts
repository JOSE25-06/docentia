/**
 * Las 4 Competencias Rectoras de Matemática CNEB (MINEDU)
 * y sus capacidades articuladas.
 */

export interface CompetenciaMatematica {
  codigo: string;
  nombre: string;
  campoDisciplinar: string;
  capacidades: string[];
  descripcion: string;
}

export const COMPETENCIAS_MATEMATICA_CNEB: CompetenciaMatematica[] = [
  {
    codigo: 'C23',
    nombre: 'Resuelve problemas de cantidad',
    campoDisciplinar: 'Aritmética, Números y Operaciones, Finanzas Escolares',
    capacidades: [
      'Traduce cantidades a expresiones numéricas',
      'Comunica su comprensión sobre los números y las operaciones',
      'Usa estrategias y procedimientos de estimación y cálculo',
      'Argumenta afirmaciones sobre las relaciones numéricas y las operaciones',
    ],
    descripcion: 'Consiste en construir y aplicar el sentido numérico, operar con números naturales, enteros, racionales y reales, y modelar situaciones de intercambio económico y financiero.',
  },
  {
    codigo: 'C24',
    nombre: 'Resuelve problemas de regularidad, equivalencia y cambio',
    campoDisciplinar: 'Álgebra, Patrones, Funciones y Ecuaciones',
    capacidades: [
      'Traduce datos y condiciones a expresiones algebraicas y gráficas',
      'Comunica su comprensión sobre las relaciones algebraicas',
      'Usa estrategias y procedimientos para encontrar equivalencias y reglas generales',
      'Argumenta afirmaciones sobre relaciones de cambio y equivalencia',
    ],
    descripcion: 'Involucra identificar patrones, generalizar regularidades, resolver ecuaciones e inecuaciones, y modelar el cambio con funciones lineales, cuadráticas y afines.',
  },
  {
    codigo: 'C25',
    nombre: 'Resuelve problemas de forma, movimiento y localización',
    campoDisciplinar: 'Geometría, Trigonometría y Modelación Espacial',
    capacidades: [
      'Modela objetos con formas geométricas y sus transformaciones',
      'Comunica su comprensión sobre las formas y relaciones geométricas',
      'Usa estrategias y procedimientos para orientarse en el espacio y calcular medidas',
      'Argumenta afirmaciones sobre relaciones geométricas',
    ],
    descripcion: 'Implica construir nociones de formas bidimensionales y tridimensionales, propiedades de polígonos, circunferencias, Teorema de Pitágoras, semejanza, perímetros, áreas, volúmenes y razones trigonométricas.',
  },
  {
    codigo: 'C26',
    nombre: 'Resuelve problemas de gestión de datos e incertidumbre',
    campoDisciplinar: 'Estadística y Probabilidad',
    capacidades: [
      'Representa datos con gráficos y medidas estadísticas o probabilísticas',
      'Comunica su comprensión de los conceptos estadísticos y probabilísticos',
      'Usa estrategias y procedimientos para recopilar y procesar datos',
      'Sustenta conclusiones o decisiones con base en la información obtenida',
    ],
    descripcion: 'Comprende el recojo, organización y análisis de datos estadísticos en tablas y gráficos, cálculo de medidas de tendencia central y dispersión, y estimación de probabilidades de sucesos aleatorios.',
  },
];

