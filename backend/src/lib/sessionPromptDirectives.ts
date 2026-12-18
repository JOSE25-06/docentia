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

  const isInstrumentQuery =
    hasInstrumentKeyword &&
    !isCompletePackQuery &&
    !explicitUnitSubject &&
    !explicitSessionSubject;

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
    /pr[aá]ctica\s+dirigida\s+a\s+2\s+columnas|doble\s+columna|2\s+columnas/i.test(text);

  const isExamQuery =
    !isInstrumentQuery &&
    !isPupiletrasQuery &&
    !isFichaInformativaQuery &&
    !isUnitQuery &&
    !isCompletePackQuery &&
    !isSessionQuery &&
    !isSimulacroMineduQuery &&
    !isTwoColumnExplicit &&
    /\b(?:examen(?:es)?|evaluaci[oó]n\s+(?:diagn[oó]stica|bimestral|trimestral|escrita|mensual|parcial|final|sumativa|de\s+unidad|de\s+salida|de\s+entrada|censal)|prueba\s+(?:escrita|objetiva|diagn[oó]stica|bimestral|trimestral|de\s+entrada|de\s+salida|calificada))\b/i.test(
      text
    );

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

export function buildOfficialExamDirective(): string {
  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — EXAMEN / EVALUACIÓN ESCRITA OFICIAL CNEB (MINEDU)
════════════════════════════════════════════════════════════════
El docente solicita un EXAMEN / EVALUACIÓN ESCRITA de nivel editorial escolar peruano lista para imprimir y aplicar en el aula.
ESTRUCTURA PROFESIONAL OBLIGATORIA DENTRO DE UN ÚNICO BLOQUE \`\`\`document ... \`\`\`:

1. TÍTULO E INDICACIONES DEL EXAMEN (NO repitas recuadros de Apellidos/Grado/Fecha; el sistema ya los coloca en el encabezado):
# EVALUACIÓN DE [ÁREA CURRICULAR]: [TÍTULO CLARO Y PERTINENTE AL TEMA]
Duración: 45 minutos | Puntaje total: 20 puntos

Instrucciones:
- Lee con atención cada pregunta antes de responder con letra clara y orden.
- En opción múltiple, marca una única alternativa correcta. En preguntas abiertas, fundamenta con conceptos del área y ejemplos del contexto peruano.

2. CUERPO DE LA EVALUACIÓN (EXACTAMENTE 20 PUNTOS, NUMERACIÓN CORRELATIVA CONTINUA 1., 2., 3., ...):
Adapta las secciones al área curricular solicitada, asegurando variedad de ítems y que la **SUMA DE PUNTAJES SEA EXACTAMENTE 20 PUNTOS**:
- \`## I. OPCIÓN MÚLTIPLE (4 puntos — 1 punto cada una)\` (Preguntas 1 a 4, 4 alternativas \`a)\`, \`b)\`, \`c)\`, \`d)\` claras, una sola respuesta indiscutible, distractores plausibles).
- \`## II. VERDADERO O FALSO (6 puntos — 2 puntos cada una: 1 por marcar y 1 por justificar)\` (Preguntas 5 a 7; afirmaciones precisas sin ambigüedades absolutas, cada una con \`Justifica brevemente:\`).
- \`## III. RELACIONA (2 puntos)\` (Pregunta 8; tabla limpia de 2 columnas con exactamente 4 elementos y 4 categorías correspondientes).
- \`## IV. ANÁLISIS DE CASO O ESQUEMA (4 puntos — 2 puntos cada una)\` (Preguntas 9 y 10; si requiere imagen o gráfico, escribe únicamente \`[Nota para el docente: Insertar aquí imagen de <descripción exacta del gráfico requerido>]\`; si es lectura, incluye el texto completo).
- \`## V. SITUACIÓN REAL DEL PERÚ (4 puntos — 2 puntos cada una)\` (Preguntas 11 y 12; caso contextualizado peruano real y verificable que evalúe explicación basada en evidencias y propuesta de acción viable).
*(Verifica siempre: 4 + 6 + 2 + 4 + 4 = 20 puntos exactos; si el docente pide otra cantidad de preguntas, ajusta los puntajes para que sumen exactamente 20).*

3. ANEXO DOCENTE (SEPARADO CON \`---\` AL FINAL DEL EXAMEN — EL SISTEMA LO SEPARA AUTOMÁTICAMENTE DEL EXAMEN DEL ESTUDIANTE):
---
## MATRIZ DE ESPECIFICACIONES Y PROPÓSITO CURRICULAR
| Competencia CNEB | Capacidad | Desempeño precisado | Indicador observable | Preguntas | Dificultad |
| :--- | :--- | :--- | :--- | :---: | :---: |
| [Competencia oficial exacta CNEB] | [Capacidad 1] | [Desempeño] | [Indicador] | 1-4 | Básico |
| [Competencia oficial exacta CNEB] | [Capacidad 2] | [Desempeño] | [Indicador] | 5-8 | Básico-intermedio |
| [Competencia oficial exacta CNEB] | [Capacidad 3] | [Desempeño] | [Indicador] | 9-12 | Intermedio-avanzado |

## CLAVE DE RESPUESTAS Y SOLUCIONARIO DOCENTE (20 PUNTOS)
**CLAVE DE RESPUESTAS:**
| N.° | Respuesta / Evidencia esperada | Puntaje |
| :---: | :--- | :---: |
| 1 | [Letra y breve justificación científica/académica] | 1 |
| ... | [Cubrir exactamente cada pregunta 1 hasta la última, sumando 20 puntos] | ... |

## CRITERIOS DE EVALUACIÓN Y VALORACIÓN (R.V.M. N.° 094-2020-MINEDU)
| Nivel | Descriptor de valoración | Orientación para este instrumento |
| :---: | :--- | :--- |
| AD – Logro destacado | Evidencia un nivel superior a lo esperado e integra aprendizajes en situaciones nuevas. | [Criterio específico para este examen] |
| A – Logro esperado | Evidencia el nivel esperado y manejo satisfactorio de las tareas propuestas. | [Criterio específico para este examen] |
| B – En proceso | Está próximo al nivel esperado y requiere acompañamiento para consolidarlo. | [Criterio específico para este examen] |
| C – En inicio | Muestra progreso mínimo y requiere mayor tiempo de acompañamiento docente. | [Criterio específico para este examen] |

⛔ PROHIBICIONES ESTRICTAS:
- PROHIBIDO usar listas numeradas (\`1., 2., 3.\`) para indicaciones, resúmenes teóricos o "Tiempo estimado". Solo las preguntas del examen llevan números \`1., 2., 3.\`.
- PROHIBIDO generar bloques \`<svg>\`, dibujos ASCII, diagramas en código o URLs de imágenes. Cuando una pregunta requiera imagen o gráfico, escribe únicamente: \`[Nota para el docente: Insertar aquí imagen de <descripción exacta>]\`.
- PROHIBIDO inventar competencias fuera del CNEB, inventar estadísticas falsas (UNESCO/MINEDU/PUCP), truncar preguntas o usar placeholders como "[Continúa...]".
- PROHIBIDO usar emojis o bordes ASCII art (\`╔\`, \`═\`, \`│\`).
════════════════════════════════════════════════════════════════\n\n`;
}

