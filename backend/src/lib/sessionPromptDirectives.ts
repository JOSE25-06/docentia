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

export function buildOfficialExamDirective(): string {
  return `════════════════════════════════════════════════════════════════
DIRECTIVA SUPREMA — EXAMEN / EVALUACIÓN OFICIAL EN JSON ESTRICTO (2 CAPAS)
════════════════════════════════════════════════════════════════
El docente solicita un EXAMEN / EVALUACIÓN ESCRITA.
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
    "duracion_minutos": 45,
    "competencia_cneb": "[Nombre oficial exacto de la competencia CNEB]",
    "enfoque_transversal": "[Enfoque transversal CNEB]",
    "filas": [
      {
        "id": "q1",
        "capacidad": "[Capacidad CNEB]",
        "desempeno_precisado": "[Desempeño precisado]",
        "indicador": "[Indicador observable]",
        "dificultad": "Básico | Intermedio | Avanzado",
        "evidencia": "[Evidencia]"
      }
    ]
  },
  "examen_estudiante": {
    "titulo": "Evaluación de [Área Curricular]: [Tema]",
    "area": "[Área oficial CNEB]",
    "grado_seccion": "[Grado y Sección]",
    "duracion_minutos": 45,
    "tipo_evaluacion": "competencias",
    "instrucciones": [
      "Lee con atención cada pregunta antes de responder con letra clara.",
      "En opción múltiple, marca una sola alternativa correcta. En preguntas abiertas, fundamenta con conceptos del área."
    ],
    "secciones": [
      {
        "titulo": "I. OPCIÓN MÚLTIPLE",
        "preguntas": [
          {
            "id": "q1",
            "tipo": "opcion_multiple",
            "enunciado": "[Enunciado claro sin número al inicio]",
            "opciones": ["Alternativa A", "Alternativa B", "Alternativa C", "Alternativa D"]
          }
        ]
      },
      {
        "titulo": "II. VERDADERO O FALSO CON JUSTIFICACIÓN",
        "preguntas": [
          {
            "id": "q5",
            "tipo": "verdadero_falso",
            "enunciado": "[Afirmación precisa sin paréntesis ni número al inicio]",
            "lineas_justificacion": 2
          }
        ]
      },
      {
        "titulo": "III. RELACIONA",
        "preguntas": [
          {
            "id": "q8",
            "tipo": "relacionar",
            "consigna": "Relaciona cada elemento con su correspondencia correcta.",
            "columna_izquierda": ["Elemento 1", "Elemento 2", "Elemento 3", "Elemento 4"],
            "columna_derecha": ["Definición A", "Definición B", "Definición C", "Definición D"]
          }
        ]
      },
      {
        "titulo": "IV. ANÁLISIS DE CASO O ESQUEMA",
        "placeholder_imagen": "Red trófica o diagrama requerido (colocar null si no requiere imagen)",
        "caso_lectura": {
          "titulo": "[Título breve del caso peruano o null]",
          "texto": "[Texto completo del caso contextualizado]"
        },
        "preguntas": [
          {
            "id": "q9",
            "tipo": "abierta",
            "enunciado": "[Pregunta analítica basada en evidencias]",
            "lineas_respuesta": 4
          }
        ]
      }
    ]
  },
  "clave_respuestas": [
    {
      "id": "q1",
      "respuesta_correcta": "[Alternativa o respuesta esperada]",
      "fundamentacion_cientifica": "[Sustento académico breve y preciso]",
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
      {
        "criterio": "[Criterio observable]",
        "AD": "[Nivel AD]",
        "A": "[Nivel A]",
        "B": "[Nivel B]",
        "C": "[Nivel C]"
      }
    ]
  }
}
\`\`\`

⛔ REGLAS ESTRICTAS DEL JSON:
1. Incluye entre 10 y 12 preguntas completas (IDs \`"q1"\` hasta \`"q12"\`). Cada \`id\` DEBE aparecer exactamente igual en \`matriz_especificaciones.filas\`, \`examen_estudiante.secciones[*].preguntas\` y \`clave_respuestas\`.
2. Si el docente pide evaluación por competencias (MINEDU: AD, A, B, C), usa \`"tipo_evaluacion": "competencias"\` y NO inventes puntajes /20. Si pide calificación vigesimal sobre 20, usa \`"tipo_evaluacion": "vigesimal"\` y asigna \`"puntaje"\` numérico a cada pregunta para que sumen 20 exactos.
3. NO incluyas números (\`1.\`, \`2.\`) ni letras (\`a)\`, \`b)\`) al inicio de \`enunciado\`, \`opciones\`, \`columna_izquierda\` ni \`columna_derecha\`: el motor documental los numera automáticamente.
4. NO generes \`<svg>\`, HTML, URLs de imágenes ni texto conversacional. Si una sección requiere gráfico/imagen, coloca únicamente una descripción breve en \`"placeholder_imagen"\` (de lo contrario \`null\`).
════════════════════════════════════════════════════════════════\n\n`;
}

