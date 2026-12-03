/**
 * Pedagogical Metadata Extractor — SKULL AI
 *
 * Analizador de documentos pedagógicos peruanos (Sesiones, Unidades, Rúbricas, PCAs)
 * según el Currículo Nacional de la Educación Básica (CNEB - MINEDU 2026).
 */

export interface PedagogicalMetadata {
  detectedExpediente: string | null; // For API backwards compatibility (holds session code or doc type)
  detectedAuthority: string | null;  // For API backwards compatibility (holds IE / DRE / UGEL)
  materia: string;
  nivel: string;
  grado: string | null;
  tipoDocumento: string;
  competencia: string | null;
  recommendedAgentId: string;
  recommendedAgentName: string;
  alertLevel: 'green' | 'yellow' | 'red';
  alertTitle: string;
  deadlineText: string;
  actionSteps: string[];
}

export function extractPedagogicalMetadata(text: string): PedagogicalMetadata {
  const clean = text || '';
  const lower = clean.toLowerCase();

  // 1. Institución Educativa / UGEL / DRE
  let detectedAuthority: string | null = null;
  const iePatterns = [
    /(?:I\.?E\.?|COLEGIO|INSTITUCI[OÓ]N\s+EDUCATIVA)\s*(?:N[°º.]?|NUMERO)?\s*([0-9A-Z\s"'\-–]+)/i,
    /(?:UGEL|DRE)\s*(?:N[°º.]?|NUMERO)?\s*([0-9A-Z\s\-–]+)/i,
  ];
  for (const regex of iePatterns) {
    const match = clean.match(regex);
    if (match && match[0]) {
      detectedAuthority = match[0].trim().replace(/\s+/g, ' ');
      if (detectedAuthority.length > 80) {
        detectedAuthority = detectedAuthority.slice(0, 80) + '...';
      }
      break;
    }
  }

  // 2. Grado y Nivel
  let nivel = 'Secundaria';
  let grado: string | null = null;
  if (lower.includes('primaria') || lower.includes('inicial')) {
    nivel = lower.includes('inicial') ? 'Inicial' : 'Primaria';
  }

  const gradoPatterns = [
    /(?:1er|1°|primer|2do|2°|segundo|3er|3°|tercer|4to|4°|cuarto|5to|5°|quinto|6to|6°|sexto)\s*(?:grado|año|ciclo)?/i,
  ];
  for (const regex of gradoPatterns) {
    const match = clean.match(regex);
    if (match && match[0]) {
      grado = match[0].trim();
      break;
    }
  }

  // 3. Tipo de Documento Pedagógico
  let tipoDocumento = 'Sesión de Aprendizaje';
  let codeSnippet = 'SESIÓN-CNEB';
  if (lower.includes('unidad de aprendizaje') || lower.includes('unidad didáctica')) {
    tipoDocumento = 'Unidad de Aprendizaje';
    codeSnippet = 'UNIDAD-CNEB';
  } else if (lower.includes('rúbrica') || lower.includes('rubrica')) {
    tipoDocumento = 'Rúbrica de Evaluación';
    codeSnippet = 'RÚBRICA-CNEB';
  } else if (lower.includes('proyecto de aprendizaje')) {
    tipoDocumento = 'Proyecto de Aprendizaje';
    codeSnippet = 'PROYECTO-CNEB';
  } else if (lower.includes('programación anual') || lower.includes('programacion curricular anual') || lower.includes('pca')) {
    tipoDocumento = 'Programación Curricular Anual (PCA)';
    codeSnippet = 'PCA-CNEB';
  } else if (lower.includes('ficha') || lower.includes('evaluación') || lower.includes('evaluacion')) {
    tipoDocumento = 'Ficha de Evaluación Formativa';
    codeSnippet = 'EVAL-CNEB';
  }

  // 4. Área y Especialista Asignado en SKULL
  let materia = 'Matemática';
  let recommendedAgentId = 'mateo';
  let recommendedAgentName = 'Mateo (Matemática y Razonamiento Lógico)';
  let competencia: string | null = null;

  if (
    lower.includes('comunicación') ||
    lower.includes('comunicacion') ||
    lower.includes('comprensión lectora') ||
    lower.includes('comprension lectora') ||
    lower.includes('lee diversos') ||
    lower.includes('escribe diversos') ||
    lower.includes('se comunica oralmente') ||
    lower.includes('redacción')
  ) {
    materia = 'Comunicación';
    recommendedAgentId = 'carmen';
    recommendedAgentName = 'Carmen (Comunicación y Habilidades Lingüísticas)';
    competencia = 'Lee y escribe diversos tipos de textos en su lengua materna';
  } else if (
    lower.includes('ciencia y tecnología') ||
    lower.includes('ciencia y tecnologia') ||
    lower.includes('método científico') ||
    lower.includes('metodo cientifico') ||
    lower.includes('indaga') ||
    lower.includes('seres vivos') ||
    lower.includes('física') ||
    lower.includes('química') ||
    lower.includes('biología')
  ) {
    materia = 'Ciencia y Tecnología';
    recommendedAgentId = 'diego';
    recommendedAgentName = 'Diego (Ciencia y Tecnología)';
    competencia = 'Indaga mediante métodos científicos para construir conocimientos';
  } else if (
    lower.includes('ciencias sociales') ||
    lower.includes('dpcc') ||
    lower.includes('desarrollo personal') ||
    lower.includes('ciudadanía') ||
    lower.includes('ciudadania') ||
    lower.includes('cívica') ||
    lower.includes('historia') ||
    lower.includes('geografía') ||
    lower.includes('geografia') ||
    lower.includes('economía') ||
    lower.includes('construye interpretaciones históricas') ||
    lower.includes('convivencia democrática')
  ) {
    materia = lower.includes('dpcc') || lower.includes('ciudadan')
      ? 'Desarrollo Personal, Ciudadanía y Cívica (DPCC)'
      : 'Ciencias Sociales';
    recommendedAgentId = 'rosa';
    recommendedAgentName = 'Rosa (Ciencias Sociales y DPCC)';
    competencia = 'Construye interpretaciones históricas y convive democráticamente';
  } else if (
    lower.includes('ept') ||
    lower.includes('educación para el trabajo') ||
    lower.includes('educacion para el trabajo') ||
    lower.includes('emprendimiento') ||
    lower.includes('design thinking') ||
    lower.includes('lean canvas')
  ) {
    materia = 'Educación para el Trabajo (EPT)';
    recommendedAgentId = 'carlos';
    recommendedAgentName = 'Carlos (Educación para el Trabajo - EPT)';
    competencia = 'Gestiona proyectos de emprendimiento económico o social';
  } else if (
    lower.includes('primaria') ||
    lower.includes('multigrado') ||
    lower.includes('lectoescritura') ||
    lower.includes('material concreto')
  ) {
    materia = 'Educación Primaria Integral';
    recommendedAgentId = 'lucia';
    recommendedAgentName = 'Lucía (Educación Primaria Integral)';
    competencia = 'Competencias transversales y articulación curricular primaria';
  } else if (
    lower.includes('rúbrica') ||
    lower.includes('rubrica') ||
    lower.includes('lista de cotejo') ||
    lower.includes('rvm 094') ||
    lower.includes('evaluación formativa') ||
    lower.includes('evaluacion formativa') ||
    lower.includes('escalera de wilson')
  ) {
    materia = 'Evaluación Formativa (RVM N° 094-2020-MINEDU)';
    recommendedAgentId = 'patricia';
    recommendedAgentName = 'Patricia (Evaluación Formativa)';
    competencia = 'Evaluación formativa y retroalimentación reflexiva para el aprendizaje';
  } else if (
    lower.includes('tutoría') ||
    lower.includes('tutoria') ||
    lower.includes('socioemocional') ||
    lower.includes('convivencia escolar') ||
    lower.includes('bullying') ||
    lower.includes('proyecto de vida') ||
    lower.includes('pei') ||
    lower.includes('pat') ||
    lower.includes('pci')
  ) {
    materia = 'Tutoría y Orientación Educativa (TOE)';
    recommendedAgentId = 'andres';
    recommendedAgentName = 'Andrés (Tutoría y Orientación Educativa)';
    competencia = 'Acompañamiento socioafectivo y convivencia democrática escolar';
  } else if (
    lower.includes('inglés') ||
    lower.includes('ingles') ||
    lower.includes('english')
  ) {
    materia = 'Inglés como Lengua Extranjera';
    recommendedAgentId = nivel === 'Primaria' ? 'lucia' : 'carmen';
    recommendedAgentName = nivel === 'Primaria'
      ? 'Lucía (Primaria Integral)'
      : 'Carmen (Comunicación y Lenguas)';
    competencia = 'Se comunica oralmente y lee diversos textos en lengua extranjera';
  }

  const alertTitle = `${tipoDocumento} detectada — Área: ${materia}`;
  const deadlineText = `Revisión pedagógica alineada al CNEB 2026 y R.V.M. 094-2020-MINEDU.`;
  const actionSteps = [
    `Verificar la coherencia curricular entre el propósito, las competencias y los criterios de evaluación.`,
    `Alinear los procesos didácticos de ${materia} en la secuencia de Inicio, Desarrollo y Cierre.`,
    `Generar instrumento de evaluación formativa (rúbrica analítica o lista de cotejo con niveles de logro).`,
  ];

  return {
    detectedExpediente: `${codeSnippet} ${grado ? '(' + grado + ')' : ''}`.trim(),
    detectedAuthority: detectedAuthority || 'Institución Educativa (MINEDU)',
    materia,
    nivel,
    grado,
    tipoDocumento,
    competencia,
    recommendedAgentId,
    recommendedAgentName,
    alertLevel: 'green',
    alertTitle,
    deadlineText,
    actionSteps,
  };
}
