/**
 * Matrices Analíticas Oficiales de Evaluación Formativa
 * Conforme a la RVM N° 094-2020-MINEDU y la Escalera de Wilson.
 */

export interface RubricaItem {
  criterio: string;
  enInicioC: string;
  enProcesoB: string;
  logroEsperadoA: string;
  logroDestacadoAD: string;
}

export const RUBRICAS_MATEMATICA_OFICIALES: Record<string, RubricaItem[]> = {
  forma_movimiento: [
    {
      criterio: 'Modelación geométrica de relaciones espaciales',
      enInicioC: 'Tiene dificultades para identificar las formas geométricas y no establece la relación entre catetos e hipotenusa.',
      enProcesoB: 'Identifica los datos en la figura pero comete errores al plantear la ecuación pitagórica o requiere apoyo mediador.',
      logroEsperadoA: 'Modela correctamente situaciones reales empleando el Teorema de Pitágoras e identifica con precisión catetos e hipotenusa.',
      logroDestacadoAD: 'Modela con rigor axiomático, identifica variables implícitas y formula generalizaciones para situaciones tridimensionales o complejas.',
    },
    {
      criterio: 'Uso de estrategias y procedimientos de cálculo',
      enInicioC: 'No aplica una estrategia matemática coherente y comete errores reiterados en operaciones básicas.',
      enProcesoB: 'Ejecuta cálculos con aciertos parciales pero comete errores algebraicos al despejar variables o extraer raíces cuadradas.',
      logroEsperadoA: 'Ejecuta de forma ordenada y precisa los procedimientos algebraicos para hallar longitudes desconocidas.',
      logroDestacadoAD: 'Emplea múltiples estrategias heurísticas eficientes y verifica la exactitud de sus resultados con métodos alternativos.',
    },
    {
      criterio: 'Argumentación y justificación matemática',
      enInicioC: 'No logra justificar sus procedimientos ni sustentar sus afirmaciones ante las preguntas del docente.',
      enProcesoB: 'Justifica sus resultados de manera empírica o descriptiva sin apoyarse consistentemente en propiedades geométricas.',
      logroEsperadoA: 'Justifica razonadamente sus respuestas empleando propiedades formales del triángulo rectángulo y el Teorema de Pitágoras.',
      logroDestacadoAD: 'Argumenta con rigor matemático, evalúa la validez de los modelos aplicados y propone transferencias a nuevos contextos.',
    },
  ],
};

export const PROTOCOLO_ESCALERA_WILSON_MATEMATICA = {
  paso1_clarificar: 'Formular preguntas para comprender el razonamiento del estudiante: "¿Cómo identificaste cuál lado del triángulo era la hipotenusa? ¿Por qué decidiste elevar al cuadrado antes de sumar?"',
  paso2_valorar: 'Reconocer fortalezas explícitas: "Valoro el orden en el planteamiento de tu ecuación y la claridad de tu representación gráfica en el plano."',
  paso3_expresar_inquietudes: 'Plantear preguntas reflexivas sobre el error constructivo: "¿Qué ocurriría con el resultado si el poste no formara un ángulo de 90° con el suelo? ¿Comprobaste si la hipotenusa obtenida es mayor que los catetos?"',
  paso4_hacer_sugerencias: 'Pautas de mejora autónoma: "Te sugiero verificar siempre el despeje de la raíz cuadrada y rotular las unidades de medida (metros, centímetros) en la respuesta final."',
};

