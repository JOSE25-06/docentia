/**
 * Pure helpers to classify requested pedagogical documents and construct
 * full MINEDU CNEB directives (Sesiones Completas, Unidades Didácticas,
 * y Plantillas Predeterminadas por Aula).
 */

export interface ClassroomTemplatePayload {
  id?: string;
  fileName?: string;
  rawText?: string;
}

export interface DocumentRequestFlags {
  explicitUnitSubject: boolean;
  explicitSessionSubject: boolean;
  isPupiletrasQuery: boolean;
  isSimulacroMineduQuery: boolean;
  isFichaInformativaQuery: boolean;
  isUnitQuery: boolean;
  isCompletePackQuery: boolean;
  isSessionQuery: boolean;
  isInstrumentQuery: boolean;
  isExamQuery: boolean;
  isActivityWorksheetQuery: boolean;
  isPracticeQuery: boolean;
}

const INSTRUMENT_PATTERN =
  /(?:instrumento|lista\s+de\s+cotejo|r[uú]brica|matriz\s+de\s+evaluaci[oó]n|escala\s+de\s+valoraci[oó]n|gu[ií]a\s+de\s+observaci[oó]n|registro\s+auxiliar)/i;

const COMPLETE_PACK_BUNDLE_PATTERN =
  /\b(?:completa|completas|pack|tripartit[ao]|con\s+su\s+ficha|con\s+ficha|ficha\s+e\s+instrumento|con\s+instrumento|con\s+su\s+instrumento|con\s+r[uú]brica|con\s+lista\s+de\s+cotejo|anexos?|con\s+todo)\b/i;

export function detectDocumentRequestFlags(latestUserMessage: string): DocumentRequestFlags {
  const text = latestUserMessage || '';

  const explicitUnitSubject =
    /^\s*(?:crea|elabora|dise[ñn]a|prepara|hazme|dame|genera|redacta|planifica|necesito)?\s*(?:una?|las?|mi)?\s*(?:unidad\s+did[aá]ctica|unidad\s+de\s+aprendizaje|experiencia\s+de\s+aprendizaje)\b/i.test(text);

  const explicitSessionSubject =
    /^\s*(?:crea|elabora|dise[ñn]a|prepara|hazme|dame|genera|redacta|planifica|necesito)?\s*(?:una?|las?|mi|\d+|dos|tres)?\s*(?:sesi[oó]n(?:\s+de\s+aprendizaje|\s+complet[ao]|\s+modelo)?|sesiones(?:\s+de\s+aprendizaje|\s+completas)?|plan\s+de\s+clase)\b/i.test(text) ||
    /\bsesi[oó]n\s+(?:complet[ao]|tripartit[ao]|con\s+(?:su\s+)?(?:ficha|instrumento|r[uú]brica|lista\s+de\s+cotejo|todo))\b/i.test(text) ||
    /\bsesiones\s+completas\b|\bpack\s+(?:pedag[oó]gico|de\s+sesi[oó]n)\b/i.test(text);

  const hasInstrumentKeyword = INSTRUMENT_PATTERN.test(text);
  const isPupiletrasQuery =
    /\b(?:pupiletras|sopa\s+de\s+letras|crucigrama|actividad\s+l[uú]dica)\b/i.test(text) && !hasInstrumentKeyword;
  const isSimulacroMineduQuery =
    !isPupiletrasQuery &&
    /\bsimulacro\s+minedu\b|\b(?:ascenso|nombramiento|directivos)\b.*\b(?:casu[ií]stica|simulacro|balotario)\b/i.test(text);

  const isUnitQuery =
    !isPupiletrasQuery &&
    !isSimulacroMineduQuery &&
    (explicitUnitSubject ||
      (/\b(?:unidad\s+did[aá]ctica|unidad\s+de\s+aprendizaje|experiencia\s+de\s+aprendizaje)\b/i.test(text) &&
        !explicitSessionSubject &&
        !hasInstrumentKeyword));

  const isCompletePackQuery =
    !isPupiletrasQuery &&
    !isSimulacroMineduQuery &&
    !isUnitQuery &&
    explicitSessionSubject &&
    COMPLETE_PACK_BUNDLE_PATTERN.test(text);

  const explicitExamSubject =
    /\b(?:examen(?:es)?|evaluaci[oó]n\s+(?:diagn[oó]stica|bimestral|trimestral|escrita|mensual|parcial|final|sumativa|de\s+unidad|de\s+salida|de\s+entrada|censal)|prueba\s+(?:escrita|objetiva|diagn[oó]stica|bimestral|trimestral|de\s+entrada|de\s+salida|calificada))\b/i.test(
      text
    );

  const isExplicitInstrumentOnly =
    /^\s*(?:crea|elabora|dise[ñn]a|prepara|hazme|dame|genera|redacta|planifica|necesito)?\s*(?:una?|las?|mi)?\s*(?:instrumento|lista\s+de\s+cotejo|r[uú]brica|matriz\s+de\s+evaluaci[oó]n|escala\s+de\s+valoraci[oó]n|gu[ií]a\s+de\s+observaci[oó]n|registro\s+auxiliar)\b/i.test(
      text
    );

  const isInstrumentQuery =
    hasInstrumentKeyword &&
    !isCompletePackQuery &&
    !explicitUnitSubject &&
    !explicitSessionSubject &&
    (isExplicitInstrumentOnly || !explicitExamSubject);

  const isSessionQuery =
    !isPupiletrasQuery &&
    !isSimulacroMineduQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isInstrumentQuery &&
    (explicitSessionSubject || /\bsesi[oó]n\s+de\s+aprendizaje\b/i.test(text));

  const isFichaInformativaQuery =
    !isInstrumentQuery &&
    !isPupiletrasQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isSessionQuery &&
    /\bficha\s+informativa\b/i.test(text);

  const isTwoColumnExplicit =
    /(?:pr[aá]ctica\s+dirigida\s+a\s+2\s+columnas|doble\s+columna|(?<!no\s+uses?\s)(?<!no\s+usar\s)\b2\s+columnas\b)/i.test(
      text
    ) && !/\bno\s+(?:uses?|usar|apliques?)\s+(?:2|dos)\s+columnas\b/i.test(text);

  const isExamQuery =
    !isInstrumentQuery &&
    !isPupiletrasQuery &&
    !isFichaInformativaQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isSessionQuery &&
    !isSimulacroMineduQuery &&
    !isTwoColumnExplicit &&
    explicitExamSubject;

  const isActivityWorksheetQuery =
    !isInstrumentQuery &&
    !isExamQuery &&
    !isPupiletrasQuery &&
    !isFichaInformativaQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isSessionQuery &&
    !isTwoColumnExplicit &&
    /(?:ficha\s+de\s+actividad|ficha\s+de\s+trabajo|ficha\s+de\s+aprendizaje|ficha\s+de\s+aplicaci[oó]n|gu[ií]a\s+de\s+trabajo|material\s+del\s+estudiante)/i.test(text);

  const isPracticeQuery =
    !isInstrumentQuery &&
    !isExamQuery &&
    !isActivityWorksheetQuery &&
    !isPupiletrasQuery &&
    !isFichaInformativaQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isSessionQuery &&
    !isSimulacroMineduQuery &&
    (isTwoColumnExplicit ||
      /(?:ejercicio|pr[aá]ctica\s+(?:dirigida|calificada|de\s+\w+)|ficha\s+pr[aá]ctica|banco\s+de\s+preguntas|balotario|simulacro|test\s+de\s+alternativas|cuestionario|problemas?\s+(?:de\s+|sobre\s+|propuestos))/i.test(
        text
      ));

  return {
    explicitUnitSubject,
    explicitSessionSubject,
    isPupiletrasQuery,
    isSimulacroMineduQuery,
    isFichaInformativaQuery,
    isUnitQuery,
    isCompletePackQuery,
    isSessionQuery,
    isInstrumentQuery,
    isExamQuery,
    isActivityWorksheetQuery,
    isPracticeQuery,
  };
}

export function buildPredeterminedTemplateDirective(
  template: ClassroomTemplatePayload | undefined,
  options: { includeFullPack?: boolean } = {}
): string {
  if (!template?.rawText || template.rawText.trim().length < 40) return '';

  const safeName = (template.fileName || 'Plantilla_Docente').replace(/[`\r\n]/g, ' ').trim();
  const safeBody = template.rawText
    .replace(/```/g, "'''")
    .trim()
    .slice(0, 9500);

  const packExtensionRule = options.includeFullPack
    ? `\n4. EXTRAS DE SESIÓN COMPLETA: Mantén el formato exacto de esta plantilla en la PARTE 1 (Sesión de Aprendizaje) y agrega inmediatamente debajo ANEXO 1: FICHA DE ACTIVIDAD DEL ESTUDIANTE (imprimible) y ANEXO 2: INSTRUMENTO DE EVALUACIÓN FORMATIVA (RVM 094-2020-MINEDU).`
    : '';

  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — PLANTILLA PREDETERMINADA DEL DOCENTE PARA ESTA AULA / MODO RELLENADO ESTRICTO (PRIORIDAD MÁXIMA ABSOLUTA)
════════════════════════════════════════════════════════════════
El docente ha proporcionado su PLANTILLA O MODELO OFICIAL ("${safeName}").
ESTA DIRECTIVA TIENE MÁXIMA PRIORIDAD ABSOLUTA Y ANULA CUALQUIER FORMATO PREESTABLECIDO:

1. REPLICACIÓN ESTRUCTURAL EXACTA Y MODO FORMULARIO:
   - Reproduce con fidelidad absoluta la misma estructura, tablas, casillas, líneas, encabezados y estilo que tiene la plantilla del docente.
   - Si la plantilla es una FICHA DE TRABAJO, FICHA DE APLICACIÓN O PRÁCTICA: mantén su membrete escolar exacto, la disposición de sus tablas, sus líneas punteadas o espacios de respuesta, y el estilo de consignas.
   - Si la plantilla es una SESIÓN DE APRENDIZAJE: reproduce fielmente las tablas de momentos didácticos (| M | Actividades | T | o similar), propósitos y firmas institucionales.
   - Tu función pedagógica es ACTUAR COMO UN LLENADOR EXPERTO: toma las tablas y casillas de la plantilla del docente y complétalas fielmente con la información pedagógica del tema solicitado. PROHIBIDO desarmar la estructura, eliminar columnas o cambiar el formato a texto corrido.

2. ADAPTACIÓN AL CONTENIDO SOLICITADO:
   - Rellena todos los campos con redacción pedagógica curricular oficial MINEDU/CNEB para el grado y área pedidos.
   - NO arrastres datos de prueba o temas antiguos que hayan venido en el archivo de muestra.
   - Cero casillas vacías y cero placeholders como "[Completar]" o "[Llenar aquí]". Toda casilla debe entregarse 100% redactada y lista para aplicar.${packExtensionRule}

ESTRUCTURA Y CONTENIDO DE LA PLANTILLA BASE ("${safeName}"):
--- INICIO PLANTILLA ---
${safeBody}
--- FIN PLANTILLA ---
════════════════════════════════════════════════════════════════\n\n`;
}

export function buildDidacticUnitDirective(): string {
  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — UNIDAD DIDÁCTICA / EXPERIENCIA DE APRENDIZAJE CNEB
════════════════════════════════════════════════════════════════
El docente solicita planificar una UNIDAD DIDÁCTICA / EXPERIENCIA DE APRENDIZAJE completa alineada al CNEB y la R.V.M. N° 094-2020-MINEDU.
ESTRUCTURA OBLIGATORIA CON TABLAS MARKDOWN FORMALES (\`| ... |\`), CERO EMOJIS Y CERO PLACEHOLDERS \`[...]\`:
1. TÍTULO: UNIDAD DIDÁCTICA N° [X]: "[Título contextualizado y motivador]"
2. I. DATOS INFORMATIVOS (Tabla formal: Institución Educativa, Área Curricular, Ciclo/Grado/Sección, Temporalización/Duración, Docente Responsable).
3. II. SITUACIÓN SIGNIFICATIVA: Redacción realista del contexto y problemática del estudiante peruano, 3 a 4 Preguntas Retadoras específicas y el Producto Integrador tangible de la unidad.
4. III. PROPÓSITOS DE APRENDIZAJE Y EVALUACIÓN (Tabla Markdown de 6 columnas: Competencia CNEB | Capacidades | Desempeños Precisados | Criterios de Evaluación | Evidencia de Aprendizaje | Instrumento de Evaluación).
5. IV. COMPETENCIAS TRANSVERSALES Y ENFOQUES TRANSVERSALES: Incluir competencias transversales (Entornos Virtuales TIC y Gestión Autónoma del Aprendizaje) y tabla de Enfoque(s) Transversal(es) (Enfoque | Valores | Actitudes Observables).
6. V. SECUENCIA DE SESIONES DE APRENDIZAJE (Tabla detallada con 4 a 6 sesiones secuenciadas: N° y Título de Sesión | Propósito Específico | Campo Temático / Actividades Clave | Evidencia | Tiempo).
7. VI. MATERIALES, RECURSOS EDUCATIVOS Y EVALUACIÓN FORMATIVA (Orientaciones RVM 094-2020-MINEDU, materiales del docente y del estudiante, referencias CNEB).
REGLA DE BLOQUE: Envuelve TODO el documento dentro de un único bloque \`\`\`document ... \`\`\`.
════════════════════════════════════════════════════════════════\n\n`;
}

export function buildCompleteSessionPackDirective(hasTeacherTemplate: boolean): string {
  const templateNotice = hasTeacherTemplate
    ? 'IMPORTANTE: La PARTE 1 (Sesión de Aprendizaje) debe respetar obligatoriamente la estructura exacta de tablas y encabezados de la PLANTILLA PREDETERMINADA DEL DOCENTE indicada arriba.\n'
    : '';

  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — PACK DE SESIÓN DE APRENDIZAJE COMPLETA CNEB (TRIPARTITO)
════════════════════════════════════════════════════════════════
El docente solicita una SESIÓN COMPLETA lista para aula peruana (Sesión + Ficha del Estudiante + Instrumento de Evaluación). NO entregues resúmenes ni esquemas incompletos.
${templateNotice}ENTREGA OBLIGATORIA EN UN ÚNICO BLOQUE \`\`\`document ... \`\`\` CON TRES PARTES INTEGRADAS EN ESTRICTO ORDEN:

PARTE 1: SESIÓN DE APRENDIZAJE N° [X]
• I. DATOS INFORMATIVOS (Tabla Markdown formal de 2 o 4 columnas: I.E., Grado y Sección, Área, Fecha, Docente, Directora, Subdirector).
• | TÍTULO DE LA SESIÓN | en tabla formal.
• II. PROPÓSITOS DE APRENDIZAJE (Tabla Markdown formal: COMPETENCIA DE ÁREA | CAPACIDAD | ESTÁNDAR | CRITERIO | CAMPO TEMÁTICO | EVIDENCIA | INSTRUMENTO).
• III. COMPETENCIAS TRANSVERSALES Y ENFOQUES TRANSVERSALES (Tabla de Competencia Transversal | Capacidad | Criterio | Evidencia y Tabla de Enfoques transversales | Valores | Conductas observables).
• IV. DESARROLLO DE LA SESIÓN (TABLA OFICIAL DE 3 COLUMNAS: | M | Actividades de aprendizajes | T |):
  | M | Actividades de aprendizajes | T |
  | :--- | :--- | :--- |
  | INICIO | • **Motivación y Situación Significativa:** Presentación del reto o contexto real.<br>• **Saberes Previos:** Preguntas abiertas concretas para rescatar conocimientos.<br>• **Conflicto Cognitivo / Problematización:** Pregunta retadora que desafía la intuición.<br>• **Propósito y Organización:** Declaración del aprendizaje y acuerdos de convivencia. | 15 min |
  | PROCESO | • **Gestión y Acompañamiento:** Rol facilitador y mediador del docente.<br>• **Procesos Didácticos del Área:** Aplicación paso a paso de los procesos específicos del área con consignas reales y preguntas de andamiaje.<br>• **Actividades Graduales:** Trabajo individual o colaborativo guiado.<br>• **Retroalimentación Formativa:** Preguntas de reflexión ante dudas y dificultades. | 60 min |
  | CIERRE | • **Metacognición:** Preguntas reales (¿Qué aprendimos hoy? ¿Cómo lo aprendimos? ¿Qué dificultades tuvimos? ¿Para qué nos servirá?).<br>• **Evaluación y Transferencia:** Verificación del logro y cierre formativo. | 15 min |
• V. MATERIALES Y/O RECURSOS EDUCATIVOS (OBLIGATORIO ANTES DE LOS ANEXOS):
  - Para el estudiante: Cuaderno de trabajo, fichas de actividades, materiales del entorno.
  - Para el docente: Currículo Nacional CNEB, textos del MINEDU, guía metodológica, recursos TIC.
• VI. FIRMAS INSTITUCIONALES:
  _________________________________               _________________________________
             DIRECTORA                                     DOCENTE DEL ÁREA

PARTE 2: ANEXO 1 — FICHA DE ACTIVIDAD DEL ESTUDIANTE (IMPRIMIBLE)
Inicia obligatoriamente con un separador \`---\` y el encabezado oficial:
## ANEXO 1: FICHA DE TRABAJO — [TÍTULO DIDÁCTICO DEL TEMA]

Membrete tabular formal del estudiante:
| Estudiante: _________________________________________________ | Grado y Sección: [Grado del aula] | Fecha: [Fecha] |
| :--- | :--- | :--- |

• **Propósito de la Ficha:** [Explicación cercana para el estudiante sobre el reto y lo que logrará].
• 3 a 4 actividades prácticas secuenciadas listas para resolver en clase (con líneas limpias '________________________________________' o tablas de doble entrada para completar).
• PROHIBIDO incluir código JSON, pseudocódigo o fragmentos chart en los enunciados. Si pide graficar, coloca una tabla o un recuadro limpio de dibujo.
• Cuadro final de Autoevaluación del estudiante:
| Criterios de Autoevaluación | Lo logré | Estoy en proceso | ¿Qué puedo hacer para mejorar? |
| :--- | :---: | :---: | :--- |
| [Criterio 1 en primera persona] | [ ] | [ ] | |
| [Criterio 2 en primera persona] | [ ] | [ ] | |

PARTE 3: ANEXO 2 — INSTRUMENTO DE EVALUACIÓN FORMATIVA (R.V.M. N° 094-2020-MINEDU)
Inicia obligatoriamente con un separador \`---\` y el encabezado oficial:
## ANEXO 2: LISTA DE COTEJO — EVALUACIÓN FORMATIVA

**Competencia evaluada:** [Competencia CNEB]  
**Evidencia:** [Evidencia tangible evaluada]

| N° | Apellidos y Nombres | Criterio 1: [Descripción] | Criterio 2: [Descripción] | Criterio 3: [Descripción] | Nivel de Logro (AD/A/B/C) | Observaciones / Conclusiones Descriptivas |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | | [ ] | [ ] | [ ] | | |
| 2 | | [ ] | [ ] | [ ] | | |
| 3 | | [ ] | [ ] | [ ] | | |

REGLAS ESTRICTAS DE LIMPIEZA DE EXPORTACIÓN WORD Y PDF:
- PROHIBIDO usar emojis Unicode (🎯, 📌, ✅, ✨) o caracteres de cajas ASCII (╔, ║, ─).
- PROHIBIDO escribir etiquetas visuales entre corchetes como "[Fondo azul...]" o "[Completar]".
- Usa separadores horizontales estándar \`---\` entre partes para garantizar saltos de página limpios.
════════════════════════════════════════════════════════════════\n\n`;
}

export function buildStandardSessionDirective(hasTeacherTemplate: boolean): string {
  const templateNotice = hasTeacherTemplate
    ? 'IMPORTANTE: Respeta obligatoriamente la estructura de encabezados y tablas de la PLANTILLA DEL DOCENTE indicada arriba.\n'
    : '';

  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — SESIÓN DE APRENDIZAJE OFICIAL CNEB (MINEDU)
════════════════════════════════════════════════════════════════
El docente solicita una SESIÓN DE APRENDIZAJE lista para ejecutar en aula peruana.
${templateNotice}ESTRUCTURA OBLIGATORIA EN UN BLOQUE \`\`\`document ... \`\`\` SIGUIENDO EL ORDEN INSTITUCIONAL OFICIAL:

SESIÓN DE APRENDIZAJE N° [X]: "[TÍTULO DE LA SESIÓN]"

I. DATOS INFORMATIVOS:
• I.E.: [Nombre de la Institución Educativa]
• Grado y Sección: [Grado y Sección]
• Área Curricular: [Área]
• Fecha: [Fecha]
• Docente: [Nombre del Docente]
• Directora / Subdirector: [Nombres de autoridades o líneas de cargo]

| TÍTULO DE LA SESIÓN |
| [Título pedagógico motivador alineado a la situación significativa] |

II. PROPÓSITOS DE APRENDIZAJE Y EVALUACIÓN:
| COMPETENCIA DE ÁREA | CAPACIDAD | ESTÁNDAR | CRITERIO | CAMPO TEMÁTICO | EVIDENCIA | INSTRUMENTO |
| [Competencia CNEB] | [Capacidades] | [Estándar de ciclo] | [Criterios de evaluación] | [Campo temático] | [Evidencia de aprendizaje] | [Lista de cotejo o Rúbrica] |

COMPETENCIA TRANSVERSAL:
| COMPETENCIA TRANSVERSAL | CAPACIDAD | CRITERIO | EVIDENCIA |
| [Se desenvuelve en entornos virtuales TIC / Gestiona su aprendizaje autónomo] | [Capacidades] | [Criterios] | [Evidencia] |

III. ENFOQUES TRANSVERSALES:
| Enfoques transversales | Valores | Conductas observables |
| [Enfoque CNEB priorizado] | [Valores institucionales] | [Conductas observables en aula] |

IV. DESARROLLO DE LA SESIÓN (TABLA OFICIAL DE 3 COLUMNAS):
| M | Actividades de aprendizajes | T |
| :--- | :--- | :--- |
| INICIO | • **Motivación y Situación Significativa:** Presentación del reto o contexto de clase.<br>• **Saberes Previos:** Preguntas abiertas concretas para rescatar conocimientos.<br>• **Conflicto Cognitivo:** Pregunta desafiante que problematiza.<br>• **Propósito y Criterios:** Enunciación clara del aprendizaje y acuerdos de convivencia. | 15 min |
| PROCESO | • **Gestión y Acompañamiento:** Rol facilitador y mediador del docente.<br>• **Procesos Didácticos del Área:** Aplicación paso a paso de los procesos específicos del área con consignas reales y preguntas de andamiaje.<br>• **Actividades Graduales:** Trabajo individual o colaborativo guiado.<br>• **Retroalimentación Formativa:** Preguntas de reflexión ante dudas y dificultades. | 60 min |
| CIERRE | • **Metacognición:** Preguntas de reflexión (¿Qué aprendimos hoy? ¿Cómo lo aprendimos? ¿Qué dificultades tuvimos? ¿Para qué nos servirá?).<br>• **Evaluación y Transferencia:** Verificación del logro y cierre formativo. | 15 min |

V. MATERIALES Y RECURSOS EDUCATIVOS (OBLIGATORIO ANTES DE LOS ANEXOS):
• Para el estudiante: Cuaderno de trabajo oficial, fichas de actividades, materiales del entorno.
• Para el docente: Currículo Nacional CNEB, textos del MINEDU, guía metodológica, recursos TIC.

_________________________________               _________________________________
           DIRECTORA                                     DOCENTE DEL ÁREA

---

## ANEXO 1: FICHA DE TRABAJO — [TÍTULO DIDÁCTICO DEL TEMA]

| Estudiante: _________________________________________________ | Grado y Sección: [Grado del aula] | Fecha: [Fecha] |
| :--- | :--- | :--- |

**Propósito:** [Breve explicación cercana de lo que aprenderá y resolverá].

### Actividades de Aprendizaje
1. **[Actividad 1 — Exploración]:** [Consigna clara].
   [Líneas de respuesta limpias '________________________________________' o tabla para completar]
2. **[Actividad 2 — Práctica Guiada]:** [Consigna y ejercicios].
3. **[Actividad 3 — Transferencia / Reto]:** [Consigna retadora de aplicación].

### Autoevaluación
| Criterios de Autoevaluación | Lo logré | Estoy en proceso | ¿Qué puedo hacer para mejorar? |
| :--- | :---: | :---: | :--- |
| [Criterio 1 en 1ra persona] | [ ] | [ ] | |
| [Criterio 2 en 1ra persona] | [ ] | [ ] | |

---

## ANEXO 2: LISTA DE COTEJO — EVALUACIÓN FORMATIVA (R.V.M. N° 094-2020-MINEDU)

**Competencia:** [Competencia de área priorizada]  
**Evidencia evaluada:** [Evidencia observable producida por el estudiante]

| N° | Apellidos y Nombres | Criterio 1: [Descripción] | Criterio 2: [Descripción] | Criterio 3: [Descripción] | Nivel de Logro (AD/A/B/C) | Observaciones / Conclusiones Descriptivas |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | | [ ] | [ ] | [ ] | | |
| 2 | | [ ] | [ ] | [ ] | | |
| 3 | | [ ] | [ ] | [ ] | | |

REGLAS DE FORMATO LIMPIO:
- Cero emojis (🎯, 📌, ✅), cero placeholders "[Completar]" o "[Fondo ...]", tablas Markdown bien formadas \`| ... |\`, separadores estándar \`---\`.
- NUNCA uses código JSON ni comandos chart en enunciados.
════════════════════════════════════════════════════════════════\n\n`;
}

export interface ExamDirectiveOptions {
  /** Número de preguntas pedido por el docente (si lo indicó). */
  numQuestions?: number;
  durationMin?: number;
  /** true → calificación vigesimal sobre 20; false → por competencias (AD/A/B/C). */
  vigesimal?: boolean;
  areaHint?: string;
}

/** "examen de 15 preguntas", "20 ítems", "10 problemas" → 15. */
export function detectRequestedQuestionCount(text: string): number | undefined {
  const m = (text || '').match(/(\d{1,2})\s*(?:preguntas?|[ií]tems?|reactivos?|problemas?|ejercicios?)/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  return n >= 4 && n <= 40 ? n : undefined;
}

export function detectVigesimalRequest(text: string): boolean {
  return /\b(?:sobre\s+20|vigesimal|nota\s+(?:de\s+)?0\s*(?:a|-)\s*20|calificaci[oó]n\s+num[eé]rica|puntaje\s+(?:de\s+)?20|\/\s*20)\b/i.test(text || '');
}

function examAreaRules(areaHint?: string): string {
  const a = areaHint || '';
  if (/matem[aá]tic|mateo|aritm|geometr|[aá]lgebra|trigonom|estad[ií]stic/i.test(a)) {
    return `REGLAS DEL ÁREA (MATEMÁTICA):
- Cada ítem es una SITUACIÓN con datos numéricos reales (soles, medidas, edades, distancias del contexto peruano), no un cálculo suelto. Mezcla 40% procedimientos y 60% problemas contextualizados.
- Resuelve TÚ cada ítem antes de escribirlo y verifica que el resultado sea exacto y que SOLO una alternativa sea correcta. Los distractores deben ser los resultados de errores típicos (olvidar un paso, invertir una operación, confundir perímetro/área, error de signo, no convertir unidades).
- En "clave_respuestas.procedimiento" escribe la resolución PASO A PASO (numerada, con operaciones) y en "errores_frecuentes" qué error produce cada distractor.
- Usa notación Unicode legible (x², √, ×, ÷, ½, π, ≤); NUNCA LaTeX ni símbolos $...$.`;
  }
  if (/comunicaci|carmen|lectura|redacci|literat/i.test(a)) {
    return `REGLAS DEL ÁREA (COMUNICACIÓN):
- Incluye 1 o 2 textos COMPLETOS originales (150-300 palabras; narrativo, expositivo, periodístico, discontinuo o poético según el grado) dentro de "caso_lectura.texto". PROHIBIDO "lee el siguiente texto" sin incluirlo.
- Distribuye las preguntas por nivel de comprensión: literal (≤30%), inferencial (≥40%) y crítico-valorativo (≥20%), además de ítems de gramática/ortografía/vocabulario en contexto.
- En "clave_respuestas.fundamentacion_cientifica" cita la evidencia del texto (línea o idea) que justifica la respuesta y en "errores_frecuentes" por qué cada distractor es tentador.`;
  }
  if (/ciencia\s*y\s*tecnolog|diego|biolog|f[ií]sica|qu[ií]mic|indaga/i.test(a)) {
    return `REGLAS DEL ÁREA (CIENCIA Y TECNOLOGÍA):
- Presenta situaciones auténticas con datos: resultados de un experimento (tabla en texto), un fenómeno local, una noticia científica. Evalúa explicación, indagación (variables, hipótesis, conclusiones) y uso del conocimiento.
- En "caso_lectura.texto" describe el experimento/dato completo; si hace falta un esquema, descríbelo en "placeholder_imagen".
- Evita preguntas de memoria pura; pide predecir, explicar causas, interpretar datos o proponer mejoras.`;
  }
  if (/ciencias\s*sociales|sociales|historia|geograf[ií]a|econom[ií]a|rosa|ciudadan/i.test(a)) {
    return `REGLAS DEL ÁREA (CIENCIAS SOCIALES):
- Usa fuentes: fragmento de texto histórico, dato estadístico, descripción de mapa o línea de tiempo en "caso_lectura". Evalúa causas-consecuencias, cambios y permanencias, perspectivas y argumentación con evidencias.
- Incluye al menos 1 ítem de ordenar/relacionar eventos y 1 abierto de postura argumentada.`;
  }
  return `REGLAS GENERALES DE ÁREA: contextualiza cada ítem en situaciones reales del estudiante peruano, evita memorización pura y evalúa la competencia (no solo el contenido).`;
}

export function buildOfficialExamDirective(options: ExamDirectiveOptions = {}): string {
  const dur = options.durationMin && options.durationMin >= 20 ? options.durationMin : 45;
  const n = options.numQuestions ?? (dur >= 80 ? 20 : dur >= 60 ? 16 : 12);
  const nAbiertas = Math.max(1, Math.round(n * 0.2));
  const nRel = n >= 10 ? 1 : 0;
  const nVF = Math.max(2, Math.round(n * 0.2));
  const nOM = Math.max(3, n - nAbiertas - nRel - nVF);
  const tipoEval = options.vigesimal ? 'vigesimal' : 'competencias';
  const puntajeRule = options.vigesimal
    ? `Calificación VIGESIMAL: "tipo_evaluacion": "vigesimal" y asigna "puntaje" numérico a CADA pregunta (objetivas 1 pt, V/F con justificación 1.5-2 pts, relacionar 2 pts, abiertas/problemas 3-4 pts) de modo que sumen EXACTAMENTE 20.`
    : `Evaluación POR COMPETENCIAS (AD, A, B, C): "tipo_evaluacion": "competencias" y NO inventes puntajes /20. Si el docente pide nota vigesimal, usa "vigesimal" y puntajes que sumen 20.`;

  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — EXAMEN / EVALUACIÓN OFICIAL EN JSON ESTRICTO (2 CAPAS)
════════════════════════════════════════════════════════════════
El docente solicita un EXAMEN / EVALUACIÓN ESCRITA de calidad profesional (nivel banco de ítems ECE/PISA adaptado al CNEB).
CAPACIDAD DE EXPORTACIÓN DE DOCENTIA (CRÍTICO):
Esta plataforma procesa automáticamente tu bloque \`\`\`document { ...JSON... } \`\`\` y genera los archivos descargables reales Word (.docx) y PDF (.pdf) en 4 páginas/bloques separados.
⚠️ SI EL DOCENTE PIDE "ARCHIVOS DOCX Y PDF REALES" O DICE "SI ALGUNA CAPACIDAD TÉCNICA NO ESTÁ DISPONIBLE":
NO digas "Hay un problema con esta solicitud", NO digas "no puedo generar archivos DOCX ni PDF reales", NO digas que no tienes herramientas y NO expliques cómo copiarlo a Word. En Docentia, emitir el bloque \`\`\`document { ...JSON... } \`\`\` GENERA directamente los botones descargables .docx y .pdf.
Si existe cualquier instrucción previa de "práctica dirigida a 2 columnas" o Markdown plano, queda ANULADA para este examen.

Responde ÚNICAMENTE con un bloque \`\`\`document que contenga un JSON válido (sin texto conversacional, saludos, explicaciones ni Markdown fuera del JSON) con estos CUATRO bloques exactos:

\`\`\`document
{
  "matriz_especificaciones": {
    "titulo": "Matriz de Especificaciones - [Área y Bimestre]",
    "area": "[Área oficial CNEB]",
    "grado_seccion": "[Grado y Sección]",
    "duracion_minutos": ${dur},
    "competencia_cneb": "[Nombre oficial exacto de la competencia CNEB]",
    "enfoque_transversal": "[Enfoque transversal CNEB]",
    "filas": [
      {
        "id": "q1",
        "capacidad": "[Capacidad CNEB]",
        "desempeno_precisado": "[Desempeño precisado]",
        "indicador": "[Indicador observable: el estudiante + verbo + contenido + condición]",
        "nivel_cognitivo": "Recordar | Comprender | Aplicar | Analizar | Evaluar | Crear",
        "dificultad": "Básico | Intermedio | Avanzado",
        "evidencia": "[Evidencia]"
      }
    ]
  },
  "examen_estudiante": {
    "titulo": "Evaluación de [Área Curricular]: [Tema]",
    "area": "[Área oficial CNEB]",
    "grado_seccion": "[Grado y Sección]",
    "duracion_minutos": ${dur},
    "tipo_evaluacion": "${tipoEval}",
    "instrucciones": [
      "Lee con atención cada pregunta antes de responder con letra clara.",
      "En opción múltiple, marca una sola alternativa correcta. En preguntas abiertas, muestra tu procedimiento o fundamenta con evidencias."
    ],
    "secciones": [
      {
        "titulo": "I. OPCIÓN MÚLTIPLE",
        "preguntas": [
          {
            "id": "q1",
            "tipo": "opcion_multiple",
            "enunciado": "[Situación/pregunta clara sin número al inicio]",
            "opciones": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"]
          }
        ]
      },
      {
        "titulo": "II. VERDADERO O FALSO CON JUSTIFICACIÓN",
        "preguntas": [
          { "id": "q${nOM + 1}", "tipo": "verdadero_falso", "enunciado": "[Afirmación precisa sin paréntesis ni número al inicio]", "lineas_justificacion": 2 }
        ]
      },
      {
        "titulo": "III. RELACIONA",
        "preguntas": [
          {
            "id": "q${nOM + nVF + 1}",
            "tipo": "relacionar",
            "consigna": "Relaciona cada elemento con su correspondencia correcta.",
            "columna_izquierda": ["Elemento 1", "Elemento 2", "Elemento 3", "Elemento 4"],
            "columna_derecha": ["Correspondencia A", "Correspondencia B", "Correspondencia C", "Correspondencia D"]
          }
        ]
      },
      {
        "titulo": "IV. ANÁLISIS DE CASO Y RESOLUCIÓN DE PROBLEMAS",
        "placeholder_imagen": "Descripción del gráfico/esquema requerido (null si no requiere imagen)",
        "caso_lectura": { "titulo": "[Título breve]", "texto": "[Texto, datos o situación COMPLETOS]" },
        "preguntas": [
          { "id": "q${n}", "tipo": "abierta", "enunciado": "[Pregunta analítica o problema que exige procedimiento]", "lineas_respuesta": 6 }
        ]
      }
    ]
  },
  "clave_respuestas": [
    {
      "id": "q1",
      "respuesta_correcta": "[Letra y texto de la alternativa / V o F con la justificación / respuesta modelo]",
      "fundamentacion_cientifica": "[Por qué es correcta, con el concepto o evidencia]",
      "procedimiento": "[Resolución paso a paso en problemas; respuesta modelo completa en abiertas]",
      "errores_frecuentes": "[Qué error conceptual revela cada distractor]",
      "criterios_puntaje": "[Solo abiertas: p. ej. '2 pts: plantea correctamente; 1 pt: opera; 1 pt: concluye con unidades']",
      "criterio_evaluacion": "[Criterio observable]"
    }
  ],
  "criterios_evaluacion": {
    "norma_referencia": "R.V.M. N.° 094-2020-MINEDU",
    "descriptores_minedu": [
      { "nivel": "AD", "titulo": "Logro destacado", "descriptor": "[Descriptor]" },
      { "nivel": "A", "titulo": "Logro esperado", "descriptor": "[Descriptor]" },
      { "nivel": "B", "titulo": "En proceso", "descriptor": "[Descriptor]" },
      { "nivel": "C", "titulo": "En inicio", "descriptor": "[Descriptor]" }
    ],
    "rubrica": [
      { "criterio": "[Criterio observable]", "AD": "[Nivel AD]", "A": "[Nivel A]", "B": "[Nivel B]", "C": "[Nivel C]" }
    ]
  }
}
\`\`\`

⛔ REGLAS ESTRICTAS DEL JSON:
1. CANTIDAD: ${options.numQuestions ? `el docente pidió EXACTAMENTE ${n} preguntas.` : `incluye ${n} preguntas.`} Distribución sugerida: ${nOM} de opción múltiple, ${nVF} de verdadero/falso con justificación, ${nRel} de relacionar y ${nAbiertas} abiertas o de resolución de problemas (IDs correlativos \`"q1"\` a \`"q${n}"\`). Cada \`id\` DEBE aparecer exactamente igual en \`matriz_especificaciones.filas\`, \`examen_estudiante.secciones[*].preguntas\` y \`clave_respuestas\`.
2. ${puntajeRule}
3. NO incluyas números (\`1.\`, \`2.\`) ni letras (\`a)\`, \`b)\`) al inicio de \`enunciado\`, \`opciones\`, \`columna_izquierda\` ni \`columna_derecha\`: el motor documental los numera automáticamente.
4. NO generes \`<svg>\`, HTML, URLs de imágenes ni texto conversacional. Si una sección requiere gráfico/imagen, coloca únicamente una descripción breve en \`"placeholder_imagen"\` (de lo contrario \`null\`).

★ ESTÁNDAR DE CALIDAD PSICOMÉTRICA (se audita automáticamente; si falla se te pedirá rehacer):
A. TAXONOMÍA: ≤ 30% de ítems de Recordar/Comprender; ≥ 40% de Aplicar/Analizar; ≥ 15% de Evaluar/Crear. Rellena "nivel_cognitivo" en CADA fila de la matriz y reparte la dificultad: ~30% Básico, ~50% Intermedio, ~20% Avanzado (ordena cada sección de lo más fácil a lo más difícil).
B. ÍTEMS CONTEXTUALIZADOS: el enunciado plantea una situación real (cotidiana, local o científica) y una pregunta única y clara. Nada de "¿Cuál de las siguientes es verdadera?" sin contexto. Vocabulario del grado.
C. DISTRACTORES DE CALIDAD: 4 alternativas (3 para 1.° a 3.° de primaria), UNA sola correcta, longitud y estructura similares, sin pistas gramaticales, SIN "todas/ninguna de las anteriores" ni "A y B". Cada distractor corresponde a un error frecuente real del estudiante (documéntalo en "errores_frecuentes"). No pongas siempre la correcta en la misma posición (el sistema la balancea).
D. VERDADERO/FALSO: afirmaciones inequívocas, no triviales ni con negaciones dobles; la justificación debe pedir el porqué.
E. PREGUNTAS ABIERTAS Y PROBLEMAS: la consigna indica qué se espera ("explica con dos argumentos", "muestra tu procedimiento"); en la clave incluye "procedimiento" (respuesta modelo completa) y "criterios_puntaje" para calificar con puntaje parcial. Añade la fila correspondiente en la rúbrica.
F. CLAVE DOCENTE COMPLETA: cada ítem con "respuesta_correcta" (letra + texto), "fundamentacion_cientifica" real (no repitas el enunciado) y, en problemas, "procedimiento" paso a paso. Resuelve TÚ cada ítem antes de escribirlo y verifica que la clave sea correcta.
G. RÚBRICA: 3 a 5 criterios con descriptores DISTINTOS y observables en los 4 niveles (no solo cambiar un adverbio). Sin placeholders, sin emojis.

${examAreaRules(options.areaHint)}
════════════════════════════════════════════════════════════════\n\n`;
}

/** Mensaje de reintento con feedback específico para exámenes. */
export function buildExamRetryFeedback(issues: string[]): string {
  const list = issues.slice(0, 12).map((i, n) => `${n + 1}. ${i}`).join('\n');
  return `Tu examen JSON NO cumple el estándar de calidad de Docentia. Corrige TODO lo siguiente y devuelve el examen COMPLETO (mismo tema, mismo esquema) dentro de un único bloque \`\`\`document:\n${list}`;
}
